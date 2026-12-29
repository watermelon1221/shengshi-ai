"""Exercise the real HTTP routes and shared lock. Only the portable test needs weights."""
import io
import os
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager, ExitStack
from pathlib import Path
from threading import Event
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]


class BusyRetryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        stack = ExitStack()
        cls.addClassCleanup(stack.close)
        work = stack.enter_context(tempfile.TemporaryDirectory())
        # Restoring all of os.environ in place can drop empty Git config
        # values on Windows and break the packaging tests later in this run.
        stack.enter_context(patch("os.environ", dict(os.environ, ZHIJUE_DATA_DIR=work)))
        stack.enter_context(patch.object(sys, "path", [str(ROOT), *sys.path]))
        from app import main
        cls.main = main
        # Both requests must use the same ASGI event loop, as in two tabs.
        cls.client = stack.enter_context(TestClient(main.app))

        picture = Image.new("RGB", (64, 64), "white")
        ImageDraw.Draw(picture).line([(12, 8), (52, 8), (24, 56)], "black", 6)
        data = io.BytesIO()
        picture.save(data, "PNG")
        cls.files = {"image": ("seven.png", data.getvalue(), "image/png")}

    def digit(self, **params):
        return self.client.post("/api/infer", data={"task": "digits", **params}, files=self.files)

    def palette(self):
        return self.client.post("/api/lab", data={"lab_id": "palette"}, files=self.files)

    def chat(self, **params):
        return self.client.post("/api/lab", data={"lab_id": "chat", "text": "你好", **params})

    def assert_busy(self, response):
        self.assertEqual(response.status_code, 429, response.text)
        self.assertEqual(response.json(), {"detail": "本机正在处理另一项任务，请稍后重试。"})

    @contextmanager
    def occupied(self, owner, name, request, result):
        entered, release = Event(), Event()

        def hold(*args):
            entered.set()
            if not release.wait(10):
                raise TimeoutError("worker not released")
            return result

        with patch.object(owner, name, hold), ThreadPoolExecutor(1) as pool:
            first = pool.submit(request)
            try:
                self.assertTrue(entered.wait(10), "worker never acquired the lock")
                yield
            finally:
                release.set()
            self.assertEqual(first.result().status_code, 200)

    def test_chat_blocks_images(self):
        with self.occupied(self.main, "chat", self.chat, {"answer": "测试回复"}):
            self.assert_busy(self.digit())
            self.assert_busy(self.palette())
            self.assertEqual(self.digit(threshold="1.1").status_code, 400)
            self.assertEqual(self.digit(task="chat").status_code, 400)
            invalid = self.client.post("/api/infer", data={"task": "digits"}, files={"image": b"bad"})
            self.assertEqual(invalid.status_code, 400)

        # The palette task needs no weights, so the retry can run end-to-end.
        palette = self.palette()
        self.assertEqual(palette.status_code, 200, palette.text[:300])
        self.assertEqual(palette.json()["colors"][0]["hex"], "#FFFFFF")

        # Stub just the network output. Decoding, preprocessing and ranking still run.
        with patch.object(self.main.engine, "run", return_value=[[[0] * 7 + [1, 0, 0]]]):
            retry = self.digit()
        self.assertEqual(retry.status_code, 200, retry.text[:300])
        self.assertEqual(retry.json()["predictions"][0]["label"], "7")

    @unittest.skipUnless((ROOT / "static/samples/digit.jpg").is_file() and
                         (ROOT / "checkpoints/digits.onnx").is_file(), "Requires portable digit assets")
    def test_portable_digit_after_chat(self):
        data = (ROOT / "static/samples/digit.jpg").read_bytes()
        self.files = {"image": ("digit.jpg", data, "image/jpeg")}
        with self.occupied(self.main, "chat", self.chat, {"answer": "测试回复"}):
            self.assert_busy(self.digit())
        retry = self.digit()
        self.assertEqual(retry.status_code, 200, retry.text[:300])
        self.assertEqual(retry.json()["predictions"][0]["label"], "7")

    def test_image_blocks_chat(self):
        with self.occupied(self.main.engine, "infer", self.digit, {"task": "digits"}):
            self.assert_busy(self.chat())
            self.assertEqual(self.chat(text=" ").status_code, 400)
            self.assertEqual(self.chat(history="bad").status_code, 400)

        with patch.object(self.main, "chat", return_value={"answer": "测试回复"}) as chat:
            self.assertEqual(self.chat().json(), {"answer": "测试回复"})
            chat.assert_called_once_with("你好", [])


if __name__ == "__main__":
    unittest.main(verbosity=2)

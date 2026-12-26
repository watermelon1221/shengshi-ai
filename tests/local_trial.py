"""Local Python trial with isolated data. Optionally require an actual GGUF reply."""
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class LocalTrial(unittest.TestCase):
    require_gguf = False

    @classmethod
    def setUpClass(cls):
        work = tempfile.TemporaryDirectory(prefix="smoke-")
        cls.addClassCleanup(work.cleanup)
        os.environ["ZHIJUE_DATA_DIR"] = work.name
        sys.path.insert(0, str(ROOT))
        from fastapi.testclient import TestClient
        from app.main import app
        from app.workshop import DATA_ROOT
        if Path(work.name).resolve() != DATA_ROOT or any(DATA_ROOT.joinpath("workshops").iterdir()):
            raise RuntimeError("Expected an empty isolated workshop directory.")
        cls.client = TestClient(app)
        cls.addClassCleanup(cls.client.close)

    def check_json(self, response):
        self.assertEqual(response.status_code, 200, response.text[:300])
        return response.json()

    def test_workshop(self):
        # Keep a single training recipe for the portable and local acceptance paths.
        sys.path.insert(0, str(ROOT / "tests"))
        self.addCleanup(sys.path.pop, 0)
        import smoke
        smoke.AppSmokeTest.test_workshop(self)

    def test_home_and_api(self):
        page = self.client.get("/")
        self.assertEqual(page.status_code, 200)
        refs = re.findall(r'''(?:href|src)=["'](/static/[^"'?]+)''', page.text)
        self.assertIn("/static/app.js", refs)
        for path in refs:
            if not path.startswith(("/static/samples/", "/static/vendor/", "/static/courses/")):
                self.assertTrue((ROOT / path[1:]).is_file(), path)
        info = self.check_json(self.client.get("/api/health"))
        self.assertEqual(info["status"], "ok")
        self.assertTrue(info["tasks"])

    def test_ocr(self):
        import cv2
        import numpy as np

        picture = np.full((140, 610, 3), 255, np.uint8)
        cv2.putText(picture, "SCHOOL 2026", (25, 102), cv2.FONT_HERSHEY_SIMPLEX,
                    2.4, (0, 0, 0), 5, cv2.LINE_AA)
        ok, image = cv2.imencode(".png", picture)
        self.assertTrue(ok)
        result = self.check_json(self.client.post("/api/lab", data={"lab_id": "ocr"},
            files={"image": ("school.png", image.tobytes(), "image/png")}))
        self.assertIn("2026", result["text"].replace(" ", ""))
        self.assertTrue(result["lines"])

    def test_gguf(self):
        status = self.check_json(self.client.get("/api/health"))["language_model"]
        if not status["available"] and not self.require_gguf:
            self.skipTest("Optional GGUF file absent: " + status["name"])
        self.assertTrue(status["available"], "Missing checkpoints/" + status["name"])
        result = self.check_json(self.client.post("/api/lab",
            data={"lab_id": "chat", "text": "请用一句中文欢迎新同学。"}))
        loaded = self.check_json(self.client.get("/api/health"))["language_model"]
        self.assertTrue(loaded["loaded"], loaded["error"])
        self.assertIs(result.get("fallback"), False, result)
        self.assertTrue(result["answer"].strip())


if __name__ == "__main__":
    if "--require-gguf" in sys.argv:
        sys.argv.remove("--require-gguf")
        LocalTrial.require_gguf = True
    unittest.main(verbosity=2)

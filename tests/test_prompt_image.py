"""API regression without downloads. Set ZHIJUE_IMAGE_MODEL to test real inference too."""
import asyncio
import base64
from contextlib import ExitStack
import hashlib
import io
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import prompt_image as image


class PromptImageTests(unittest.TestCase):
    url = '/api/image-lab/generate'
    payload = {'prompt': 'a red apple on a wooden table', 'seed': 42}

    def setUp(self):
        app = FastAPI()
        self.lock = asyncio.Lock()
        app.include_router(image.routes(self.lock))
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.client = stack.enter_context(TestClient(app))

    def test_bad_input(self):
        with patch.object(image, 'generate') as run:
            for extra in ({'prompt': ''}, {'prompt': 'x'*321}, {'seed': -1}, {'seed': True},
                          {'seed': 2**31}, {'seed': '1'}, {'path': 'other'}, {'model': 'other'}):
                response = self.client.post(self.url, json={**self.payload, **extra})
                self.assertEqual(response.status_code, 400, response.text)
            self.assertEqual(self.client.post(self.url, data={'seed': 7}).status_code, 415)
            self.assertEqual(self.client.post(self.url, json={'prompt': 'x'*9000}).status_code, 413)
            run.assert_not_called()

    def test_missing_model(self):
        with patch('os.environ', dict(os.environ, ZHIJUE_IMAGE_MODEL='')):
            status = self.client.get('/api/image-lab/status').json()
            self.assertFalse(status['configured'])
            result = self.client.post(self.url, json=self.payload)
            self.assertEqual(result.status_code, 503)
            self.assertNotIn('image', result.json())
            self.assertIn('ZHIJUE_IMAGE_MODEL', result.json()['detail'])
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / 'bk-sdm-tiny'
            with patch('os.environ', dict(os.environ, ZHIJUE_IMAGE_MODEL=str(folder))):
                status = self.client.get('/api/image-lab/status').json()
                self.assertIn('model_index.json', status['detail'])
                self.assertNotIn(tmp, status['detail'])

    def test_reject_changed_weights(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / 'bk-sdm-small'
            name = folder / next(iter(image.SHARED))
            name.parent.mkdir(parents=True)
            name.write_bytes(b'incomplete')
            with self.assertRaises(image.NotReady):
                image.verify_weights(folder)

    def test_failure_does_not_leak_or_lock(self):
        errors = [image.PromptProblem('请换一个场景。'), RuntimeError('private-path')]
        with patch.object(image, 'generate', side_effect=errors) as run:
            for code in (422, 503):
                result = self.client.post(self.url, json=self.payload)
                self.assertEqual(result.status_code, code)
                self.assertNotIn('private-path', result.text)
                self.assertNotIn('image', result.json())
                self.assertFalse(self.lock.locked())
            self.assertEqual(run.call_count, 2)

    def test_shared_lock(self):
        asyncio.run(self.lock.acquire())
        try:
            with patch.object(image, 'generate') as run:
                self.assertEqual(self.client.post(self.url, json=self.payload).status_code, 429)
                run.assert_not_called()
        finally:
            self.lock.release()

    @unittest.skipUnless(os.environ.get('ZHIJUE_IMAGE_MODEL'), 'requires configured local image weights')
    def test_local_model(self):
        hashes = []
        for prompt in (self.payload['prompt'], 'a blue teapot on a wooden table'):
            result = self.client.post(self.url, json={**self.payload, 'prompt':prompt})
            self.assertEqual(result.status_code, 200, result.text[:200])
            item = result.json()
            png = base64.b64decode(item['image'].split(',')[1], validate=True)
            self.assertEqual(item['sha256'], hashlib.sha256(png).hexdigest())
            with Image.open(io.BytesIO(png)) as picture:
                self.assertEqual(picture.size, (512, 512))
                self.assertEqual(picture.format, 'PNG')
                self.assertTrue(picture.getbbox())
            self.assertEqual(item['seed'], 42)
            self.assertEqual(item['prompt'], prompt)
            self.assertEqual(item['model'], 'nota-ai/' + image.local_model().name)
            self.assertGreater(item['seconds'], 0)
            hashes.append(item['sha256'])
        self.assertNotEqual(*hashes)


if __name__ == '__main__':
    unittest.main(verbosity=2)

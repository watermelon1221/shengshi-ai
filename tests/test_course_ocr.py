"""Run the course OCR client against the actual FastAPI route and RapidOCR."""
import io
import os
import sys
import tempfile
import unittest
from importlib.util import find_spec
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.course_ocr import read_image


def card(text):
    image = Image.new('RGB', (400, 140), 'white')
    ImageDraw.Draw(image).text((24, 20), text, font=ImageFont.load_default(size=72), fill='black')
    png = io.BytesIO()
    image.save(png, 'PNG')
    return png.getvalue()


class CourseOCRTest(unittest.TestCase):
    @unittest.skipUnless(find_spec('rapidocr_onnxruntime'), 'Requires RapidOCR')
    def test_switch_failure_and_retry(self):
        with tempfile.TemporaryDirectory() as tmp, patch('os.environ', dict(os.environ, ZHIJUE_DATA_DIR=tmp)):
            from app.main import app
            with TestClient(app) as client:
                first = read_image(client, card('A203'))
                self.assertEqual(first['text'], 'A203')
                self.assertIn('RapidOCR', first['source'])
                self.assertEqual(first['count'], len(first['lines']))
                with self.assertRaisesRegex(ValueError, 'HTTP 400'):
                    read_image(client, b'invalid image')
                self.assertEqual(read_image(client, card('B406'))['text'], 'B406')
                blank = read_image(client, card(''))
                self.assertEqual((blank['text'], blank['count'], blank['lines']), ('', 0, []))
                self.assertEqual(read_image(client, card('A203'))['text'], 'A203')


if __name__ == '__main__':
    unittest.main(verbosity=2)

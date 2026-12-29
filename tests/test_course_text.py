"""Course text routes with synthetic replies. No weights or live services required."""
import json
import os
import sys
import tempfile
import unittest
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Event, Thread
from unittest.mock import patch

from fastapi.testclient import TestClient

NOTICE = '/api/courses/notice/extract'
POEM = '/api/courses/lesson-ten/generate'
BRIEF = {'theme': '雨后校园', 'scene': '榕树滴水，同学收起蓝伞', 'mood': '清新', 'audience': '同学'}
VERSE = '校园春雨后，\n树下听新声。\n蓝伞轻轻合，\n风吹一叶青。'


class LocalStub(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.server.calls.append((self.path, data))
        if self.server.block:
            self.server.release.wait(5)
            return
        self.send_response(self.server.status)
        self.end_headers()
        self.wfile.write(json.dumps(self.server.reply).encode())


class CourseTextTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        stack = ExitStack()
        cls.addClassCleanup(stack.close)
        work = stack.enter_context(tempfile.TemporaryDirectory())
        stack.enter_context(patch('os.environ', dict(os.environ, ZHIJUE_DATA_DIR=work)))
        sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
        from app import main
        cls.client = stack.enter_context(TestClient(main.app))
        cls.server = stack.enter_context(ThreadingHTTPServer(('127.0.0.1', 0), LocalStub))
        thread = Thread(target=cls.server.serve_forever, daemon=True)
        thread.start()
        stack.callback(cls.server.shutdown)

    def setUp(self):
        env = patch('os.environ', dict(os.environ, ZHIJUE_NOTICE_PORT='', ZHIJUE_NOTICE_MODEL='',
                                      ZHIJUE_POEM_PORT='', ZHIJUE_POEM_MODEL=''))
        env.start()
        self.addCleanup(env.stop)
        self.server.calls = []
        self.server.status = 200
        self.server.block = False
        self.server.release = Event()
        self.addCleanup(self.server.release.set)
        self.server.reply = {'model': 'reported-model', 'choices': [
            {'finish_reason': 'stop', 'message': {'content': '{"time":"15:00","location":null}'}}]}

    def enable(self, task):
        os.environ[f'ZHIJUE_{task}_MODEL'] = 'requested-alias'
        os.environ[f'ZHIJUE_{task}_PORT'] = str(self.server.server_port)

    def post(self, url, status=200, **payload):
        response = self.client.post(url, json=payload)
        self.assertEqual(response.status_code, status, response.text[:300])
        return response.json()

    def test_defaults_use_gguf_and_check_format(self):
        with patch('app.llm.generate', side_effect=[VERSE, '{"time":"15:00","location":"A203"}', None]) as gguf:
            poem = self.post(POEM, mode='simple', brief=BRIEF)
            self.assertIn('verse', gguf.call_args.kwargs['grammar'])
            self.assertTrue(poem['format']['passed'])
            self.assertEqual(poem['raw'], VERSE)
            notice = self.post(NOTICE, text='由14:00延至15:00，改到A203，请勿前往A302')
            self.assertEqual((notice['time'], notice['location'], notice['missing']), ('15:00', 'A203', []))
            self.assertEqual(gguf.call_args.kwargs['history'], [])
            self.assertEqual(notice['model'], poem['model'])
            self.assertNotIn('raw', self.post(NOTICE, 503, text='下午三点'))

    def test_portable_model(self):
        from app import llm
        if not llm.model_available():
            self.skipTest('Requires the portable GGUF')
        poem = self.post(POEM, mode='simple', brief=BRIEF)
        self.assertEqual(poem['model'], llm.MODEL_LABEL)
        self.assertTrue(poem['format']['passed'], poem['raw'])
        notice = self.post(NOTICE, text='活动时间：15:00，地点：A203。')
        self.assertEqual((notice['time'], notice['location']), ('15:00', 'A203'), notice['raw'])

    def test_notice_only_and_no_history(self):
        self.enable('NOTICE')
        with patch('app.llm.generate', return_value=VERSE) as gguf:
            self.post(NOTICE, text='15:00 A203')
            result = self.post(NOTICE, text='15:00 ████')
            self.assertEqual(result['model'], 'reported-model')
            self.assertIsNone(result['location'])
            self.assertEqual(result['missing'], ['location'])
            poem = self.post(POEM, mode='detailed', brief=BRIEF)
            self.assertEqual(poem['source'], '便携版 GGUF')
            gguf.assert_called_once()
        self.assertEqual(len(self.server.calls), 2)
        path, body = self.server.calls[-1]
        self.assertEqual(path, '/v1/chat/completions')
        self.assertEqual(body['model'], 'requested-alias')
        self.assertNotIn('A203', str(body['messages']))

    def test_poem_only_keeps_actual_model_and_failed_format(self):
        self.enable('POEM')
        self.server.reply['choices'][0]['message']['content'] = '  只有一句。  '
        with patch('app.llm.generate', return_value='自由回答') as gguf:
            poem = self.post(POEM, mode='simple', brief=BRIEF)
            self.assertEqual(poem['model'], 'reported-model')
            self.assertEqual(poem['raw'], '  只有一句。  ')
            self.assertFalse(poem['format']['passed'])
            self.assertNotIn(BRIEF['scene'], poem['prompt'])
            notice = self.post(NOTICE, text='15:00 A203')
            self.assertEqual(notice['raw'], '自由回答')
            self.assertEqual(notice['missing'], ['time', 'location'])
            self.assertNotIn('score', notice)
            gguf.assert_called_once()

    def test_timeout_does_not_fall_back(self):
        self.enable('NOTICE')
        self.server.block = True
        with patch('app.llm.SERVICE_TIMEOUT', 0.2), patch('app.llm.generate') as gguf:
            result = self.post(NOTICE, 503, text='15:00')
            self.assertIn('超时', result['detail'])
            self.assertNotIn('raw', result)
            gguf.assert_not_called()

    def test_busy_service_allows_same_request_to_be_retried(self):
        cases = [
            ('NOTICE', NOTICE, {'text': '15:00 A203'}, '{"time":"15:00","location":"A203"}'),
            ('POEM', POEM, {'mode': 'detailed', 'brief': BRIEF}, VERSE),
        ]
        for task, url, payload, reply in cases:
            with self.subTest(task=task), patch('app.llm.generate') as gguf:
                self.enable(task)
                self.server.calls.clear()
                self.server.status = 429
                self.assertEqual(self.post(url, 429, **payload), {'detail': '本机正在处理另一项任务，请稍后重试。'})
                self.assertEqual(len(self.server.calls), 1)

                self.server.status = 200
                self.server.reply['choices'][0]['message']['content'] = reply
                result = self.post(url, **payload)
                self.assertEqual(result['model'], 'reported-model')
                self.assertEqual(result['raw'], reply)
                self.assertEqual(len(self.server.calls), 2)
                self.assertEqual(self.server.calls[0], self.server.calls[1])
                gguf.assert_not_called()

    def test_service_failures(self):
        self.enable('POEM')
        self.server.status = 307
        self.post(POEM, 503, mode='simple', brief=BRIEF)
        self.server.status = 200
        self.server.reply['choices'][0]['finish_reason'] = 'length'
        self.post(POEM, 503, mode='simple', brief=BRIEF)
        self.server.reply = {}
        self.post(POEM, 503, mode='simple', brief=BRIEF)

    def test_validate_before_generation(self):
        self.enable('NOTICE')
        self.post(NOTICE, 400, text=' ')
        self.post(NOTICE, 400, text='a' * 1001)
        self.post(NOTICE, 413, text='a' * 13000)
        self.post(NOTICE, 400, text='15:00', model='not-allowed')
        self.post(POEM, 400, mode='simple', brief=BRIEF, port=1234)
        os.environ['ZHIJUE_NOTICE_PORT'] = ''
        self.post(NOTICE, 503, text='15:00')
        self.assertEqual(self.server.calls, [])


if __name__ == '__main__':
    unittest.main(verbosity=2)

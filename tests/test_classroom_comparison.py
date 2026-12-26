"""Verify the published runs and exercise transports with synthetic responses."""
import ast
import json
import sys
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from threading import Thread
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import compare_classroom_text as comparison


class ComparisonTest(unittest.TestCase):
    def test_matches_classroom_chat(self):
        # Check the literals without importing OpenCV, NumPy or Pillow.
        source = ast.parse((ROOT / "app/labs.py").read_text(encoding="utf-8"))
        chat = next(node for node in source.body if isinstance(node, ast.FunctionDef) and node.name == "chat")
        call = next(node for node in ast.walk(chat) if isinstance(node, ast.Call)
                    and isinstance(node.func, ast.Name) and node.func.id == "generate")
        options = {k.arg: ast.literal_eval(k.value) for k in call.keywords if k.arg != "history"}
        self.assertEqual(options, {"system": comparison.SYSTEM, **comparison.GENERATION})

    def test_archived_rows_are_not_new_inference(self):
        with patch.object(comparison, "gguf_reply") as gguf, patch.object(comparison, "service_reply") as service:
            report = comparison.compare("history")
            gguf.assert_not_called()
            service.assert_not_called()
        source = {row["case"]: row for row in json.loads(comparison.EVIDENCE.read_text(encoding="utf-8"))}
        self.assertEqual(len(report["rows"]), 6)
        self.assertEqual(report["source"], "docs/evidence/http.json")
        self.assertNotIn("environment", report)
        for row in report["rows"]:
            for key in ("input", "sec", "response"):
                self.assertEqual(row[key], source[row["case"]][key])

    def test_published_runs_use_identical_public_questions(self):
        evidence = ROOT / "docs/evidence/classroom-text.json"
        runs = json.loads(evidence.read_text(encoding="utf-8"))["runs"]
        history = comparison.compare("history")["rows"]
        self.assertEqual([run["backend"] for run in runs], ["gguf", "service"])
        for run in runs:
            self.assertEqual(len(run["rows"]), len(history))
            for row, original in zip(run["rows"], history):
                for key in ("case", "input", "expected"):
                    self.assertEqual(row[key], original[key])
                self.assertTrue(row["response"]["answer"].strip())
                self.assertTrue(row["response"]["model"].strip())
                self.assertIsInstance(row["review"]["correct"], bool)
                self.assertIsInstance(row["review"]["follows_instructions"], bool)
                self.assertTrue(row["review"]["note"])
                self.assertGreaterEqual(row["sec"], 0)

    def test_direct_gguf_has_no_canned_fallback(self):
        with patch.object(comparison.llm, "generate", side_effect=["合成回答", None]) as generate:
            row = comparison.compare("gguf", "notice")["rows"][0]
            generate.assert_called_once_with(row["input"], system=comparison.SYSTEM,
                                             history=[], **comparison.GENERATION)
            self.assertEqual(row["response"]["answer"], "合成回答")
            with self.assertRaisesRegex(RuntimeError, "no answer"):
                comparison.compare("gguf", "math")

    def test_loopback_protocol_and_review(self):
        requests = []

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                requests.append((self.path, request))
                if request["model"] == "redirect":
                    self.send_response(302)
                    self.send_header("Location", "/not-allowed")
                    self.end_headers()
                    return
                response = {"model": "synthetic" if request["model"] != "invalid" else "",
                            "choices": [{"finish_reason": "length",
                                         "message": {"content": " 6.6 是错误答案\n"}}]}
                self.send_response(200)
                self.end_headers()
                self.wfile.write(json.dumps(response).encode())

            def log_message(self, *args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        self.addCleanup(server.server_close)
        worker = Thread(target=server.serve_forever, args=(0.01,), daemon=True)
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(server.shutdown)
        port = server.server_port
        rows = comparison.compare("service", model="requested", port=port)["rows"]
        self.assertEqual(len(requests), 6)
        self.assertEqual(len({row["input"] for row in rows[2:]}), 1)
        for (path, body), row in zip(requests, rows):
            self.assertEqual(path, "/v1/chat/completions")
            self.assertEqual(body["model"], "requested")
            self.assertEqual(body["messages"], [{"role": "system", "content": comparison.SYSTEM},
                                                {"role": "user", "content": row["input"]}])
            self.assertEqual(body["temperature"], 0.7)
            self.assertEqual(body["max_tokens"], 180)
            self.assertEqual(body["top_p"], 0.9)
            self.assertEqual(body["reasoning_effort"], "none")
            self.assertEqual(row["response"]["model"], "synthetic")
            self.assertEqual(row["response"]["answer"], " 6.6 是错误答案\n")
            self.assertEqual(row["response"]["finish_reason"], "length")
            self.assertGreaterEqual(row["sec"], 0)
            self.assertIsNone(row["review"]["correct"])
        with self.assertRaises(ValueError):
            comparison.service_reply("test", "invalid", port)
        with self.assertRaisesRegex(RuntimeError, "302"):
            comparison.service_reply("test", "redirect", port)
        self.assertEqual(len(requests), 8)


if __name__ == "__main__":
    unittest.main()

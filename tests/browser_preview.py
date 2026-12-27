"""Run the model-free classroom browser tests with Chrome and Playwright."""
import os
import subprocess
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.preview import Preview


class QuietPreview(Preview):
    def log_message(self, *args):
        # The static preview intentionally returns 503 for API calls.
        pass


def main():
    suites = [
        ("studio_catalog.cjs", "--images"),
        ("studio_math.cjs",),
        ("studio_data.cjs",),
        ("studio_media.cjs", "--preview"),
        ("prompt_lab.cjs", "--courses"),
        ("course_text.cjs",),
    ]
    env = os.environ.copy()
    modules = str(ROOT / ".local" / "node_modules")
    env["NODE_PATH"] = os.pathsep.join(filter(None, [modules, env.get("NODE_PATH")]))
    with ThreadingHTTPServer(("127.0.0.1", 0), QuietPreview) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for script, *args in suites:
                print(f"Running {script}", flush=True)
                subprocess.run(["node", f"tests/{script}", str(server.server_port), *args],
                               cwd=ROOT, env=env, check=True, timeout=150)
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()

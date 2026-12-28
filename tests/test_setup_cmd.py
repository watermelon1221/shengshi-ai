"""Exercise the real Windows entry point without importing a portable package."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


@unittest.skipUnless(sys.platform == "win32", "Windows setup launcher")
class SetupCommand(unittest.TestCase):
    def test_bootstrap_status(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory(prefix="setup check ") as folder:
            work = Path(folder) / "working copy"
            scripts = work / "scripts"
            scripts.mkdir(parents=True)
            shutil.copy(root / "setup.cmd", work)
            bootstrap = scripts / "bootstrap.py"
            shutil.copy(root / "scripts/bootstrap.py", bootstrap)
            env = dict(os.environ, PYTHONHOME=sys.base_prefix)
            env["PATH"] = sys.base_prefix + os.pathsep + env["PATH"]

            def run(path):
                return subprocess.run(["cmd.exe", "/d", "/c", "setup.cmd", str(path)],
                                      cwd=work, env=env, capture_output=True, timeout=15)

            package = Path(folder) / "bad package.zip"
            for missing in (True, False):
                if not missing:
                    package.write_bytes(b"not a ZIP")
                result = run(package)
                self.assertEqual(result.returncode, 1, result)
                self.assertIn(b"Cannot import", result.stderr)
                self.assertFalse((work / ".local/resources.ok").exists())

            # Use the system interpreter to stand in for each bundled runtime.
            source = Path(folder) / "portable folder"
            source.mkdir()
            (source / "manifest.json").write_text("{}")
            for runtime in (None, work, source):
                if runtime:
                    (runtime / "runtime").mkdir()
                    shutil.copy(Path(sys.base_prefix) / "python.exe", runtime / "runtime")
                for path in (source, package):
                    for code in (0, 7):
                        with self.subTest(runtime=runtime, path=path, code=code):
                            bootstrap.write_text(f"import sys\nassert sys.argv[1] == {str(path)!r}\nsys.exit({code})\n",
                                                 encoding="utf-8")
                            result = run(path)
                            self.assertEqual(result.returncode, code, result)


if __name__ == "__main__":
    unittest.main()

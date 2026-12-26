"""Offline checks with temporary Git history and synthetic, non-runnable resources."""
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import bootstrap
import install_trial
import package_trial


def put(root, name, data):
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


class TrialTest(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory(prefix="省实 试运行 ")
        self.addCleanup(work.cleanup)
        self.home = Path(work.name).resolve()
        self.repo = self.home / "开发 副本"
        self.repo.mkdir()
        self.git("init", "-q")
        for name in install_trial.TRIAL_FILES | {"scripts/package_trial.py"}:
            put(self.repo, name, (ROOT / name).read_bytes())
        for name in ("app/main.py", "static/index.html", "static/app.js",
                     "static/lessons/L01.json", "static/lessons/L24.js"):
            put(self.repo, name, b"committed")
        # Even if accidentally committed, these must not enter the ZIP.
        for name in (".env", ".local/data", "data/test.db", "app/private.key",
                     "static/config.local.js", "static/lessons/settings.json",
                     "static/samples/photo.jpg", "static/vendor/tool.js",
                     "checkpoints/local.gguf", "static/local.gguf", "checkpoints/model.safetensors",
                     "docs/local-config.md", "requirements-private.txt", "知觉AI业务数据/project.json"):
            put(self.repo, name, b"excluded")
        self.git("add", "-f", ".")
        self.git("-c", "user.name=Trial Test", "-c", "user.email=test@example.invalid",
                 "-c", "commit.gpgSign=false", "commit", "-qm", "fixture", "--no-verify")
        self.output = self.home / "源码 补丁.zip"
        package_trial.build(self.repo, self.output)

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.repo, text=True).strip()

    def test_reproducible_committed_source_only(self):
        put(self.repo, "static/app.js", b"staged edit")
        self.git("add", "static/app.js")
        put(self.repo, "app/main.py", b"uncommitted edit")
        put(self.repo, "static/extra.js", b"untracked")
        second = self.home / "第二次.zip"
        package_trial.build(self.repo, second)
        self.assertEqual(self.output.read_bytes(), second.read_bytes())
        with self.assertRaises(FileExistsError):
            package_trial.build(self.repo, second)
        with zipfile.ZipFile(second) as bundle:
            metadata = json.loads(bundle.read(install_trial.TRIAL_MANIFEST))
            self.assertEqual(metadata["commit"], self.git("rev-parse", "HEAD"))
            resources = metadata["external_resources"]
            self.assertEqual(resources["version"], "v1.86.43")
            self.assertEqual(resources["manifest_sha256"], bootstrap.PIN)
            self.assertEqual(resources["groups"], list(bootstrap.GROUPS))
            self.assertIn("scripts/preview.py", bundle.namelist())
            local = metadata["local_python"]
            for key in ("guide", "requirements", "check"):
                self.assertIn(local[key], bundle.namelist())
            self.assertNotIn(local["optional_gguf"], bundle.namelist())
            self.assertFalse(install_trial.OPTIONAL_FILES.intersection(bundle.namelist()))
            expected = install_trial.TRIAL_FILES | {"app/main.py", "static/index.html",
                        "static/app.js", "static/lessons/L01.json", "static/lessons/L24.js"}
            self.assertEqual(set(metadata["files"]), expected)
            self.assertEqual(set(bundle.namelist()), expected | {install_trial.TRIAL_MANIFEST})
            for name, checksum in metadata["files"].items():
                data = bundle.read(name)
                self.assertEqual(hashlib.sha256(data).hexdigest(), checksum)
                if name.endswith(".cmd"):
                    self.assertIn(b"\r\n", data)
            self.assertEqual(bundle.read("app/main.py"), b"committed")
            self.assertEqual(bundle.read("static/app.js"), b"committed")

    def test_optional_studio_and_image_guide(self):
        extras = {"static/studio.html", "static/studio-data.js", "static/studio-data.css",
                  "requirements-images.txt", "docs/image-lab.md",
                  "scripts/compare_prompt_images.py"}
        for name in extras:
            put(self.repo, name, b"additional tracked source")
        # Non-ASCII member names can interrupt extraction with macOS Info-ZIP.
        put(self.repo, "docs/动手实验课表.md", b"see full checkout")
        self.git("add", *sorted(extras), "docs/动手实验课表.md")
        self.git("-c", "user.name=Trial Test", "-c", "user.email=test@example.invalid",
                 "-c", "commit.gpgSign=false", "commit", "-qm", "extras", "--no-verify")
        put(self.repo, "requirements-images.txt", b"local environment")
        output = self.home / "支持图像实验.zip"
        package_trial.build(self.repo, output)
        with zipfile.ZipFile(output) as bundle:
            files = json.loads(bundle.read(install_trial.TRIAL_MANIFEST))["files"]
            install_trial.check_trial_files(files)
            self.assertTrue(extras.issubset(files))
            self.assertTrue(all(name.isascii() for name in bundle.namelist()))
            for name in extras:
                self.assertEqual(bundle.read(name), b"additional tracked source")

    def prepare_trial(self):
        self.kit = self.home / "试运行 补丁"
        with zipfile.ZipFile(self.output) as bundle:
            bundle.extractall(self.kit)
        self.enter_patch("ROOT", self.kit, install_trial)
        self.original = self.home / "原包 不修改"
        self.resources = {"runtime/python.exe", "static/samples/digit.jpg",
                          "static/courses/lesson-01/test.png", "assets/example.xml",
                          "static/vendor/example.js", "checkpoints/example.onnx"}
        manifest = {}
        for name in self.resources | {"app/main.py", ".local/test", "data/example.db"}:
            data = ("synthetic " + name).encode()
            put(self.original, name, data)
            manifest[name] = hashlib.sha256(data).hexdigest()
        raw = json.dumps({"files": manifest}).encode()
        put(self.original, "manifest.json", raw)
        self.target = self.home / "课堂 试用"
        # The real pin must reject this synthetic fixture before testing copy logic.
        with self.assertRaisesRegex(SystemExit, "manifest"):
            install_trial.install_trial(self.original, self.target)
        self.assertFalse(self.target.exists())
        # The child runs the verified copy in staging, not this process's module.
        # Pin only our temporary copy to the synthetic, non-runnable fixture.
        fixture_pin = hashlib.sha256(raw).hexdigest()
        name = "scripts/bootstrap.py"
        script = (self.kit / name).read_bytes().replace(bootstrap.PIN.encode(), fixture_pin.encode())
        put(self.kit, name, script)
        metadata = json.loads((self.kit / install_trial.TRIAL_MANIFEST).read_bytes())
        metadata["files"][name] = hashlib.sha256(script).hexdigest()
        put(self.kit, install_trial.TRIAL_MANIFEST, json.dumps(metadata).encode())
        self.enter_patch("PIN", fixture_pin)

    def enter_patch(self, name, value, module=bootstrap):
        override = patch.object(module, name, value)
        override.start()
        self.addCleanup(override.stop)

    def original_zip(self, skip=None):
        path = self.home / "外部 资源.zip"
        with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
            for name, data in self.read_files(self.original).items():
                if name != skip:
                    bundle.writestr("知觉AI便携版/" + name, data)
        return path

    def test_two_clean_installations(self):
        self.prepare_trial()
        put(self.kit, "app/extra.py", b"unlisted")
        put(self.original, "checkpoints/personal.onnx", b"unlisted")
        original = self.read_files(self.original)
        self.target.mkdir()
        second = self.home / "空 目录二"
        for source, target in ((self.original, self.target), (self.original_zip(), second)):
            with patch.object(sys, "argv", ["install_trial.py", str(source), str(target)]):
                install_trial.main()
        self.assertEqual(self.read_files(self.original), original)
        installed = self.read_files(self.target)
        self.assertEqual(installed, self.read_files(second))
        with zipfile.ZipFile(self.output) as bundle:
            expected = set(bundle.namelist()) | self.resources | {".local/resources.ok"}
        if hasattr(bootstrap, "PIN_MODELS"):
            expected.add(".local/models.ok")
        self.assertEqual(set(installed), expected)
        self.assertEqual(installed["app/main.py"], b"committed")
        self.assertEqual(installed[".local/resources.ok"].decode().strip(), bootstrap.PIN)
        for path in (self.target, self.original, self.original / "nested", self.kit / "nested"):
            with self.assertRaises(SystemExit):
                install_trial.install_trial(self.original, path)
        self.assertEqual(self.read_files(self.target), installed)

    @staticmethod
    def read_files(folder):
        return {p.relative_to(folder).as_posix(): p.read_bytes()
                for p in folder.rglob("*") if p.is_file()}

    def test_original_checkout_import_keeps_local_edits(self):
        self.prepare_trial()
        arguments = ["bootstrap.py", str(self.original)]
        with patch.object(sys, "argv", arguments):
            with self.assertRaisesRegex(SystemExit, "EMPTY_TRIAL_DIRECTORY"):
                install_trial.main()
            self.enter_patch("ROOT", self.repo)
            bootstrap.main()
            bootstrap.main()
            resource = self.repo / "static/samples/digit.jpg"
            resource.write_bytes(b"edited")
            with self.assertRaisesRegex(SystemExit, "Local file differs"):
                bootstrap.main()
            self.assertEqual(resource.read_bytes(), b"edited")
            self.assertFalse((self.repo / ".local/resources.ok").exists())

    def test_incomplete_zip_identifies_missing_resource(self):
        self.prepare_trial()
        incomplete = self.original_zip(skip="static/samples/digit.jpg")
        with self.assertRaisesRegex(SystemExit, "static/samples/digit.jpg"):
            install_trial.install_trial(incomplete, self.target)
        self.assertFalse(self.target.exists())

    def test_broken_resource_or_patch_never_publishes(self):
        self.prepare_trial()
        self.target.mkdir()
        for file in (self.original / "runtime/python.exe", self.kit / "static/index.html"):
            original = file.read_bytes()
            file.write_bytes(b"broken")
            with self.assertRaisesRegex(SystemExit, "Invalid resource"):
                install_trial.install_trial(self.original, self.target)
            self.assertFalse(any(self.target.iterdir()))
            file.write_bytes(original)
        bad = json.loads((self.kit / install_trial.TRIAL_MANIFEST).read_bytes())
        bad["files"]["../outside.py"] = "invalid"
        put(self.kit, install_trial.TRIAL_MANIFEST, json.dumps(bad).encode())
        with self.assertRaisesRegex(SystemExit, "Unexpected trial path"):
            install_trial.install_trial(self.original, self.target)
        self.assertFalse(any(self.target.iterdir()))


if __name__ == "__main__":
    unittest.main()

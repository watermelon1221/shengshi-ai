"""Install a source-only trial and its external resources into an empty directory."""
import json
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bootstrap import ROOT, restore

TRIAL_MANIFEST = "trial-manifest.json"
TRIAL_FILES = {"trial.cmd", "scripts/install_trial.py", "dev.cmd", "setup.cmd", "launch.py", "scripts/bootstrap.py",
               "scripts/preview.py", "tests/smoke.py", "THIRD_PARTY.md",
               "requirements-local.txt", "docs/local-install.md", "tests/local_trial.py"}
# Keep member paths ASCII. macOS Info-ZIP 6 can misdecode UTF-8 filenames.
OPTIONAL_FILES = {"requirements-images.txt", "docs/image-lab.md",
                  "scripts/compare_prompt_images.py"}


def trial_path(name):
    # Permit only website source. Do not wildcard whole directories or configs.
    return name in TRIAL_FILES or name in OPTIONAL_FILES or bool(re.fullmatch(
        r"app/[A-Za-z_][A-Za-z0-9_]*\.py|static/favicon\.svg|"
        r"static/[A-Za-z0-9_-]+\.(?:js|css|html)|"
        r"static/lessons/(?:[A-Za-z0-9_-]+\.(?:js|css)|L[0-9]+\.json)", name))


def check_trial_files(files):
    if not isinstance(files, dict):
        raise SystemExit("Invalid trial file list.")
    required = TRIAL_FILES | {"app/main.py", "static/index.html", "static/app.js"}
    missing = required.difference(files)
    if missing:
        raise SystemExit("Missing trial files: " + ", ".join(sorted(missing)))
    if len({name.casefold() for name in files}) != len(files):
        raise SystemExit("Trial filenames collide on Windows.")
    for name in files:
        if not trial_path(name):
            raise SystemExit("Unexpected trial path: " + name)


def overlaps(a, b):
    return a.is_relative_to(b) or b.is_relative_to(a)


def install_trial(source, target):
    if target.is_symlink():
        raise SystemExit("Choose a trial directory without symbolic links.")
    target = target.resolve()
    if overlaps(target, ROOT) or overlaps(target, source):
        raise SystemExit("Keep the original, source patch and trial directories separate.")
    if target.exists() and (not target.is_dir() or any(target.iterdir())):
        raise SystemExit("Trial destination must be a new or empty directory.")

    patch = (ROOT / TRIAL_MANIFEST).read_bytes()
    files = json.loads(patch)["files"]
    check_trial_files(files)
    target.parent.mkdir(parents=True, exist_ok=True)
    # Publish only after all hashes match. Failed attempts leave no partial install.
    with TemporaryDirectory(dir=target.parent) as scratch:
        stage = Path(scratch) / "trial"
        for name, checksum in files.items():
            src = ROOT / name
            if not src.resolve().is_relative_to(ROOT) or src.is_symlink():
                raise SystemExit("Invalid source path: " + name)
            restore(lambda: src.open("rb"), stage / name, checksum)
        (stage / TRIAL_MANIFEST).write_bytes(patch)
        # Use the verified installer bundled in the source patch, in a child
        # process whose project root is the staging directory. Both the full
        # and split-resource installers own their own manifest checks.
        command = [sys.executable, "-I", "-X", "utf8", "-B",
                   str(stage / "scripts/bootstrap.py"), str(source)]
        process = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                 encoding="utf-8", errors="replace")
        if process.returncode:
            raise SystemExit(process.stdout.strip() or "Resource import failed.")
        if not (stage / ".local/resources.ok").is_file():
            raise SystemExit("Missing base resources. Supply a full or no-models package.")
        if target.exists():
            target.rmdir()  # Fails safely if another process added a file.
        stage.rename(target)


def main():
    if len(sys.argv) != 3:
        raise SystemExit("Usage: trial.cmd ORIGINAL EMPTY_TRIAL_DIRECTORY")
    source = Path(sys.argv[1]).resolve()
    if overlaps(source, ROOT):
        raise SystemExit("Use separate directories for the original and source patch.")
    install_trial(source, Path(sys.argv[2]))
    print("OK: Run dev.cmd in the installed directory.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError) as exc:
        raise SystemExit(f"Cannot install the trial source: {exc}") from exc

"""Create a deterministic source-only trial ZIP from the current commit."""
import argparse
import hashlib
import io
import json
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path

# Windows embeddable Python does not put the script directory on sys.path.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bootstrap
import install_trial


def committed_files(root, commit):
    # Require a commit with this packaging flow. The build script itself is not shipped.
    # Read blobs from the commit, never the working directory or staging area.
    optional = subprocess.check_output(
        ["git", "ls-tree", "-r", "-z", "--name-only", commit, "--",
         *sorted(install_trial.OPTIONAL_FILES)], cwd=root).decode("utf-8").split("\0")
    archive = subprocess.check_output(
        ["git", "archive", "--format=tar", commit, "--", "app", "static",
         "scripts/package_trial.py", *sorted(install_trial.TRIAL_FILES),
         *sorted(install_trial.OPTIONAL_FILES.intersection(optional))], cwd=root)
    files = {}
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as source:
        for item in source:
            if not install_trial.trial_path(item.name):
                continue
            if not item.isfile():
                raise SystemExit("Not a regular source file: " + item.name)
            data = source.extractfile(item).read()
            if item.name.endswith(".cmd"):
                data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
            files[item.name] = data
    install_trial.check_trial_files(files)
    return files


def build(root, output):
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    files = committed_files(root, commit)
    manifest = {
        "commit": commit,
        "external_resources": {
            "package": "shengshi-ai-portable-v1.86.43-windows-x64.zip",
            "version": "v1.86.43",
            "source": "https://github.com/xnftrone/shengshi-ai/releases/tag/portable-v1.86.43",
            "manifest_sha256": bootstrap.PIN,
            "groups": bootstrap.GROUPS,
        },
        "local_python": {
            "guide": "docs/local-install.md",
            "requirements": "requirements-local.txt",
            "check": "tests/local_trial.py",
            "optional_gguf": "checkpoints/qwen2.5-1.5b-instruct-q4_k_m.gguf",
        },
        "files": {name: hashlib.sha256(data).hexdigest() for name, data in files.items()},
    }
    files[install_trial.TRIAL_MANIFEST] = json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2).encode()
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as bundle:
        for name in sorted(files):
            entry = zipfile.ZipInfo(name)  # Fixed timestamp, no local paths or permissions.
            entry.create_system = 0
            bundle.writestr(entry, files[name], compress_type=zipfile.ZIP_DEFLATED)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("xb") as stream:
        stream.write(buffer.getbuffer())
    print(f"Commit: {commit}\nZIP SHA-256: {hashlib.sha256(buffer.getbuffer()).hexdigest()}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New .zip file to create")
    args = parser.parse_args()
    try:
        build(bootstrap.ROOT, args.output)
    except FileExistsError:
        parser.error("Output already exists. Choose a new ZIP name.")
    except (OSError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))

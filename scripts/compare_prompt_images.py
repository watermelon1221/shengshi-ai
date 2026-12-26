"""Reproduce the classroom prompts with the configured local model, without a web server."""
import argparse
import base64
from importlib.metadata import version
import json
import os
from pathlib import Path
import platform
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import prompt_image

CASES = [
    ('apple', 'a photo of a single red apple on a wooden table, soft daylight, close up', 42),
    ('teapot', 'a photo of a single blue teapot on a wooden table, soft daylight, close up', 42),
    ('apple-seed', 'a photo of a single red apple on a wooden table, soft daylight, close up', 43),
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='Local bk-sdm-tiny or bk-sdm-small folder')
    parser.add_argument('--output', type=Path, help='New output folder for images and records')
    args = parser.parse_args()
    os.environ['ZHIJUE_IMAGE_MODEL'] = str(args.directory.expanduser().resolve())
    try:
        folder = prompt_image.local_model()
    except prompt_image.NotReady as exc:
        parser.error(str(exc))
    output = args.output or ROOT / '.local' / ('images-' + folder.name)
    if output.exists():
        parser.error('Choose a new output directory to avoid overwriting previous samples.')
    output.mkdir(parents=True)
    print('Local weights:', folder.name, ' · writing to', output, flush=True)
    report = {
        'platform': platform.system(), 'machine': platform.machine(), 'python': platform.python_version(),
        'packages': {pkg: version(pkg) for pkg in ('torch', 'transformers', 'diffusers', 'safetensors', 'Pillow')},
        'images': [],
    }
    for name, prompt, seed in CASES:
        info = prompt_image.generate(*prompt_image.validate({'prompt': prompt, 'seed': seed}))
        data = info.pop('image').split(',', 1)[1]
        filename = name + '.png'
        (output / filename).write_bytes(base64.b64decode(data, validate=True))
        report['images'].append({'file': filename, **info})
        print(name, info['model'], info['device'], info['seconds'], 's', info['sha256'], flush=True)
    (output / 'records.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()

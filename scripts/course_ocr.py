"""Read image files through the course site's existing local OCR endpoint."""
import argparse
import json
from pathlib import Path

import httpx


def read_image(client, image):
    response = client.post('/api/lab', data={'lab_id': 'ocr'}, files={'image': ('sample', image)})
    if response.status_code != 200:
        try:
            detail = response.json().get('detail', '识别失败')
        except ValueError:
            detail = '请检查本机网站地址。'
        raise ValueError(f'HTTP {response.status_code} · {detail}')
    return {**response.json(), 'source': '本机 RapidOCR · /api/lab'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', nargs='+', type=Path)
    parser.add_argument('--port', type=int, default=8001)
    args = parser.parse_args()
    url = f'http://127.0.0.1:{args.port}'
    print(f'图片仅发到本机 {url}/api/lab，使用 RapidOCR。', flush=True)
    failed = False
    with httpx.Client(base_url=url, trust_env=False, timeout=120) as client:
        for path in args.images:
            try:
                with path.open('rb') as image:
                    result = read_image(client, image)
                print(path.name, json.dumps(result, ensure_ascii=False))
            except (httpx.HTTPError, OSError, ValueError) as exc:
                failed = True
                print(path.name, exc, '请检查服务或换图后再试。')
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())

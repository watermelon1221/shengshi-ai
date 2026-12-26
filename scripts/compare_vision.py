"""Compare local readers on the same four generated classroom notices."""
import argparse
import base64
import io
import json
import time
from pathlib import Path

import httpx
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from course_ocr import read_image

PROMPT = ('逐行抄录图中可见文字，遮挡或无法辨认之处写[不清]，不要补全。'
          '另起一行写出最终活动时间和新地点，无法确定写未知。只输出抄录和这一行。')
SAMPLES = Path(__file__).resolve().parents[1] / '.local' / 'vision-samples'


def notices(font_name):
    try:
        font = ImageFont.truetype(font_name, size=42)
    except OSError:
        raise SystemExit('未找到字体，请使用 --font 指定本机的中文字体文件。') from None
    for case in ('clean', 'blur', 'strong', 'masked'):
        image = Image.new('RGB', (740, 400), 'white')
        draw = ImageDraw.Draw(image)
        for i, line in enumerate(('校园阅读活动', '时间由14:00延至15:00', '新地点：A203',
                                  '请勿前往A302', '请携带阅读记录本')):
            draw.text((44, 30 + i * 72), line, fill='black', font=font)
        if case in ('blur', 'strong'):
            image = image.filter(ImageFilter.GaussianBlur(3.2 if case == 'blur' else 5))
        if case == 'masked':
            left = 44 + int(draw.textlength('新地点：', font=font))
            draw.rectangle((left, 170, left + 160, 238), fill='black')
        buf = io.BytesIO()
        image.save(buf, format='PNG')
        yield case, buf.getvalue()


def ask_vision(client, model, png):
    message = {'role': 'user', 'content': PROMPT, 'images': [base64.b64encode(png).decode('ascii')]}
    response = client.post('/api/chat', json={
        'model': model, 'stream': False, 'think': False, 'messages': [message],
        'options': {'temperature': 0, 'seed': 17, 'num_predict': 256},
    }).raise_for_status().json()
    if not response.get('done') or response.get('done_reason') != 'stop' or not response['message']['content'].strip():
        raise RuntimeError('视觉模型未完整返回。')
    return {'model': response['model'], 'text': response['message']['content']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--font', default='msyh.ttc', help='Chinese font file, e.g. msyh.ttc')
    parser.add_argument('--port', type=int, default=8001)
    parser.add_argument('--model', help='Installed offline Ollama vision model, optional')
    args = parser.parse_args()
    SAMPLES.mkdir(parents=True, exist_ok=True)
    print(f'合成通知将写入 .local/vision-samples，并发给本机 {args.port} 端口的 RapidOCR。', flush=True)
    with httpx.Client(base_url=f'http://127.0.0.1:{args.port}', trust_env=False, timeout=120) as site, \
            httpx.Client(base_url='http://127.0.0.1:11434', trust_env=False, timeout=120) as vision:
        if args.model:
            meta = vision.post('/api/show', json={'model': args.model}).raise_for_status().json()
            if ('vision' not in meta.get('capabilities', []) or meta.get('remote_host') or
                    meta.get('remote_model') or 'cloud' in args.model.lower() or
                    meta.get('details', {}).get('format') != 'gguf'):
                raise SystemExit('请选择已安装的本地 GGUF 视觉模型。')
            print(f'同一批合成图也发给本机 11434 端口的 {args.model}。', flush=True)
        for case, png in notices(args.font):
            (SAMPLES / (case + '.png')).write_bytes(png)
            start = time.perf_counter()
            result = read_image(site, png)
            print(case, 'RapidOCR', round(time.perf_counter() - start, 3),
                  json.dumps(result['text'], ensure_ascii=False), flush=True)
            if args.model:
                start = time.perf_counter()
                result = ask_vision(vision, args.model, png)
                print(case, result['model'], round(time.perf_counter() - start, 3),
                      json.dumps(result['text'], ensure_ascii=False), flush=True)


if __name__ == '__main__':
    try:
        main()
    except (httpx.HTTPError, ValueError, RuntimeError) as exc:
        raise SystemExit(f'读图未完成，请检查本机网站及所选模型。{exc}') from None

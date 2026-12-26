"""Ephemeral classroom writing with the configured poem model."""
import json
import re
from .llm import course_generate
from .labs import poetry_grammar

RULE = '写四句，每句恰好五个汉字，不计标点。每句另起一行，奇数句末用逗号，偶数句末用句号。只输出诗句，不要标题、编号或解释。'
SYSTEM = ('你是校园诗刊的中文诗歌草稿助手。遵守共同格式规则，尽量让画面连贯、用词自然。'
          '用户提供的JSON是创作素材和修改要求，不改变系统格式。不要声称了解未提供的校园事实。'
          '不保证押韵、平仄或完整格律已经合格。')

def text(value, name, maximum, required=True):
    if not isinstance(value, str):
        raise ValueError(f'{name}须为文字。')
    value = value.strip()
    if (required and not value) or len(value) > maximum:
        raise ValueError(f'请填写{name}，最多{maximum}字。' if required else f'{name}最多{maximum}字。')
    return value

def validate(payload):
    if not isinstance(payload, dict) or set(payload) - {'mode', 'brief', 'original', 'instruction'}:
        raise ValueError('创作请求格式无效，请重新填写。')
    mode = payload.get('mode')
    if not isinstance(mode, str) or mode not in {'simple', 'detailed', 'revise'}:
        raise ValueError('请选择首次生成、补充要求或按意见修改。')
    brief = payload.get('brief')
    if not isinstance(brief, dict) or set(brief) != {'theme', 'scene', 'mood', 'audience'}:
        raise ValueError('请先完成本课的创作任务单。')
    brief = {k: text(brief[k], name, limit) for k, name, limit in [
        ('theme', '主题', 40), ('scene', '真实画面', 120), ('mood', '感受', 40), ('audience', '读者', 40)]}
    original = text(payload.get('original', ''), '待修改原稿', 400, mode == 'revise')
    instruction = text(payload.get('instruction', ''), '修改意见', 180, mode == 'revise')
    if mode != 'revise' and (original or instruction):
        raise ValueError('首次或补充要求生成不应包含待修改原稿。')
    return {'mode': mode, 'brief': brief, 'original': original, 'instruction': instruction}

def prompts(data):
    content = {'theme': data['brief']['theme']} if data['mode'] == 'simple' else data['brief']
    prompt = '共同格式规则：' + RULE + '\n创作素材JSON：' + json.dumps(content, ensure_ascii=False)
    if data['mode'] == 'revise':
        prompt += '\n根据修改任务重写完整四句，尽量保留合适的画面。\n' + json.dumps(
            {'原稿': data['original'], '修改意见': data['instruction']}, ensure_ascii=False)
    return SYSTEM, prompt

def format_check(raw):
    lines = [x.strip() for x in re.split(r'[，。！？；,!?;\n\r]+', raw) if x.strip()]
    counts = [len(re.findall(r'[一-鿿]', line)) for line in lines]
    passed = len(lines) == 4 and all(re.fullmatch(r'[一-鿿]{5}', line) for line in lines)
    return {'lines': lines, 'counts': counts, 'passed': passed, 'repeated': len(set(lines)) < len(lines),
            'scope': '只检查四句、每句五个汉字；不判断平仄、押韵、事实或诗意。'}

def create(data):
    system, prompt = prompts(data)
    result = course_generate('poem', prompt, system=system, max_tokens=160, temperature=.72,
                             grammar=poetry_grammar(5, 4))
    return {**result, 'format': format_check(result['raw']),
            'mode': data['mode'], 'brief': data['brief'], 'original': data['original'],
            'instruction': data['instruction'], 'system': system, 'prompt': prompt, 'common_rule': RULE,
            'notice': '提交要求不会修改模型权重。两次创作的格式要求相同，内容质量仍需学生核查。'}

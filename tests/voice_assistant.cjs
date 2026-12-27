// node tests/voice_assistant.cjs — no microphone or model required.
'use strict';
const assert = require('node:assert/strict');
const {parse} = require('../static/voice-assistant-core.js');

for (const [text, seconds] of [
  ['倒计时一分半', 90],
  ['请设置一个1分钟半的倒计时', 90],
  ['倒计时1分30秒', 90],
  ['倒计时一点五分钟', 90],
  ['请设置一个半分钟的倒计时', 30],
  ['倒计时1小时半分钟', 3630],
  ['倒计时1秒', 1],
  ['倒计时两小时', 7200]
]) {
  assert.deepEqual(parse(text), {type: 'timer', action: 'start', seconds}, text);
}

for (const time of ['-30秒', '负三十秒', '负半分钟', '－ 1 分半', '1分−30秒', '两小时一秒']) {
  assert.equal(parse('倒计时' + time).type, 'error', time);
}

const {pending} = parse('请设置一个倒计时');
assert.equal(pending, 'timer');
assert.equal(parse('负三十秒', [], {pending}).type, 'error');
assert.equal(parse('一分半', [], {pending}).seconds, 90);
assert.equal(parse('暂停倒计时').action, 'pause');
assert.equal(parse('继续', [], {last: 'timer'}).action, 'resume');
assert.equal(parse('取消倒计时').action, 'cancel');
assert.equal(parse('计算负三十加十').value, -20);
console.log('OK: timer durations, signs, limits, follow-ups, controls and signed arithmetic');

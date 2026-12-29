'use strict';

const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');

async function intro(page, number, name) {
  await page.click('[data-page=courses]');
  await page.click('[data-series=intro] [data-action=series-list]');
  await page.click('[data-action=lesson-' + name + ']');
  const control = (kind, value) => page.locator('[data-l' + number + '-' + kind + '="' + value + '"]');
  return {
    field: value => control('field', value),
    action: value => control('action', value).first().click(),
    step: index => control('action', 'step').nth(index).click()
  };
}

async function regression(page) {
  const {field, action, step} = await intro(page, 5, 'five');
  await field('mission.input').selectOption('time');
  await field('mission.target').selectOption('position');
  await action('mission');
  await field('guess').fill('31');
  await action('guess');
  assert.equal(await field('guess').getAttribute('aria-invalid'), 'true');
  await field('guess').fill('13');
  await field('guessReason').fill('根据每秒增量估计');
  await action('guess');
  await step(1);
  await step(0);
  assert.equal(await field('guess').inputValue(), '13');
  assert.ok(await field('guess').isDisabled());
}

async function distance(page) {
  const {field, action, step} = await intro(page, 6, 'six');
  await action('opening-label');
  await field('opening.reason').fill('叶片长度相近');
  await action('submit-opening');
  await step(1);
  await field('distance.guess').selectOption('T01');
  await action('reveal-distance');
  await field('distance.answer').fill('1.25');
  await action('check-distance');
  const result = page.locator('[data-l6-answer-result=distance]');
  assert.match(await result.innerText(), /1\.1180/);
  await field('distance.answer').fill('2');
  assert.ok(await result.isHidden());
}

async function clustering(page) {
  const {field, action, step} = await intro(page, 7, 'seven');
  await field('opening.reason').fill('分散安排');
  const x = page.locator('[data-l7-coordinate=opening][data-index="0"][data-axis=x]');
  await x.fill('2.5');
  // 坐标刚失焦时直接提交，第一次点击就应保留本次坐标。
  await action('submit-opening');
  assert.ok(await x.isDisabled());
  assert.equal(await page.getAttribute('[data-l7-center="0"]', 'data-x'), '2.5');
  await step(2);
  await field('mean.guess').fill('向上');
  await field('mean.reason').fill('更靠近需求点');
  await action('reveal-mean');
  await action('snap-mean');
  const loss = await page.innerText('[data-l7-group-loss]');
  const [initial, current, minimum] = Array.from(loss.matchAll(/J＝([\d.]+)/g), match => Number(match[1]));
  assert.ok(initial > current);
  assert.equal(current, minimum);
}

async function weights(page) {
  const {field, action, step} = await intro(page, 8, 'eight');
  await step(1);
  const result = page.locator('[data-l8-manual-output]');
  await field('manual.guess').selectOption('0');
  await field('manual.reason').fill('外框亮且权重为负');
  await action('manual-calculate');
  assert.match(await result.innerText(), /0\.1192/);
  const slider = field('manual.w1');
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + 8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, {steps: 6});
  await page.mouse.up();
  assert.equal(await slider.inputValue(), '4');
  assert.match(await result.innerText(), /0\.9820/);
  await field('manual.guess').selectOption('1');
  assert.doesNotMatch(await result.innerText(), /模型判断/);
  await action('manual-calculate');
  await field('manual.reason').fill('');
  assert.doesNotMatch(await result.innerText(), /模型判断/);

  for (const name of ['manual.w1', 'manual.w2', 'manual.b', 'network.value', 'network.bias']) {
    if (name === 'network.value') await step(2);
    const range = field(name);
    const start = Number(await range.inputValue());
    await range.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    assert.equal(Number(await range.inputValue()), start - 0.2, name);
    assert.ok(await range.evaluate(node => node === document.activeElement), name);
  }
  await action('xor-toggle');
  assert.equal(await page.locator('.l8-table tbody tr').filter({hasText: '✓'}).count(), 4);

  await step(3);
  for (let round = 1; round <= 2; round++) {
    for (let beat = 0; beat < 4; beat++) await action('train-beat');
    await action('training-to-check');
    await action('challenge-save');
    if (round === 1) await step(3);
  }
  const feedback = page.locator('[data-l8-feedback=prediction]');
  await action('challenge-predict');
  assert.ok(await feedback.isVisible());
  await field('challenge.guess').selectOption('0');
  assert.ok(await feedback.isHidden());
  await action('challenge-predict');
  await field('challenge.reason').fill('中间亮灯数量');
  assert.ok(await feedback.isHidden());
  assert.equal(await field('challenge.reason').getAttribute('aria-invalid'), 'false');
  await action('challenge-predict');
  assert.match(await page.innerText('[data-l8-new-prediction]'), /第2轮/);
  await action('challenge-validate');
  await field('challenge.chosen').selectOption('R2');
  await action('challenge-lock');
  await field('challenge.choiceReason').fill('验证表现');
  assert.ok(await page.locator('[data-l8-feedback=lock]').isHidden());
  await action('challenge-lock');
  await action('challenge-test');
  const card = await download(page, page.locator('[data-l8-action=export]'));
  assert.match(card, /锁定模型：R2\s+独立验收：\d+\/16/);
}

async function download(page, button) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return readFile(await file.path(), 'utf8');
}

async function neural(page) {
  // 各课在 notebook 中记录的实验进度不同，核对真实步进后的数值。
  const experiments = [
    ['step', v => v.step],
    ['step', v => v.combination.step],
    ['step', v => v.representation.step],
    ['step', v => v.step],
    ['step', v => v.batch.step],
    ['back-step', v => v.back.step],
    ['mean-step', v => v.mean.step],
    ['step', v => v.rate.step],
    ['step', v => v.current.epoch, 10],
    ['calculate', v => Object.keys(v.computed).length],
    ['pool-next', v => v.poolIndex, 2],
    ['step', v => v.current.epoch],
    ['order-next', v => v.orderStep],
    ['forward-step', v => v.forward],
    ['token-step', v => v.tokenStep],
    ['step', v => v.phase],
    ['prob-step', v => v.phase],
    ['compress-step', v => v.phase],
    ['round-step', v => v.phase],
    ['train-step', v => v.model.step, 80]
  ];
  await page.click('[data-page=courses]');
  await page.click('[data-series=neural] [data-action=series-list]');
  const lessons = page.locator('.ml-outline article');
  assert.equal(await lessons.count(), experiments.length);
  for (const [i, [advance, progress, expected = 1]] of experiments.entries()) {
    const enter = lessons.nth(i).locator('button').first();
    await enter.click();
    const title = page.locator('#coursesPage h1');
    const label = await title.innerText();
    const prefix = (await title.getAttribute('id')).replace(/Title$/, '');
    const action = name => page.locator('[data-' + prefix + '-action="' + name + '"]').first();
    await page.click('[data-' + prefix + '-visual="' + advance + '"]');
    const fields = page.locator('[data-' + prefix + '-reflection]');
    await action('reflection-save').click();
    assert.equal(await fields.first().getAttribute('aria-invalid'), 'true', label);
    const answers = [1, 2, 3].map(k => '实验记录 ' + (i + 1) + '-' + k);
    for (const [k, answer] of answers.entries()) await fields.nth(k).fill(answer);
    await action('reflection-save').click();
    const text = await download(page, action('notes-download'));
    const notebook = JSON.parse(await download(page, action('download')));
    const {course, evidence} = notebook.metadata.shengshi;
    assert.ok(course.includes(label) && text.includes(label), label);
    assert.equal(progress(evidence.visual), expected, label);
    assert.deepEqual(evidence.reflection.savedAnswers.map(row => row.answer), answers, label);
    for (const answer of answers) assert.ok(text.includes(answer), label);
    const code = notebook.cells.filter(cell => cell.cell_type === 'code').map(cell => cell.source.join(''));
    const editors = page.locator('#coursesPage textarea[id*="Code-"]');
    assert.ok(code.length > 0, label);
    assert.deepEqual(code, await editors.evaluateAll(nodes => nodes.map(n => n.value)), label);
    await fields.first().fill('草稿 ' + i);
    await action('back').click();
    await enter.click();
    assert.equal(await fields.first().inputValue(), '草稿 ' + i, label);
    await action('back').click();
  }
}

module.exports = async function check(browser, url) {
  const context = await browser.newContext({viewport: {width: 1366, height: 768}, reducedMotion: 'reduce'});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await regression(page);
    await distance(page);
    await clustering(page);
    await weights(page);
    await neural(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
};

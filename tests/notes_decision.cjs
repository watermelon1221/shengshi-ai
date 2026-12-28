'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

async function download(page, button, extension) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  assert.ok(file.suggestedFilename().endsWith(extension), file.suggestedFilename());
  return fs.readFile(await file.path(), 'utf8');
}

async function intro(page) {
  async function open(name) {
    await page.click('[data-page=courses]');
    await page.click('[data-series=intro] [data-action=series-list]');
    await page.click('[data-action=lesson-' + name + ']');
  }

  await open('nine');
  await page.click('[data-l9-action=step][data-value="4"]');
  const train = page.locator('[data-l9-action=train-one]');
  const score = page.locator('[data-l9-train-score]');
  await train.click();
  const first = await score.innerText();
  await train.click();
  assert.match(await page.innerText('[data-l9-progress]'), /已完成2轮/);
  await page.click('[data-l9-action=train-reset]');
  assert.match(await page.innerText('[data-l9-progress]'), /已完成0轮/);
  await train.click();
  assert.equal(await score.innerText(), first, '同一起点的第一轮结果应可重现');

  await open('ten');
  for (const field of ['theme', 'scene', 'mood', 'audience']) {
    await page.fill('[data-l10-field="brief.' + field + '"]', '测试' + field);
  }
  await page.click('[data-l10-action=confirm]');
  await page.click('[data-l10-action=step][data-value="1"]');
  await page.fill('[data-l10-field=guess]', '出现校园景物');
  await page.fill('[data-l10-field=guessReason]', '场景要求更具体');
  const generate = page.locator('[data-l10-action=generate][data-value=simple]');
  const status = page.locator('#l10Status');
  const endpoint = '**/api/courses/lesson-ten/generate';
  await generate.click();
  await status.filter({hasText: /静态预览.*本机服务/}).waitFor();
  await page.route(endpoint, r => r.abort(), {times: 1});
  await generate.click();
  await status.filter({hasText: /无法连接本机服务/}).waitFor();
  await page.route(endpoint, r => r.fulfill({status: 429, json: {detail: '生成队列已满'}}), {times: 1});
  await generate.click();
  await status.filter({hasText: '生成队列已满'}).waitFor();
  await page.route(endpoint, r => r.fulfill({json: {raw: '测试诗稿', model: 'mock'}}), {times: 1});
  await generate.click();
  await status.filter({hasText: '诗稿已保留'}).waitFor();
  assert.ok((await page.innerText('#coursesPage')).includes('测试诗稿'));

  await open('eleven');
  await page.click('[data-l11-action=step][data-value="1"]');
  const next = page.locator('[data-l11-action=demo-next]');
  for (const value of [-0.5, 5, 1.5]) {
    await page.click('[data-l11-action=demo-reward]');
    await page.click('[data-l11-action=demo-target]');
    await page.fill('[data-l11-field="demo.guess"]', String(value));
    await page.fill('[data-l11-field="demo.reason"]', '旧值和目标各占一半');
    await page.click('[data-l11-action=demo-update]');
    assert.ok((await page.innerText('#coursesPage')).includes('计算一致。本次新Q＝' + value.toFixed(2)));
    if (value !== 1.5) await next.click();
  }
  assert.ok(await next.isDisabled());
  await page.click('[data-l11-action=demo-reset]');
  assert.ok(await page.isEnabled('[data-l11-action=demo-reward]'));

  await open('twelve');
  const projectStatus = page.locator('#l12Status');
  const reload = page.locator('[data-l12-action=reload]');
  const datasets = '**/api/workshop/datasets';
  await projectStatus.filter({hasText: /静态预览.*本机服务/}).waitFor();
  await page.route(datasets, r => r.abort(), {times: 1});
  await reload.click();
  await projectStatus.filter({hasText: /无法连接本机服务/}).waitFor();
  await page.route(datasets, r => r.fulfill({json: {}}), {times: 1});
  await reload.click();
  await projectStatus.filter({hasText: /项目列表格式有误/}).waitFor();
  await page.route(datasets, r => r.fulfill({json: []}), {times: 1});
  await reload.click();
  await projectStatus.filter({hasText: /还没有图片分类项目/}).waitFor();
  await page.click('[data-l12-action=step][data-value="4"]');
  const record = await download(page, page.locator('[data-l12-action=export-record]'), '.txt');
  assert.match(record, /尚未验收，不填写成绩/);
}

// 每行依次指定一课的交互按钮、Notebook 中要核对的证据和预计结果。
// 除第 4 课的一次性尝试外，每课推进三步，检查累计值或中间计算。
const demos = [
  ['manual-step', v => v.manual.total.toFixed(1), '-2.4'],
  ['compare-step', v => [v.hurry.steps, v.careful.state.carrying], [3, true]],
  ['delivery-step', v => [v.near.total, v.far.total], [2, 4.6]],
  ['try-b', v => v.tryB, true],
  ['action-step', v => v.actionStage, 3],
  ['step', v => [v.evaluation.values.hall, v.evaluation.pending.hall], [0, 5]],
  ['step', v => v.iteration.values.start, 1.6],
  ['example-step', v => [v.example.phase, v.example.trace.length], ['returns', 3]],
  ['demo-step', v => v.demo.pending.target, -0.2],
  ['demo-step', v => [v.demo.pending.best, v.demo.pending.target], ['counter', -0.2]],
  ['demo-step', v => [v.demo.learners.qlearning.pending.future, v.demo.learners.sarsa.pending.future], [3, 1]],
  ['old-step', v => [v.old.pending.reward, v.old.pending.terminated], [5, true]],
  ['share-step', v => [v.share.pending.gw, v.share.pending.gb], [-0.5, -1]],
  ['step', v => v.hand.pending.loss, 1.125],
  ['collect', v => [v.learning.pool.length, v.learning.episodes], [3, 2]],
  ['sample', v => v.sampling.history.length, 3],
  ['hand-step', v => [v.hand, v.expectation], [2, 2.25]],
  ['single', v => [v.single.length, v.single[0].return], [3, 0.7]],
  ['manual-continue', v => [v.manual.t, v.manual.age], [3, 3]],
  ['demo-step', v => [v.demo.charges, v.demo.battery, v.demo.remaining], [1, 4, 5]],
];

async function decision(page) {
  await page.click('[data-page=courses]');
  await page.click('[data-series=decision] [data-action=series-list]');
  const outline = page.locator('.ml-outline article button');
  await outline.first().waitFor();
  assert.equal(await outline.count(), demos.length);
  for (const [index, [name, read, expected]] of demos.entries()) {
    await outline.nth(index).click();
    const title = page.locator('#coursesPage h1[id]');
    const prefix = (await title.getAttribute('id')).replace(/Title$/, '');
    const label = await title.innerText();
    const action = key => page.locator('[data-' + prefix + '-action="' + key + '"]');
    const advance = page.locator('[data-' + prefix + '-visual="' + name + '"]').first();
    for (let n = 0; n < (name === 'try-b' ? 1 : 3); n++) await advance.click();

    const answers = page.locator('[data-' + prefix + '-reflection]');
    await action('reflection-save').click();
    assert.equal(await answers.first().getAttribute('aria-invalid'), 'true', label);
    const values = [1, 2, 3].map(n => '第' + (index + 1) + '课核对 <' + n + '> & 答案');
    for (const [i, value] of values.entries()) await answers.nth(i).fill(value);
    await action('reflection-save').click();
    const notes = await download(page, action('notes-download'), '.txt');
    assert.ok([label, ...values].every(value => notes.includes(value)), label);

    const editor = page.locator('[data-' + prefix + '-code]').first();
    const initial = await editor.inputValue();
    const modified = initial + '\n# 核对本课代码';
    await editor.fill(modified);
    const notebook = JSON.parse(await download(page, action('download'), '.ipynb'));
    const {course, evidence} = notebook.metadata.shengshi;
    assert.ok(course.includes(label), label);
    assert.deepEqual(read(evidence.visual), expected, label);
    assert.equal(evidence.reflection.confirmed, true, label);
    assert.deepEqual(evidence.reflection.savedAnswers.map(row => row.answer), values, label);
    const code = notebook.cells.filter(c => c.cell_type === 'code');
    assert.equal(code.length, 3, label);
    assert.equal(code[0].source.join(''), modified, label);

    await action('restore').click();
    assert.equal(await editor.inputValue(), modified, label);
    await action('restore').click();
    assert.equal(await editor.inputValue(), initial, label);
    assert.equal(await answers.last().inputValue(), values[2], label);
    await action('back').click();
  }
}

module.exports = async function check(browser, url) {
  const context = await browser.newContext({viewport: {width: 1366, height: 768}, reducedMotion: 'reduce'});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await intro(page);
    await decision(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
};

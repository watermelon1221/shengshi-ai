// node tests/studio_media.cjs [port] [--live|--preview] [--source]
// Use --live for OCR and text, --preview for scripts/preview.py, or neither to simulate HTTP 404.
// --source loads only static/studio* files from this checkout over a running localhost site.
'use strict';
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8001) + '/static/studio.html#';
const live = process.argv.includes('--live');

async function download(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'), page.click('[data-media-export]')
  ]);
  return readFile(await file.path(), 'utf8');
}

async function verify(browser, viewport) {
  const page = await browser.newPage({viewport});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (process.argv.includes('--source')) {
    await page.route('**/static/studio*', route => route.fulfill({
      path: path.join(__dirname, '../static', path.basename(new URL(route.request().url()).pathname))
    }));
  }
  if (!live && !process.argv.includes('--preview')) {
    await page.route('**/api/**', route => route.fulfill({status: 404, json: {detail: 'Not Found'}}));
  }
  await page.addInitScript(() => {
    // Do not record audio on a developer's computer.
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('test', 'NotAllowedError'); };
  });
  async function open(id) {
    await page.goto(base + id);
    await page.waitForSelector('[data-media-export]', {state:'attached'});
    assert.ok(await page.locator('.media-lab').isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow on ' + id);
  }
  const click = key => page.click('[data-' + key + ']');
  const status = page.locator('[data-status]');
  const returned = async (api, key) => {
    const [res] = await Promise.all([page.waitForResponse('**/api/' + api, {timeout: 120000}), click(key)]);
    assert.equal(res.status(), 200, await res.text());
    return res.json();
  };
  async function retryBusy(api, key, reply, checkInput) {
    const requests = [];
    const detail = '本机正在处理另一项任务，请稍后重试。';
    await page.route('**/api/' + api, route => {
      requests.push(route.request().postDataJSON());
      return route.fulfill(requests.length === 1 ? {status: 429, json: {detail}} : {json: reply});
    }, {times: 2});
    await click(key);
    await status.filter({hasText: detail}).waitFor();
    assert.ok(await page.isEnabled('[data-' + key + ']'));
    await checkInput();
    await returned(api, key);
    assert.deepEqual(requests[1], requests[0]);
  }

  await open(12);
  await page.waitForFunction(() => !document.querySelector('[data-engine-note]').textContent.includes('正在检查'));
  await page.selectOption('[data-engine]', 'local');
  assert.ok(await page.isDisabled('[data-predict]'));
  await click('clear');
  assert.ok(await page.isDisabled('[data-predict]'));
  await click('sample');
  await click('predict');
  const first = await page.innerText('.media-prediction');
  assert.match(first, /7（/);
  const pad = page.locator('.media-pad');
  await pad.scrollIntoViewIfNeeded();
  const rect = await pad.boundingBox();
  await page.mouse.move(rect.x + rect.width * 0.3, rect.y + rect.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.82, rect.y + rect.height * 0.5, {steps: 10});
  await page.mouse.up();
  await click('predict');
  const attempts = await page.locator('.media-prediction b').allTextContents();
  assert.equal(attempts.length, 2);
  assert.notEqual(...attempts);
  await click('long-start');
  await click('predict');
  const ambiguous = await page.locator('.media-prediction').first().innerText();
  assert.match(ambiguous, /想写 1[\s\S]*7（/);
  assert.match(await download(page), /第 3 次[\s\S]*笔迹缩略图/);
  console.log('Long initial stroke', ambiguous);
  console.log('Template ranking, newer first', attempts);

  await open(28);
  await click('mic');
  await page.getByText(/麦克风未获允许/).waitFor();
  for (const i of [0,1,2]) {
    await click('phrase="' + i + '"');
    await click('parse');
    assert.match(await page.innerText('[data-origin]'), /没有测试语音识别/);
    if (i === 2) {
      assert.ok(await page.isDisabled('[data-execute]'));
      assert.match(await page.innerText('[data-intent]'), /多久/);
    } else {
      assert.match(await page.innerText('[data-intent]'), /30 秒/);
      assert.equal(await page.innerText('[data-clock]'), '00:00');
      await click('execute');
      assert.equal(await page.innerText('[data-clock]'), '00:30');
      await click('stop-timer');
    }
  }
  await page.fill('[data-command]', '倒计时一分半');
  await click('parse');
  assert.match(await page.innerText('[data-intent]'), /90 秒/);
  assert.ok(await page.isEnabled('[data-execute]'));
  await click('execute');
  assert.equal(await page.innerText('[data-clock]'), '01:30');
  await click('stop-timer');
  for (const command of ['倒计时负三十秒', '倒计时-30秒']) {
    await page.fill('[data-command]', command);
    await click('parse');
    assert.ok(await page.isDisabled('[data-execute]'));
    assert.match(await page.innerText('[data-intent]'), /负数/);
  }
  assert.match(await download(page), /半分钟/);

  for (const id of [11,26]) {
    await open(id);
    if (!live) {
      await click('ocr');
      await status.filter({hasText: '接口未就绪'}).waitFor();
      if (id === 26) {
        const text = '阅读活动改到15:00，地点A203';
        await page.route('**/api/lab', route => route.fulfill({
          json: {text, count: 1, lines: [{text}]}
        }), {times: 1});
        await returned('lab', 'ocr');
        const answer = {time: '15:00', location: 'A203', raw: '15:00 A203', model: 'test', source: 'test'};
        await retryBusy('courses/notice/extract', 'extract', answer, async () => {
          assert.ok((await page.innerText('.media-line')).includes(text));
        });
        await page.click('[data-answer] summary');
        assert.equal(await page.innerText('[data-answer] pre'), answer.raw);
      }
      continue;
    }
    for (const condition of (id === 11 ? ['clear', 'blur', 'strong', 'other'] : ['clear', 'masked'])) {
      await page.selectOption('[data-condition]', condition);
      assert.equal(await page.locator('.media-line').count(), 0);
      const ocr = await returned('lab', 'ocr');
      await page.waitForSelector('[data-ocr]:enabled');
      const lines = page.locator('.media-line');
      assert.equal(await lines.count(), ocr.count);
      if (ocr.count) {
        await lines.first().click();
        assert.equal(await lines.first().getAttribute('aria-pressed'), 'true');
      }
      if (condition === 'clear') assert.match(ocr.text, /A203/);
      if (condition === 'other') assert.match(ocr.text, /B406/);
      console.log(id, condition, ocr.text);
      if (id === 26) {
        if (condition === 'clear') {
          await page.route('**/api/courses/notice/extract',
            route => route.fulfill({status: 404, json: {detail: 'Not Found'}}), {times: 1});
          await click('extract');
          await status.filter({hasText: '未接通课程文本服务'}).waitFor();
          assert.equal(await lines.count(), ocr.count);
        }
        const result = await returned('courses/notice/extract', 'extract');
        assert.equal(result.text, ocr.text);
        const answer = page.locator('[data-answer]');
        await answer.locator('summary').click();
        await answer.locator('pre').waitFor();
        if (ocr.count) assert.equal(await lines.first().getAttribute('aria-pressed'), 'true');
        assert.equal(await answer.locator('pre').textContent(), result.raw);
        if (condition === 'masked') assert.match(await answer.innerText(), /没有露出新地点/);
        console.log(result.model, result.raw);
      }
    }
    assert.match(await download(page), /RapidOCR 原文/);
  }

  await open(27);
  if (live) {
    const a = await returned('courses/lesson-ten/generate', 'mode="simple"');
    assert.doesNotMatch(a.prompt, /蓝伞/);
    await page.route('**/api/courses/lesson-ten/generate',
      route => route.fulfill({status: 503, json: {detail: '测试故障'}}), {times: 1});
    await click('mode="detailed"');
    await status.filter({hasText: '测试故障'}).waitFor();
    assert.equal(await page.textContent('[data-draft="simple"] pre'), a.raw);
    const b = await returned('courses/lesson-ten/generate', 'mode="detailed"');
    assert.match(b.prompt, /蓝伞/);
    await page.selectOption('[data-base]', 'detailed');
    await page.fill('[data-revision]', '手改一句蓝');
    await page.fill('[data-reason]', '补出蓝色');
    const notes = await download(page);
    for (const text of [a.raw,b.raw,a.model,b.model,'手改一句蓝','补出蓝色']) assert.ok(notes.includes(text));
    console.log(a.raw, b.raw);
  } else {
    await click('mode="simple"');
    await status.filter({hasText: '未接通课程文本服务'}).waitFor();
    const theme = '秋天的操场';
    const draft = {raw: '风吹跑道边', format: {counts: [5], passed: false}, source: 'test', model: 'test'};
    await page.fill('[data-brief="theme"]', theme);
    await retryBusy('courses/lesson-ten/generate', 'mode="simple"', draft, async () => {
      assert.equal(await page.inputValue('[data-brief="theme"]'), theme);
    });
    assert.equal(await page.innerText('[data-draft="simple"] .media-verse'), draft.raw);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('OK', viewport, live ? 'live OCR and text' : 'unavailable backends and text retries');
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await verify(browser, {width: 1366, height: 768});
    await verify(browser, {width: 767, height: 886});
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

// Optional browser regression with synthetic model replies. Run against a local site.
'use strict';
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { chromium } = require('playwright');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8001) + '/';

async function check(browser, viewport) {
  const page = await browser.newPage({viewport});
  const drafts = [
    {model: 'demo-a', raw: '校园春雨后，\n树下听新声。\n蓝伞轻轻合，\n风吹一叶青。'},
    {model: 'demo-b<test>', raw: '只生成了一句。'},
  ];
  await page.route('**/api/courses/lesson-ten/generate', async route => {
    const {mode} = route.request().postDataJSON();
    if (mode === 'revise') return route.fulfill({status: 503, json: {detail: '测试服务超时'}});
    return route.fulfill({json: {source: '测试服务', ...drafts[mode === 'simple' ? 0 : 1]}});
  });
  await page.goto(url);
  await page.click('[data-page="courses"]');
  const intro = page.locator('[data-action="series-list"][data-value="intro"]');
  if (await intro.isVisible()) await intro.click();
  await page.locator('[data-action="lesson-ten"]').first().click();
  const fill = (key, value) => page.fill('[data-l10-field="' + key + '"]', value);
  const click = (key, value) => page.click('[data-l10-action="' + key + '"]' +
    (value === undefined ? '' : '[data-value="' + value + '"]'));
  await fill('brief.theme', '雨后校园');
  await fill('brief.scene', '榕树滴水，同学收起蓝伞');
  await fill('brief.mood', '清新');
  await fill('brief.audience', '同学');
  await click('confirm');
  await click('step', 1);
  await fill('guess', '补充稿会出现蓝伞');
  await fill('guessReason', '增加了具体要求');
  for (const [i, draft] of drafts.entries()) {
    await click('generate', i === 0 ? 'simple' : 'detailed');
    const card = page.locator('[data-l10-record="P' + (i + 1) + '"]');
    assert.ok((await card.innerText()).includes(draft.model));
    assert.match(await card.innerText(), i === 0 ? /通过/ : /需要检查/);
  }
  await click('step', 3);
  await fill('issue', '字数不对');
  await fill('instruction', '写出完整四句');
  await click('revise');
  await page.getByText('测试服务超时', {exact: true}).first().waitFor();
  await click('step', 4);
  await page.selectOption('[data-l10-field="final.chosen"]', 'P2');
  assert.ok((await page.innerText('.l10-poem')).includes('demo-b<test>'));
  const [download] = await Promise.all([page.waitForEvent('download'), click('export')]);
  const output = await readFile(await download.path(), 'utf8');
  for (const {model, raw} of drafts) {
    assert.ok(output.includes(model));
    assert.ok(output.includes(raw));
  }
  assert.doesNotMatch(output, /Qwen|P3/);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await check(browser, {width: 1366, height: 768});
    await check(browser, {width: 767, height: 886});
    console.log('OK: model attribution, format check, failed revision and TXT export.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

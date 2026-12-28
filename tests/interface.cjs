// Run with Chrome and Playwright against scripts/preview.py. No microphone needed.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8010);

async function mobile(page) {
  await page.tap('#heroCourses');
  await page.tap('#sidebarToggle');
  await page.tap('[data-course-view=intro]');
  await page.waitForSelector('.course-outline-card');
  assert.equal(await page.getAttribute('#sidebarToggle', 'aria-expanded'), 'false');
  assert.ok(await page.isHidden('#sidebarDimmer'));
  await page.locator('.course-outline-card button').first().tap();
  await page.waitForSelector('#courseLessonTitle');
}

async function speech(page) {
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      start() { window.active = this; this.onstart(); }
      stop() { this.onend(); }
      abort() { window.aborted = this; this.onerror({error:'aborted'}); this.onend(); }
    };
  });
  await page.click('[data-task=stt]');
  const button = page.locator('[data-lab-action=start-stt]');
  const status = page.locator('#labSpeechStatus');
  await button.click();
  await page.evaluate(() => {
    window.failed = active;
    failed.onerror({error:'not-allowed'});
    failed.onend();
  });
  assert.match(await status.innerText(), /麦克风权限/);
  assert.equal(await button.innerText(), '开始说话');
  await button.click();
  await page.evaluate(() => { failed.onend(); });
  assert.match(await status.innerText(), /聆听/);
  await button.click();
  assert.match(await status.innerText(), /没有听清/);
  await button.click();
  await page.evaluate(() => {
    active.onresult({results:[[{transcript:'示例文字'}]]});
    active.onend();
  });
  assert.equal(await status.innerText(), '识别完成');
  assert.equal(await page.inputValue('#labText'), '示例文字');
  await button.click();
  await page.click('[data-task=translation]');
  await page.fill('#labText', '保留这段原文');
  await page.evaluate(() => {
    aborted.onresult({results:[[{transcript:'迟到的转写'}]]});
    aborted.onerror({error:'aborted'});
    aborted.onend();
  });
  assert.equal(await page.inputValue('#labText'), '保留这段原文');
}

async function workshop(page) {
  const open = () => page.click('[data-page=workshop]');
  await open(); // Static preview replies with HTML and HTTP 503.
  await page.getByText(/静态预览不含训练服务/).waitFor();
  await page.fill('#workshopName', '重试保留');
  await page.route('**/api/workshop/datasets', route => route.fulfill({
    status:429, json:{detail:'测试服务正忙'}
  }), {times:1});
  await open();
  await page.getByText('测试服务正忙').waitFor();
  await page.route('**/api/workshop/datasets', route => route.abort(), {times:1});
  await open();
  await page.getByText(/无法连接训练工作坊/).waitFor();
  await page.route('**/api/workshop/datasets', route => route.fulfill({json:[]}));
  await page.route('**/api/datasets', route => route.fulfill({json:[]}));
  await Promise.all([page.waitForResponse(base + '/api/datasets'), open()]);
  await page.waitForFunction(() => !window.Workshop.locked);
  assert.equal(await page.inputValue('#workshopName'), '重试保留');
  assert.ok(await page.isEnabled('#workshopName'));
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const check of [mobile, speech, workshop]) {
      const options = check === mobile ? {viewport:{width:390,height:844},hasTouch:true,isMobile:true} : {};
      const page = await browser.newPage(options);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(8000);
      await page.goto(base);
      await check(page);
      assert.deepEqual(errors, []);
      await page.close();
      console.log('OK:', check.name);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

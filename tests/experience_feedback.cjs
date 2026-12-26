// Optional: run a local server, then NODE_PATH=.local/node_modules node tests/experience_feedback.cjs [port]
// Requires Playwright and Chrome. No real camera or model is used.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8001) + '/';

async function check(browser, viewport, mode) {
  const page = await browser.newPage({viewport, reducedMotion: 'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    // Spawn successive obstacles on the central lane to check the end screen.
    Math.random = () => .3;
    Object.defineProperty(navigator, 'mediaDevices', {value: {
      getUserMedia: async () => { throw new DOMException('Denied', 'NotAllowedError'); }
    }});
  });
  await page.route('**/api/health', async route => {
    if (mode === 'offline') return route.abort();
    const response = await route.fetch();
    const json = await response.json();
    json.tasks.find(task => task.id === 'surf').ready = mode === 'denied';
    await route.fulfill({response, json});
  });
  await page.goto(url);
  await page.waitForFunction(() => /就绪|未连接/.test(document.getElementById('systemStatus').innerText));
  const text = id => page.locator('#' + id).innerText();
  const visible = async selector => {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width
      && box.y + box.height <= viewport.height, selector + ' ' + JSON.stringify(box));
  };
  await visible('#heroCourses');
  await visible('.hero-action');
  await page.click('#heroCourses');
  await page.locator('#coursesPage').waitFor({state: 'visible'});
  await page.click('[data-page="experience"]');
  assert.match(await text('heroExperience'), /自由体验.*冲浪/);
  await page.click('.hero-action');
  await page.waitForFunction(() => {
    const top = document.getElementById('surfWorkspace').getBoundingClientRect().top;
    return top >= document.querySelector('.topbar').getBoundingClientRect().bottom && top < 145;
  });
  await visible('#surfQuickKeys');
  assert.equal(await text('surfPhase'), '等待开始');
  if (mode === 'denied') {
    await page.click('#surfStart');
    await page.locator('#surfOverlayHint').filter({hasText:'摄像头权限未允许'}).waitFor();
    assert.ok(await page.isEnabled('#surfStart'));
  } else {
    assert.ok(await page.isHidden('#surfStart'));
    assert.match(await text('surfOverlayText'), mode === 'offline' ? /未连接/ : /缺少人体检测模型/);
  }
  await page.click('#surfQuickKeys');
  await page.waitForFunction(() => parseInt(document.getElementById('surfDistance').innerText) > 1);
  assert.equal(await text('surfPhase'), '键盘操控中');
  await page.keyboard.press('Space');
  assert.equal(await text('surfPhase'), '已暂停');
  assert.match(await text('surfOverlayText'), /航程.*米.*贝壳/);
  assert.equal(await text('surfStart'), '继续冲浪');
  await page.click('#surfStart');
  assert.equal(await text('surfPhase'), '键盘操控中');
  await page.locator('#surfPhase').filter({hasText:'本轮结束'}).waitFor({timeout:30000});
  await visible('#surfOverlayText');
  await visible('#surfStart');
  assert.ok((await text('surfOverlayText')).includes(parseInt(await text('surfDistance')) + ' 米'));
  assert.equal(await text('surfStart'), '再冲一次');
  await page.click('#surfStart');
  assert.equal(await text('surfPhase'), '键盘操控中');
  await page.route('**/samples/street.jpg', route => route.abort());
  await page.evaluate(() => window.ExperienceNavigation.openTask('detect'));
  await page.locator('#samplesRow').filter({hasText:'没有本机示例图'}).waitFor();
  assert.equal(await page.locator('#samplesRow .sample-button').count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(viewport.width, mode, 'OK: course entry, keyboard play, pause, result and replay');
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    await Promise.all([
      check(browser, {width:1366, height:768}, 'missing'),
      check(browser, {width:767, height:886}, 'denied'),
      check(browser, {width:390, height:844}, 'offline')
    ]);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});

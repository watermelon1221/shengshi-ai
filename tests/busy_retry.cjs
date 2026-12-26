// Optional UI regression. Start the site and run: node tests/busy_retry.cjs [port]
// Only the test browser receives synthetic responses. test_busy_retry.py tests the real lock.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8001) + '/';

async function check(browser, viewport) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(() => {
    const original = window.fetch;
    window.submissions = [];
    window.nextStatus = 429;
    window.fetch = async (path, options) => {
      if (path === '/api/health') {
        const health = await (await original(path, options)).json();
        health.tasks.find(t => t.id === 'digits').ready = true;
        return Response.json(health);
      }
      if (path !== '/api/infer' && path !== '/api/lab') return original(path, options);
      const body = options.body;
      const image = body.get('image');
      window.submissions.push(image ? Array.from(new Uint8Array(await image.arrayBuffer()))
                                    : [body.get('text'), body.get('history')]);
      const status = window.nextStatus;
      if (status === 429) return Response.json({ detail: '本机正在处理另一项任务，请稍后重试。' }, { status });
      if (status === 400) return Response.json({ detail: '参数无效。' }, { status });
      return Response.json(image ? { task: 'digits', predictions: [{ label: '7', score: 0.9 }] }
                                 : { answer: '测试回复' });
    };
  });
  const image = await context.newPage();
  const chat = await context.newPage();
  for (const page of [image, chat]) {
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#systemStatus').textContent.includes('就绪'));
  }
  await image.evaluate(() => window.ExperienceNavigation.openTask('digits'));
  await chat.evaluate(() => window.ExperienceNavigation.openTask('chat'));
  const bytes = await image.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.getContext('2d').fillText('7', 10, 20);
    return canvas.toDataURL().split(',')[1];
  });
  const upload = name => image.setInputFiles('#fileInput', {
    name, buffer: Buffer.from(bytes, 'base64'), mimeType: 'image/png',
  });
  const replyWith = (page, status) => page.evaluate(code => { window.nextStatus = code; }, status);

  await upload('7.png');
  await image.click('#inferButton');
  const retry = image.locator('#errorMessage button');
  await retry.waitFor();
  assert.equal(await image.locator('#previewImage').isVisible(), true);
  assert.equal(await image.locator('#resultEmpty').isVisible(), false);
  await replyWith(image, 200);
  await retry.click();
  await image.waitForSelector('#resultSummary strong');
  const sent = Array.from(Buffer.from(bytes, 'base64'));
  assert.deepEqual(await image.evaluate(() => window.submissions), [sent, sent]);

  await chat.fill('#chatInput', '你好');
  await chat.click('#chatSendButton');
  const resend = chat.locator('.chat-message-error button');
  await resend.waitFor();
  await chat.fill('#chatInput', '下一条草稿');
  await replyWith(chat, 200);
  await resend.click();
  await chat.getByText('测试回复').waitFor();
  assert.equal(await chat.locator('.chat-message-user').count(), 1);
  assert.equal(await chat.inputValue('#chatInput'), '下一条草稿');
  assert.deepEqual(await chat.evaluate(() => window.submissions), [['你好', '[]'], ['你好', '[]']]);

  await replyWith(image, 429);
  await image.click('#inferButton');
  await retry.waitFor();
  await upload('另一张.png');
  assert.equal(await retry.count(), 0);
  await replyWith(image, 400);
  await image.click('#inferButton');
  await image.waitForSelector('#errorMessage');
  assert.equal(await image.textContent('#errorMessage'), '参数无效。');
  assert.equal(await retry.count(), 0);
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await check(browser, { width: 1366, height: 768 });
    await check(browser, { width: 767, height: 886 });
    console.log('OK: manual image retry, chat resend, input changes and parameter errors.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

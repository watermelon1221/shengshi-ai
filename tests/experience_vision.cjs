// Synthetic uploads, local API fixtures and a canvas stream. No hardware or model weights.
'use strict';
const assert = require('node:assert/strict');

module.exports = async function check(browser, url) {
  const page = await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  const pick = id => page.click('[data-task="' + id + '"]');
  const waitText = (selector, text) => page.locator(selector).filter({hasText:text}).waitFor();
  const action = name => page.click('[data-lab-action="' + name + '"]');
  const offline = {status:503, contentType:'text/html', body:'<!DOCTYPE html>Static preview'};
  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {value:{getUserMedia:async () => {
        if (window.testStream) throw new DOMException('Denied', 'NotAllowedError');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        canvas.getContext('2d').fillRect(0, 0, 32, 32);
        window.testStream = canvas.captureStream(10);
        return window.testStream;
      }}});
    });
    await page.route('**/api/health', route => route.fulfill(offline));
    await page.goto(url);
    await page.click('#surfQuickKeys');
    await waitText('#surfPhase', '键盘操控中');
    await page.keyboard.press('Space');
    await waitText('#surfPhase', '已暂停');

    // Switching workspaces must release the camera and replace the hero link.
    await pick('detect');
    await page.click('#cameraTab');
    await page.click('#enableCamera');
    await page.waitForSelector('#captureButton');
    const cameraState = () => page.evaluate(() => window.testStream.getTracks()[0].readyState);
    assert.equal(await cameraState(), 'live');
    await pick('ocr');
    assert.equal(await cameraState(), 'ended');
    assert.equal(await page.getAttribute('.hero-action','href'), '#labWorkspace');
    await page.click('.hero-action');
    await page.waitForURL(url + '/#labWorkspace');

    const png = await page.evaluate(() => document.createElement('canvas').toDataURL());
    const file = {name:'sample.png', mimeType:'image/png', buffer:Buffer.from(png.split(',')[1], 'base64')};
    const busy = {status:429, json:{detail:'本机正忙'}};
    let inferReply = busy;
    await page.route('**/api/infer', route => route.fulfill(inferReply));
    for (const id of ['detect','pose','gesture','face','digits','doodle']) {
      await pick(id);
      if (id === 'digits' || id === 'doodle') {
        await page.click('#drawTab');
        await page.click('#drawCanvas');
        if (id === 'doodle') {
          await page.click('#undoDrawing');
          assert.ok(await page.isDisabled('#inferButton'));
          await page.click('#drawCanvas');
        }
      } else {
        await page.click('#uploadTab');
        await page.setInputFiles('#fileInput', file);
      }
      const submit = async selector => {
        const [request] = await Promise.all([page.waitForRequest(url + '/api/infer'), page.click(selector)]);
        assert.ok(request.postDataBuffer().includes('name="task"\r\n\r\n' + id + '\r\n'));
      };
      if (id === 'detect') {
        await submit('#inferButton');
        await waitText('#errorMessage','本机正忙');
      }
      inferReply = {json:{task:id, predictions:[{label:id,score:0.75}], message:'合成结果',
        width:32, height:32, elapsed_ms:3}};
      await submit(id === 'detect' ? '#errorMessage .image-retry' : '#inferButton');
      await waitText('#predictions', id);
      assert.match(await page.innerText('#predictions'), /75\.0%/);
    }
    await pick('meme');
    await page.click('[data-sticker="hearts"]');
    await page.click('#memeCameraButton');
    await waitText('#memeStatus','摄像头权限未允许');
    assert.ok(await page.isEnabled('#memeCameraButton'));
    await pick('digits');
    assert.ok(await page.isVisible('#drawCanvas'));
    assert.ok(await page.isDisabled('#inferButton'), 'Doodle must not become the digit input');

    let sources = offline;
    await page.route('**/api/image-search/sources', r => r.fulfill(sources));
    await pick('image_search');
    await waitText('#isStatus','本机服务');
    sources = {json:[{id:'gallery:g', kind:'gallery', count:1, name:'合成图库'}]};
    const item = {url:png, name:'合成图', id:'1'};
    await page.route('**/api/image-search/source?*', r => r.fulfill({json:{
      signature:'g1', count:1, indexed_count:1, items:[item]}}));
    await page.route('**/api/image-search/search', r => r.fulfill({json:{
      signature:'g1', count:1, elapsed_ms:2, results:[{...item,score:0.8}]}}));
    await page.click('#isRefresh');
    await page.selectOption('#isSourceSelect','gallery:g');
    await page.setInputFiles('#isQueryFile',file);
    await page.click('#isSearch');
    await page.click('#isResults button');
    await waitText('#isCompareScore', '0.800');
    await page.click('#isCloseCompare');
    await page.click('#isClearQuery');
    assert.ok(await page.isDisabled('#isSearch'));

    let labReply = busy;
    await page.route('**/api/lab', route => route.fulfill(labReply));
    for (const [id, result, expected] of [
      ['ocr', {lines:[{text:'课表',score:0.9}]}, '课表'],
      ['qr', {values:['二维码测试']}, '二维码测试'],
      ['palette', {colors:[{hex:'#1188ff',share:1}]}, '#1188ff']
    ]) {
      await pick(id);
      await page.setInputFiles('#labFileInput', file);
      labReply = busy;
      await action('submit');
      await waitText('#labError','本机正忙');
      labReply = {json:result};
      await page.click('#labError .image-retry');
      await waitText('#labResultContent', expected);
    }

    for (const [id, button, result] of [
      ['poetry','wuyan_jueju',{title:'春日',lines:['风来花影动'],format_check:{passed:true}}],
      ['translation','translate',{success:true,translation:'Spring',source_language:'中文',target_language:'英文'}],
      ['summary','submit',{summary:'春天来了。', keywords:['春天']}]
    ]) {
      await pick(id);
      await page.fill('#labText','春日');
      if (id === 'translation') await page.selectOption('#translationDirection','zh_en');
      labReply = {json:result};
      await action(button);
      await waitText('#labResultContent',result.summary || result.translation || result.title);
      await page.fill('#labText','新输入');
      labReply = offline;
      if (id === 'summary') {
        // Hold the response until we have checked the pending state.
        let release;
        const held = new Promise(resolve => { release = resolve; });
        await page.route('**/api/lab', async route => {
          await held;
          await route.fulfill(offline);
        }, {times:1});
        try {
          await action(button);
          assert.ok(await page.isDisabled('#labText'));
          assert.ok(await page.isHidden('#labResultContent'));
        } finally { release(); }
      } else {
        await action(button);
      }
      await waitText('#labError','静态预览');
      assert.ok(await page.isHidden('#labResultContent'), 'Previous result after error: ' + id);
      assert.equal(await page.inputValue('#labText'),'新输入');
      assert.ok(await page.isEnabled('#labText'));
    }
    await pick('chat');
    await page.fill('#chatInput','你好');
    await page.click('#chatSendButton');
    await waitText('.chat-message-error','本机服务');
    await page.fill('#chatInput','下一条草稿');
    labReply = {json:{answer:'测试回复'}};
    await page.click('.chat-message-error button');
    await waitText('.chat-message-assistant','测试回复');
    assert.equal(await page.inputValue('#chatInput'),'下一条草稿');
    assert.equal(await page.locator('.chat-message-user').count(),1);
    assert.deepEqual(errors,[]);
    console.log('OK: 12 vision and 4 language experiences, camera release, retries and task changes');
  } finally { await page.close(); }
};

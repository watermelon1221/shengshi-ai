'use strict';
const assert = require('node:assert/strict');

// Run the real learning controls. Only service responses and device APIs are simulated.
module.exports = async function check(browser, url) {
  const context = await browser.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {value:{
        async getUserMedia() {
          if (!window.syntheticMic) throw new DOMException('Denied','NotAllowedError');
          return {getTracks:() => [{stop() { window.micStopped = true; }}]};
        }
      }});
      window.SpeechRecognition = class {
        start() {
          this.onstart();
          this.onresult({results:[[{transcript:'模拟识别'}]]});
          this.onend();
        }
      };
      Object.defineProperty(window,'speechSynthesis',{value:{
        cancel() { window.speech = ''; },
        speak(utterance) { window.speech = utterance.text; }
      }});
    });
    // Never contact a real model service, even when run against a full install.
    await page.route('**/api/**', route => route.fulfill({
      status:503, contentType:'text/html', body:'<!DOCTYPE html>Static preview'
    }));
    await page.goto(url);
    const click = selector => page.click(selector);
    const select = async id => {
      await click('[data-task="' + id + '"]');
      assert.equal(await page.getAttribute('[data-task="' + id + '"]','aria-pressed'), 'true', id);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id);
    };
    const text = (selector, match) => page.locator(selector).filter({hasText:match}).waitFor();
    const unavailable = /本机服务|静态预览/;

    await select('semantic_similarity');
    await click('[data-ss-example="0"]');
    const input = await page.inputValue('#ssSentenceA');
    await click('#ssCompare');
    await text('#ssStatus', unavailable);
    assert.equal(await page.inputValue('#ssSentenceA'), input);
    await page.route('**/api/semantic/compare', route => route.abort(), {times:1});
    await click('#ssCompare');
    await text('#ssStatus','无法连接');
    await page.route('**/api/semantic/compare', route => {
      const {texts} = route.request().postDataJSON();
      return route.fulfill({json:{reference:texts[0], model:'mock', elapsed_ms:10,
        comparisons:[{text:texts[1], score:0.123}]}});
    });
    await click('#ssCompare');
    await text('#ssResult', '0.123');
    await click('#ssSwap');
    assert.equal(await page.inputValue('#ssSentenceB'), input);
    assert.ok(await page.isHidden('#ssResult'));

    await select('stt');
    await click('[data-lab-action="start-stt"]');
    assert.equal(await page.inputValue('#labText'), '模拟识别');
    await select('tts');
    await page.fill('#labText', '模拟朗读');
    await click('[data-lab-action="speak"]');
    assert.equal(await page.evaluate(() => window.speech), '模拟朗读');
    await click('[data-lab-action="stop-speak"]');
    assert.equal(await page.evaluate(() => window.speech), '');

    await select('speaker');
    await click('#speakerRecordEnroll');
    await text('#speakerStatus', '麦克风权限未允许');
    await click('#speakerRefresh');
    await text('#speakerStatus', unavailable);
    await page.route('**/api/speaker/session', route => route.fulfill({json:{session:'mock'}}));
    let profiles = null;
    await page.route('**/api/speaker/profiles', route => route.fulfill({json:{profiles}}));
    await click('#speakerRefresh');
    await text('#speakerStatus', '列表读取失败');
    profiles = [];
    await click('#speakerRefresh');
    await text('#speakerStatus', '已更新');

    await select('voice_dino');
    await click('#voiceDinoMic');
    await text('#voiceDinoStatus','麦克风权限未允许');
    await click('#voiceDinoKeyMode');
    await click('#voiceDinoStart');
    await click('#voiceDinoPause');
    await text('#voiceDinoStatus','已暂停');
    assert.doesNotMatch(await page.innerText('#voiceDinoStatus'),/麦克风/);
    await click('#voiceDinoPause');
    await text('#voiceDinoStatus','键盘');
    await click('#voiceDinoReset');
    await text('#voiceDinoStatus','键盘');

    await select('voice_assistant');
    await click('#vaMic');
    await text('#vaStatus','麦克风未获允许');
    await page.fill('#vaInput','保留原稿');
    await page.evaluate(() => {
      window.syntheticMic = true;
      const node = {connect(){}, disconnect(){}, gain:{}};
      window.AudioContext = class {
        audioWorklet = {addModule:async () => {}};
        resume() {}
        close() {}
        createMediaStreamSource() { return node; }
        createGain() { return node; }
      };
      window.AudioWorkletNode = class {
        port = {};
        connect() { window.audioPort = this.port; }
        disconnect() {}
      };
    });
    const record = async () => {
      await page.evaluate(() => { window.micStopped = false; });
      await click('#vaMic');
      await text('#vaMic','说完了');
      await page.evaluate(() => window.audioPort.onmessage({data:{pcm:new Uint8Array(32000),level:0}}));
      await click('#vaMic');
      await page.locator('#vaInput:enabled').waitFor();
      assert.ok(await page.evaluate(() => window.micStopped));
    };
    await record();
    await text('#vaStatus',unavailable);
    let transcript = {};
    await page.route('**/api/voice-assistant/transcribe', route => route.fulfill({json:transcript}));
    await record();
    await text('#vaStatus','未识别到文字');
    assert.equal(await page.inputValue('#vaInput'),'保留原稿');
    transcript = {text:'二十五乘以十二是多少'};
    await record();
    assert.equal(await page.inputValue('#vaInput'),transcript.text);
    assert.ok(await page.isVisible('#vaInput:focus'));
    await click('#vaExecute');
    await text('#vaEquation','= 300');

    for (const [id, step, count] of [
      ['neural_playground','#npStep','#npEpochLabel'],
      ['mnist_playground','#ldStep','#ldEpochLabel'],
      ['autoencoder','#aeStep','#aeEpochLabel'],
      ['gan','#ganStep','#ganRoundLabel'],
      ['diffusion','#dfStep','#dfRoundLabel'],
    ]) {
      await select(id);
      if (id === 'diffusion') await click('#dfTab2');
      await text(count,/0 \/ /);
      await click(step);
      await text(count,/1 \/ /);
    }
    await select('neural_connections');
    await click('#ncExample');
    await text('#ncScore', '4 / 4');
    await select('cnn');
    await click('#cnCompute');
    await click('#cnNextPatch');
    await text('#cnMapTag','第2 / 36格');
    await select('rnn');
    await click('#rnGuessLeft');
    await click('#rnNext');
    await text('#rnStepNote','已收到1条');
    await select('maze');
    await click('[data-maze-mode="learn"]');
    await click('#mzStep');
    await text('#mzStatus','第1步');
    await select('balance');
    await click('#blTabLearn');
    await click('#blBefore');
    await text('#blSceneTitle','训练前的AI');
    await select('neural_playground');
    await text('#npEpochLabel',/1 \/ /);
    assert.deepEqual(errors, []);
    console.log('OK: 16 text, speech, neural and reinforcement learning experiences at 390px');
  } finally { await context.close(); }
};

'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const site = 'http://127.0.0.1:' + Number(process.argv[2] || 8001);

// Cross-series navigation and keyboard checks on a narrow touch viewport.
async function checkEditor(page) {
  const editor = page.locator('#coursesPage textarea.ml-code-editor').first();
  const source = await editor.inputValue();
  if (!await editor.isVisible()) {
    const helper = page.locator('#coursesPage details:not([open])')
      .filter({has: page.locator('textarea.ml-code-editor')}).first();
    await helper.locator('summary').first().tap();
  }
  await editor.focus();
  await editor.selectText();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await editor.inputValue(), source, 'Shift+Tab must not replace selected code');
  assert.ok(await editor.evaluate(e => e !== document.activeElement));
  await editor.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  assert.ok(await editor.evaluate(e => e !== document.activeElement));
  assert.equal(await editor.inputValue(), source);
  if (await editor.evaluate(e => e.id.startsWith('mliCode-'))) {
    await editor.focus();
    await editor.evaluate(e => e.setSelectionRange(0, 0));
    await page.keyboard.press('Tab');
    assert.equal(await editor.inputValue(), '    ' + source);
  }
}

async function checkRecorder(page) {
  // Supply synthetic bytes at the recorder boundary. No device is accessed.
  await page.route('**/api/voice-assistant/transcribe', route =>
    route.fulfill({status: 503, contentType: 'text/html', body: '<p>Unavailable</p>'}));
  const result = await page.evaluate(async () => {
    const events = [];
    const recorder = new window.CourseRecorder(event => events.push(event), () => {});
    recorder.phase = 'recording';
    recorder.session = {chunks: [new Uint8Array(16000)]};
    await recorder.finish();
    return events.at(-1);
  });
  assert.equal(result.phase, 'idle');
  assert.match(result.message, /本机服务.*文字备用/);
}

async function checkMobile(browser) {
  const page = await browser.newPage({
    hasTouch: true, viewport: {width: 390, height: 844}, reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', error => errors.push([page.url(), error.stack]));
  page.setDefaultTimeout(10000);
  try {
    await page.goto(site);
    await checkRecorder(page);
    await page.tap('#heroCourses');
    const rows = page.locator('#coursesPage .course-outline-card, #coursesPage .ml-outline article');
    let total = 0;
    for (const series of ['intro', 'machine', 'neural', 'decision']) {
      await page.tap('[data-series=' + series + '] [data-action=series-list]');
      const count = series === 'intro' ? 12 : 20;
      assert.equal(await rows.count(), count);
      for (let i = 0; i < count; i++) {
        const label = series + ' ' + (i + 1);
        const row = rows.nth(i), open = row.locator('button').first();
        const title = await row.locator('h3, h2, h4, strong').first().innerText();
        await open.tap();
        const heading = page.locator('#coursesPage .course-lesson-top h1');
        assert.ok((await heading.innerText()).startsWith(title), label);
        assert.ok(await heading.evaluate(h => {
          const box = h.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth;
        }), label + ' heading or width');
        if (series !== 'intro') {
          const hash = '#' + await heading.getAttribute('id');
          assert.equal(new URL(page.url()).hash, hash, label);
          const links = page.locator('#coursesPage .ml-chapter-nav a');
          const targets = await links.evaluateAll(nodes => nodes.map(a => {
            const chapter = document.getElementById(a.hash.slice(1));
            return chapter?.matches('.ml-chapter') && a.hash;
          }));
          assert.ok(targets.length > 1 && targets.every(Boolean), label);
          assert.equal(new Set(targets).size, targets.length);
          total += targets.length;
          await checkEditor(page);
          await links.nth(1).tap();
          const current = targets[1];
          const atChapter = id => location.hash === id && document.activeElement.id === id.slice(1) &&
            document.querySelector('.ml-chapter-nav [aria-current="location"]')?.hash === id;
          await page.waitForFunction(atChapter, current);
          // A fresh document must work even if no prerequisite lesson has run.
          await page.reload();
          await page.waitForFunction(atChapter, current);
          assert.equal(await heading.getAttribute('id'), hash.slice(1), label);
          if (i === 0 || i === 3 || i === count - 1) {
            await page.goBack();
            await page.waitForFunction(id => location.hash === id && scrollY === 0, hash);
            await page.goForward();
            await page.waitForFunction(atChapter, current);
          }
        }
        await page.locator('#coursesPage .course-lesson-top button').first().tap();
        await open.waitFor();
        assert.ok(await open.evaluate(b => {
          const box = b.getBoundingClientRect();
          return document.activeElement === b && box.top >= 0 && box.bottom <= innerHeight;
        }), label + ' return to row');
        assert.ok(!new URL(page.url()).hash.includes('Chapter'), label);
      }
      await page.tap('[data-page=courses]');
    }
    assert.deepEqual(errors, []);
    console.log('Mobile OK: 72 units, ' + total + ' chapter links, focus and history');
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await checkMobile(browser);
    for (const name of ['machine', 'neural', 'decision']) {
      await require('./notes_' + name + '.cjs')(browser, site);
      console.log(name + ' OK: 4 intro and 20 advanced lessons');
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

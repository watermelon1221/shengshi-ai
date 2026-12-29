// Start scripts/preview.py, then run NODE_PATH=.local/node_modules node tests/experience_audit.cjs [port]
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8010);

async function catalog(browser, width) {
  const page = await browser.newPage({
    viewport:{width, height:844}, hasTouch:width < 720, reducedMotion:'reduce'
  });
  try {
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    const cards = page.locator('#taskGrid [data-task]');
    const tasks = await cards.evaluateAll(nodes => nodes.map(n => n.dataset.task));
    assert.equal(tasks.length, 48);
    assert.equal(new Set(tasks).size, tasks.length);
    for (const id of tasks) {
      const card = page.locator('#taskGrid [data-task="' + id + '"]');
      if (width < 720) await card.tap();
      else await card.click();
      assert.equal(await card.getAttribute('aria-pressed'), 'true', id);
      const state = await page.evaluate(() => ({
        target:document.querySelector('.hero-action').hash,
        panels:Array.from(document.querySelectorAll('#experiencePage [id$="Workspace"], #workspace'))
          .filter(n => n.getClientRects().length).map(n => '#' + n.id),
        overflow:document.documentElement.scrollWidth - innerWidth
      }));
      assert.deepEqual(state.panels, [state.target], id + ' must link to its only visible workspace');
      assert.ok(state.overflow <= 0, id + ' overflows by ' + state.overflow + 'px at ' + width);
    }
    assert.deepEqual(errors, []);
    console.log('OK:', width, '48 distinct experiences, visible workspace and homepage link');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    await catalog(browser, 1366);
    await catalog(browser, 390);
    await require('./experience_vision.cjs')(browser, url);
    await require('./experience_neural.cjs')(browser, url);
    await require('./experience_ml.cjs')(browser, url);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

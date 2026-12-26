// node tests/attention_check.cjs
// Optional Chrome + Playwright exercise with local course assets: append the server port.
'use strict';
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const K = require('../static/nn-attention-core.js');
const C = require('../static/nn-attention-content.js');
const example = C.scalarExample;
const reference = require('../docs/evidence/http.json').find(record => record.case === 'attention');
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-6, actual + ' ≠ ' + expected);

assert.equal(example.history.answer, reference.response.answer);
assert.equal(example.history.model, reference.response.model);
const original = K.checkScalar(example, [2, 4, 10], 7);
original.terms.forEach((term, i) => close(term, [0.4, 1.2, 5][i]));
close(original.weightSum, 1);
close(original.output, 6.6);
assert.equal(original.matches, false);
assert.equal(original.history.matches, false);
const changed = K.checkScalar(example, [2, 4, 8], 5.6);
close(changed.output, 5.6);
assert.equal(changed.matches, true);
assert.equal(changed.history, null);
const [vector] = K.multiply([example.weights], [[1, 0], [1.5, 1], [0.5, 1]]);
close(vector[0], 0.9);
close(vector[1], 0.8);
console.log('OK: scalar outputs 6.6 and 5.6, original vector (0.9, 0.8), historical reply.');

async function checkPage(browser, viewport, url) {
  const page = await browser.newPage({viewport});
  const unexpected = [];
  page.on('pageerror', error => unexpected.push(error.message));
  page.on('request', request => {
    if (/\/api\/lab|http\.json/.test(request.url())) unexpected.push(request.url());
  });
  await page.goto(url);
  await page.click('[data-page="courses"]');
  await page.hover('#sidebarToggle');
  await page.click('[data-course-view="neural"]');
  await page.mouse.move(viewport.width - 10, viewport.height - 10);
  await page.keyboard.press('Escape');
  await page.locator('[data-nnn1-action="open-attention"]').press('Enter');
  await page.click('a[href="#nna16Chapter-2"]');
  await page.click('[data-nna16-visual="play"]');
  await page.locator('#nna16Output b').waitFor();
  assert.match(await page.innerText('#nna16Output'), /1\.217973/);

  const guess = page.locator('#nna16Guess');
  const result = page.locator('#nna16ScalarResult');
  const submit = page.locator('#nna16ScalarVisual button[type="submit"]');
  await submit.click();
  assert.equal(await result.textContent(), '');
  await guess.fill('7');
  await submit.click();
  assert.equal(await result.locator('blockquote').textContent(), reference.response.answer);
  assert.match(await result.innerText(), /0\.4 \+ 1\.2 \+ 5 = 6\.6/);
  assert.match(await result.innerText(), /0\.2 \+ 0\.3 \+ 0\.5 = 1/);
  await guess.fill('6.6');
  assert.equal(await result.textContent(), '');
  await guess.press('Enter');
  assert.match(await result.innerText(), /结果一致/);
  await page.fill('[data-nna16-value="2"]', '8');
  assert.equal(await guess.inputValue(), '');
  assert.equal(await result.textContent(), '');
  await guess.fill('5.6');
  await submit.click();
  assert.match(await result.innerText(), /0\.4 \+ 1\.2 \+ 4 = 5\.6/);
  assert.equal(await result.locator('blockquote').count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.click('[data-nna16-action="all"]');
  await page.locator('#nna16CellState-compare').filter({hasText: '运行完成'}).waitFor({timeout: 180000});
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.click('[data-nna16-action="download"]'),
  ]);
  const notebook = JSON.parse(await readFile(await download.path(), 'utf8'));
  const code = notebook.cells.filter(cell => cell.cell_type === 'code');
  assert.deepEqual(code.map(cell => cell.execution_count), [1, 2, 3]);
  assert.ok(code.every(cell => cell.outputs.length && cell.outputs.every(o => o.output_type !== 'error')));
  const record = notebook.metadata.shengshi.evidence;
  assert.equal(record.reflection.questions.application, C.reflection.application);
  close(record.visual.scalar.result.output, 5.6);
  assert.equal(record.visual.scalar.result.history, null);
  await page.click('#nna16Original');
  assert.equal(await page.inputValue('[data-nna16-value="2"]'), '10');
  assert.equal(await result.textContent(), '');
  assert.deepEqual(unexpected, []);
  await page.close();
  console.log('OK:', viewport.width, 'px, animation, recalculation, three Python cells and Notebook.');
}

if (process.argv[2]) (async () => {
  const browser = await require('playwright').chromium.launch({channel: 'chrome'});
  try {
    const url = 'http://127.0.0.1:' + Number(process.argv[2]) + '/';
    await checkPage(browser, {width: 1366, height: 768}, url);
    await checkPage(browser, {width: 767, height: 886}, url);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

// Optional: npm install --prefix .local playwright
// Start the site, then NODE_PATH=.local/node_modules node tests/course_assets.cjs [port]
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const site = 'http://127.0.0.1:' + Number(process.argv[2] || 8001) + '/';

async function selectSeries(page, name) {
  await page.hover('#sidebarToggle');
  await page.click('[data-course-view="' + name + '"]');
  const {width, height} = page.viewportSize();
  await page.mouse.move(width - 10, height - 10);
  await page.keyboard.press('Escape');
}

async function check(browser, viewport) {
  const page = await browser.newPage({viewport});
  const errors = [];
  const assets = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => assets.push(new URL(request.url()).pathname));
  page.setDefaultTimeout(5000);

  // Hold one lesson mid-load, switch series and release it. A late result must
  // never replace the new series. Then fail the next lesson once and retry.
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  const core = '/static/nn-activation-core.js';
  const content = '/static/nn-activation-content.js';
  await page.route('**/nn-hidden-core.js*', async route => {
    await waiting;
    await route.continue();
  });
  await page.route('**' + content + '*', route => route.abort(), {times: 1});
  await page.route('**/vendor/katex-*/katex.min.js*', route => route.abort());
  await page.goto(site);
  const deferred = await page.locator('template[data-course-module]').evaluateAll(templates =>
    templates.flatMap(t => [...t.content.children].map(e =>
      (e.getAttribute('src') || e.getAttribute('href')).split('?')[0])));
  assert.ok(deferred.length > 200);
  assert.deepEqual(deferred.filter(path => assets.includes(path)), []);
  await page.click('[data-page="courses"]');
  await selectSeries(page, 'neural');
  const before = await page.evaluateHandle(() => window.NNHiddenCourse);
  await page.locator('[data-nnn1-action="open-hidden"]').press('Enter');
  await page.getByText('正在加载本课讲义和实验…').waitFor();
  await selectSeries(page, 'machine');
  release();
  await page.waitForFunction(original => window.NNHiddenCourse !== original, before);
  await page.locator('[data-ml-action="open-intro"]').first().waitFor();
  // Returning to this series reopens the last lesson.
  await selectSeries(page, 'neural');
  await page.locator('#coursesPage .course-lesson-top button').first().press('Enter');
  await page.locator('[data-nnn1-action="open-activation"]').press('Enter');
  await page.getByRole('button', {name: '重新加载本课'}).press('Enter');
  const back = page.locator('#coursesPage .course-lesson-top button').first();
  await back.press('Enter');
  assert.equal(assets.filter(path => path === core).length, 1);
  assert.equal(assets.filter(path => path === content).length, 2);
  assert.ok(!assets.includes('/static/nn-embedding.js'));

  for (const series of ['machine', 'neural', 'decision']) {
    await selectSeries(page, series);
    const lessons = page.locator('#coursesPage .ml-outline article button');
    assert.equal(await lessons.count(), 20);
    const visited = new Set();
    for (let i = 0; i < 20; i++) {
      await lessons.nth(i).press('Enter');
      const heading = page.locator('#coursesPage .course-lesson-top h1');
      visited.add(await heading.innerText());
      if (series === 'neural' && i === 15) {
        const formula = page.locator('#coursesPage [data-tex]').first();
        assert.ok(await formula.evaluate(el => el.matches(':empty') && el.dataset.tex.length > 0 &&
          !['none', 'normal', '""'].includes(getComputedStyle(el, '::before').content)));
      }
      assert.ok(await page.locator('#coursesPage .ml-code-card').count() > 0);
      await back.press('Enter');
    }
    assert.equal(visited.size, 20);
  }
  assert.deepEqual(deferred.filter(path => !assets.includes(path)), []);
  for (const path of deferred) {
    assert.equal(assets.filter(p => p === path).length, path === content ? 2 : 1, path);
  }
  assert.deepEqual(errors, []);
  console.log(viewport.width, 'OK: 60 lessons, lazy loading, navigation, retries and reuse');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await check(browser, {width: 1366, height: 768});
    await check(browser, {width: 767, height: 886});
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

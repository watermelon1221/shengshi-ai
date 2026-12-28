// Optional browser regression. Start the local site, then run with Playwright and Chrome:
// NODE_PATH=.local/node_modules node tests/course_entry.cjs [port]
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const site = 'http://127.0.0.1:' + Number(process.argv[2] || 8001) + '/';

async function sidebar(page, view) {
  await page.hover('#sidebarToggle');
  await page.click('[data-course-view="' + view + '"]');
  await page.mouse.move(page.viewportSize().width - 10, 100);
  await page.keyboard.press('Escape');
}

async function catalog(page) {
  await page.goto(site);
  await page.click('[data-page="courses"]');
  const cards = page.locator('.course-series');
  const counts = [12, 20, 20, 20];
  assert.deepEqual(await cards.locator('header>span:last-child').allTextContents(), ['12 节课','20 个单元','20 节课','20 节课']);
  assert.equal(await cards.nth(1).locator('.course-pick').innerText(), '推荐 · 第 01 单元');
  const expected = ['AI入门与应用', '机器学习入门', '神经网络与生成', '强化学习与智能决策'];
  assert.deepEqual(await cards.locator('h2').allTextContents(), expected);
  const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(await noOverflow());
  const views = ['intro', 'machine', 'neural', 'decision'];
  for (const i of [2, 0, 1, 3]) {
    const card = cards.nth(i);
    const title = await card.locator('h3').innerText();
    await card.locator('[data-action="series-start"]').click();
    await page.waitForSelector('#coursesPage .course-lesson-top h1');
    assert.equal(await page.innerText('#coursesPage h1'), title);
    assert.equal(await page.getAttribute('#coursesSecondaryNav .active','data-course-view'), views[i]);
    await sidebar(page, 'overview');
    await card.locator('[data-action="series-list"]').click();
    assert.equal(await page.innerText('#coursesPage h1'), expected[i]);
    assert.equal(await page.locator('.course-outline-card, .ml-outline article').count(), counts[i]);
    assert.ok(await noOverflow());
    await sidebar(page, 'overview');
  }
  await page.click('[data-page="experience"]');
  assert.ok(await page.isVisible('#surfWorkspace'));
}

async function lessonLinks(page) {
  const title = '#nna16Title';
  const chapter = '#nna16Chapter-2';
  const entry = '[data-nnn1-action="open-attention"]';
  const waitAt = (tab, selector) => tab.waitForFunction(id => {
    const target = document.querySelector(id);
    if (!target || location.hash !== id) return false;
    const {top} = target.getBoundingClientRect();
    const bar = document.querySelector('.topbar').getBoundingClientRect();
    if (id === '#nna16Title') return scrollY === 0 && top >= bar.bottom &&
      document.querySelector('#nna16Chapter-0 h2').getBoundingClientRect().bottom < innerHeight;
    const links = document.querySelector('.ml-chapter-nav').getBoundingClientRect();
    return links.top >= bar.bottom && top >= links.bottom && top < innerHeight / 2;
  }, selector);
  const waitOutline = () => page.waitForFunction(selector => {
    const button = document.querySelector(selector);
    return location.hash === '#neuralOutline' && document.activeElement === button &&
      button.getBoundingClientRect().bottom < innerHeight;
  }, entry);

  await page.click('[data-page="courses"]');
  await page.click('[data-series="neural"] [data-action="series-list"]');
  await page.locator(entry).scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(() => scrollY > 500));
  await page.click(entry);
  await waitAt(page, title);
  const heading = await page.locator(title).elementHandle();
  await page.click('a[href="' + chapter + '"]');
  await waitAt(page, chapter);
  assert.ok(await heading.evaluate(node => node.isConnected));
  assert.equal(await page.getAttribute('.ml-chapter-nav [aria-current]', 'href'), chapter);
  const copied = page.url();
  await page.evaluate(() => scrollBy(0, 850));
  await page.reload();
  await waitAt(page, chapter);
  await page.goBack();
  await waitAt(page, title);
  await page.goBack();
  await waitOutline();
  await page.goForward();
  await waitAt(page, title);
  await page.goForward();
  await waitAt(page, chapter);
  await page.click('[data-nna16-action="back"]');
  await waitOutline();
  await page.goBack();
  await waitAt(page, chapter);
  await page.goForward();
  await waitOutline();

  const other = await page.context().newPage();
  await other.goto(copied);
  await waitAt(other, chapter);
  await other.goto(site + '#nna16Chapter-99');
  await waitAt(other, title);
  await other.goto(site + '#surfWorkspace');
  await other.waitForSelector('#surfWorkspace');
  assert.ok(await other.isHidden('#coursesPage'));
  await other.close();
  // Hold a real lesson save at the HTTP boundary. Never create a dataset.
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/datasets', r => r.fulfill({json: []}));
  await page.route('**/lesson-02/materials.json', r => r.fulfill({json: []}));
  await page.route('**/api/courses/lesson-two/datasets', async route => {
    await held;
    await route.fulfill({status: 503, json: {detail: '模拟保存结束'}});
  });
  await sidebar(page, 'intro');
  await page.click('[data-action="lesson-two"]');
  await page.click('[data-l2-action="step"][data-value="2"]');
  await page.fill('[data-l2-field="name"]', '课程切换测试');
  await page.click('[data-l2-action="create"]');
  await page.waitForFunction(() => window.Courses.locked);
  const previous = page.url();
  try {
    await page.evaluate(hash => { location.hash = hash; }, chapter);
    await page.waitForFunction(url => location.href === url, previous);
    assert.ok(await page.isVisible('#l2Title'));
    assert.match(await page.innerText('#l2Status'), /正在保存/);
  } finally {
    release();
  }
  await page.waitForFunction(() => !window.Courses.locked);
  await page.goto(copied);
  await waitAt(page, chapter);

  // A pending worker keeps the running state deterministic even in static preview.
  await page.route('**/course-python-worker.js*', route => route.fulfill({
    contentType: 'application/javascript', body: 'self.onmessage = () => {};',
  }));
  await page.click('[data-nna16-action="all"]');
  await page.click('a[href="#nna16Chapter-0"]');
  await waitAt(page, '#nna16Chapter-0');
  assert.equal(await page.getAttribute('#coursesPage', 'aria-busy'), 'true');
  await page.click('[data-nna16-action="back"]');
  await waitOutline();
  await page.click(entry);
  assert.equal(await page.getAttribute('#coursesPage', 'aria-busy'), 'false');
  assert.match(await page.innerText('#nna16Status'), /已离开本课/);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const viewport of [{width: 1366, height: 768}, {width: 767, height: 886}]) {
      const context = await browser.newContext({viewport});
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(8000);
      await catalog(page);
      await lessonLinks(page);
      assert.deepEqual(errors, []);
      console.log(viewport.width, 'OK: four series, 72 entries, recommended lessons, sidebar, deep links, history, leave guard, surf');
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

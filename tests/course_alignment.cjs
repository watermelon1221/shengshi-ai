// Run against scripts/preview.py with Playwright and Chrome. No models needed.
'use strict';
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');

async function checkAlignment(browser, url) {
  const context = await browser.newContext({viewport:{width:1366, height:768}});
  context.setDefaultTimeout(8000);
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  try {
    const home = await context.newPage();
    await home.goto(url);
    await home.click('#heroCourses');
    await home.waitForURL(url + '/#courseOverview');
    const lead = home.locator('.pathway-lead');
    assert.match(await lead.innerText(), /第 01 课/);
    assert.equal(await lead.locator('.pathway-go').getAttribute('href'), '/static/studio.html#12');

    // Compare the two rendered pages, including the collapsed units.
    const route = await home.locator('.pathway-units a').evaluateAll(links => links.map(a => ({
      url:a.href, number:a.querySelector('span').textContent,
      title:[...a.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim(),
      source:a.querySelector('small').textContent
    })));
    assert.equal(route.length, 24);
    const extraUnit = home.locator('.pathway-units details').nth(2);
    await extraUnit.locator('summary').click();
    const [catalog] = await Promise.all([home.waitForEvent('popup'), home.click('.studio-gate')]);
    await catalog.waitForSelector('.tiles a');
    const tiles = catalog.locator('.tiles a');
    const directory = await tiles.evaluateAll(links => links.map(a => ({
      url:a.href, title:a.querySelector('h3').textContent, meta:a.querySelector('.tile-meta').textContent
    })));
    assert.deepEqual(directory, route.map(({url, number, title, source}, i) => {
      assert.equal(number, String(i + 1).padStart(2, '0'));
      return {url, title, meta:'第 ' + number + ' 课　·　' + source};
    }));
    assert.equal(await catalog.getAttribute('.begin-route', 'href'), '#12');
    assert.equal(await catalog.getAttribute('.demo a', 'href'), '#23');

    // Published hashes and displayed numbers are two separate lookup keys.
    const search = async (query, hash) => {
      await catalog.fill('#search', query);
      const found = await tiles.evaluateAll(nodes => nodes.map(a => a.hash));
      assert.deepEqual(found, hash ? [hash] : [], query);
    };
    for (const lesson of route) {
      const hash = new URL(lesson.url).hash;
      await search(lesson.number, hash);
      await search(lesson.title, hash);
    }
    await search('1', '#12');
    await search('23', '#31');
    await search('#17', '#17');
    await search('34', null);
    await search('#34', '#34');
    await search('第１７课', '#23');
    await search('第17课', '#23');
    await search('#23', '#23');
    await search('第 17 课', '#23');
    const objective = await tiles.locator('p').innerText();
    await catalog.setViewportSize({width:390, height:844});
    await tiles.click();
    await catalog.waitForSelector('#activity [name=verb]');
    assert.equal(catalog.url(), url + '/static/studio.html#23');
    const heading = '第 17 课 ' + route[16].title;
    assert.ok((await catalog.title()).startsWith(heading));
    assert.equal(await catalog.innerText('#title'), route[16].title);
    assert.ok(await catalog.isVisible('#theme'));
    assert.match(await catalog.innerText('#theme'), /第 17 课/);
    await catalog.click('#reason summary');
    const question = await catalog.innerText('#question');
    await catalog.fill('#notes', '阅读与整理');
    const [download] = await Promise.all([catalog.waitForEvent('download'), catalog.click('#export')]);
    assert.equal(download.suggestedFilename(), heading + '.txt');
    const notes = await readFile(await download.path(), 'utf8');
    assert.deepEqual(notes.trim().split(/\r?\n\r?\n/), [heading, objective, question, '阅读与整理']);

    // Both tabs may be visible side by side. Do not reload the original page.
    await lead.locator('.pathway-go[href="/static/studio.html#23"]').waitFor();
    assert.equal(await lead.locator('h1').innerText(), route[16].title);
    assert.match(await lead.innerText(), /第 17 课/);
    assert.equal(await lead.locator('.pathway-reset').getAttribute('href'), '/static/studio.html#12');
    assert.ok(await extraUnit.evaluate(unit => unit.open), 'Resume must preserve expanded units');

    // Supplementary material has a separate numbering system. Check each
    // recommendation against its outline, then open the legacy attention lesson.
    await home.bringToFront();
    const series = [
      ['intro', 12, 1, '第 1 课'], ['machine', 20, 1, '第 01 单元'],
      ['decision', 20, 1, '第 1 课'], ['neural', 20, 16, '第 16 课']
    ];
    for (const [view, count, pick, label] of series) {
      const card = home.locator('[data-series="' + view + '"]');
      const title = await card.locator('h3').innerText();
      const name = await card.locator('h2').innerText();
      assert.ok((await card.locator('.course-pick').innerText()).includes(label), name);
      await card.locator('[data-action=series-list]').click();
      assert.equal(await home.innerText('#coursesPage h1'), name);
      const rows = home.locator('.course-outline-card, .ml-outline article');
      assert.equal(await rows.count(), count);
      assert.ok((await rows.nth(pick-1).innerText()).includes(title), name);
      await home.click('[data-page=courses]');
    }
    await home.click('[data-series=neural] [data-action=series-start]');
    await home.waitForURL(url + '/#nna16Title');
    assert.match(await home.innerText('#nna16Title'), /注意力/);
    // Updating the last-opened activity must not replace an open textbook.
    await catalog.goto(url + '/static/studio.html#14');
    await catalog.click('#sd-example');
    await catalog.click('#sd-train');
    const colors = await catalog.locator('#sd-ink option').allTextContents();
    assert.deepEqual(colors, ['蓝', '橙']);
    assert.ok((await catalog.innerText('#sd-main')).includes(colors.join('、')));
    assert.ok(await home.isVisible('#nna16Title'));
    await home.click('[data-page=courses]');
    assert.match(await lead.innerText(), /第 06 课/);
    await lead.locator('.pathway-go').click();
    await home.waitForURL(url + '/static/studio.html#14');
    assert.equal(await home.innerText('#title'), route[5].title);
    assert.deepEqual(errors, []);
    console.log('OK: course numbers, deep links, mobile export, cross-tab resume and supplementary outlines');
  } finally {
    await context.close();
  }
}

module.exports = checkAlignment;
if (require.main === module) {
  const {chromium} = require('playwright');
  (async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try { await checkAlignment(browser, 'http://127.0.0.1:' + Number(process.argv[2] || 8010)); }
    finally { await browser.close(); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}

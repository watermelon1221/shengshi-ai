// Run on the static preview. All data and training in these 16 experiences are local.
'use strict';
const assert = require('node:assert/strict');

// Headless tabs can stay visible even when another tab is focused.
async function switchAwayAndBack(page, control, start) {
  const hidden = value => page.evaluate(({value, start}) => {
    // Start and suspend in the same tick so even fast machines pause mid-job.
    if (value && start) document.querySelector(start).click();
    Object.defineProperty(document, 'hidden', {configurable:true, value});
    try { document.dispatchEvent(new Event('visibilitychange')); }
    finally { delete document.hidden; }
  }, {value, start});
  await hidden(true);
  assert.ok(await page.isDisabled(control), control + ' should pause');
  await hidden(false);
  assert.ok(await page.isEnabled(control), control + ' should recover');
}

module.exports = async function check(browser, url) {
  const context = await browser.newContext({viewport:{width:390, height:844}, reducedMotion:'reduce'});
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async id => {
    const card = page.locator('[data-task="' + id + '"]');
    await card.click();
    assert.equal(await card.getAttribute('aria-pressed'), 'true', id);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id);
  };
  const click = async (...ids) => {
    for (const id of ids) await page.click('#' + id);
  };
  const text = id => page.innerText('#' + id);
  try {
    await page.goto(url);
    await open('linear_regression');
    await click('lrTab2');
    const loss = Number(await text('lrLoss'));
    await click('lrStep');
    assert.ok(Number(await text('lrLoss')) < loss);
    await click('lrResetModel');
    assert.equal(Number(await text('lrLoss')), loss);

    await open('polynomial_regression');
    await click('prTab2', 'prStep');
    assert.equal(await text('prRound'), '1');
    await click('prResetModel');
    assert.equal(await text('prRound'), '0');

    await open('fitting');
    await click('ftTrain');
    await page.locator('[data-ft-guess="2"]').click({timeout:25000});
    await click('ftTab1', 'ftReveal');
    assert.match(await text('ftRevealStatus'), /成绩已揭晓/);
    assert.match(await text('ftFinding'), /验证误差/);

    await open('logistic_regression');
    await click('lgTab2', 'lgStep');
    assert.match(await text('lgUpdate'), /第1轮.*交叉熵/);
    await click('lgTrainReset');
    assert.equal(Number(await text('lgScore')), 0);

    await open('knn');
    await click('knTab2', 'knScaleDemo', 'knAnimate');
    await page.locator('#knDecision').filter({hasText:'品种B'}).waitFor();
    await page.selectOption('#knScale', '10');
    await click('knAnimate');
    await page.locator('#knDecision').filter({hasText:'品种A'}).waitFor();

    await open('svm');
    await click('svCheckManual', 'svReference');
    assert.match(await text('svManualFeedback'), /两侧各1\.5，通道宽3/);

    await open('decision_tree');
    await click('dtBestQuestion');
    const gain = Number(await text('dtGain'));
    assert.ok(gain > 0);
    await switchAwayAndBack(page, '#dtTab1');
    assert.equal(Number(await text('dtGain')), gain);
    await click('dtTab1', 'dtGrowOne');
    assert.match(await text('dtTreeSummary'), /2片叶子/);

    await open('random_forest');
    await click('rfTab2');
    await switchAwayAndBack(page, '#rfTab3', '#rfTrain');
    assert.match(await text('rfTrainStatus'), /训练已暂停/);
    await click('rfTrain');
    await page.locator('#rfTrainStatus').filter({hasText:'已保存方案'}).waitFor();
    assert.ok(await page.isDisabled('#dtTab1'), 'background workspace stayed inactive');
    await click('rfTab3');
    await page.selectOption('#rfGuess3', '0');
    await click('rfPredict');
    const votes = parseInt(await text('rfAppleVotes'), 10) + parseInt(await text('rfOrangeVotes'), 10);
    assert.equal(votes, 5);

    await open('naive_bayes');
    await switchAwayAndBack(page, '#nbTab0');
    await page.selectOption('#nbGuess0', 'tie');
    await click('nbPrior');
    assert.equal(await text('nbNoticeProbability'), '50.0%');
    assert.equal(await text('nbAdProbability'), '50.0%');

    await open('kmeans');
    await click('kmTab1', 'kmStep');
    const objective = Number(await text('kmLoss'));
    await click('kmStep');
    assert.ok(Number(await text('kmLoss')) < objective);
    await click('kmReset');
    assert.equal(await text('kmRounds'), '0');

    await open('data_preprocessing');
    await click('dpTab1', 'dpApplyMissing');
    assert.match(await text('dpComparisons'), /平均数填补\s+9\s+6\.000/);

    await open('pca');
    await click('pcTab2');
    const retained = async () => Number((await text('pcNumbers')).match(/([\d.]+)%/)[1]);
    const horizontal = await retained();
    await click('pcUseBest');
    assert.ok(await retained() > horizontal);

    await open('feature_engineering');
    await click('feTab1', 'feCalculate');
    assert.match(await text('feDetails'), /25\.00/, 'squared distance from (8,9) to (5,5)');

    await open('classification_metrics');
    await switchAwayAndBack(page, '#cmTab2');
    await click('cmTab2', 'cmSaveThreshold');
    assert.match(await text('cmComparisonRows'), /75\.0%\s+80\.0%\s+66\.7%\s+72\.7%/);

    await open('comprehensive_challenge');
    await click('ccNext0', 'ccPreview', 'ccNext1', 'ccTrain', 'ccValidate', 'ccSave', 'ccNext2', 'ccTest');
    assert.ok(await page.isDisabled('#ccTest'));
    assert.ok(await page.isDisabled('#ccTrain'));
    await click('ccNew');
    assert.equal(await text('ccGuideNumber'), '01');

    await open('traffic');
    await click('tfTabLearn');
    const title = await text('tfSceneTitle'), decision = await text('tfDecision');
    await click('tfBefore', 'tfPause');
    assert.notEqual(await text('tfDecision'), decision);
    await click('tfReset');
    assert.equal(await text('tfSceneTitle'), title);
    assert.equal(await text('tfDecision'), decision);
    assert.ok(await page.isHidden('#tfPause'));
    assert.deepEqual(errors, []);
    console.log('OK: 15 machine learning activities and traffic simulation, including tab recovery and resets');
  } finally {
    await context.close();
  }
};

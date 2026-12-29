'use strict';
const assert = require('node:assert/strict');
const knn = require('../static/course-lesson-six-core.js');

function checkTie(query, options, ids, label) {
  const result = knn.predict(knn.build(knn.train, options), query);
  assert.deepEqual(result.neighbors.map(p => p.id), ids);
  assert.equal(result.label, label);
}

// An equal-distance pair straddles the last vote. Training order breaks the tie.
checkTie({x: 3.7, y: 4.4}, {k: 1}, ['T03'], 1);
checkTie({x: 4.8, y: 3.2}, {k: 3}, ['T03', 'T10', 'T04'], 0);
checkTie({x: 8.5, y: 4.9}, {k: 7, unit: 'mm'},
  ['T05', 'T17', 'T01', 'T11', 'T06', 'T02', 'T04'], 0);
for (const unit of ['cm', 'mm']) {
  checkTie({x: 7.5, y: 6.4}, {k: 1, unit, normalize: true}, ['T02'], 1);
}

// A point just off the bisector must keep its real advantage.
checkTie({x: 3.7 - 1e-12, y: 4.4}, {k: 1}, ['T20'], 0);

// Independent reference in integer millimetres for every slider setting.
const cards = knn.train.map(p => ({x: p.x * 10, y: p.y * 10, id: p.id, label: p.label}));
const models = [1, 3, 5, 7].map(k => knn.build(knn.train, {k}));
let checks = 0;
for (let x = 20; x <= 120; x++) {
  for (let y = 10; y <= 90; y++) {
    const distance = p => (p.x - x) ** 2 + (p.y - y) ** 2;
    const sorted = cards.slice().sort((a, b) => distance(a) - distance(b));
    const query = {x: x / 10, y: y / 10};
    for (const model of models) {
      const result = knn.predict(model, query);
      const expected = sorted.slice(0, model.k);
      const description = 'x=' + query.x + ' y=' + query.y + ' k=' + model.k;
      assert.deepEqual(result.neighbors.map(p => p.id), expected.map(p => p.id), description);
      const votes = expected.filter(p => p.label === 1).length;
      assert.equal(result.label, Number(votes > model.k / 2), description);
      checks++;
    }
  }
}
console.log('OK: KNN tie-breaking, unit conversion, normalization and', checks, 'slider settings');

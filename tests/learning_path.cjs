const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const load = name => fs.readFileSync(__dirname + '/../static/' + name, 'utf8');
function setup(localStorage) {
  const window = {};
  vm.runInNewContext(load('learning-path.js'), {window, localStorage});
  return window.LearningPath;
}
const storage = new Map();
const path = setup({getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)});
const ids = Array.from(path.routes, r=>r.id);
assert.deepEqual(ids.slice().sort((a,b)=>a-b), Array.from({length:24}, (_,i)=>11+i));
assert.equal(ids[0], 12);
assert.equal(ids.at(-1), 34);
assert.equal(new Set(path.routes.map(r=>r.topic)).size, 5);
// Compare the teacher's printed order and the links teachers share with students.
const readGuide = name => fs.readFileSync(__dirname + '/../' + name + '.md', 'utf8');
const table = readGuide('docs/动手实验课表');
const rows = [...table.matchAll(/^\|\s*(\d+)\s*\|\s*\[([^\]]+)\]\(([^)]+)\)/gm)];
assert.equal(rows.length, path.routes.length, 'The teaching guide must list every lesson exactly once');
for (const [index, lesson] of path.routes.entries()) {
  const number = String(index + 1).padStart(2, '0');
  assert.equal(lesson.number, number);
  assert.deepEqual(rows[index].slice(1), [
    number, lesson.title, 'http://127.0.0.1:8001/static/studio.html#' + lesson.id
  ], 'Wrong number, title or permanent link for lesson ' + number);
}
for (const [name, port, expected] of [
  ['课堂试用与复测', 8010, [23]],
  ['识别与创作', 8001, [12, 11, 28, 26, 27]],
  ['课程文本模型', 8001, [27]],
  ['image-lab', 8001, [30, 31]]
]) {
  const guide = readGuide('docs/' + name);
  for (const id of expected) {
    const {number, title} = path.routes.find(row => row.id === id);
    const link = '[第 ' + number + ' 课「' + title + '」](http://127.0.0.1:' + port + '/static/studio.html#' + id + ')';
    assert.ok(guide.includes(link), name + ' must link to ' + link);
  }
}
for (const {id, title, guide, question} of path.routes) {
  assert.equal(guide.length, 4);
  for (const s of [title, question, ...guide]) assert.ok(s.trim(), String(id));
  if (path.prerequisites[id]) assert.ok(ids.slice(0, ids.indexOf(id)).includes(path.prerequisites[id]));
}
assert.equal(path.last(), undefined);
path.remember(32);
assert.equal(path.last().id, 32);
path.remember(999);
assert.equal(path.last(), undefined);
const unavailable = setup();
unavailable.remember(12);
assert.equal(unavailable.last(), undefined);
for (const [file, entry] of [['index.html','courses.js'], ['studio.html','studio.js']]) {
  const html = load(file);
  const i = html.indexOf('learning-path.js');
  assert.ok(i >= 0 && i < html.indexOf(entry));
}
console.log('OK: 24 lesson guides, published course links, five units, prerequisites, storage and entry points');

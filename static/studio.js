'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const {lessons,routes,source,moduleFor,remember} = window.LearningPath;
  // A missing optional file must not prevent other lessons in the same bundle from opening.
  const dependencies = {
    16: ['ml-metrics-core'],
    17: ['ml-gradient-core'],
    18: ['course-lesson-six-core'],
    19: ['ml-gradient-core'],
    20: ['nn-neuron-core'],
    21: ['nn-convolution-core'],
    22: ['nn-embedding-core'],
    23: ['nn-attention-core'],
    24: ['nn-attention-core'],
    25: ['nn-language-core'],
    28: ['voice-assistant-core', 'courses-recorder'],
    29: ['nn-diffusion-core'],
    32: ['rl-qlearning-core']
  };
  const mounts = new Map();
  window.Studio = {register(id, mount) { mounts.set(id, mount); }};
  const loads = new Map();
  if (window.NNAttentionCore) loads.set('/static/nn-attention-core.js', Promise.resolve());
  function load(name, css = false) {
    const url = '/static/' + name + (css ? '.css' : '.js');
    if (!loads.has(url)) loads.set(url, new Promise((resolve, reject) => {
      const el = document.createElement(css ? 'link' : 'script');
      if (css) { el.rel = 'stylesheet'; el.href = url; } else el.src = url;
      el.onload = () => resolve();
      el.onerror = () => { el.remove(); loads.delete(url); reject(new Error(name)); };
      document.head.append(el);
    }));
    return loads.get(url);
  }
  async function prepare(id) {
    const key = moduleFor(id);
    const file = key === 'art' ? 'prompt-lab' : 'studio-' + key;
    await Promise.all([load(file, true), ...(dependencies[id] || []).map(name => load(name))]);
    await load(file);
    if (key === 'art') return (root, signal) => window.PromptLab.mount(root, {mode:id, signal});
    if (!mounts.has(id)) throw new Error('missing activity ' + id);
    return mounts.get(id);
  }
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const link = (id, text) => {
    const node = element('a', text);
    node.href = '#' + id;
    return node;
  };
  const number = i => String(i + 1).padStart(2, '0');
  let selectedVerb = '阅读';
  function tryVerb(context) {
    selectedVerb = context;
    for (const btn of document.querySelectorAll('.sentence button')) {
      btn.setAttribute('aria-pressed', String(btn.textContent === context));
    }
    if (!window.NNAttentionCore) {
      $('attention').textContent = '未载入注意力计算文件。点击「追踪每一步乘加」可重试，其他实验仍可打开。';
      return;
    }
    const {words, alpha, output, X} = window.NNAttentionCore.row(context, 2);
    $('attention').replaceChildren();
    words.forEach((word, i) => {
      const bar = element('div', '');
      const track = element('span', '');
      const value = element('i', '');
      value.style.width = (alpha[i] * 100) + '%';
      track.append(value);
      bar.append(word, track, element('strong', (alpha[i] * 100).toFixed(1) + '%'));
      $('attention').append(bar);
    });
    $('vectors').textContent = '图书　(' + X[2].join(', ') + ')　→　(' + output.map(n => n.toFixed(3)).join(', ') + ')';
  }
  for (const btn of document.querySelectorAll('.sentence button')) btn.onclick = () => tryVerb(btn.textContent);

  let topicFilter = '';
  const lessonLabel = lesson => '第 ' + lesson.number + ' 课';
  const normalize = text => text.normalize('NFKC').trim().toLowerCase();
  function lessonFilter(query) {
    // Plain numbers follow the displayed course order. A hash denotes the permanent link.
    const ordinal = query.match(/^(?:第\s*)?(\d+)\s*课?$/);
    if (ordinal) return lesson => lesson === routes[Number(ordinal[1]) - 1];
    if (/^#\d+$/.test(query)) return lesson => '#' + lesson.id === query;
    return ({topic, title, objective, id}) =>
      normalize([topic, title, objective, source(id)].join(' ')).includes(query);
  }
  function filter() {
    const matches = lessonFilter(normalize($('search').value));
    let count = 0;
    $('groups').replaceChildren();
    lessons.forEach(([topic], topicIndex) => {
      if (topicFilter && topicFilter !== topic) return;
      const group = element('section', '', 'unit');
      const list = element('div', '', 'tiles');
      group.dataset.track = topicIndex;
      const heading = element('h2', '');
      heading.append(element('span', number(topicIndex)), topic);
      group.append(heading, list);
      routes.forEach(lesson => {
        const {id, title, objective} = lesson;
        if (lesson.topic !== topic || !matches(lesson)) return;
        count++;
        const tile = link(id, '');
        const meta = element('div', lessonLabel(lesson) + '　·　' + source(id), 'tile-meta');
        tile.append(meta, element('h3', title), element('p', objective), element('b', '进入课程 →'));
        list.append(tile);
      });
      if (list.childElementCount) $('groups').append(group);
    });
    $('matches').textContent = count ? '共 ' + count + ' 个实验' : '没找到相关实验，试试其他关键词或切换主题。';
    for (const btn of $('topics').children) btn.setAttribute('aria-pressed', String(btn.dataset.topic === topicFilter));
  }
  for (const name of ['', ...lessons.map(row => row[0])]) {
    const btn = element('button', name || '全部');
    btn.dataset.topic = name;
    btn.onclick = () => { topicFilter = name; filter(); };
    $('topics').append(btn);
  }
  const firstLesson = routes[0];
  $('beginRoute').href = '#' + firstLesson.id;
  $('beginRoute').textContent = '第一次来？从' + lessonLabel(firstLesson) + '「' + firstLesson.title + '」开始 →';
  $('summary').textContent = lessons.length + ' 个主题 · ' + routes.length + ' 个动手实验';
  $('search').oninput = filter;
  filter();

  // Only one prompt is visible. Experiments can replace it after a real action.
  function showGuide(lesson) {
    const [context, first, compare, concept] = lesson.guide;
    $('objective').textContent = context;
    $('explanation').textContent = concept;
    $('compareTask').textContent = compare;
    $('reason').open = false;
    let task = first, comparing = false;
    function update() {
      $('guideText').textContent = comparing ? compare : task;
      $('guideSwitch').textContent = comparing ? '← 回到实验' : '对照提示 →';
    }
    $('guideSwitch').onclick = () => { comparing = !comparing; update(); };
    $('activity').addEventListener('lessonhint', event => {
      task = event.detail || first;
      comparing = false;
      update();
    }, {signal: session.signal});
    update();
  }
  window.Studio.hint = (root, message) => {
    root.dispatchEvent(new CustomEvent('lessonhint', {bubbles:true, detail:message}));
  };

  function focusLab(on) {
    document.body.classList.toggle('lab-only', on);
    $('focusLab').setAttribute('aria-pressed', String(on));
    $('focusLab').textContent = on ? '返回课文' : '放大实验';
  }
  $('focusLab').onclick = () => {
    focusLab(!document.body.classList.contains('lab-only'));
    $('focusLab').scrollIntoView({block:'nearest'});
    if (document.body.classList.contains('lab-only')) window.scrollTo(0, 0);
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('lab-only')) {
      focusLab(false);
      $('focusLab').focus();
    }
  });
  let session, current;
  const drafts = new Map();
  function render() {
    session?.abort();
    session = new AbortController();
    const {signal} = session;
    const index = routes.findIndex(row => '#' + row.id === location.hash);
    current = routes[index];
    $('catalog').hidden = !!current;
    $('lesson').hidden = !current;
    document.body.classList.toggle('in-lesson', !!current);
    $('activity').replaceChildren();
    document.title = (current ? lessonLabel(current) + ' ' + current.title : '动手学 AI') + ' · 省实 AI';
    focusLab(false);
    $('lesson').dataset.lab = current?.id || '';
    window.scrollTo(0, 0);
    if (!current) {
      if (location.hash && location.hash !== '#courses') history.replaceState(null, '', '#courses');
      tryVerb(selectedVerb);
      $('catalog').querySelector('h1').focus({preventScroll:true});
      return;
    }
    const {id, title, topic, question} = current;
    $('theme').replaceChildren(lessonLabel(current), element('span', '　·　' + topic));
    $('title').textContent = title;
    $('title').focus({preventScroll:true});
    showGuide(current);
    $('source').textContent = source(id);
    $('question').textContent = question;
    $('notes').value = drafts.get(id) || '';
    $('export').disabled = !$('notes').value.trim();
    $('adjacent').replaceChildren();
    if (index > 0) $('adjacent').append(link(routes[index-1].id, '← ' + routes[index-1].title));
    const next = routes[index+1];
    $('adjacent').append(next ? link(next.id, '下一课 · '+next.title + ' →') : link('courses', '回到实验目录 →'));
    const activity = element('div', '正在准备实验…');
    $('activity').append(activity);
    prepare(id).then(mount => {
      if (signal.aborted) return;
      activity.replaceChildren();
      const mounted = mount(activity, signal, {verb:selectedVerb});
      remember(id);
      return mounted;
    }).catch(error => {
      if (signal.aborted) return;
      console.error(error);
      const message = moduleFor(id) === 'art'
        ? '当前版本未安装文生图页面。请确认已包含文生图组件并启动本机服务。'
        : '没有载入本课资源。请检查本地服务与课程文件，再试一次。';
      const retry = element('button', '重新加载');
      retry.onclick = render;
      activity.replaceChildren(element('p', message, 'lab-warn'), retry);
    });
  }
  $('notes').oninput = () => {
    drafts.set(current.id, $('notes').value);
    $('export').disabled = !$('notes').value.trim();
  };
  $('export').onclick = () => {
    const heading = lessonLabel(current) + ' ' + current.title;
    const text = [heading, current.objective, current.question, $('notes').value].join('\n\n');
    const href = URL.createObjectURL(new Blob([text], {type:'text/plain;charset=utf-8'}));
    const a = element('a', '');
    a.download = heading.replace(/[\\/:*?"<>|]/g, '') + '.txt';
    a.href = href;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
  };
  window.addEventListener('hashchange', render);
  window.addEventListener('pagehide', () => session?.abort());
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });
  render();
})();

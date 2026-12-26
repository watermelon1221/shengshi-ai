'use strict';
(() => {
  const $ = id => document.getElementById(id);
  // Stable links use the issue number. This order defines the learning route.
  const lessons = [
    ['看见与听见', [
      [12, '手写数字会认错吗？', '换一种写法，比较两次预测和分数。', '哪两个字形容易混淆？模型最有把握的一次一定正确吗？'],
      [11, '小字、模糊与 OCR', '逐行读一张通知，再改变清晰程度核对错字。', '哪一行的识别结果变了？对照原图说明可能的原因。'],
      [28, '语音助手错在哪一步？', '跟踪一次指令从转写、理解到执行的过程。', '这次用的是语音还是文字？第一个偏离预期的环节是什么？'],
      [26, '从通知图片找到答案', '把 OCR 原文和模型回答放回图片里逐项核实。', '活动改到哪里？如果看不到新教室，哪些信息还能确定？']
    ]],
    ['数据与判断', [
      [13, '建立条纹图像数据集', '采集、标注并修正数据，留出没参与训练的图。', '你发现了哪一种数据问题？它会影响哪一类预测？'],
      [14, '训练一个条纹分类器', '训练自己的模型，用未见图检查它依据什么判断。', '哪一张最难判断？下一轮你会补哪些训练样本？'],
      [15, '验证集帮你选方案', '只用验证集选方案，再打开留出的测试结果。', '选方案时看了哪些数据？再用测试集选一次会有什么风险？'],
      [16, '误报与漏报的代价', '移动判断阈值，数清四种结果并复算指标。', '准确率接近时，哪些错误的代价会左右你的选择？'],
      [33, '排行榜能直接比吗？', '统一样本比例和评价标准，再看谁的表现更好。', '原来两组各有多少难例？换成同样的比例后，排名怎样变化？']
    ]],
    ['模型怎样学习', [
      [18, '问问最近的邻居', '换一个位置或邻居数量，追踪距离与投票。', '写出参与投票的邻居。改变条件后，谁的票改变了结论？'],
      [17, '用一条直线预测', '移动直线的参数，核对预测值与误差。', '任选一个输入手算一次。远离现有样本时，预测还可靠吗？'],
      [19, '梯度下降要走多远？', '预测下一步，再比较不同步长下的损失。', '算出第一次更新。走一步变好能保证后面一直变好吗？'],
      [20, '一个神经元怎样判断', '改变输入、权重或偏置，追踪它们对输出的贡献。', '写出一次完整计算。哪个输入的影响大，为什么？'],
      [21, '卷积怎样发现边缘', '改变局部像素或卷积核，对照特征图。', '选一个输出格，复算局部乘加。另一个核突出什么特征？'],
      [32, '奖励会改变行动吗？', '尝试一次行动，比较反馈和下一次选择。', '哪次反馈改变了选择？怎样设计奖励才更符合目标？']
    ]],
    ['语言与 Transformer', [
      [22, '相似就一定同义吗？', '改写一句话，在向量分数与真实含义间找反例。', '给出一对分数可能很高而意思不同的句子，说明分数的局限。'],
      [23, '词语怎样借用上下文', '换一个上下文或查询词，追踪注意力权重和加权结果。', '哪个词的影响变大了？用一次加权和支撑解释。'],
      [24, '走进 Transformer', '沿着一次前向计算，检查信息可以从哪里传过来。', '你修改了哪一处？信息经过哪些环节，真实模型还有哪些结构？'],
      [25, '下一个词如何选出', '把候选概率与一次实际抽样分开，改变条件后再抽。', '第一名一定会被选中吗？复现实验时要保留哪些设置？']
    ]],
    ['创作与展示', [
      [27, '写一首校园小诗', '给出写作要求，对照真实初稿，说明评价和修改依据。', '哪些要求可以逐字核对？哪一句值得改，为什么？'],
      [29, '从噪声到结构', '比较加噪与去噪的中间状态，识别教学模型的边界。', '哪一步的差异最明显？这和根据文字生成图片有什么区别？'],
      [30, '用文字创作一张图', '写出主体和场景，对照生成的图，再修改描述。', '哪一处符合要求？你为解决哪一处偏差改动了描述？'],
      [31, '一次只改一个条件', '固定其余设置，记录两次真实输入与图片差异。', '这次只改变了什么？还有哪些随机或运行环境因素不能排除？'],
      [34, '展示我的分类作品', '重开先前训练的模型，用新图测试并分享模型的局限。', '用哪条新证据证明模型的能力？在哪种情形下不要依赖它？']
    ]]
  ];

  const routes = lessons.flatMap(([topic, items]) => items.map(([id, title, objective, question]) =>
    ({id, topic, title, objective, question})));
  const groups = {
    data: ['ml-metrics-core'],
    media: ['voice-assistant-core', 'courses-recorder'],
    math: ['ml-gradient-core', 'course-lesson-six-core', 'nn-neuron-core', 'nn-convolution-core',
      'nn-embedding-core', 'nn-attention-core', 'nn-language-core', 'nn-diffusion-core', 'rl-qlearning-core'],
    art: []
  };
  function moduleFor(id) {
    if ([13, 14, 15, 16, 33, 34].includes(id)) return 'data';
    if ([11, 12, 26, 27, 28].includes(id)) return 'media';
    if ([30, 31].includes(id)) return 'art';
    return 'math';
  }
  const labels = {
    11: '本机 OCR', 12: '手写输入', 26: '本机 OCR 和文本模型', 27: '本机文本模型',
    28: '可用文字参与', 30: '需要生图服务', 31: '需要生图服务'
  };
  const source = id => labels[id] || (moduleFor(id) === 'data' ? '浏览器实验' : '可复算的教学实验');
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
    await load(file, true);
    for (const name of groups[key]) await load(name);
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
  let selectedVerb;
  function tryVerb(context) {
    selectedVerb = context;
    if (!window.NNAttentionCore) {
      $('attention').textContent = '未载入注意力计算文件。请检查本机服务并刷新，其他实验仍可打开。';
      return;
    }
    const {words, alpha, output, X} = window.NNAttentionCore.row(context, 2);
    for (const btn of document.querySelectorAll('.sentence button')) {
      btn.setAttribute('aria-pressed', String(btn.textContent === context));
    }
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
  tryVerb('阅读');

  let topicFilter = '';
  function filter() {
    const query = $('search').value.trim().toLowerCase();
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
      routes.forEach(({id, topic:groupName, title, objective}) => {
        if (groupName !== topic || ![topic, title, objective, source(id)].join(' ').toLowerCase().includes(query)) return;
        count++;
        const tile = link(id, '');
        const meta = element('div', source(id), 'tile-meta');
        tile.append(meta, element('h3', title), element('p', objective), element('b', '进入实验 →'));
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
  $('summary').textContent = lessons.length + ' 个主题 · ' + routes.length + ' 个动手实验';
  $('search').oninput = filter;
  filter();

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
    $('activity').replaceChildren();
    document.title = (current?.title || '动手学 AI') + ' · 省实 AI';
    window.scrollTo(0, 0);
    if (!current) {
      if (location.hash && location.hash !== '#courses') history.replaceState(null, '', '#courses');
      $('catalog').querySelector('h1').focus({preventScroll:true});
      return;
    }
    const {id, title, objective, topic, question} = current;
    $('theme').textContent = number(index) + ' / ' + routes.length + '　' + topic;
    $('title').textContent = title;
    $('title').focus({preventScroll:true});
    $('objective').textContent = objective;
    $('source').textContent = source(id);
    $('question').textContent = question;
    $('notes').value = drafts.get(id) || '';
    $('export').disabled = !$('notes').value.trim();
    $('adjacent').replaceChildren();
    if (index > 0) $('adjacent').append(link(routes[index-1].id, '← ' + routes[index-1].title));
    const next = routes[index+1];
    $('adjacent').append(next ? link(next.id, next.title + ' →') : link('courses', '回到实验目录 →'));
    const activity = element('div', '正在准备实验…');
    $('activity').append(activity);
    prepare(id).then(mount => {
      if (signal.aborted) return;
      activity.replaceChildren();
      return mount(activity, signal, {verb:selectedVerb});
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
    const text = [current.title, current.objective, current.question, $('notes').value].join('\n\n');
    const href = URL.createObjectURL(new Blob([text], {type:'text/plain;charset=utf-8'}));
    const a = element('a', '');
    a.download = current.title.replace(/[\\/:*?"<>|]/g, '') + '.txt';
    a.href = href;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
  };
  window.addEventListener('hashchange', render);
  window.addEventListener('pagehide', () => session?.abort());
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });
  render();
})();

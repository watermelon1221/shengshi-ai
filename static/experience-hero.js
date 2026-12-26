'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const hero = $('experienceHero'), art = $('experienceHeroArt');
  if (!hero || !art) return;
  let visionArt = art.innerHTML;
  const ink = '#7560a9', muted = '#a191bd', green = '#7eaa98';
  const text = (x, y, value, size = 12, fill = ink) => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-family="inherit">${value}</text>`;
  const panel = (x, y, width, height, color = '#fffdfd') => `<rect x="${x}" y="${y + 5}" width="${width}" height="${height}" rx="12" fill="#b7a7ce" opacity=".08"/><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="12" fill="${color}" stroke="#ffffff" stroke-width="2"/>`;
  const line = (x1, y1, x2, y2, color = '#b5a2d4', extra = '') => `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="2" ${extra}/>`;
  const node = (x, y, r = 9, fill = '#e5dbf6') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="3"/>`;
  const arrow = (x, y, color = muted) => `<path d="M${x} ${y}h22m-6-5 6 5-6 5" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const svg = content => `<svg class="category-hero-svg" viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" focusable="false"><ellipse cx="181" cy="102" rx="154" ry="83" fill="none" stroke="#d8cde9" stroke-dasharray="4 6" opacity=".7"/><circle cx="316" cy="34" r="5" fill="#d5c5ed"/><path d="M25 55h10m-5-5v10M326 163h10m-5-5v10" stroke="#bca6d7" stroke-width="1.5"/>${content}</svg>`;

  const languageArt = () => svg(
    `<g transform="rotate(-5 139 93)">${panel(43, 22, 183, 119)}${text(60, 46, '一句话，更多表达', 10, muted)}<rect x="59" y="60" width="121" height="31" rx="9" fill="#eee6f8"/>${text(72, 80, '春风又绿校园柳', 13)}<path d="m72 91-8 9V88" fill="#eee6f8"/><path d="M60 111h99m-99 10h70" stroke="#cfc1e5" stroke-width="4" stroke-linecap="round"/></g>` +
    `<g transform="rotate(5 257 133)">${panel(194, 100, 123, 77, '#f2f8f3')}${text(209, 121, '中文 ⇄ English', 11, '#65947e')}${text(209, 149, 'Hello, AI!', 18, '#527e6b')}</g>`
  );
  const speechArt = () => {
    const bars = [12, 28, 19, 42, 63, 35, 73, 48, 24, 50, 31, 16];
    return svg(`${panel(33, 48, 288, 112, '#fcfdfc')}${bars.map((h, i) => `<rect x="${52 + i * 21}" y="${106 - h / 2}" width="7" height="${h}" rx="3.5" fill="${i % 3 ? '#c0b0df' : '#8fb7a4'}"/>`).join('')}` +
      `<g transform="rotate(-5 105 53)">${panel(55, 17, 111, 39)}${text(69, 42, '听见 · 说出', 14)}</g>` +
      `<circle cx="282" cy="150" r="32" fill="#eee6f8" stroke="#fff" stroke-width="4"/><rect x="274" y="129" width="16" height="26" rx="8" fill="#a28abc"/><path d="M268 146v3a14 14 0 0 0 28 0v-3m-14 17v9m-8 0h16" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`);
  };
  const neuralArt = () => {
    const layers = [[60, [61, 100, 139]], [124, [41, 80, 119, 158]], [188, [61, 100, 139]]];
    const edges = layers.slice(0, -1).map(([x, ys], i) => ys.map(y => layers[i + 1][1].map(nextY => line(x, y, layers[i + 1][0], nextY, '#d4c3e7')).join('')).join('')).join('');
    const cells = ['01110','11011','10001','11011','01110'];
    return svg(`${edges}${layers.map(([x, ys], i) => ys.map(y => node(x, y, 10, i === 1 ? '#ab93cc' : '#b7d1bd')).join('')).join('')}${arrow(210, 100)}` +
      `${panel(243, 47, 81, 105)}${text(253, 67, '生成图案', 10, muted)}${cells.flatMap((row, y) => [...row].map((v, x) => `<rect x="${254 + x * 12}" y="${79 + y * 12}" width="9" height="9" rx="2" fill="${v === '1' ? '#9c85c2' : '#eee8f6'}"/>`)).join('')}` + text(65, 188, '输入 → 连接与学习 → 输出', 11, muted));
  };
  const machineArt = () => svg(
    `${panel(43, 21, 253, 156)}<path d="M69 40v111h205" fill="none" stroke="#d5c9e3" stroke-width="2"/><path d="M70 118h201M70 80h201" stroke="#f0eaf5" stroke-width="1.5"/>` +
    `<path d="M80 138c43 1 61-45 103-44s56-22 80-45" fill="none" stroke="#9a80bf" stroke-width="3" stroke-linecap="round"/>` +
    [[84,133],[108,130],[123,108],[148,105],[168,92],[190,99],[215,79],[239,72],[261,45]].map(([x,y], i) => node(x,y,5,i % 2 ? '#a38ac8' : '#92b8a4')).join('') +
    `<g transform="rotate(5 275 156)">${panel(226, 137, 105, 38, '#f1f7ef')}${text(240, 161, '发现规律', 14, '#65917a')}</g>`
  );
  const reinforcementArt = () => {
    const tile = (x, y, fill) => `<rect x="${x}" y="${y}" width="29" height="29" rx="5" fill="${fill}"/>`;
    return svg(`${panel(45, 19, 208, 161)}${Array.from({length: 4}, (_, y) => Array.from({length: 5}, (_, x) => tile(61+x*36,35+y*34,(y===0&&x===3||y===2&&x===1||y===2&&x===3)?'#ddd5e9':'#f1edf7')).join('')).join('')}` +
      `<path d="M76 117V83h36V49h36m0 0v34h72v34" fill="none" stroke="#98b8a0" stroke-width="4" stroke-dasharray="4 6" stroke-linecap="round"/>` +
      `<path d="M76 119v-7m-4 4 4-4 4 4" fill="none" stroke="#688b75" stroke-width="2"/><rect x="64" y="130" width="25" height="20" rx="7" fill="#a68cc7"/><path d="M76 130v-7m-16 15v5m33-5v5" stroke="${ink}" stroke-width="2"/><circle cx="71" cy="139" r="2" fill="#fff"/><circle cx="81" cy="139" r="2" fill="#fff"/>` +
      `<path d="M219 112v32m0-32 18 6-18 7" fill="#a1bea7" stroke="#6d947c" stroke-width="2" stroke-linejoin="round"/>` +
      `<g transform="rotate(7 281 52)">${panel(254, 33, 73, 47, '#f4f8ef')}${text(268, 63, '+ 奖励', 16, '#719677')}</g>` + text(267, 133, '尝试', 12, muted) + text(267, 152, '学习', 12, ink));
  };
  const overviewArt = () => {
    const cards = [
      [42,28,'视觉', '<rect x="14" y="11" width="24" height="19" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 27 8-9 6 6 5-4" fill="none" stroke="currentColor" stroke-width="2"/>'],
      [143,13,'语言', '<path d="M14 11h26v18H24l-7 6v-6h-3Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19 17h16m-16 6h10" stroke="currentColor" stroke-width="2"/>'],
      [244,31,'语音', '<path d="M15 18v9m6-15v22m6-26v30m6-24v19m6-13v6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'],
      [54,112,'神经网络', '<path d="m17 12 20 10-20 12m0-22v22m20-12H17" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="17" cy="12" r="4" fill="currentColor"/><circle cx="17" cy="34" r="4" fill="currentColor"/><circle cx="37" cy="22" r="4" fill="currentColor"/>'],
      [155,102,'机器学习', '<path d="M13 10v26h29m-24-7 7-7 8 2 7-12" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="25" cy="22" r="3" fill="currentColor"/>'],
      [254,117,'强化学习', '<path d="M15 34V13h11v12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>']
    ];
    return svg(cards.map(([x,y,label,glyph],i) => `<g transform="translate(${x} ${y}) rotate(${i % 2 ? 4 : -5} 33 33)" color="${i % 2 ? green : '#a088bd'}">${panel(0,0,63,66,i % 2 ? '#f6faf5' : '#fdfbff')}${glyph}${text(10,55,label,10,i % 2 ? '#719982' : '#9a83b7')}</g>`).join(''));
  };
  const themes = {
    all: {key:'all',label:'省实 AI 实验室',title:'今天，',accent:'想试试什么？',page:'选一门课跟着学，或直接动手做实验。',description:['去上课，按步骤完成一次实验。','想自己试？从下方选择项目，或直接进入当前体验。'],art:overviewArt},
    '视觉智能': {key:'vision',label:'视觉智能 · 用图像发现世界',title:'让 AI 看见',accent:'你的世界。',page:'从一张图片开始，发现人工智能眼中的世界。',description:['识别万物，捕捉姿态，用身体来一场海上冒险。','不需要写代码，好奇心就是最好的开始。'],art:()=>visionArt},
    '自然语言': {key:'language',label:'自然语言 · 和文字交个朋友',title:'让 AI 读懂',accent:'字里行间。',page:'写诗、对话、翻译与提炼重点，体验语言的更多可能。',description:['给一个主题写首诗，聊聊想法，让中文和英文互相读懂。','从一句话开始，试试 AI 怎样理解和表达。'],art:languageArt},
    '语音智能': {key:'speech',label:'语音智能 · 听见你的想法',title:'让 AI 听见',accent:'你的声音。',page:'从说话与聆听开始，体验语音识别、合成和声纹比对。',description:['把声音变成文字，让文字开口说话，再用口令闯一关。','说一句、听一听，探索声音中的信息。'],art:speechArt},
    '神经网络与生成': {key:'neural',label:'神经网络与生成 · 看见学习的过程',title:'亲手搭网络，',accent:'看懂 AI 怎样学。',page:'从一个神经元出发，探索网络如何识别、记忆与生成。',description:['调一调连接权重，看数字被识别，让噪声慢慢变成图案。','把看不见的计算，变成可以亲手操作的实验。'],art:neuralArt},
    '机器学习': {key:'machine',label:'机器学习 · 做一位数据侦探',title:'从数据中，',accent:'找到规律。',page:'画一条线、分一组数据，在动手比较中理解机器学习。',description:['让直线贴近散点，让相似样本聚在一起，比较模型的判断。','亲手改参数，用新数据检验你的发现。'],art:machineArt},
    '强化学习': {key:'reinforcement',label:'强化学习 · 尝试之后，再进步一点',title:'在一次次尝试中，',accent:'学会更好的选择。',page:'走迷宫、保持平衡、指挥交通，观察 AI 怎样从奖励中学习。',description:['让机器人找到出口，让小车保持平衡，让路口少些等待。','先自己挑战，再看 AI 怎样通过试错积累经验。'],art:reinforcementArt}
  };
  function render(category) {
    const theme = themes[category] || themes.all;
    if (!hero.dataset.heroTheme) visionArt = art.innerHTML;
    if (hero.dataset.heroTheme === theme.key) return;
    hero.dataset.heroTheme = theme.key;
    hero.setAttribute('aria-label', category === 'all' ? 'AI体验总览' : `${category}体验介绍`);
    $('experiencePageDescription').textContent = theme.page;
    $('experienceHeroLabel').textContent = theme.label;
    const accent = document.createElement('span');accent.textContent = theme.accent;
    $('experienceHeroTitle').replaceChildren(document.createTextNode(theme.title), accent);
    $('experienceHeroDescription').replaceChildren(document.createTextNode(theme.description[0]), document.createElement('br'), document.createTextNode(theme.description[1]));
    art.innerHTML = theme.art();
  }
  window.ExperienceHero = {render};
})();

'use strict';

const ICONS = {
  sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/><path d="m20 2 .8 2.2L23 5l-2.2.8L20 8l-.8-2.2L17 5l2.2-.8Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  book: '<path d="M12 5v16m0-16C8 2 4 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-2-7-1-10 1Z"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3v.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  'arrow-right': '<path d="M4 12h15m-5-5 5 5-5 5"/>',
  aperture: '<circle cx="12" cy="12" r="9"/><path d="m14 3 4 7-4 7H6l-4-7m20 4h-8l-4-7m-8 7h8l4 7m-8-4 4-7h8"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5-8 11m-5-5 4-4 4 4"/>',
  scan: '<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4M7 12h10M12 7v10"/>',
  pose: '<circle cx="12" cy="4" r="2"/><path d="m4 8 8 3 8-3m-8 3v5m0 0-5 6m5-6 5 6"/>',
  hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v7-9a1.5 1.5 0 0 1 3 0v9-7a1.5 1.5 0 0 1 3 0v8-4a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-13 4l-4-6a1.5 1.5 0 0 1 2-2l3 3"/>',
  face: '<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4M8 9v1m8-1v1m-7 5c2 2 4 2 6 0"/>',
  pen: '<path d="m15 4 5 5M4 16l-1 5 5-1L21 7a2 2 0 0 0-4-4Z"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  camera: '<path d="M4 6h3l2-3h6l2 3h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  'image-plus': '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7m-7-7h8m-4-4v8M3 16l5-5 6 6 3-3 4 4"/><circle cx="8" cy="7" r="1"/>',
  refresh: '<path d="M20 8A9 9 0 0 0 4 5L2 8m0-5v5h5m-3 8a9 9 0 0 0 16 3l2-3m-5 0h5v5"/>',
  shield: '<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Zm-4 9 3 3 5-5"/>',
  bulb: '<path d="M9 18v3h6v-3m-6-2c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7ZM9 18h6"/>',
  leaf: '<path d="M20 3C8 1 1 8 5 16c4 8 17 4 15-13ZM4 21l11-11m-8 8v-5m3 2h5"/>',
  download: '<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h3v3h3v3M14 20v-3"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 0-4H12a2 2 0 0 1 0-4h2a7 7 0 0 0-2-10Z"/><circle cx="7" cy="10" r="1"/><circle cx="9" cy="6" r="1"/><circle cx="14" cy="6" r="1"/>',
  chat: '<path d="M4 5h16v11H8l-4 4Z"/><path d="M8 9h8M8 13h5"/>',
  text: '<path d="M5 5h14M8 5v14m-3 0h6M14 10h5m-2-3v10"/>',
  mic: '<rect x="8" y="3" width="8" height="12" rx="4"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"/>',
  volume: '<path d="M4 10v4h4l5 4V6l-5 4Zm12 1a3 3 0 0 1 0 2m2-5a7 7 0 0 1 0 8"/>'
};
ICONS.surf = '<path d="M2 16c3-4 5 4 8 0s5 4 8 0 4 0 4 0M2 21c3-4 5 4 8 0s5 4 8 0 4 0 4 0M7 12c0-5 4-9 9-9-2 2-2 5 0 7 2 2 4 2 6 1"/>';
const $ = (id) => document.getElementById(id);
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.sparkles}</svg>`;
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon); });
}
hydrateIcons();
const TASK_STYLES = {
  surf: ['surf', '#e4f4f3', '#66a5a6'], detect: ['scan', '#e9effb', '#88a5d5'],
  pose: ['pose', '#e4f2ef', '#7caf9f'], gesture: ['hand', '#fcf0e5', '#d4a57a'],
  semantic_similarity: ['chat', '#f2ecf9', '#a187b7'],
  translation: ['text', '#eef3fb', '#829ac1'],
  face: ['face', '#faeaf0', '#cc90aa'], digits: ['pen', '#eaf0fa', '#91a9cf'], ocr: ['scan', '#f3ecfa', '#9a7cbd'], qr: ['qr', '#eaf3f2', '#70a39a'], palette: ['palette', '#fbf0e5', '#ce996e'], poetry: ['book', '#f7eee6', '#b18082'], chat: ['chat', '#eaf0fb', '#7695c3'], summary: ['text', '#edf4ec', '#7ca47a'], stt: ['mic', '#faeaf0', '#c58198'], tts: ['volume', '#e9f1fb', '#7899c4']
};
TASK_STYLES.voice_dino = ['mic', '#eef5e9', '#8aab80'];
TASK_STYLES.meme = ['face', '#f3eafa', '#a883bc'];
TASK_STYLES.doodle = ['pen', '#fff0e5', '#c49266'];
TASK_STYLES.voice_assistant = ['mic', '#f0f4e8', '#879d68'];
TASK_STYLES.image_search = ['scan', '#f1ebfa', '#a088bb'];
TASK_STYLES.speaker = ['mic', '#f3eafa', '#a883bc'];
TASK_STYLES.neural_playground = ['sparkles', '#f1eafa', '#aa84bd'];
TASK_STYLES.neural_connections = ['bulb', '#faf0df', '#c4a368'];
TASK_STYLES.maze = ['grid', '#eef4e7', '#8ca279'];
TASK_STYLES.balance = ['refresh', '#f5efe3', '#ad8d5b'];
TASK_STYLES.traffic = ['grid', '#e9f3ed', '#6d9c82'];
TASK_STYLES.rnn = ['refresh', '#eaf4f0', '#80a38e'];
TASK_STYLES.cnn = ['grid', '#eaf3f0', '#81a999'];
TASK_STYLES.mnist_playground = ['grid', '#f0eafa', '#a68abd'];
TASK_STYLES.autoencoder = ['refresh', '#eaf4f1', '#78a891'];
TASK_STYLES.diffusion = ['sparkles', '#e9f5f2', '#70a997'];
TASK_STYLES.gan = ['sparkles', '#f4eafa', '#a17fbd'];
const MACHINE_LEARNING_TASKS = [
  ['linear_regression','线性回归','用一条直线发现数据规律','text'],
  ['polynomial_regression','多项式回归','用曲线拟合弯曲的规律','pen'],
  ['fitting','过拟合与欠拟合','训练得好，遇到新数据也好吗','scan'],
  ['logistic_regression','逻辑回归','从预测概率到分类边界','grid'],
  ['knn','KNN分类','看看邻居属于哪一类','grid'],
  ['svm','支持向量机分类','寻找分开两类的宽阔间隔','scan'],
  ['decision_tree','决策树分类','通过一个个问题作出判断','bulb'],
  ['random_forest','随机森林分类','让多棵决策树一起投票','leaf'],
  ['naive_bayes','朴素贝叶斯分类','根据已有线索计算类别可能性','text'],
  ['kmeans','K-Means聚类','没有标签，也能按距离分组','grid'],
  ['data_preprocessing','数据预处理','先检查数据，再比较处理效果','grid'],
  ['pca','PCA降维','旋转方向，给数据拍影子','grid'],
  ['feature_engineering','特征工程','给 AI 找线索，让规律更好学','bulb'],
  ['classification_metrics','混淆矩阵与分类指标','看清模型分对了什么、分错了什么','grid'],
  ['comprehensive_challenge','综合挑战','自己设计、比较并验收模型','bulb']
].map(([id,name,subtitle,glyph])=>{
  TASK_STYLES[id]=[glyph,'#edf3fa','#839fc3'];
  const ready=['linear_regression','polynomial_regression','fitting','logistic_regression','knn','svm','decision_tree','random_forest','naive_bayes','kmeans','data_preprocessing','pca','feature_engineering','classification_metrics','comprehensive_challenge'].includes(id);
  return {id,name,subtitle,kind:ready?'neural':'coming',category:'机器学习',model:ready?(id==='comprehensive_challenge'?'浏览器本机计算 · 数据到独立验收':id==='feature_engineering'?'浏览器本机训练 · 选择与构造特征':id==='pca'?'浏览器本机计算 · 二维与三维投影':id==='data_preprocessing'?'浏览器本机计算 · 数据检查与变换':id==='kmeans'?'浏览器本机计算 · 分组与移动中心':id==='classification_metrics'?'浏览器本机计算 · 矩阵与评估指标':id==='naive_bayes'?'浏览器本机统计 · 概率与消息线索':id==='random_forest'?'浏览器本机训练 · 抽样与多树投票':id==='decision_tree'?'浏览器本机计算 · Gini与信息增益':id==='svm'?'浏览器本机计算 · 最大间隔与核方法':id==='knn'?'浏览器本机计算 · 距离与近邻投票':id==='linear_regression'?'浏览器本机计算 · 2个参数':id==='fitting'?'浏览器本机训练 · 模型与新数据':id==='logistic_regression'?'浏览器本机训练 · 3个参数':'浏览器本机训练 · 1/2/3/5次多项式'):'待开放',implemented:ready,ready};
});
const DEFAULT_TASKS = [
  {id:'maze',name:'机器人走迷宫',subtitle:'在一次次试错中学会送达',model:'浏览器本机学习 · Q-learning',category:'强化学习',kind:'game',implemented:true,ready:true,hint:'自己试玩、观察AI试错、设计地图和调整奖励，训练并测试真实Q-learning策略。'},
  {id:'balance',name:'AI保持平衡',subtitle:'让小车从试错中学会托住杆',model:'浏览器本机学习 · 小型神经网络',category:'强化学习',kind:'game',implemented:true,ready:true,hint:'自己挑战、训练小网络、保存方案比较，再轻推杆测试恢复平衡。物理模拟和奖励学习都在当前浏览器进行。'},
  {id:'traffic',name:'智能红绿灯',subtitle:'让路口少一些等待',model:'浏览器本机学习 · Q-learning',category:'强化学习',kind:'game',implemented:true,ready:true,hint:'自己指挥、训练AI，再用相同新车流与固定红绿灯公平比较。'},
  {id:'semantic_similarity',name:'文本相似度比较',subtitle:'比较两段文字，看看意思有多接近',model:'BGE-small-zh-v1.5 · CPU',category:'自然语言',kind:'semantic',hint:'输入两段短文本，点击比较，查看本机模型计算的相似度。'},
  {id:'surf',name:'体感冲浪',subtitle:'用身体乘风破浪',model:'人体位置追踪 · CPU',kind:'game',hint:'开启摄像头，左右移动身体控制冲浪方向。'},
  {id:'meme',name:'成为表情包',subtitle:'让贴纸跟着你的表情走',model:'RTMPose · Face 106',category:'视觉智能',kind:'camera',hint:'开启摄像头，选择贴纸，拍下你的专属表情。'},
  {id:'detect',name:'目标检测',subtitle:'找到每一个目标',model:'COCO Detector',hint:'可识别人、猫、狗、车辆等 80 类常见物体。试试包含多个物体的照片。',sample:'street.jpg'},
  {id:'pose',name:'姿态检测',subtitle:'读懂身体的语言',model:'RTMPose · Body',hint:'请让人物全身尽量出现在画面中，避免遮挡身体关节。',sample:'street.jpg'},
  {id:'gesture',name:'手势识别',subtitle:'让指尖表达想法',model:'RTMPose · Hand 21',hint:'将一只手放在画面中央并占据大部分画面。支持张开手掌、握拳、点赞、比耶等简单手势。',sample:'hand.jpg'},
  {id:'face',name:'面部关键点',subtitle:'发现面孔的细节',model:'RTMPose · Face 106',hint:'使用正面、光线充足的人像。面部检测后标注五官与轮廓关键点。',sample:'face.jpg'},
  {id:'digits',name:'手写数字',subtitle:'读出你写的数字',model:'DigitNet · MNIST',hint:'识别单个 0–9 数字。可以上传白纸黑字照片，也可以直接在画板上书写。',sample:'digit.jpg'},
  {id:'voice_dino',name:'声控小恐龙',subtitle:'说声跳，开启冒险',model:'Zipformer 中文口令 · CPU',category:'语音智能',kind:'game',hint:'说“跳”跳跃，说“蹲”下蹲，挑战三关障碍。'},
  {id:'voice_assistant',name:'语音指令助手',subtitle:'说一句话，把小事交给我',model:'SenseVoiceSmall int8 · CPU',category:'语音智能',kind:'assistant',hint:'本地语音识别，执行本站导航、倒计时、口算和记事；也可文字输入。'},
  {id:'speaker',name:'声纹识别',subtitle:'登记声纹，再认出你的声音',model:'CAMPPlus 中文声纹 · CPU',category:'语音智能',kind:'audio',hint:'登记一段讲话，再用新录音比对是不是同一个人。'},
  {id:'image_search',name:'图片相似搜索',subtitle:'用一张图，找到相似的物品',model:'DINOv2 Small · CPU',category:'视觉智能',kind:'retrieval',hint:'建立图片库，或引用已有图片数据集；上传或拍摄图片，查找相似图片并排对照。'},
  {id:'doodle',name:'涂鸦识别',subtitle:'你来画，AI 来猜',model:'DoodleNet · 345 类简笔画',category:'视觉智能',hint:'画一个简单物品，例如太阳、苹果、雨伞、房子或自行车。支持345类简笔画，画大一些、线条清楚，一次只画一个。结果是模型的猜测，也可能猜错。'},
  {id:'neural_playground',name:'神经网络试验场',subtitle:'搭建网络，看见它如何学习',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练'},
  {id:'neural_connections',name:'神经网络连接参数',subtitle:'亲手调权重，点亮一盏灯',kind:'neural',category:'神经网络与生成',model:'浏览器本机计算 · 手动调参'},
  {id:'mnist_playground',name:'数字识别',subtitle:'15盏灯，教AI认数字',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练 · 15→8→10'},
  {id:'cnn',name:'卷积神经网络',subtitle:'小窗口找线索，亲手训练图案侦探',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练 · 8×8小CNN'},
  {id:'rnn',name:'循环神经网络',subtitle:'记住指令，让机器人学会等待',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练 · 3→RNN→2'},
  {id:'autoencoder',name:'自编码器',subtitle:'压缩、去噪与数字插值',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练 · 可比较1/2/4/8维瓶颈'},
  {id:'gan',name:'生成对抗网络',subtitle:'两个网络的博弈',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练 · 5×5点阵'},
  {id:'diffusion',name:'扩散生成',subtitle:'从噪声恢复图案',kind:'neural',category:'神经网络与生成',model:'浏览器本机训练 · 5×5点阵'},
  ...MACHINE_LEARNING_TASKS
];
const LAB_TASKS = [
  {id:'ocr',name:'文字识别 OCR',subtitle:'让图片中的文字开口说话',model:'RapidOCR · PP-OCRv4 Mobile',category:'视觉智能',hint:'上传含有清晰印刷体或手机截图的图片，提取中文、英文和数字。'},
  {id:'qr',name:'二维码识别',subtitle:'扫一扫，发现隐藏信息',model:'OpenCV QR Detector',category:'视觉智能',hint:'上传二维码或条形码图片，识别其中的网址、文字或编号。'},
  {id:'palette',name:'图片色彩实验室',subtitle:'提取一张图的颜色',model:'Local Color K-Means',category:'视觉智能',hint:'上传图片，提取主色、互补色和一组可用于设计的配色。'},
  {id:'poetry',name:'AI 诗词助手',subtitle:'选一种诗体，为你的主题写诗',model:'Qwen2.5-1.5B · CPU',category:'自然语言',hint:'输入主题，选择五言或七言绝句、律诗，由本机 Qwen 1.5B 生成。首次使用会加载模型。'},
  {id:'chat',name:'简易聊天机器人',subtitle:'和一个温和的本地伙伴聊聊',model:'Qwen2.5-1.5B · CPU',category:'自然语言',hint:'使用本机 Qwen 1.5B 量化模型对话，不联网；首次使用会加载约 1.1GB 模型。'},
  {id:'summary',name:'文章摘要与关键词',subtitle:'把长文变成重点',model:'Qwen2.5-1.5B · CPU',category:'自然语言',hint:'使用本机 Qwen 1.5B 量化模型提炼摘要和关键词，适合短文与学习笔记。首次使用会加载模型。'},
  {id:'translation',name:'机器翻译',subtitle:'让中文和英文互相读懂',model:'Qwen2.5-1.5B · CPU',category:'自然语言',hint:'输入一段短文，选择中译英、英译中或自动判断，使用本机Qwen模型离线翻译，无需下载新模型。'},
  {id:'stt',name:'语音转文字',subtitle:'开口说，让文字出现',model:'Browser Speech API',category:'语音智能',hint:'使用浏览器本机语音识别，中文 Chrome/Edge 通常支持。'},
  {id:'tts',name:'文字转语音',subtitle:'让文字拥有声音',model:'Browser Speech Synthesis',category:'语音智能',hint:'使用 Windows 和浏览器已安装的声音朗读文字。'}
];
let tasks = DEFAULT_TASKS;
let selectedCategory = 'all';
let selectedTask = 'surf';
let selectedFile = null;
let source = 'upload';
let previewUrl = null;
let stream = null;
let cameraRequest = 0;
let busy = false;
let currentResult = null;
let hasDrawing = false;
let labFile = null;
let speechRecognition = null;
let chatTurns = [];
let chatDraft = '';
let toastTimer;
let resultTimer;

function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500);
}
const LAB_IDS = new Set(LAB_TASKS.map(task => task.id));
function taskInfo() { return allTasks().find(t => t.id === selectedTask); }
function allTasks() {
  const categories = ['视觉智能','自然语言','语音智能','神经网络与生成','机器学习','强化学习'];
  const languageOrder=['poetry','chat','summary','translation','semantic_similarity'];
  const speechOrder=['stt','tts','voice_assistant','speaker','voice_dino'];
  return [...tasks.filter(t => !LAB_IDS.has(t.id)), ...LAB_TASKS].sort((a,b)=>{
    const categoryDifference=categories.indexOf(a.category||'视觉智能')-categories.indexOf(b.category||'视觉智能');
    if(categoryDifference)return categoryDifference;
    if(a.category==='自然语言')return languageOrder.indexOf(a.id)-languageOrder.indexOf(b.id);
    if(a.category==='语音智能')return speechOrder.indexOf(a.id)-speechOrder.indexOf(b.id);
    if((a.category||'视觉智能')==='视觉智能'){
      const order=['detect','pose','gesture','face','digits','doodle','ocr','qr','palette','image_search','meme','surf'];
      return order.indexOf(a.id)-order.indexOf(b.id);
    }
    return 0;
  });
}
function drawTaskCards() {
  window.ExperienceHero?.render(selectedCategory);
  const current = taskInfo();
  $('heroExperience').textContent = current ? '自由体验 · ' + current.name : '自由体验';
  $('taskGrid').replaceChildren();
  const list = allTasks().filter(task => selectedCategory === 'all' || (task.category || '视觉智能') === selectedCategory);
  $('taskCount').textContent = String(list.length).padStart(2,'0');
  let category = '';
  list.forEach(task => {
    const taskCategory = task.category || (task.id === 'surf' || ['detect','pose','gesture','face','digits'].includes(task.id) ? '视觉智能' : '视觉智能');
    if (taskCategory !== category) {
      category = taskCategory;
      const heading = document.createElement('div'); heading.className = 'task-category-label'; heading.textContent = category; $('taskGrid').append(heading);
    }
    const [glyph, bg, fg] = TASK_STYLES[task.id] || ['sparkles','#f1edf9','#9476c1'];
    const button = document.createElement('button');
    button.className = 'task-card' + (task.id === selectedTask ? ' selected' : '');
    button.style.setProperty('--icon-bg', bg);
    button.style.setProperty('--icon-fg', fg);
    button.setAttribute('aria-pressed', String(task.id === selectedTask));
    button.dataset.task = task.id;
    const coming=task.implemented===false;
    button.disabled=coming;
    if(coming)button.title='后续开放';
    const badge = coming ? '<span class="not-ready">待开放</span>' : task.id === selectedTask ? `<span class="selected-check">${icon('check')}</span>` : task.ready === false ? '<span class="not-ready">待配置</span>' : '';
    button.innerHTML = `<span class="task-icon">${icon(glyph)}</span><strong></strong><small></small>${badge}`;
    button.querySelector('strong').textContent = task.name;
    button.querySelector('small').textContent = task.subtitle;
    button.addEventListener('click', () => selectTask(task.id));
    $('taskGrid').append(button);
  });
}
function updateInferButton() {
  const available = source === 'draw' ? hasDrawing : source === 'upload' && Boolean(selectedFile);
  $('inferButton').disabled = busy || !taskInfo() || ['image_search','voice_assistant','traffic','balance','maze','semantic_similarity','surf','meme','voice_dino','speaker','neural_playground','neural_connections','mnist_playground','cnn','rnn','autoencoder','gan','diffusion','linear_regression','polynomial_regression','fitting','logistic_regression','knn','svm','decision_tree','random_forest','naive_bayes','kmeans','data_preprocessing','pca','feature_engineering','classification_metrics','comprehensive_challenge'].includes(selectedTask) || LAB_IDS.has(selectedTask) || !available || taskInfo()?.ready === false;
  $('inferButtonLabel').textContent = busy ? '正在识别…' : '开始识别';
}
function resetResult() {
  currentResult = null;
  clearTimeout(resultTimer);
  $('resultEmpty').hidden = false;
  $('resultContent').hidden = true;
  $('resultLoading').hidden = true;
  $('errorMessage').hidden = true;
  $('errorMessage').replaceChildren();
  $('resultStatus').textContent = '等待开始';
  $('resultStatus').className = 'result-status';
}
function showImageRetry(error, status, detail, retry) {
  status.textContent = '本机忙碌';
  error.textContent = typeof detail === 'string' ? detail : '本机忙碌，请稍后重试。';
  const button = labElement('button', 'secondary-button image-retry', '用原图重试');
  button.type = 'button';
  button.addEventListener('click', retry);
  error.append(labElement('div', '', '已保留当前图片，无需重新上传。'), button);
  error.hidden = false;
}
function selectTask(id) {
  if (busy) { toast('当前任务还在处理中，请稍等片刻。'); return; }
  if (!allTasks().some(task => task.id === id && task.implemented!==false)) return;
  $('pendingCategoryWorkspace').hidden=true;
  document.querySelector('#experiencePage .hero').hidden=false;
  window.SurfExperience?.deactivate();
  window.MemeExperience?.deactivate();
  window.VoiceDino?.deactivate();
  window.SpeakerExperience?.deactivate();window.VoiceAssistant?.deactivate();window.ImageSearchExperience?.deactivate();
  window.NeuralPlayground?.deactivate();
  window.NeuralConnections?.deactivate();window.LedDigits?.deactivate();window.CNNExperience?.deactivate();window.RNNExperience?.deactivate();window.SemanticExperience?.deactivate();window.MazeExperience?.deactivate();window.BalanceExperience?.deactivate();window.TrafficExperience?.deactivate();window.Autoencoder?.deactivate();window.GANExperience?.deactivate();window.DiffusionExperience?.deactivate();window.LinearExperience?.deactivate();window.PolynomialExperience?.deactivate();window.FittingExperience?.deactivate();window.LogisticExperience?.deactivate();window.KNNExperience?.deactivate();window.SVMExperience?.deactivate();window.DecisionTreeExperience?.deactivate();window.ForestExperience?.deactivate();window.BayesExperience?.deactivate();window.MetricsExperience?.deactivate();window.KMeansExperience?.deactivate();window.PreprocessExperience?.deactivate();window.PCAExperience?.deactivate();window.FeatureExperience?.deactivate();window.ChallengeExperience?.deactivate();
  window.Workshop?.stopMedia();
  cancelSpeechRecognition(); window.speechSynthesis?.cancel();
  const previousTask = selectedTask;
  selectedTask = id;
  const task = taskInfo();
  const lab = LAB_TASKS.find(item => item.id === id);
  // Shared canvas: clear the sketch even when switching via a different workspace.
  if (previousTask !== id && (id === 'doodle' || previousTask === 'doodle')) clearDrawing();
  $('neuralPlaygroundWorkspace').hidden = id !== 'neural_playground';
  $('neuralConnectionsWorkspace').hidden = id !== 'neural_connections';
  $('ledDigitsWorkspace').hidden = id !== 'mnist_playground';
  $('cnnWorkspace').hidden = id !== 'cnn';
  $('rnnWorkspace').hidden = id !== 'rnn';
  $('semanticWorkspace').hidden = id !== 'semantic_similarity';
  $('mazeWorkspace').hidden = id !== 'maze';
  $('balanceWorkspace').hidden = id !== 'balance';
  $('trafficWorkspace').hidden = id !== 'traffic';
  $('autoencoderWorkspace').hidden = id !== 'autoencoder';
  $('ganWorkspace').hidden = id !== 'gan';
  $('diffusionWorkspace').hidden = id !== 'diffusion';
  $('linearWorkspace').hidden = id !== 'linear_regression';
  $('polynomialWorkspace').hidden = id !== 'polynomial_regression';
  $('fittingWorkspace').hidden = id !== 'fitting';
  $('logisticWorkspace').hidden = id !== 'logistic_regression';
  $('knnWorkspace').hidden = id !== 'knn';
  $('svmWorkspace').hidden = id !== 'svm';
  $('treeWorkspace').hidden = id !== 'decision_tree';
  $('forestWorkspace').hidden = id !== 'random_forest';
  $('bayesWorkspace').hidden = id !== 'naive_bayes';
  $('preprocessWorkspace').hidden = id !== 'data_preprocessing';
  $('pcaWorkspace').hidden = id !== 'pca';
  $('featuresWorkspace').hidden = id !== 'feature_engineering';
  $('challengeWorkspace').hidden = id !== 'comprehensive_challenge';
  $('kmeansWorkspace').hidden = id !== 'kmeans';
  $('metricsWorkspace').hidden = id !== 'classification_metrics';
  $('imageSearchWorkspace').hidden = id !== 'image_search';
  $('voiceAssistantWorkspace').hidden = id !== 'voice_assistant';
  $('speakerWorkspace').hidden = id !== 'speaker';
  $('voiceDinoWorkspace').hidden = id !== 'voice_dino';
  if(id==='mnist_playground'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#ledDigitsWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.LedDigits?.activate();return;
  }
  if(id==='cnn'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#cnnWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.CNNExperience?.activate();return;
  }
  if(id==='traffic'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#trafficWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.TrafficExperience?.activate();return;
  }
  if(id==='balance'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#balanceWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.BalanceExperience?.activate();return;
  }
  if(id==='maze'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#mazeWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.MazeExperience?.activate();return;
  }
  if(id==='semantic_similarity'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#semanticWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.SemanticExperience?.activate(task.ready !== false);return;
  }
  if(id==='rnn'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#rnnWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.RNNExperience?.activate();return;
  }
  if(id==='autoencoder'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#autoencoderWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.Autoencoder?.activate();return;
  }
  if(id==='data_preprocessing'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#preprocessWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.PreprocessExperience?.activate();return;
  }
  if(id==='comprehensive_challenge'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#challengeWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.ChallengeExperience?.activate();return;
  }
  if(id==='feature_engineering'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#featuresWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.FeatureExperience?.activate();return;
  }
  if(id==='pca'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#pcaWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.PCAExperience?.activate();return;
  }
  if(id==='kmeans'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#kmeansWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.KMeansExperience?.activate();return;
  }
  if(id==='classification_metrics'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#metricsWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.MetricsExperience?.activate();return;
  }
  if(id==='naive_bayes'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#bayesWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.BayesExperience?.activate();return;
  }
  if(id==='random_forest'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#forestWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.ForestExperience?.activate();return;
  }
  if(id==='decision_tree'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#treeWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.DecisionTreeExperience?.activate();return;
  }
  if(id==='svm'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#svmWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.SVMExperience?.activate();return;
  }
  if(id==='knn'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#knnWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.KNNExperience?.activate();return;
  }
  if(id==='logistic_regression'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#logisticWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.LogisticExperience?.activate();return;
  }
  if(id==='fitting'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#fittingWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.FittingExperience?.activate();return;
  }
  if(id==='polynomial_regression'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#polynomialWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.PolynomialExperience?.activate();return;
  }
  if(id==='linear_regression'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#linearWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.LinearExperience?.activate();return;
  }
  if(id==='diffusion'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#diffusionWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.DiffusionExperience?.activate();return;
  }
  if(id==='gan'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#ganWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.GANExperience?.activate();return;
  }
  if(id==='neural_connections'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#neuralConnectionsWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.NeuralConnections?.activate();return;
  }
  if(id==='neural_playground'){
    stopCamera();for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#neuralPlaygroundWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.NeuralPlayground?.activate();return;
  }
  if(id === 'image_search'){
    stopCamera(); for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#imageSearchWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.ImageSearchExperience?.activate(task.ready !== false);return;
  }
  if(id === 'voice_assistant'){
    stopCamera(); for(const panel of ['surfWorkspace','workspace','labWorkspace','memeWorkspace'])$(panel).hidden=true;
    document.querySelector('.hero-action').href='#voiceAssistantWorkspace';
    drawTaskCards();resetResult();updateInferButton();window.VoiceAssistant?.activate(task.ready !== false);return;
  }
  if(id === 'speaker'){
    stopCamera(); $('surfWorkspace').hidden = true; $('workspace').hidden = true; $('labWorkspace').hidden = true; $('memeWorkspace').hidden = true;
    document.querySelector('.hero-action').href = '#speakerWorkspace';
    drawTaskCards(); resetResult(); updateInferButton(); window.SpeakerExperience?.activate(task.ready !== false);return;
  }
  if(id === 'voice_dino'){
    stopCamera(); $('surfWorkspace').hidden = true; $('workspace').hidden = true; $('labWorkspace').hidden = true; $('memeWorkspace').hidden = true;
    document.querySelector('.hero-action').href = '#voiceDinoWorkspace';
    drawTaskCards(); resetResult(); updateInferButton(); window.VoiceDino?.activate();return;
  }
  $('memeWorkspace').hidden = id !== 'meme';
  if (id === 'meme') {
    stopCamera(); $('surfWorkspace').hidden = true; $('workspace').hidden = true; $('labWorkspace').hidden = true;
    document.querySelector('.hero-action').href = '#memeWorkspace';
    drawTaskCards(); resetResult(); updateInferButton(); window.MemeExperience?.activate(task.ready !== false);
    return;
  }
  if (lab) {
    stopCamera();
    document.querySelector('.hero-action').href = '#labWorkspace';
    $('surfWorkspace').hidden = true; $('workspace').hidden = true; $('labWorkspace').hidden = false;
    renderLab(lab); drawTaskCards(); resetResult(); updateInferButton();
    return;
  }
  $('surfWorkspace').hidden = id !== 'surf';
  $('workspace').hidden = id === 'surf';
  $('labWorkspace').hidden = true;
  document.querySelector('.hero-action').href = id === 'surf' ? '#surfWorkspace' : '#workspace';
  if (id === 'surf') {
    stopCamera(); drawTaskCards(); resetResult(); updateInferButton();
    window.SurfExperience?.activate();
    return;
  }
  $('taskTitle').replaceChildren(document.createTextNode(task.name));
  const live = document.createElement('span'); live.className = 'live-label'; live.textContent = '体验中'; $('taskTitle').append(live);
  $('taskSubtitle').textContent = task.subtitle;
  $('modelPill').textContent = task.model;
  $('modelPill').classList.toggle('disabled-model', task.ready === false);
  $('taskHint').textContent = task.hint;
  $('workspaceIcon').innerHTML = icon(TASK_STYLES[id][0]);
  $('drawTab').hidden = !['digits', 'doodle'].includes(id);
  $('drawHint').textContent = id === 'doodle' ? '画一个简单物品，让 AI 猜一猜' : '写一个 0–9 的数字';
  $('drawCanvas').setAttribute('aria-label', id === 'doodle' ? '涂鸦画板，使用鼠标或触屏画一个物品' : '手写数字画板，使用鼠标或触屏书写一个数字');
  $('drawTabLabel').textContent = id === 'doodle' ? '涂鸦画板' : '手写画板';
  $('drawingTools').hidden = id !== 'doodle';
  $('doodleGuide').hidden = id !== 'doodle';
  $('workspace').classList.toggle('doodle-workspace', id === 'doodle');
  $('thresholdSetting').hidden = !['detect', 'pose'].includes(id);
  if (id === 'doodle') switchSource('draw');
  else if (source === 'draw' && id !== 'digits') switchSource('upload');
  drawTaskCards();
  resetResult();
  updateSamples();
  updateInferButton();
}
function labElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function labButton(label, action, secondary = false) {
  const button = labElement('button', secondary ? 'secondary-button' : 'primary-button', label);
  button.type = 'button'; button.dataset.labAction = action; return button;
}
function labField(label, id, placeholder, rows = 4) {
  const wrap = labElement('label', 'lab-field');
  wrap.append(labElement('span', '', label));
  const input = labElement('textarea'); input.id = id; input.placeholder = placeholder; input.rows = rows;
  wrap.append(input); return wrap;
}
function renderLab(lab) {
  if (labFile) URL.revokeObjectURL($('labImagePreview').src);
  labFile = null; cancelSpeechRecognition();
  $('labCategory').textContent = lab.category || 'AI 智能';
  $('labTitle').textContent = lab.name; $('labSubtitle').textContent = lab.subtitle; $('labModel').textContent = lab.model; $('labHint').textContent = lab.hint;
  $('labWorkspace').classList.toggle('chat-workspace', lab.id === 'chat');
  $('labStandardBody').hidden = lab.id === 'chat'; $('chatPanel').hidden = lab.id !== 'chat';
  if (lab.id === 'chat') {
    $('chatInput').value = chatDraft; renderChat(); updateChatControls(); return;
  }
  $('labEmptyTitle').textContent = lab.id === 'stt' ? '准备好后，按下开始说话' : '想象一下，再交给 AI';
  $('labEmptyText').textContent = lab.id === 'stt' ? '浏览器会把你的中文语音转换成文字。' : '输入内容后，结果会出现在这里。';
  const form = $('labForm'); form.replaceChildren();
  const note = labElement('p', 'lab-form-intro', lab.hint);
  form.append(note);
  if (['ocr', 'qr', 'palette'].includes(lab.id)) {
    const picker = labElement('input'); picker.type = 'file'; picker.accept = 'image/jpeg,image/png,image/webp,image/bmp'; picker.hidden = true; picker.id = 'labFileInput';
    const choose = labButton('选择本地图片', 'pick-image', true); const fileName = labElement('span', 'lab-file-name', '还没有选择图片');
    const row = labElement('div', 'lab-upload-row'); row.append(choose, fileName); form.append(row, picker);
    const preview = labElement('img', 'lab-image-preview'); preview.hidden = true; preview.id = 'labImagePreview'; preview.alt = '待处理图片'; form.append(preview);
    choose.addEventListener('click', () => picker.click());
    picker.addEventListener('change', () => {
      const file = picker.files?.[0];
      if (!file || busy) return;
      if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) { toast('请选择 12 MB 以内的图片。'); return; }
      if (labFile) URL.revokeObjectURL(preview.src);
      labFile = file; fileName.textContent = file.name; preview.src = URL.createObjectURL(file); preview.hidden = false;
      $('labStatus').textContent = '等待处理';
      $('labResultContent').hidden = true; $('labResultEmpty').hidden = false;
      $('labError').hidden = true; $('labError').replaceChildren();
    });
    form.append(labButton(lab.id === 'ocr' ? '开始识别文字' : lab.id === 'qr' ? '识别二维码' : '提取主色', 'submit'));
  } else if (lab.id === 'poetry') {
    form.append(labField('写诗主题', 'labText', '例如：春日校园、月夜思乡、珍惜友情（最多80字）', 3)); $('labText').maxLength = 80;
    const actions = labElement('div', 'lab-action-row poetry-actions'); [['wuyan_jueju','五言绝句'],['wuyan_lvshi','五言律诗'],['qiyan_jueju','七言绝句'],['qiyan_lvshi','七言律诗']].forEach(([action, label]) => actions.append(labButton(label, action))); form.append(actions, labElement('p', 'lab-small-note', '绝句4句，律诗8句；五言每句5字，七言每句7字。输入主题后，点击诗体即可生成。')); $('labEmptyTitle').textContent = '你的主题，会变成怎样的诗？'; $('labEmptyText').textContent = '在左边输入主题，再点击一种诗体。';
  } else if (lab.id === 'summary') {
    form.append(labField('粘贴文章', 'labText', '把一段文章粘贴到这里，AI 会提取重点。', 9), labButton('提取摘要', 'submit'));
  } else if (lab.id === 'translation') {
    const direction = labElement('label', 'lab-field'); direction.append(labElement('span', '', '翻译方向'));
    const select = labElement('select', 'lab-select'); select.id = 'translationDirection';
    for (const [value, label] of [['auto','自动判断中英方向'],['zh_en','中文 → 英文'],['en_zh','英文 → 中文']]) { const option = labElement('option', '', label); option.value = value; select.append(option); }
    direction.append(select); form.append(direction, labField('输入原文', 'labText', '例如：欢迎来到我们的校园。或 Welcome to our school.（最多500字）', 8)); $('labText').maxLength = 500;
    form.append(labButton('开始翻译', 'translate'), labElement('p', 'lab-small-note', '自动判断：含汉字时译成英文，英文原文译成中文；混合内容可手动选择方向。'));
    $('labEmptyTitle').textContent = '换一种语言，读懂同一个意思'; $('labEmptyText').textContent = '在左边选择方向、输入原文，再点击开始翻译。';
  } else if (lab.id === 'stt') {
    const status = labElement('p', 'lab-speech-status', '准备就绪'); status.id = 'labSpeechStatus'; form.append(status, labButton('开始说话', 'start-stt'));
    const output = labElement('textarea'); output.id = 'labText'; output.placeholder = '识别出的文字会出现在这里'; output.rows = 7; form.append(output, labButton('清空文字', 'clear-text', true));
  } else if (lab.id === 'tts') {
    form.append(labField('输入要朗读的文字', 'labText', '例如：欢迎来到省实 AI 实验室。', 7), labButton('朗读', 'speak'), labButton('停止朗读', 'stop-speak', true));
  }
  form.querySelectorAll('[data-lab-action]').forEach(button => button.addEventListener('click', () => {
    const action = button.dataset.labAction;
    if (action === 'pick-image' || action === 'quick') { if (action === 'quick') { $('labText').value = button.dataset.text; submitLab('submit'); } return; }
    if (action === 'start-stt') return toggleSpeechRecognition(button);
    if (action === 'clear-text') { $('labText').value = ''; return; }
    if (action === 'speak') return speakText();
    if (action === 'stop-speak') return window.speechSynthesis?.cancel();
    submitLab(action === 'submit' ? '' : action);
  }));
  $('labStatus').textContent = '等待输入'; $('labResultEmpty').hidden = false; $('labResultContent').hidden = true; $('labError').hidden = true; hydrateIcons(form);
}
function updateChatControls() {
  $('chatSendButton').disabled = busy || !$('chatInput').value.trim();
  $('newChatButton').disabled = busy || !chatTurns.length;
  $('chatHistory').setAttribute('aria-busy', String(busy && selectedTask === 'chat'));
  $('chatHistory').querySelectorAll('button').forEach(button => { button.disabled = busy; });
}
function renderChat() {
  const root = $('chatHistory'); root.replaceChildren();
  if (!chatTurns.length) {
    const welcome = labElement('div', 'chat-welcome'); welcome.append(labElement('span', 'chat-welcome-icon', '✦'), labElement('h3', '', '你好，我是省实 AI'), labElement('p', '', '可以问我一个问题，也可以一起聊聊学习和生活。'));
    const quick = labElement('div', 'chat-suggestions');
    ['你好', '你能做什么？', '给我一个学习建议'].forEach(text => {
      const button = labElement('button', 'secondary-button', text); button.type = 'button';
      button.addEventListener('click', () => { if (busy) return; $('chatInput').value = text; chatDraft = text; sendChat(); }); quick.append(button);
    }); welcome.append(quick); root.append(welcome);
  }
  chatTurns.forEach((turn, index) => {
    const user = labElement('article', 'chat-message chat-message-user'); user.append(labElement('small', 'chat-speaker', '你'), labElement('div', 'chat-bubble', turn.user)); root.append(user);
    const assistant = labElement('article', 'chat-message chat-message-assistant'); assistant.append(labElement('small', 'chat-speaker', '省实 AI'));
    if (turn.answer) assistant.append(labElement('div', 'chat-bubble', turn.answer));
    else if (turn.error) {
      const error = labElement('div', 'chat-bubble chat-message-error'); error.append(labElement('p', '', turn.error));
      const retry = labElement('button', 'secondary-button', '重新发送'); retry.type = 'button'; retry.addEventListener('click', () => sendChat(index)); error.append(retry); assistant.append(error);
    } else assistant.append(labElement('div', 'chat-bubble chat-pending', '正在思考，请稍等…'));
    if (turn.notice) assistant.append(labElement('small', 'chat-reply-note', turn.notice));
    root.append(assistant);
  });
  root.scrollTop = root.scrollHeight;
}
async function postLab(form) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const response = await fetch('/api/lab', {method:'POST', body:form, signal:controller.signal});
    return {response, result:await window.readExperienceJSON(response)};
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('等待回复超时，请稍后重试。');
    if (error instanceof TypeError) throw new Error('无法连接本机服务，请确认网站启动窗口仍在运行。');
    throw error;
  } finally { clearTimeout(timer); }
}
async function sendChat(retryIndex = null) {
  if (busy || selectedTask !== 'chat') return;
  const text = retryIndex === null ? $('chatInput').value.trim() : chatTurns[retryIndex]?.user;
  if (!text) { toast('请先输入消息。'); return; }
  if (text.length > 1000) { toast('每条消息最多1000字，请缩短后发送。'); return; }
  const completed = chatTurns.slice(0, retryIndex === null ? chatTurns.length : retryIndex).filter(turn => turn.answer && !turn.error);
  const history = completed.slice(-6).flatMap(turn => [{role:'user', content:turn.user}, {role:'assistant', content:turn.answer}]);
  const turn = retryIndex === null ? {user:text, answer:null, error:null} : chatTurns[retryIndex];
  if (retryIndex === null) { chatTurns.push(turn); $('chatInput').value = ''; chatDraft = ''; }
  turn.error = null; turn.notice = '';
  busy = true; $('chatStatus').textContent = '机器人正在思考，首次回复可能需要稍等…'; renderChat(); updateChatControls();
  try {
    const form = new FormData(); form.append('lab_id', 'chat'); form.append('text', text); form.append('history', JSON.stringify(history));
    const {response, result} = await postLab(form);
    if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '回复没有完成，请重新发送。');
    if (!result.answer?.trim()) throw new Error('暂时没有收到回复，请重新发送。');
    turn.answer = result.answer; turn.notice = result.notice || ''; $('chatStatus').textContent = '回复完成，可以继续聊';
  } catch (error) {
    turn.error = error.message;
    $('chatStatus').textContent = '这条消息未完成，可以重新发送';
  } finally { busy = false; renderChat(); updateChatControls(); }
}
function renderLabResult(result, labId) {
  const root = $('labResultContent'); root.replaceChildren(); $('labResultEmpty').hidden = true; root.hidden = false; $('labError').hidden = true; $('labStatus').textContent = '完成';
  if (labId === 'ocr') { root.append(labElement('p', 'lab-result-message', result.message)); const list = labElement('div', 'lab-lines'); (result.lines || []).forEach(line => { const row = labElement('div', 'lab-line'); row.append(labElement('strong', '', line.text), labElement('small', '', `${(line.score * 100).toFixed(1)}%`)); list.append(row); }); root.append(list); }
  else if (labId === 'qr') { root.append(labElement('p', 'lab-result-message', result.message)); (result.values || []).forEach(value => { const code = labElement('code', 'lab-qr-value', value); root.append(code); }); }
  else if (labId === 'palette') { root.append(labElement('p', 'lab-result-message', result.message)); const colors = labElement('div', 'lab-colors'); (result.colors || []).forEach(color => { const item = labElement('div', 'lab-color'); const swatch = labElement('i', 'lab-color-swatch'); swatch.style.background = color.hex; item.append(swatch, labElement('strong', '', color.hex), labElement('small', '', `${Math.round(color.share * 100)}%`)); colors.append(item); }); root.append(colors); }
  else if (labId === 'poetry') {
    if (result.title && result.lines?.length) {
      root.append(labElement('h3', 'lab-poem-title', result.title), labElement('p', 'lab-poem-author', `${result.form_name} · ${result.author || ''}`));
      const poem = labElement('div', 'lab-poem'); result.lines.forEach(line => poem.append(labElement('p', '', line))); root.append(poem);
    }
    root.append(labElement('p', 'lab-result-message', result.message || ''), labElement('small', 'lab-notice', result.notice || ''));
    $('labStatus').textContent = result.format_check?.passed ? '生成完成' : '请重试';
  }
  else if (labId === 'chat') { root.append(labElement('div', 'lab-chat-bubble', result.answer || '')); }
  else if (labId === 'summary') { root.append(labElement('h3', 'lab-summary-title', '摘要'), labElement('p', 'lab-answer', result.summary || result.message)); const tags = labElement('div', 'lab-keywords'); (result.keywords || []).forEach(word => tags.append(labElement('span', '', word))); root.append(tags); }
  else if (labId === 'translation') {
    if (result.translation) { root.append(labElement('h3', 'lab-summary-title', `${result.source_language} → ${result.target_language}${result.auto_detected ? ' · 自动判断' : ''}`)); const output = labElement('div', 'lab-answer lab-translation', result.translation); output.lang = result.target_language === '英文' ? 'en' : 'zh-CN'; root.append(output); }
    root.append(labElement('p', 'lab-result-message', result.message || ''), labElement('small', 'lab-notice', result.notice || ''));
    $('labStatus').textContent = result.success ? '翻译完成' : '请重试';
  }
  else if (labId === 'stt') root.append(labElement('p', 'lab-answer', result.text || $('labText')?.value || '未识别到文字。'));
  else if (labId === 'tts') root.append(labElement('p', 'lab-answer', '已调用浏览器语音朗读。'));
}
async function submitLab(action = '') {
  if (selectedTask === 'chat') return sendChat();
  if (busy) return; const labId = selectedTask; if (labId === 'stt' || labId === 'tts') return;
  const text = $('labText')?.value || ''; if (['poetry','chat','summary','translation'].includes(labId) && !text.trim()) { toast('请先输入一些内容。'); return; }
  if (labId === 'poetry' && text.trim().length > 80) { toast('主题最多80字，请精简后再生成。'); return; }
  if (labId === 'translation' && text.trim().length > 500) { toast('原文最多500字，请分段翻译。'); return; }
  if (['ocr','qr','palette'].includes(labId) && !labFile) { toast('请先选择一张图片。'); return; }
  busy = true; $('labStatus').textContent = labId === 'translation' ? '本机 Qwen 正在翻译…' : ['poetry','chat','summary'].includes(labId) ? '加载 Qwen 模型并生成中…' : '处理中'; $('labError').hidden = true;
  $('labError').replaceChildren();
  $('labResultContent').hidden = true;
  $('labResultEmpty').hidden = true;
  const pendingControls = $('labForm').querySelectorAll('button,select,textarea,input');
  pendingControls.forEach(control => { control.disabled = true; });
  $('labResultContent').setAttribute('aria-busy', 'true');
  const form = new FormData(); form.append('lab_id', labId); form.append('action', labId === 'translation' ? $('translationDirection').value : action || 'generate'); form.append('text', text); if (labFile) form.append('image', labFile);
  try {
    const {response, result} = await postLab(form);
    if (labFile && response.status === 429) {
      showImageRetry($('labError'), $('labStatus'), result.detail, () => submitLab(action));
      return;
    }
    if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '体验处理失败，请检查输入后重试。');
    currentResult = result; renderLabResult(result, labId);
  }
  catch (error) { $('labError').textContent = error.message || '无法连接本机服务。'; $('labError').hidden = false; $('labStatus').textContent = '请重试'; }
  finally { busy = false; pendingControls.forEach(control => { control.disabled = false; }); $('labResultContent').removeAttribute('aria-busy'); }
}
function cancelSpeechRecognition() {
  const previous = speechRecognition;
  if (!previous) return;
  speechRecognition = null; // Ignore even synchronous abort events and delayed results.
  previous.abort?.();
  const button = document.querySelector('[data-lab-action="start-stt"]');
  if (button) button.textContent = '开始说话';
  if ($('labSpeechStatus')) $('labSpeechStatus').textContent = '准备就绪';
}
function toggleSpeechRecognition(button) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = $('labSpeechStatus'), output = $('labText');
  if (!Recognition) { status.textContent = '当前浏览器不支持语音识别，请使用最新版 Chrome 或 Edge。'; return; }
  if (speechRecognition) { speechRecognition.stop(); return; }
  const recognition = new Recognition();
  speechRecognition = recognition;
  recognition.lang = 'zh-CN';
  recognition.interimResults = true;
  recognition.continuous = false;
  let heard = false;
  const finish = message => {
    if (speechRecognition !== recognition) return;
    speechRecognition = null;
    button.textContent = '开始说话';
    status.textContent = message;
  };
  recognition.onstart = () => {
    if (speechRecognition !== recognition) return;
    button.textContent = '停止说话';
    status.textContent = '正在聆听…';
  };
  recognition.onresult = event => {
    if (speechRecognition !== recognition) return;
    const text = Array.from(event.results).map(item => item[0].transcript).join('');
    heard = Boolean(text.trim());
    if (heard) output.value = text;
  };
  recognition.onerror = event => finish(['not-allowed', 'service-not-allowed'].includes(event.error)
    ? '麦克风权限未允许。' : '没有听清，请再试一次。');
  recognition.onend = () => finish(heard ? '识别完成' : '没有听清，请再试一次。');
  try { recognition.start(); }
  catch { finish('无法启动语音识别，请检查麦克风设置后重试。'); }
}
function speakText() { const text = $('labText')?.value.trim(); if (!text) { toast('请先输入要朗读的文字。'); return; } if (!window.speechSynthesis) { toast('当前浏览器不支持文字转语音。'); return; } window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'zh-CN'; window.speechSynthesis.speak(utterance); renderLabResult({text}, 'tts'); }
function updateSamples() {
  if (!taskInfo().sample) { $('samplesRow').replaceChildren(); $('samplesRow').hidden = true; return; }
  $('samplesRow').hidden = source !== 'upload';
  const choices = [[taskInfo().sample, ({detect:'街景',pose:'人物',gesture:'点赞',face:'人像',digits:'数字'})[selectedTask]]];
  const title = document.createElement('span'); title.textContent = '没有图片？试试';
  $('samplesRow').replaceChildren(title);
  choices.forEach(([file, name]) => {
    const button = document.createElement('button'); button.className = 'sample-button'; button.dataset.sample = file;
    const img = document.createElement('img'); img.alt = ''; img.width = 26; img.height = 26;
    img.onerror = () => {
      // A previous task's thumbnail can finish after the student switches tasks.
      if (!button.isConnected) return;
      button.remove();
      if (!$('samplesRow').querySelector('button')) title.textContent = '没有本机示例图，请选择一张可用的图片。';
    };
    img.src = '/static/samples/' + file;
    button.append(img, document.createTextNode(name));
    button.addEventListener('click', () => loadSample(file));
    $('samplesRow').append(button);
  });
}
function stopCamera() {
  cameraRequest += 1;
  if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; }
  $('cameraVideo').srcObject = null;
  $('cameraVideo').hidden = true;
  $('cameraPlaceholder').hidden = false;
  $('enableCamera').hidden = false;
  $('enableCamera').disabled = false;
  $('captureButton').hidden = true;
  $('cameraMessage').textContent = '';
}
function switchSource(nextSource) {
  if (busy) return;
  if (nextSource !== 'camera') stopCamera();
  source = nextSource;
  $('workspace').classList.toggle('drawing-mode', source === 'draw');
  document.querySelectorAll('.source-tab').forEach(button => {
    const active = button.dataset.source === source;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  $('cameraPanel').hidden = source !== 'camera';
  $('drawPanel').hidden = source !== 'draw';
  $('previewImage').hidden = source !== 'upload' || !selectedFile;
  $('previewOverlay').hidden = source !== 'upload' || !selectedFile;
  $('dropzone').hidden = source !== 'upload' || Boolean(selectedFile);
  $('samplesRow').hidden = source !== 'upload' || !taskInfo()?.sample;
  resetResult();
  updateInferButton();
}
function setFile(file) {
  if (busy) return;
  if (!file || !['image/jpeg','image/png','image/webp','image/bmp'].includes(file.type)) { toast('请选择 JPG、PNG、WebP 或 BMP 图片。'); return; }
  if (file.size > 12 * 1024 * 1024) { toast('图片超过 12 MB，请压缩后重试。'); return; }
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  selectedFile = file;
  previewUrl = URL.createObjectURL(file);
  $('previewImage').src = previewUrl;
  $('previewImage').onerror = () => { selectedFile = null; switchSource('upload'); toast('这张图片无法读取，请换一张图片。'); };
  $('previewImage').onload = () => { $('inputMeta').textContent = `${$('previewImage').naturalWidth} × ${$('previewImage').naturalHeight}`; };
  $('fileName').textContent = file.name;
  switchSource('upload');
}
async function loadSample(name) {
  if (busy) return;
  const taskAtStart = selectedTask, fileAtStart = selectedFile;
  try {
    const response = await fetch('/static/samples/' + name);
    if (!response.ok) throw new Error('示例图片暂不可用，请上传自己的图片。');
    const blob = await response.blob();
    if (taskAtStart !== selectedTask || source !== 'upload' || fileAtStart !== selectedFile || busy) return;
    setFile(new File([blob], name, { type: 'image/jpeg' }));
  } catch (error) { toast(error.message); }
}
async function enableCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    $('cameraMessage').textContent = '浏览器无法开启摄像头。请使用最新版 Chrome 或 Edge，并通过本机 localhost 或 127.0.0.1 访问。';
    return;
  }
  $('enableCamera').disabled = true;
  $('cameraMessage').textContent = '请在浏览器提示中允许使用摄像头。';
  const request = ++cameraRequest;
  try {
    const openedStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: {ideal:1280}, height: {ideal:720} }, audio: false });
    if (request !== cameraRequest || source !== 'camera' || document.hidden) { openedStream.getTracks().forEach(track => track.stop()); return; }
    stream = openedStream;
    $('cameraVideo').srcObject = stream;
    await $('cameraVideo').play();
    if (request !== cameraRequest || source !== 'camera') return;
    $('cameraVideo').hidden = false;
    $('cameraPlaceholder').hidden = true;
    $('enableCamera').hidden = true;
    $('captureButton').hidden = false;
    $('cameraMessage').textContent = '';
  } catch (error) {
    if (request !== cameraRequest) return;
    if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; }
    const messages = {NotAllowedError:'摄像头权限未获允许。请点击地址栏的摄像头图标授权后重试。',NotFoundError:'没有找到摄像头，请连接摄像头后重试。',NotReadableError:'摄像头可能正被其他程序占用，请关闭占用的程序后重试。'};
    $('cameraMessage').textContent = messages[error.name] || '摄像头启动失败，请检查设备或改用上传图片。';
  } finally {
    if (request === cameraRequest) $('enableCamera').disabled = false;
  }
}
function capturePhoto() {
  const video = $('cameraVideo');
  if (!video.videoWidth || !stream || busy || source !== 'camera') return;
  const request = cameraRequest;
  const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0);
  canvas.toBlob(blob => { if (blob && request === cameraRequest && source === 'camera' && !busy) { setFile(new File([blob], '摄像头照片.jpg', {type:'image/jpeg'})); toast('已拍好照片，点击开始识别即可。'); } }, 'image/jpeg', .94);
}
const canvas = $('drawCanvas');
const ctx = canvas.getContext('2d');
let drawing = false;
let drawingHistory = [];
function rememberDrawing() {
  drawingHistory.push({pixels: ctx.getImageData(0, 0, canvas.width, canvas.height), hasDrawing});
  if (drawingHistory.length > 30) drawingHistory.shift();
  $('undoDrawing').disabled = false;
}
function undoDrawing() {
  if (busy || !drawingHistory.length) return;
  drawing = false;
  const previous = drawingHistory.pop(); ctx.putImageData(previous.pixels, 0, 0); hasDrawing = previous.hasDrawing;
  $('undoDrawing').disabled = !drawingHistory.length; resetResult(); updateInferButton();
}
function clearDrawing() {
  if (busy) return;
  drawing = false; drawingHistory = []; $('undoDrawing').disabled = true;
  ctx.fillStyle = 'white'; ctx.fillRect(0,0,canvas.width,canvas.height); hasDrawing = false; updateInferButton(); resetResult();
}
function point(event) { const rect = canvas.getBoundingClientRect(); return [(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height]; }
canvas.addEventListener('pointerdown', event => {
  if (busy) return;
  event.preventDefault(); if (selectedTask === 'doodle') rememberDrawing(); canvas.setPointerCapture(event.pointerId); drawing = true; hasDrawing = true;
  const [x,y] = point(event); ctx.strokeStyle='#000'; ctx.lineWidth=selectedTask === 'doodle' ? Number($('doodleBrush').value) : 22; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.beginPath(); ctx.moveTo(x,y);ctx.lineTo(x+.1,y+.1);ctx.stroke();
  resetResult(); updateInferButton();
});
canvas.addEventListener('pointermove', event => { if (!drawing || busy) return; const [x,y]=point(event);ctx.lineTo(x,y);ctx.stroke(); });
['pointerup','pointercancel','lostpointercapture'].forEach(name => canvas.addEventListener(name, () => {drawing=false;}));
clearDrawing();

async function infer() {
  if (busy || source === 'camera' || selectedTask === 'surf') return;
  if (source === 'draw' ? !hasDrawing : !selectedFile) return;
  drawing = false;
  busy = true; resetResult(); updateInferButton();
  document.querySelectorAll('.task-card,.source-tab,.sample-button,#replaceButton,#dropzone,#threshold').forEach(e => {e.disabled=true;});
  $('resultEmpty').hidden = true; $('resultLoading').hidden = false;
  $('resultStatus').textContent = '识别中';
  const controller = new AbortController();
  resultTimer = setTimeout(() => controller.abort(), 180000);
  try {
    let file = selectedFile;
    if (source === 'draw') {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('画板图片未能生成，请重试。');
      file = new File([blob], selectedTask === 'doodle' ? '我的涂鸦.png' : '手写数字.png', {type:'image/png'});
    }
    const form = new FormData(); form.append('image',file);form.append('task',selectedTask);form.append('threshold',Number($('threshold').value)/100);
    const response = await fetch('/api/infer', {method:'POST',body:form,signal:controller.signal});
    const result = await window.readExperienceJSON(response);
    if (response.status === 429) {
      $('resultLoading').hidden = true;
      showImageRetry($('errorMessage'), $('resultStatus'), result.detail, infer);
      return;
    }
    if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '图片处理失败，请检查输入后重试。');
    currentResult = result;
    renderResult(result);
  } catch(error) {
    $('resultLoading').hidden = true;
    $('errorMessage').textContent = error.name === 'AbortError' ? '处理时间较长，请检查启动窗口，稍后重新尝试。' : error.message === 'Failed to fetch' ? '无法连接本机服务，请确认启动窗口仍在运行。' : error.message;
    $('errorMessage').hidden = false;
    $('resultStatus').textContent = '请重试';
  } finally {
    clearTimeout(resultTimer);busy=false;
    document.querySelectorAll('.task-card,.source-tab,.sample-button,#replaceButton,#dropzone,#threshold').forEach(e=>{e.disabled=false;});
    updateInferButton();
  }
}
function renderResult(result) {
  $('resultLoading').hidden = true; $('resultEmpty').hidden = true; $('resultContent').hidden = false;
  $('resultStatus').textContent='识别完成';$('resultStatus').className='result-status done';
  $('resultImageWrap').hidden = !result.image;
  $('resultImage').src = result.image;
  const summary=$('resultSummary');summary.replaceChildren();
  if (['digits','doodle'].includes(result.task) && result.predictions.length) {
    const prefix=document.createElement('small');prefix.textContent=result.message;
    const main=document.createElement('strong');main.textContent=result.predictions[0].label;
    summary.append(prefix,main);
  } else { summary.textContent=result.message; }
  $('predictions').replaceChildren();
  result.predictions.forEach(prediction=>{
    const row=document.createElement('div');row.className='prediction';
    const labels=document.createElement('div');labels.className='prediction-label';
    const name=document.createElement('span');name.textContent=prediction.label;name.title=prediction.label;
    const score=document.createElement('span');const percent=Math.max(0,Math.min(100,prediction.score*100));score.textContent=percent.toFixed(1)+'%';
    labels.append(name,score);
    const track=document.createElement('div');track.className='bar-track';
    const fill=document.createElement('div');fill.className='bar-fill';fill.style.width=percent+'%';track.append(fill);
    row.append(labels,track);$('predictions').append(row);
  });
  $('resultStats').replaceChildren();
  [`${result.elapsed_ms} ms`,`${result.width} × ${result.height}`,'本机 CPU'].forEach(text=>{const item=document.createElement('span');item.textContent=text;$('resultStats').append(item);});
  if(result.note){const note=document.createElement('p');note.className='result-model-note';note.textContent=result.note;$('predictions').append(note);}
  $('downloadButton').hidden=!result.image;
}
function navigate(page) {
  if(window.Courses?.locked){toast('正在保存课程素材，请稍等完成后再切换。');return false;}
  if(window.DetectionAnnotator?.locked || window.DetectionWorkshop?.locked){toast('请等待当前标注保存或训练完成。');return false;}
  if(window.Workshop?.locked || window.DatasetLibrary?.locked || window.TabularWorkshop?.locked){toast('正在保存或训练，请稍等完成后再切换。');return false;}
  if(busy){toast('当前任务还在处理中，请稍等片刻。');return;}
  window.Courses?.deactivate();
  stopCamera();
  cancelSpeechRecognition(); window.speechSynthesis?.cancel();
  window.SurfExperience?.deactivate();
  window.MemeExperience?.deactivate();
  window.VoiceDino?.deactivate();
  window.SpeakerExperience?.deactivate();window.VoiceAssistant?.deactivate();window.ImageSearchExperience?.deactivate();
  window.Workshop?.stopMedia();
  window.DatasetLibrary?.stopMedia();
  window.NeuralPlayground?.deactivate();
  window.NeuralConnections?.deactivate();window.LedDigits?.deactivate();window.CNNExperience?.deactivate();window.RNNExperience?.deactivate();window.SemanticExperience?.deactivate();window.MazeExperience?.deactivate();window.BalanceExperience?.deactivate();window.TrafficExperience?.deactivate();window.Autoencoder?.deactivate();
  window.GANExperience?.deactivate();window.DiffusionExperience?.deactivate();window.LinearExperience?.deactivate();window.PolynomialExperience?.deactivate();window.FittingExperience?.deactivate();window.LogisticExperience?.deactivate();window.KNNExperience?.deactivate();window.SVMExperience?.deactivate();window.DecisionTreeExperience?.deactivate();window.ForestExperience?.deactivate();window.BayesExperience?.deactivate();window.MetricsExperience?.deactivate();window.KMeansExperience?.deactivate();window.PreprocessExperience?.deactivate();window.PCAExperience?.deactivate();window.FeatureExperience?.deactivate();window.ChallengeExperience?.deactivate();
  if(page!=='workshop') window.DetectionWorkshop?.leave();
  document.querySelectorAll('.primary-item').forEach(button=>button.classList.toggle('active',button.dataset.page===page));
  $('experiencePage').hidden=page!=='experience';$('futurePage').hidden=true;$('coursesPage').hidden=page!=='courses';$('workshopPage').hidden=page!=='workshop';$('datasetsPage').hidden=page!=='datasets';
  const names={experience:'AI 体验',courses:'课程',datasets:'数据集',workshop:'AI训练工作坊'};$('breadcrumbTitle').textContent=names[page];
  $('secondaryNav').hidden = page !== 'experience';
  $('coursesSecondaryNav').hidden = page !== 'courses';
  $('workshopSecondaryNav').hidden = page !== 'workshop';
  $('datasetsSecondaryNav').hidden = page !== 'datasets';
  document.body.classList.toggle('workshop-active', page === 'workshop');
  if(page === 'workshop') window.Workshop?.open();
  if(page === 'datasets') window.DatasetLibrary?.open();
  if(page==='courses'){
    window.Courses?.activate();
    $('futureTitle').textContent=names[page];$('futureIcon').innerHTML=icon(page==='courses'?'book':'database');
    $('futureDescription').textContent=page==='courses'?'把一次有趣的体验，变成一段系统的学习。这里将带来人工智能入门、计算机视觉与动手实践课程。':'让每一个想法都有数据作为起点。这里将提供适合学习、练习与探索的数据集。';
  }
  if(page === 'experience' && selectedTask === 'voice_dino') window.VoiceDino?.activate();
  if(page === 'experience' && selectedTask === 'image_search') window.ImageSearchExperience?.activate(taskInfo()?.ready !== false);
  if(page === 'experience' && selectedTask === 'voice_assistant') window.VoiceAssistant?.activate(taskInfo()?.ready !== false);
  if(page === 'experience' && selectedTask === 'speaker') window.SpeakerExperience?.activate(taskInfo()?.ready !== false);
  if(page === 'experience' && selectedTask === 'neural_playground') window.NeuralPlayground?.activate();
  if(page === 'experience' && selectedTask === 'neural_connections') window.NeuralConnections?.activate();
  if(page === 'experience' && selectedTask === 'mnist_playground') window.LedDigits?.activate();
  if(page === 'experience' && selectedTask === 'cnn') window.CNNExperience?.activate();
  if(page === 'experience' && selectedTask === 'maze') window.MazeExperience?.activate();
  if(page === 'experience' && selectedTask === 'balance') window.BalanceExperience?.activate();
  if(page === 'experience' && selectedTask === 'traffic') window.TrafficExperience?.activate();
  if(page === 'experience' && selectedTask === 'semantic_similarity') window.SemanticExperience?.activate(taskInfo()?.ready !== false);
  if(page === 'experience' && selectedTask === 'rnn') window.RNNExperience?.activate();
  if(page === 'experience' && selectedTask === 'autoencoder') window.Autoencoder?.activate();
  if(page === 'experience' && selectedTask === 'gan') window.GANExperience?.activate();
  if(page === 'experience' && selectedTask === 'diffusion') window.DiffusionExperience?.activate();
  if(page === 'experience' && selectedTask === 'linear_regression') window.LinearExperience?.activate();
  if(page === 'experience' && selectedTask === 'polynomial_regression') window.PolynomialExperience?.activate();
  if(page === 'experience' && selectedTask === 'fitting') window.FittingExperience?.activate();
  if(page === 'experience' && selectedTask === 'logistic_regression') window.LogisticExperience?.activate();
  if(page === 'experience' && selectedTask === 'knn') window.KNNExperience?.activate();
  if(page === 'experience' && selectedTask === 'svm') window.SVMExperience?.activate();
  if(page === 'experience' && selectedTask === 'decision_tree') window.DecisionTreeExperience?.activate();
  if(page === 'experience' && selectedTask === 'random_forest') window.ForestExperience?.activate();
  if(page === 'experience' && selectedTask === 'naive_bayes') window.BayesExperience?.activate();
  if(page === 'experience' && selectedTask === 'data_preprocessing') window.PreprocessExperience?.activate();
  if(page === 'experience' && selectedTask === 'pca') window.PCAExperience?.activate();
  if(page === 'experience' && selectedTask === 'feature_engineering') window.FeatureExperience?.activate();
  if(page === 'experience' && selectedTask === 'comprehensive_challenge') window.ChallengeExperience?.activate();
  if(page === 'experience' && selectedTask === 'kmeans') window.KMeansExperience?.activate();
  if(page === 'experience' && selectedTask === 'classification_metrics') window.MetricsExperience?.activate();
  if(page === 'experience' && selectedTask === 'meme') window.MemeExperience?.activate(taskInfo()?.ready !== false);
  if(page === 'experience' && selectedTask === 'surf') window.SurfExperience?.activate();
  window.scrollTo({top:0,behavior:page==='courses'?'instant':'smooth'});
  window.Courses?.recordLocation(page);
}
document.querySelectorAll('.primary-item').forEach(button=>button.addEventListener('click',()=>{
  if(button.dataset.page==='courses'&&!$('coursesPage').hidden)window.Courses.openOverview();
  else navigate(button.dataset.page);
}));
document.querySelectorAll('#secondaryNav .secondary-item').forEach(button=>button.addEventListener('click',()=>{
  if(busy){toast('当前任务还在处理中，请稍等片刻。');return;}
  selectedCategory=button.dataset.category;
  document.querySelectorAll('#secondaryNav .secondary-item').forEach(item=>item.classList.toggle('active',item===button));
  const available=allTasks().filter(task=>task.implemented!==false&&(selectedCategory==='all'||(task.category||'视觉智能')===selectedCategory));
  if(!available.length){
    stopCamera();cancelSpeechRecognition();window.speechSynthesis?.cancel();
    for(const name of ['SurfExperience','MemeExperience','VoiceDino','VoiceAssistant','ImageSearchExperience','SpeakerExperience','NeuralPlayground','NeuralConnections','LedDigits','CNNExperience','RNNExperience','MazeExperience','BalanceExperience','TrafficExperience','SemanticExperience','Autoencoder','GANExperience','DiffusionExperience','LinearExperience','PolynomialExperience','FittingExperience','LogisticExperience','KNNExperience','SVMExperience','DecisionTreeExperience','ForestExperience','BayesExperience','MetricsExperience','KMeansExperience','PreprocessExperience','PCAExperience','FeatureExperience','ChallengeExperience'])window[name]?.deactivate();
    for(const id of ['surfWorkspace','memeWorkspace','voiceDinoWorkspace','voiceAssistantWorkspace','imageSearchWorkspace','speakerWorkspace','neuralPlaygroundWorkspace','neuralConnectionsWorkspace','ledDigitsWorkspace','cnnWorkspace','rnnWorkspace','mazeWorkspace','balanceWorkspace','trafficWorkspace','semanticWorkspace','autoencoderWorkspace','ganWorkspace','diffusionWorkspace','linearWorkspace','polynomialWorkspace','fittingWorkspace','logisticWorkspace','knnWorkspace','svmWorkspace','treeWorkspace','forestWorkspace','bayesWorkspace','metricsWorkspace','kmeansWorkspace','preprocessWorkspace','pcaWorkspace','featuresWorkspace','challengeWorkspace','workspace','labWorkspace'])$(id).hidden=true;
    selectedTask=null;$('pendingCategoryWorkspace').hidden=false;document.querySelector('#experiencePage .hero').hidden=true;
    $('pendingCategoryTitle').textContent=selectedCategory;$('pendingCategoryText').textContent=`已规划 ${allTasks().filter(task=>(task.category||'视觉智能')===selectedCategory).length} 个实验，后续逐项开放。先从回归预测出发，再探索分类方法和评价指标。`;
    document.querySelector('.hero-action').href='#pendingCategoryWorkspace';resetResult();updateInferButton();
  }else if(!available.some(task=>task.id===selectedTask))selectTask(available[0].id);
  drawTaskCards();
}));
document.querySelectorAll('.source-tab').forEach(button=>button.addEventListener('click',()=>{
  if (button.dataset.source === 'upload') {
    if (busy) return;
    switchSource('upload');
    $('fileInput').click();
    return;
  }
  switchSource(button.dataset.source);
}));
$('backToExperience').addEventListener('click',()=>navigate('experience'));
['helpButton','introButton'].forEach(id=>$(id).addEventListener('click',()=>{if(window.Courses?.locked){toast('正在保存课程素材，请稍等完成。');return;}window.Courses?.deactivate();window.SurfExperience?.deactivate();
  window.MemeExperience?.deactivate();
  window.VoiceDino?.deactivate();window.SpeakerExperience?.deactivate();window.VoiceAssistant?.deactivate();window.ImageSearchExperience?.deactivate();window.NeuralPlayground?.deactivate();window.NeuralConnections?.deactivate();window.LedDigits?.deactivate();window.CNNExperience?.deactivate();window.RNNExperience?.deactivate();window.SemanticExperience?.deactivate();window.MazeExperience?.deactivate();window.BalanceExperience?.deactivate();window.TrafficExperience?.deactivate();window.Autoencoder?.deactivate();window.GANExperience?.deactivate();window.DiffusionExperience?.deactivate();window.LinearExperience?.deactivate();window.PolynomialExperience?.deactivate();window.FittingExperience?.deactivate();window.LogisticExperience?.deactivate();window.KNNExperience?.deactivate();window.SVMExperience?.deactivate();window.DecisionTreeExperience?.deactivate();window.ForestExperience?.deactivate();window.BayesExperience?.deactivate();window.MetricsExperience?.deactivate();window.KMeansExperience?.deactivate();window.PreprocessExperience?.deactivate();window.PCAExperience?.deactivate();window.FeatureExperience?.deactivate();window.ChallengeExperience?.deactivate();$('helpDialog').showModal();}));
$('helpDialog').addEventListener('close',()=>{if(!$('coursesPage').hidden)window.Courses?.activate();if(selectedTask==='speaker'&&!$('experiencePage').hidden)window.SpeakerExperience?.activate(taskInfo()?.ready !== false);if(selectedTask==='voice_dino'&&!$('experiencePage').hidden)window.VoiceDino?.activate();if(selectedTask==='meme'&&!$('experiencePage').hidden)window.MemeExperience?.activate(taskInfo()?.ready !== false);if(selectedTask==='surf'&&!$('experiencePage').hidden)window.SurfExperience?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='neural_playground'&&!$('experiencePage').hidden)window.NeuralPlayground?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='neural_connections'&&!$('experiencePage').hidden)window.NeuralConnections?.activate();if(selectedTask==='mnist_playground'&&!$('experiencePage').hidden)window.LedDigits?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='autoencoder'&&!$('experiencePage').hidden)window.Autoencoder?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='gan'&&!$('experiencePage').hidden)window.GANExperience?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='diffusion'&&!$('experiencePage').hidden)window.DiffusionExperience?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='linear_regression'&&!$('experiencePage').hidden)window.LinearExperience?.activate();});
['closeHelp','gotItButton'].forEach(id=>$(id).addEventListener('click',()=>$('helpDialog').close()));
$('helpDialog').addEventListener('click',event=>{if(event.target===$('helpDialog')){const r=$('helpDialog').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('helpDialog').close();}});
['dropzone','replaceButton'].forEach(id=>$(id).addEventListener('click',()=>{if(!busy)$('fileInput').click();}));
$('fileInput').addEventListener('change',event=>{if(event.target.files[0])setFile(event.target.files[0]);event.target.value='';});
$('mediaStage').addEventListener('dragover',event=>{event.preventDefault();if(!busy&&source==='upload')$('mediaStage').classList.add('dragover');});
$('mediaStage').addEventListener('dragleave',()=>$('mediaStage').classList.remove('dragover'));
$('mediaStage').addEventListener('drop',event=>{event.preventDefault();$('mediaStage').classList.remove('dragover');if(!busy&&source==='upload'&&event.dataTransfer.files[0])setFile(event.dataTransfer.files[0]);});
window.addEventListener('dragover',event=>event.preventDefault());
window.addEventListener('drop',event=>event.preventDefault());
$('enableCamera').addEventListener('click',enableCamera);$('captureButton').addEventListener('click',capturePhoto);
$('clearDrawing').addEventListener('click',clearDrawing);
$('undoDrawing').addEventListener('click',undoDrawing);
$('chatForm').addEventListener('submit',event=>{event.preventDefault();sendChat();});
$('chatInput').addEventListener('input',()=>{chatDraft=$('chatInput').value;updateChatControls();});
$('chatInput').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();sendChat();}});
$('newChatButton').addEventListener('click',()=>{if(busy)return;chatTurns=[];chatDraft='';$('chatInput').value='';$('chatStatus').textContent='已开始新对话';renderChat();updateChatControls();$('chatInput').focus();});
$('doodleBrush').addEventListener('input',()=>{$('doodleBrushValue').textContent=$('doodleBrush').value;});
$('inferButton').addEventListener('click',infer);
$('threshold').addEventListener('input',()=>{$('thresholdValue').textContent=$('threshold').value+'%';resetResult();});
$('downloadButton').addEventListener('click',()=>{if(!currentResult)return;const link=document.createElement('a');link.href=currentResult.image;link.download=`省实AI-${currentResult.task_name}-${Date.now()}.jpg`;document.body.append(link);link.click();link.remove();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();cancelSpeechRecognition();}});
window.addEventListener('pagehide',()=>{stopCamera();cancelSpeechRecognition();if(previewUrl)URL.revokeObjectURL(previewUrl);});
$('heroCourses').addEventListener('click', () => {
  if (navigate('courses') === false || $('coursesPage').hidden) return;
  window.Courses.openOverview();
});
selectTask('surf');
async function checkHealth(){
  try{
    const response=await fetch('/api/health',{signal:AbortSignal.timeout(5000)});if(!response.ok)throw new Error();
    const health=await response.json();tasks=health.tasks;
    if(health.version) $('appVersion').textContent='v'+health.version;
    window.SurfExperience?.setTrackingAvailable(tasks.find(t => t.id === 'surf')?.ready !== false);
    const available=health.tasks.filter(task=>task.implemented!==false).length,pending=health.tasks.length-available;
    $('systemStatus').innerHTML='<i></i>';$('systemStatus').append(document.createTextNode(`本地运行 · ${health.ready_count}/${available} 就绪${pending?` · ${pending} 项待开放`:''}`));$('systemStatus').classList.remove('failed');
    drawTaskCards();updateInferButton();
  }catch{
    window.SurfExperience?.setTrackingAvailable(null);
    $('systemStatus').innerHTML='<i></i>';$('systemStatus').append(document.createTextNode('服务未连接'));$('systemStatus').classList.add('failed');
  }
}
checkHealth();

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='polynomial_regression'&&!$('experiencePage').hidden)window.PolynomialExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='fitting'&&!$('experiencePage').hidden)window.FittingExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='logistic_regression'&&!$('experiencePage').hidden)window.LogisticExperience?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='svm'&&!$('experiencePage').hidden)window.SVMExperience?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='knn'&&!$('experiencePage').hidden)window.KNNExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='decision_tree'&&!$('experiencePage').hidden)window.DecisionTreeExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='random_forest'&&!$('experiencePage').hidden)window.ForestExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='naive_bayes'&&!$('experiencePage').hidden)window.BayesExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='classification_metrics'&&!$('experiencePage').hidden)window.MetricsExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='kmeans'&&!$('experiencePage').hidden)window.KMeansExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='data_preprocessing'&&!$('experiencePage').hidden)window.PreprocessExperience?.activate();});
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='pca'&&!$('experiencePage').hidden)window.PCAExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='feature_engineering'&&!$('experiencePage').hidden)window.FeatureExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='comprehensive_challenge'&&!$('experiencePage').hidden)window.ChallengeExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='cnn'&&!$('experiencePage').hidden)window.CNNExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='rnn'&&!$('experiencePage').hidden)window.RNNExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='semantic_similarity'&&!$('experiencePage').hidden)window.SemanticExperience?.activate(taskInfo()?.ready !== false);});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='maze'&&!$('experiencePage').hidden)window.MazeExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='balance'&&!$('experiencePage').hidden)window.BalanceExperience?.activate();});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='traffic'&&!$('experiencePage').hidden)window.TrafficExperience?.activate();});

window.ExperienceNavigation={notify:toast,tasks:()=>allTasks().map(t=>({id:t.id,name:t.name,implemented:t.implemented})),openTask(id){
  const task=allTasks().find(t=>t.id===id&&t.implemented!==false);if(!task||busy||window.Workshop?.locked||window.DatasetLibrary?.locked||window.DetectionAnnotator?.locked||window.DetectionWorkshop?.locked||window.TabularWorkshop?.locked)return false;
  if(navigate('experience')===false)return false;
  selectedCategory=task.category||'视觉智能';
  document.querySelectorAll('#secondaryNav .secondary-item').forEach(b=>b.classList.toggle('active',b.dataset.category===selectedCategory));
  selectTask(id);const anchor=document.querySelector('.hero-action').getAttribute('href')||'';document.getElementById(anchor.slice(1))?.scrollIntoView?.({behavior:'smooth',block:'start'});return true;
}};
$('helpDialog').addEventListener('close',()=>{if(selectedTask==='voice_assistant'&&!$('experiencePage').hidden)window.VoiceAssistant?.activate(taskInfo()?.ready !== false);});

$('helpDialog').addEventListener('close',()=>{if(selectedTask==='image_search'&&!$('experiencePage').hidden)window.ImageSearchExperience?.activate(taskInfo()?.ready !== false);});

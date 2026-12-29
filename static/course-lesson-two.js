'use strict';
(() => {
  const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const btn=(action,label,kind='secondary',extra='')=>`<button type="button" class="course-button ${kind}" data-l2-action="${action}" ${extra}>${label}</button>`;
  const asset=name=>'/static/courses/lesson-02/'+name;
  const steps=['先说清楚教什么','当一次数据检查员','制作自己的数据集','检查数据，准备交接'];
  const review=[
    {title:'这张图片放在“文具盒”里',images:['material-01.jpg'],choices:['保留在文具盒','移到水杯类别','重新拍摄'],correct:1,explain:'画面主要是水杯，应该放到水杯类别。我们给图片的类别名称，就是这张图片的标签。'},
    {title:'这张图片放在“水杯”里',images:['review-blur.jpg'],choices:['直接保留','移到文具盒类别','重新拍摄'],correct:2,explain:'这张图已经模糊到难以可靠判断主要物品，适合重新拍摄。不同光线和角度不一定是问题，关键是人能否按规则判断。'},
    {title:'这三张都放在“水杯”里',images:['material-05.jpg','material-05.jpg','material-05.jpg'],choices:['三张都能增加新信息','保留一张，其余换成新照片','把重复图移到另一类别'],correct:1,explain:'同一张图片重复三次，记录数增加了，但没有增加新的外观和场景。把多余的重复图换成新照片更有帮助。'},
    {title:'每类物品都只拍一种背景',images:['review-blue.jpg','review-white.jpg'],background:true,choices:['只要物品不同就够了','两类都补充不同背景的照片','把所有图片移到同一类'],correct:1,explain:'如果水杯总在蓝桌面、文具盒总在白桌面，模型可能利用背景区分类别。两类物品都应尝试不同背景。这里是风险提示，还没有训练模型，不能断言它已经学错。'},
    {title:'同样是水杯，角度和外观变了',images:['material-03.jpg','material-13.jpg','material-25.jpg'],choices:['都删掉，只留一个标准角度','按水杯类别保留','每种角度单独建一个类别'],correct:1,explain:'只要仍能判断是水杯，就符合我们的规则。不同外观和角度能增加同类变化，变化本身不等于错误。'},
    {title:'一张图里同时有水杯和文具盒',images:['review-both.jpg'],choices:['随便选一个类别','按当前规则重新拍摄','一定要再加一个类别'],correct:1,explain:'本次规则是“一张图主要是一件物品”。两件物品同样显眼时，标签容易有分歧。可以重新拍摄，让主要物品明确；换成别的任务时，规则也可以不同。'}
  ];
  const s={step:0,task:'区分水杯和文具盒',rule:'根据画面中的主要物品分类；每张图尽量只放一件主要物品。',first:'水杯',second:'文具盒',name:'',answers:[],reviewIndex:0,items:[],selected:'',detail:null,audit:null,notes:{task:'',rule:'',variation:'',missing:'',partner:'',checks:[]},dirty:false,checkRevision:null,selectedSamples:new Set(),pendingDelete:'',sampleIndex:0,materialLabel:'',cameraLabel:'',editLabels:{},rename:'',status:'先确定任务和分类规则，再创建数据集。',error:false};
  let root=null,active=false,locked=false,epoch=0,readController=null,readBusy=false,materials=[],previewReturn=null;
  const boundRoots=new WeakSet();
  const camera=new window.CourseCamera((phase,message)=>{const status=$('l2CameraStatus');if(status)status.textContent=message;updateControls();});
  function status(message,error=false){s.status=message;s.error=error;const node=$('l2Status');if(node){node.textContent=message;node.classList.toggle('error',error);}}
  const fields=values=>new URLSearchParams(values);
  async function request(url,options={}){
    const controller=options.signal?null:new AbortController(),timeout=controller?setTimeout(()=>controller.abort(),60000):null;
    try{const response=await fetch(url,{...options,signal:options.signal||controller.signal}),data=await window.CourseAssets.readJSON(response);if(!response.ok)throw Error(typeof data?.detail==='string'?data.detail:'操作未完成，请重试。');return data;}
    catch(error){if(error.name==='AbortError'&&controller)throw Error('没有及时收到保存或读取结果。素材可能已经保存，请先刷新数据核对，再决定是否重试。');if(error.name==='TypeError')throw Error('无法连接本机服务，请检查服务后刷新核对。');throw error;}
    finally{if(timeout)clearTimeout(timeout);}
  }
  const dataset=()=>s.detail?.dataset;
  const groups=()=>s.detail?.classes||[];
  const allSamples=()=>groups().flatMap(g=>g.samples.map(sample=>({...sample,label:g.label})));
  function remember(id){try{sessionStorage.setItem('shengshi-course-lesson-two',id);}catch{}}
  function recall(){try{return sessionStorage.getItem('shengshi-course-lesson-two')||'';}catch{return'';}}
  function syncDetail(data,{adopt=false}={}){
    const revision=data.dataset.revision||0,changed=s.detail&&s.detail.dataset.id===data.dataset.id&&(s.detail.dataset.revision||0)!==revision;
    if(!s.detail||s.detail.dataset.id!==data.dataset.id){s.audit=null;s.pendingDelete='';s.selectedSamples.clear();}
    s.detail=data;s.selected=data.dataset.id;s.selectedCandidate=data.dataset.id;remember(s.selected);s.rename=data.dataset.name;
    s.editLabels=Object.fromEntries(data.classes.map(g=>[g.label,g.label]));
    if(adopt){
      const saved=data.course_notes;
      s.notes={task:saved?.task||s.task,rule:saved?.rule||s.rule,variation:saved?.variation||'',missing:saved?.missing||'',partner:saved?.partner||'',checks:saved?.revision===revision?[...(saved.checks||[])]:[]};
      s.checkRevision=revision;s.dirty=false;
      if(saved&&saved.revision!==revision)status('这份数据的素材已更新。原说明保留，请重新检查当前样本后保存。');
    }else if(changed){s.notes.checks=[];s.checkRevision=revision;s.dirty=true;s.audit=null;}
    if(!groups().some(g=>g.label===s.materialLabel))s.materialLabel=groups()[0]?.label||'';
    if(!groups().some(g=>g.label===s.cameraLabel))s.cameraLabel=groups()[0]?.label||'';
    const ids=new Set(allSamples().map(v=>v.id));s.selectedSamples=new Set([...s.selectedSamples].filter(id=>ids.has(id)));
  }
  async function refresh(){const data=await request(`/api/datasets/${s.selected}/lesson-two`);syncDetail(data);return data;}
  async function operation(task){
    if(locked||readBusy)return;locked=true;closePreview();updateControls();
    try{await task();s.error=false;}catch(error){status(error.message||'操作失败，请重试。',true);}
    finally{locked=false;if(active)render();}
  }
  function updateControls(){
    if(!root)return;
    root.setAttribute('aria-busy',String(locked||readBusy));
    root.querySelectorAll('button,input,select,textarea').forEach(n=>{n.disabled=locked||readBusy||n.dataset.unavailable==='true';});
    root.querySelector('[data-l2-action="camera-start"]')?.toggleAttribute('disabled',locked||readBusy||camera.phase!=='idle');
    root.querySelector('[data-l2-action="capture"]')?.toggleAttribute('disabled',locked||readBusy||camera.phase!=='live');
    root.querySelector('[data-l2-action="camera-stop"]')?.toggleAttribute('disabled',locked||readBusy||camera.phase==='idle');
  }
  function stopMedia(){camera.stop();closePreview();}
  function deactivate(){active=false;epoch++;readController?.abort();readController=null;readBusy=false;stopMedia();root=null;}
  function canLeave(){if(locked){status('正在保存素材，请等待完成后再切换。',true);return false;}return true;}
  async function load(){
    if(locked)return;readController?.abort();const token=++epoch,controller=new AbortController();readController=controller;readBusy=true;render();
    const timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const list=await request('/api/datasets',{signal:controller.signal});if(token!==epoch||!active)return;
      if(!Array.isArray(list))throw Error('数据集列表格式有误，请刷新核对。');
      if(s.error)status('已刷新数据集列表。');
      s.items=list.filter(d=>d?.kind==='image');
      const id=s.selected||recall();
      if(id){
        if(!s.items.some(d=>d.id===id)){s.detail=null;s.selected='';remember('');status('上次的数据集已不存在。请选择其他图片数据集，或创建一份。',true);}
        else{const data=await request(`/api/datasets/${id}/lesson-two`,{signal:controller.signal});if(token!==epoch||!active)return;syncDetail(data,{adopt:!s.detail||s.detail.dataset.id!==id});}
      }
      if(!materials.length){const data=await request(asset('materials.json'),{signal:controller.signal});if(token!==epoch||!active)return;materials=data;}
    }catch(error){if(token===epoch&&active)status(error.name==='AbortError'?'读取超时，可点击“刷新数据”重试。':error.message,true);}
    finally{clearTimeout(timeout);if(token===epoch){readBusy=false;readController=null;if(active)render();}}
  }
  function progress(){const collected=!!dataset()&&groups().length>=2&&groups().every(g=>g.samples.length>0);return[!!s.taskConfirmed,review.every((r,i)=>s.answers[i]!==undefined),collected,collected&&!s.dirty&&!!s.detail.course_notes&&s.detail.course_notes.revision===(dataset().revision||0)&&['task','rule','variation','missing'].every(k=>s.notes[k]?.trim())&&s.notes.checks.length===3];}
  function next(step){if(!canLeave())return;if(s.step===0&&step>0){if(!s.task.trim()||!s.rule.trim()||!s.first.trim()||!s.second.trim()||s.first.trim().toLowerCase()===s.second.trim().toLowerCase()){status('先写清任务、分类规则和两个不同的类别名称。',true);return;}s.taskConfirmed=true;}stopMedia();s.step=step;render();$('l2Title')?.focus();}
  function field(label,key,value,placeholder=''){return`<label class="course-field">${label}<textarea rows="2" maxlength="1000" data-l2-field="${key}" placeholder="${placeholder}">${esc(value)}</textarea></label>`;}
  function lessonIntro(){return`<div class="course-instruction"><span class="course-tag">约5分钟 · 先定规则</span><h2>今天，准备一份AI能用的数据。</h2><p>为下一课的校园物品识别助手整理图片。先教它区分两类，再考虑更多类别。</p><small>本课先准备数据，第3课再训练模型。每张图片按“主要物品”归类，是整张图片分类任务。</small></div><div class="course-two"><section class="course-card"><h3>我们的任务卡</h3>${field('助手要学会什么？','task',s.task)}<div class="course-two"><label class="course-field">类别一<input maxlength="40" data-l2-field="first" value="${esc(s.first)}"></label><label class="course-field">类别二<input maxlength="40" data-l2-field="second" value="${esc(s.second)}"></label></div>${field('每张图片按什么规则分类？','rule',s.rule)}<p>类别名称就是样本的标签。两名同学按同一条规则，应该能给同一张图片相同的标签。</p>${btn('next','规则想好了，检查示例数据 →','primary')}</section><section class="course-card"><h3>先准备身边的物品</h3><div class="l2-object-pair"><img src="${asset('material-01.jpg')}" alt="课堂绘制的水杯示意图"><img src="${asset('material-02.jpg')}" alt="课堂绘制的文具盒示意图"></div><p>默认任务：区分水杯和文具盒。也可以改成其他两类容易采集的物品。</p><p>建议两人一组，一人采集、一人检查，再交换角色。准备不同角度、不同背景和不同实物。</p><small>示意图是本站绘制的课堂素材，不是学生拍摄照片。若改成其他类别，请使用符合自己类别的图片。</small></section></div>`;}
  function reviewStage(){const i=s.reviewIndex,r=review[i],answer=s.answers[i];return`<div class="course-instruction"><span class="course-tag">约8分钟 · 先判断，再看解释</span><h2>数据检查员：这组样本怎么处理？</h2><p>查看图片和它所在的类别，选择处理办法。这里的示例不会改动你的真实数据。</p></div><div class="l2-review-nav">${review.map((_,j)=>btn('review-page',`第${j+1}题${s.answers[j]!==undefined?' ✓':''}`,j===i?'chosen':'secondary',`data-value="${j}"`)).join('')}</div><section class="course-card"><span class="course-tag">${i+1} / ${review.length}</span><h3>${r.title}</h3><div class="l2-review-images ${r.background?'l2-backgrounds':''}">${r.images.map((name,j)=>`<figure class="${r.background?(j?'white':'blue'):''}"><img src="${asset(name)}" alt="第${i+1}题待检查图片${j+1}">${r.background?`<figcaption>${j?'文具盒：总在白桌面':'水杯：总在蓝桌面'}</figcaption>`:''}</figure>`).join('')}</div><div class="course-actions">${r.choices.map((label,j)=>btn('review-answer',label,answer===j?'chosen':'secondary',`data-value="${j}" aria-pressed="${answer===j}"`)).join('')}</div>${answer!==undefined?`<p class="course-feedback">${answer===r.correct?'这个处理符合本次规则。':'再按这次任务的规则想一想。'}${r.explain}</p><div class="course-actions">${i<review.length-1?btn('review-page','下一张检查单 →','primary',`data-value="${i+1}"`):btn('next','开始制作自己的数据集 →','primary')}</div>`:'<p class="course-status">先做出你的判断，解释会在选择后出现。</p>'}</section>`;}
  function chooser(){return`<section class="course-card l2-bind"><div><h3>${dataset()?'正在整理这份数据':'先创建或引用一份数据集'}</h3><p>${dataset()?`${esc(dataset().name)} · v${dataset().revision||0} · ${allSamples().length}张图片`:'课内创建的素材会保存到“数据集”菜单，刷新网页仍然存在。'}</p></div><div class="course-actions">${btn('refresh','刷新数据')}${dataset()?btn('library','在数据集菜单查看'):''}</div><details ${dataset()?'':'open'}><summary>${dataset()?'换一份数据 / 创建新数据集':'创建一份新数据'}</summary><div class="course-two"><div><label class="course-field">新数据集名称<input maxlength="40" data-l2-field="name" value="${esc(s.name)}" placeholder="例如：第一组的校园物品数据集"></label><p class="l2-small">新建类别：${esc(s.first)}、${esc(s.second)}；使用第01步的任务与规则。</p>${btn('create','命名并创建数据集','primary')}<small>创建后立即保存，不会自动加入示例或训练模型。失败后可刷新查看已创建的数据，避免重复创建。</small></div><div><label class="course-field">或引用已有图片数据集<select data-l2-field="selected"><option value="">先选择一份</option>${s.items.map(d=>`<option value="${d.id}" ${d.id===s.selected?'selected':''}>${esc(d.name)} · ${d.sample_count}张</option>`).join('')}</select></label>${btn('bind','使用选中的数据集')}<small>直接编辑同一份资料。原有训练版本和模型保留，素材修改后需重新训练。切换前请先保存数据说明，未保存说明不会跟随另一份数据集。</small></div></div></details></section>`;}
  function classCard(g,index){const label=esc(g.label);return`<article class="course-card l2-class"><div class="l2-class-head"><label class="course-field">类别名称<input maxlength="40" data-l2-class="${label}" value="${esc(s.editLabels[g.label]??g.label)}"></label><div><strong>${g.samples.length}</strong><small>张图片</small></div></div><div class="course-actions">${btn('rename-class','保存类别名','secondary',`data-index="${index}"`)}${btn('pick-files','上传本地图片','primary',`data-index="${index}"`)}<input type="file" accept="image/jpeg,image/png,image/webp,image/bmp" multiple hidden data-l2-upload="${index}"></div><small>每类约15张是本次采集起点，不是保证模型效果的门槛。每张最多8MB；可多选上传。</small><div class="l2-thumbs">${g.samples.map((item,i)=>`<div class="l2-thumb"><button type="button" data-l2-action="preview" data-id="${item.id}" aria-label="放大查看${label}第${i+1}张"><img loading="lazy" src="${esc(item.url)}" alt="${label}第${i+1}张"></button><label><input type="checkbox" data-l2-sample="${item.id}" ${s.selectedSamples.has(item.id)?'checked':''}>选择</label></div>`).join('')||'<p class="l2-empty">还没有样本。上传、拍摄，或从下方课堂素材中选取。</p>'}</div></article>`;}
  function cameraBox(){return`<section class="course-card" id="l2CameraBox"><h3>拍摄一张，存到对应类别</h3><label class="course-field">这次拍摄存到<select data-l2-field="cameraLabel">${groups().map(g=>`<option ${s.cameraLabel===g.label?'selected':''}>${esc(g.label)}</option>`).join('')}</select></label><video id="l2Video" muted autoplay playsinline aria-label="采集图片摄像头预览"></video><div class="course-actions">${btn('camera-start','开启摄像头','primary')}${btn('capture','拍摄并保存')}${btn('camera-stop','关闭摄像头')}</div><p class="course-status" id="l2CameraStatus" role="status">点击开启后才使用摄像头；切换步骤或离开页面会关闭。</p><small>换角度、换背景；两类物品都试着换。画面仅作采集预览，点击拍摄才保存一张图片。</small></section>`;}
  function materialBox(){const m=materials[s.sampleIndex];return`<section class="course-card"><h3>没有实物？选择课堂绘制素材</h3><p>这组是水杯和文具盒的简化插画，不代表真实相机照片的丰富程度。请自己判断类别、选择保留，再补充真实照片。</p>${m?`<div class="l2-material"><img src="${asset(m.file)}" alt="待分类的课堂素材${m.id}"><span>素材 ${s.sampleIndex+1} / ${materials.length}</span></div><div class="course-actions">${btn('material-prev','← 上一张')}${btn('material-next','下一张 →')}</div><label class="course-field">这张图应该放入<select data-l2-field="materialLabel">${groups().map(g=>`<option ${s.materialLabel===g.label?'selected':''}>${esc(g.label)}</option>`).join('')}</select></label>${btn('add-material','加入选定类别','primary')}<small>每次只加入你选中的这一张；不会一键替你整理整份数据。</small>`:'<p>素材尚未加载。请点击“刷新数据”重试；也可以使用自己的图片。</p>'}</section>`;}
  function collectStage(){return`<div class="course-instruction"><span class="course-tag">约22分钟 · 做一份真实数据</span><h2>命名 → 创建类别 → 采集 → 整理</h2><p>点击图片可以放大检查。选中图片后，可以移到另一类别或删除。先从每类约15张开始，重视变化，不只增加数量。</p></div>${chooser()}${dataset()?`<section class="course-card course-compact"><label class="course-field">数据集名称<input maxlength="40" data-l2-field="rename" value="${esc(s.rename)}"></label><div class="course-actions">${btn('rename-dataset','保存数据集名称')}</div></section><div class="course-two">${groups().map(classCard).join('')}</div><section class="course-card"><h3>整理选中的图片 <span id="l2SelectedCount">${s.selectedSamples.size}</span> 张</h3><label class="course-field">移动到<select data-l2-field="moveTarget"><option value="">选择目标类别</option>${groups().map(g=>`<option>${esc(g.label)}</option>`).join('')}</select></label><div class="course-actions">${btn('move','移动选中图片')}${btn('delete-ask','删除选中图片')}${btn('clear-selection','取消选择')}</div>${s.pendingDelete?`<div class="l2-delete-confirm"><p>将从当前数据集移除选中的 ${s.selectedSamples.size} 张图片。已训练版本的快照会保留。</p>${btn('delete-confirm','确认删除这些图片','primary')}${btn('delete-cancel','保留图片')}</div>`:''}</section><div class="course-two">${cameraBox()}${materialBox()}</div><section class="course-card"><h3>请同伴随机点开几张图检查</h3><p>标签符合约定吗？有没有看不清的图？有没有很多相似图片？两类是否都出现过不同角度与背景？</p>${btn('next','整理好了，检查数据并写说明 →','primary')}</section>`:''}`;}
  function auditBlock(){const a=s.audit;if(!a)return'<p>还没有运行文件检查。点击上方按钮后，才会显示当前文件的检查结果。</p>';return`<div class="l2-counts">${a.counts.map(g=>`<div><strong>${esc(g.label)}</strong><span>${g.count}张${g.count===0?' · 空类别':''}</span></div>`).join('')}</div><p>${a.duplicates.length?`发现 ${a.duplicates.length} 组保存后文件完全相同的图片。请点开核查，再返回第03步决定保留或删除。`:'没有发现保存后文件完全相同的图片；这不代表没有相似照片或其他问题。'}</p>${a.duplicates.map((items,i)=>`<div class="l2-duplicate"><strong>重复组${i+1}</strong>${items.map(item=>{const sample=allSamples().find(v=>v.id===item.id);return sample?`<button type="button" data-l2-action="preview" data-id="${item.id}"><img src="${esc(sample.url)}" alt="${esc(item.label)}重复文件"><span>${esc(item.label)}</span></button>`:'';}).join('')}</div>`).join('')}<small>${esc(a.scope)}</small>`;}
  function summaryStage(){const d=dataset(),saved=s.detail?.course_notes;return`<div class="course-instruction"><span class="course-tag">约10分钟 · 用证据交接</span><h2>数据准备好了，AI就一定能学会吗？</h2><p>先检查数量和重复文件，再请同伴核对标签、变化与缺少的场景。把不确定的地方也写进说明。</p></div>${chooser()}${d?`<section class="course-card"><h3>实际数量与文件检查</h3><p>${esc(d.name)} · 当前素材版本 v${d.revision||0}；${allSamples().length}张；${groups().length}个类别。</p><div class="course-actions">${btn('audit','检查数量与完全重复文件','primary')}${btn('step','返回第03步整理图片','secondary','data-value="2"')}</div>${auditBlock()}</section><section class="course-card"><h3>我们亲自检查过什么？</h3><p>下面是人工检查记录，不是系统给出的质量评分。修改素材后，检查项会清空，需要重新核对。</p><div class="l2-checks">${[['labels','逐类点开图片，核对标签与分类规则'],['duplicates','检查重复和特别相似的图片'],['variation','比较两类的角度、实物和背景变化']].map(([key,label])=>`<label><input type="checkbox" data-l2-check="${key}" ${s.notes.checks.includes(key)?'checked':''}>${label}</label>`).join('')}</div>${field('同伴检查发现了什么？（选填）','notes.partner',s.notes.partner,'没有发现问题也可以记录检查了哪些样本。')}</section><section class="course-card"><h3>这份数据的说明卡</h3><div class="course-two">${field('我想教AI区分什么？','notes.task',s.notes.task)}${field('我的分类规则是什么？','notes.rule',s.notes.rule)}${field('我补充了哪些变化？','notes.variation',s.notes.variation,'如实记录，不需要把没有拍到的场景写成已经完成。')}${field('还缺少哪些样本？','notes.missing',s.notes.missing,'例如不同实物、光线或背景；没有把握的也写出来。')}</div><p class="course-status" id="l2NotesState">${s.dirty?'说明有未保存的修改。':saved?`说明已保存 · 对应素材版本 v${saved.revision}`:'尚未保存数据说明。'}</p><div class="course-actions">${btn('save-notes','保存数据说明到这份数据集','primary')}${btn('export','导出当前数据说明 .txt')}</div><small>图片与已保存说明存放在本机同一份数据集中。未保存的文字只保留在当前页面，刷新会丢失。</small></section><section class="course-card course-finish"><h3>${progress()[3]?'数据说明已保存，准备交给下一课。':'下一课，看看AI能不能学会。'}</h3><p>第3课已开放，将引用这份数据集，训练校园物品分类器。返回课程纲要，点击第3课即可继续。你也可以在“AI训练工作坊 → 图片分类器”中选择这份已有数据集；本课不会自动创建训练项目。</p><p>拍了很多张、类别数量接近，都不能保证效果。需要在后续训练后，用新照片检验。</p><div class="course-actions">${btn('library','在数据集菜单查看')}${btn('overview','返回课程纲要')}</div></section>`:'<section class="course-card"><p>还没有选定数据。请先创建或引用图片数据集，再查看真实样本与填写说明。</p>'+btn('step','去制作自己的数据集','primary','data-value="2"')+'</section>'}`;}
  function render(){
    if(!active||!root)return;
    const oldCamera=s.step===2?$('l2CameraBox'):null,keepCamera=oldCamera&&camera.phase!=='idle';
    const p=progress();root.innerHTML=`<div class="course-lesson-top"><div><p class="course-kicker">AI入门与应用 / 第2课 · 45分钟</p><h1 id="l2Title" tabindex="-1">给AI准备好数据</h1></div>${btn('overview','课程纲要')}</div><nav class="course-steps" aria-label="第2课学习步骤">${steps.map((name,i)=>btn('step',`<span>${String(i+1).padStart(2,'0')}</span>${name}<small>${p[i]?'已记录':'待记录'}</small>`,s.step===i?'chosen':'secondary',`data-value="${i}" aria-current="${s.step===i?'step':'false'}"`)).join('')}</nav><p class="course-status ${s.error?'error':''}" id="l2Status" role="status">${esc(s.status)}</p><div>${[lessonIntro,reviewStage,collectStage,summaryStage][s.step]()}</div><details class="course-teacher"><summary>教师提示与遇到问题怎么办？</summary><p>本课目标：说清任务与标签，采集并整理图片，描述数据的变化与不足。第03步约22分钟包含命名、上传或拍摄、整理与同伴检查。每类约15张是采集起点，不是训练要求，也不保证效果。</p><p>检查员示例与30张课堂素材均为本站绘制的简化插画，随网站离线提供，不是学生数据。课堂素材需要学生逐张判断类别后加入；可以重复选中，但最后应检查重复。选择了其他类别时，请采集符合自己规则的图片。</p><p>课堂创建的数据集与一级“数据集”菜单中的资料相同，不自动复制。素材修改后版本会更新，已训练快照保留，项目需重新训练。说明单独保存，不触发素材版本变化。当前没有账号隔离，使用已有数据集前请确认它属于自己或小组。</p><p>摄像头只在点击开启后启动；切换步骤、菜单、隐藏页面或窗口失焦会关闭。不能拍摄可上传本地图片或选择课堂插画。上传中请等待完成；失败时已经保存的图片会保留，刷新后核对再补充。</p></details>`;
    if(keepCamera&&$('l2CameraBox'))$('l2CameraBox').replaceWith(oldCamera);
    updateControls();
  }
  async function addFile(label,file,name){if(file.size>8*1024*1024)throw Error(`${name} 超过8MB，请缩小后再上传。`);const form=new FormData();form.append('label',label);form.append('sample',file,name);return request(`/api/datasets/${s.selected}/samples`,{method:'POST',body:form});}
  async function upload(files,label){await operation(async()=>{let count=0;try{for(const file of files){await addFile(label,file,file.name||'camera.jpg');count++;status(`已保存 ${count} / ${files.length} 张…`);}}finally{await refresh();}status(`已保存${count}张到“${label}”。请点开核对，避免放错类别。`);});}
  function closePreview(){const dialog=$('l2Preview');if(dialog){dialog.close?.();dialog.remove();previewReturn?.focus?.();previewReturn=null;}}
  function preview(id,trigger){const sample=allSamples().find(v=>v.id===id);if(!sample)return;closePreview();previewReturn=trigger;const dialog=document.createElement('dialog');dialog.id='l2Preview';dialog.className='l2-preview';dialog.innerHTML=`<h2>${esc(sample.label)} · 样本预览</h2><img src="${esc(sample.url)}" alt="${esc(sample.label)}样本大图"><p>检查主要物品、清晰度与类别是否符合规则。修改或删除请返回第03步选择图片。</p><button type="button" class="course-button primary">关闭预览</button>`;dialog.querySelector('button').addEventListener('click',closePreview);dialog.addEventListener('cancel',event=>{event.preventDefault();closePreview();});document.body.append(dialog);dialog.showModal();}
  function exportNotes(){const d=dataset(),text=['省实 AI · 第2课数据说明',`数据集：${d.name}`,`编号：${d.id} · 素材版本 v${d.revision||0}`,`说明状态：${s.dirty?'当前草稿（尚未保存）':'已保存'}`,...groups().map(g=>`${g.label}：${g.samples.length}张`),...Object.entries(s.notes).filter(([k])=>k!=='checks').map(([k,v])=>`${{task:'我想教AI区分',rule:'分类规则',variation:'已补充的变化',missing:'还缺少的样本',partner:'同伴检查'}[k]}：${v||'未填写'}`),`人工已核查项目：${s.notes.checks.join('、')||'尚未勾选'}`,`完全重复文件检查：${s.audit?`${s.audit.duplicates.length}组；仅检查保存后的文件是否完全相同`:'未进行'}`,'课堂示例为简化插画，不能代表真实照片多样性。','数据准备完成不保证训练效果；下一课需用新样本检验。'].join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='省实AI-第2课-数据说明.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function bindEvents(){
    if(boundRoots.has(root))return;boundRoots.add(root);
    root.addEventListener('input',event=>{
      if(!active)return;
      const n=event.target,key=n.dataset.l2Field;if(n.dataset.l2Class!==undefined)s.editLabels[n.dataset.l2Class]=n.value;
      if(!key||n.tagName==='SELECT')return;
      if(key.startsWith('notes.')){s.notes[key.slice(6)]=n.value;s.dirty=true;if($('l2NotesState'))$('l2NotesState').textContent='说明有未保存的修改。';}
      else {s[key]=n.value;if(['task','rule','first','second'].includes(key))s.taskConfirmed=false;}
    });
    root.addEventListener('change',async event=>{
      if(!active||locked||readBusy)return;
      const n=event.target,key=n.dataset.l2Field;
      if(key&&n.tagName==='SELECT'){if(key==='selected')s.selectedCandidate=n.value;else s[key]=n.value;}
      if(n.dataset.l2Sample){n.checked?s.selectedSamples.add(n.dataset.l2Sample):s.selectedSamples.delete(n.dataset.l2Sample);s.pendingDelete='';$('l2SelectedCount').textContent=s.selectedSamples.size;}
      if(n.dataset.l2Check){s.notes.checks=s.notes.checks.filter(v=>v!==n.dataset.l2Check);if(n.checked)s.notes.checks.push(n.dataset.l2Check);s.dirty=true;$('l2NotesState').textContent='检查记录有未保存的修改。';}
      if(n.dataset.l2Upload!==undefined){const files=[...(n.files||[])],g=groups()[Number(n.dataset.l2Upload)];if(files.length&&g)await upload(files,g.label);n.value='';}
    });
    root.addEventListener('click',async event=>{
      const n=event.target.closest('button[data-l2-action]');if(!active||!n||n.disabled||locked||readBusy)return;
      const {l2Action:action,value}=n.dataset;
      if(action==='step')return next(Number(value));if(action==='next')return next(Math.min(3,s.step+1));
      if(action==='overview'){if(canLeave())window.Courses.openIntroOutline();return;}
      if(action==='review-page'){s.reviewIndex=Number(value);render();return;}
      if(action==='review-answer'){s.answers[s.reviewIndex]=Number(value);render();return;}
      if(action==='refresh'){stopMedia();await load();return;}
      if(action==='library'){stopMedia();window.DatasetLibrary?.show(s.selected);return;}
      if(action==='preview'){preview(n.dataset.id,n);return;}
      if(action==='create')return operation(async()=>{
        if(!s.name.trim())throw Error('先给数据集起一个名称。');
        const data=await request('/api/courses/lesson-two/datasets',{method:'POST',body:fields({name:s.name,first:s.first,second:s.second,task:s.task,rule:s.rule})});
        stopMedia();syncDetail(data,{adopt:true});s.items=[{...data.dataset,sample_count:0},...s.items];status('数据集与两个类别已保存。现在上传、拍摄或选择课堂素材。');
      });
      if(action==='bind')return operation(async()=>{
        const id=s.selectedCandidate||s.selected;if(!id)throw Error('先从下拉框选择一份图片数据集。');
        stopMedia();const data=await request(`/api/datasets/${id}/lesson-two`);syncDetail(data,{adopt:true});s.selectedSamples.clear();s.audit=null;status('已引用同一份数据集。修改会直接同步到数据集菜单。');
      });
      if(action==='rename-dataset')return operation(async()=>{await request(`/api/datasets/${s.selected}`,{method:'PATCH',body:fields({name:s.rename})});await refresh();status('数据集名称已保存。');});
      if(action==='rename-class')return operation(async()=>{const group=groups()[Number(n.dataset.index)],label=s.editLabels[group.label];stopMedia();await request(`/api/datasets/${s.selected}/classes`,{method:'POST',body:fields({label,previous:group.label})});await refresh();status('类别名称已保存，请根据新名称核对图片。');});
      if(action==='pick-files'){root.querySelector(`[data-l2-upload="${n.dataset.index}"]`).click();return;}
      if(action==='camera-start'){camera.start($('l2Video'));return;}
      if(action==='camera-stop'){camera.stop();return;}
      if(action==='capture'){
        const label=s.cameraLabel;await operation(async()=>{const blob=await camera.capture($('l2Video'));await addFile(label,blob,'camera.jpg');await refresh();status(`拍摄图片已保存到“${label}”。可以换角度再拍一张。`);});return;
      }
      if(action==='material-prev'||action==='material-next'){s.sampleIndex=(s.sampleIndex+(action==='material-next'?1:-1)+materials.length)%materials.length;render();return;}
      if(action==='add-material')return operation(async()=>{const m=materials[s.sampleIndex];if(!m)throw Error('素材未加载，请刷新。');const response=await fetch(asset(m.file));if(!response.ok)throw Error('课堂图片未加载，请重试。');await addFile(s.materialLabel,await response.blob(),m.file);await refresh();status(`素材${m.id}已加入“${s.materialLabel}”，请自己核对类别。可以点击下一张继续选择。`);});
      if(action==='clear-selection'){s.selectedSamples.clear();s.pendingDelete='';render();return;}
      if(action==='move')return operation(async()=>{
        if(!s.selectedSamples.size)throw Error('先勾选要移动的图片。');if(!s.moveTarget)throw Error('先选择目标类别。');
        let count=0;try{for(const id of s.selectedSamples){await request(`/api/datasets/${s.selected}/samples/${id}`,{method:'PATCH',body:fields({label:s.moveTarget})});count++;}}finally{await refresh();}s.selectedSamples.clear();status(`已处理${count}张图片，目标类别为“${s.moveTarget}”。`);
      });
      if(action==='delete-ask'){if(!s.selectedSamples.size){status('先勾选需要移除的图片。',true);return;}s.pendingDelete=[...s.selectedSamples].sort().join(',');render();return;}
      if(action==='delete-cancel'){s.pendingDelete='';render();return;}
      if(action==='delete-confirm')return operation(async()=>{
        if(s.pendingDelete!==[...s.selectedSamples].sort().join(','))throw Error('选择已改变，请重新确认要删除的图片。');let count=0;
        try{for(const id of s.selectedSamples){await request(`/api/datasets/${s.selected}/samples/${id}`,{method:'DELETE'});count++;}}finally{s.pendingDelete='';await refresh();}s.selectedSamples.clear();status(`已移除${count}张图片。`);
      });
      if(action==='audit')return operation(async()=>{await refresh();const data=await request(`/api/datasets/${s.selected}/image-audit`);if(data.revision!==(dataset().revision||0))throw Error('检查时素材发生变化，请刷新后重试。');s.audit=data;status('文件检查完成。接下来还需要人工核查标签与场景。');});
      if(action==='save-notes')return operation(async()=>{
        const result=await request(`/api/datasets/${s.selected}/lesson-two`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({...s.notes,revision:dataset().revision||0})});s.detail.course_notes=result;s.dirty=false;status('数据说明已保存到当前数据集。未填写的内容仍可继续补充。');
      });
      if(action==='export')exportNotes();
    });
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMedia();});window.addEventListener('blur',stopMedia);window.addEventListener('pagehide',stopMedia);
  window.CourseLessonTwo={mount(element){active=true;root=element;bindEvents();render();load();},deactivate,canLeave,get locked(){return locked;},get active(){return active;}};
})();

'use strict';
(()=>{
  const $=id=>document.getElementById(id),root=$('treeWorkspace'),C=window.TreeCore;
  if(!root||!C)return;
  const NS='http://www.w3.org/2000/svg',colors=['#63a084','#d4a05e'],fmt=(v,n=3)=>Number(v).toFixed(n),pct=v=>(v*100).toFixed(1)+'%';
  const feature=q=>q==='x'?'甜度':'硬度',question=q=>`${feature(q.feature)} > ${fmt(q.threshold)}？`;
  const guides=[
    ['找最佳切分','① 选Gini或信息熵 → ② 拖问题线并检查 → ③ 让电脑找下降量最大的问题。'],
    ['让树继续追问','① 长出下一层 → ② 点击树节点看它负责的样本 → ③ 看分支怎样形成。'],
    ['控制树的深度','① 用不同参数长树 → ② 检查验证数据，选定方案 → ③ 在下方用独立试卷验收。'],
    ['新水果闯关','① 调甜度和硬度，先猜类别 → ② 开始判断 → ③ 顺着路径解释答案。']
  ];
  const knowledge=[
    ['好问题让两篮更单一','一个问题把样本分到“否”和“是”两个篮子里。Gini和信息熵都描述混杂程度，按样本数加权后下降越大，当前问题越有用。这里只选当前节点最好的问题，并不保证整棵树全局最优。'],
    ['每条分支只追问自己的样本','子节点只分析到达自己的水果，紫线也只划在它负责的区域。到叶子后停止追问，以叶内多数类作答；树可以在最大深度之前就停止。'],
    ['记住练习题，不等于学会新题','最大深度限制连续提问的次数，最小叶样本数阻止树为极少数样本单独分支，这叫预剪枝。训练准确率变高，验证准确率仍可能下降；先用验证数据选模型，最后用独立试卷验收选中的模型，独立试卷不用来反复比较方案。'],
    ['答案有一条可以解释的路径','叶子里的类别比例是练习样本的统计，不是保证预测正确的概率。新水果没有已知标签，猜测相符也不代表判断正确；沿着树上的条件解释每一步，理解模型如何得到答案。']
  ];
  let active=false,tab=0,data=null,model=null,growth=null,growthDepth=0,viewModel=null;
  let selectedNode=null,selectedId=null,questionChecked=false,probeAnswered=false,dragging=false;
  let records=[],chosen=null,testResult=null;
  let treeReturnRecord=null;
  const el=(tag,attrs={},text)=>{const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;};
  const textNode=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const manual=()=>C.candidate(data.train,$('dtFeature0').value,Number($('dtThreshold0').value),$('dtCriterion').value);
  const currentCriterion=()=>tab===0?$('dtCriterion').value:model?.options.criterion||'gini';
  const findNode=id=>model&&C.flatten(model.root).find(n=>n.id===id);
  const recordKey=opts=>[opts.maxDepth,opts.minLeaf,opts.criterion].join('|');
  function init(){data=C.dataset();}
  function clearSelection(){selectedNode=null;selectedId=null;probeAnswered=false;}
  function regions(){
    const out=[];if(!model)return out;
    function visit(node,bounds){out.push({node,bounds});if(node.leaf)return;const [x0,x1,y0,y1]=bounds,t=node.threshold;
      visit(node.left,node.feature==='x'?[x0,t,y0,y1]:[x0,x1,y0,t]);
      visit(node.right,node.feature==='x'?[t,x1,y0,y1]:[x0,x1,t,y1]);}
    visit(model.root,[0,10,0,10]);return out;
  }
  function drawPlot(){
    const svg=$('dtPlot');svg.replaceChildren();const xp=x=>54+x*51.2,yp=y=>544-y*51.2;
    const entries=regions(),chosenRegion=entries.find(r=>r.node.id===selectedNode),showRegions=!!model&&tab>=1&&(tab!==3||probeAnswered);
    if(showRegions)for(const {node,bounds:[x0,x1,y0,y1]} of entries.filter(r=>r.node.leaf))svg.append(el('rect',{x:xp(x0),y:yp(y1),width:(x1-x0)*51.2,height:(y1-y0)*51.2,fill:colors[node.prediction],opacity:.11,'data-dt-region':node.id}));
    for(let v=0;v<=10;v+=2)svg.append(el('line',{x1:xp(v),y1:32,x2:xp(v),y2:544,stroke:'#eee8f3'}),el('line',{x1:54,y1:yp(v),x2:566,y2:yp(v),stroke:'#eee8f3'}),el('text',{x:xp(v),y:567,'text-anchor':'middle','font-size':12,fill:'#947da3'},v),el('text',{x:42,y:yp(v)+4,'text-anchor':'end','font-size':12,fill:'#947da3'},v));
    const splits=tab===0?[{node:{feature:$('dtFeature0').value,threshold:Number($('dtThreshold0').value),id:'manual'},bounds:[0,10,0,10]}]:entries.filter(r=>!r.node.leaf);
    for(const {node:n,bounds:[x0,x1,y0,y1]} of splits){const attrs=n.feature==='x'?{x1:xp(n.threshold),y1:yp(y0),x2:xp(n.threshold),y2:yp(y1)}:{x1:xp(x0),y1:yp(n.threshold),x2:xp(x1),y2:yp(n.threshold)};
      svg.append(el('line',{...attrs,stroke:'#8961a4','stroke-width':2.5,'stroke-dasharray':'7 5','data-dt-split':n.id}));
      if(tab===0)svg.append(el('line',{...attrs,stroke:'transparent','stroke-width':20,'data-dt-drag':'true',role:'slider',tabindex:0,'aria-label':'拖动问题线调整阈值','aria-valuemin':0,'aria-valuemax':10,'aria-valuenow':n.threshold}));
    }
    if(chosenRegion){const[x0,x1,y0,y1]=chosenRegion.bounds;svg.append(el('rect',{x:xp(x0),y:yp(y1),width:(x1-x0)*51.2,height:(y1-y0)*51.2,fill:'none',stroke:'#bd995a','stroke-width':3}));}
    const nodeSamples=selectedNode?new Set(C.rowsAt(model,findNode(selectedNode)).map(p=>p.id)):null;
    for(const p of data.train){const x=xp(p.x),y=yp(p.y),attrs={fill:colors[p.label],stroke:'#fff','stroke-width':1.5,opacity:nodeSamples&&!nodeSamples.has(p.id)?.2:1,tabindex:0,role:'button','data-dt-point':p.id,'aria-label':`${p.id}，${C.labelName(p.label)}，甜度${fmt(p.x,2)}，硬度${fmt(p.y,2)}`};
      if(p.id===selectedId)svg.append(el('circle',{cx:x,cy:y,r:12,fill:'none',stroke:'#bd995a','stroke-width':2}));
      const point=p.label?el('rect',{...attrs,x:x-5,y:y-5,width:10,height:10,rx:1}):el('circle',{...attrs,cx:x,cy:y,r:5.5});point.append(el('title',{},attrs['aria-label']));svg.append(point);
      if(showRegions&&C.predict(model,p).label!==p.label)svg.append(el('path',{d:`M${x-8} ${y-8}l16 16M${x+8} ${y-8}l-16 16`,stroke:'#bd7787','stroke-width':2,fill:'none','pointer-events':'none'}));
    }
    if(tab===3){const x=xp(Number($('dtProbeX').value)),y=yp(Number($('dtProbeY').value));svg.append(el('circle',{cx:x,cy:y,r:12,fill:'#fff',stroke:'#8c61a5','stroke-width':3,'data-dt-probe':'true'}),el('text',{x,y:y+4,'text-anchor':'middle','font-size':13,fill:'#8c61a5','pointer-events':'none'},probeAnswered?'●':'?'));}
    svg.append(el('text',{x:54,y:18,'font-size':12,fill:'#7c638e'},'硬度 ↑'),el('text',{x:566,y:590,'text-anchor':'end','font-size':12,fill:'#7c638e'},'甜度 →'));
    $('dtPlotTitle').textContent=['试一条问题线，找最佳切分','树的分支与样本','树的分支与样本','新水果走哪条路？'][tab];
    $('dtPlotCaption').textContent=tab===0?'同一份40个模拟水果。选择切分标准，观察两边颜色是否更单一，再检查问题。':model?`当前实际深度${model.depth}，最多连续问${model.depth}个问题。红叉是当前模型分错的练习样本。`:'先按上方步骤让树开始学习。';
    $('dtPlotHint').textContent=tab===3?'紫色问号是新水果，点击“开始判断”后揭晓路径。':'点击样本或树节点，可以查看它负责的区域与条件。';
  }
  function renderPath(result){
    const path=$('dtPath');path.hidden=false;path.replaceChildren();
    for(const [i,q]of result.path.entries())path.append(textNode('span','',`${i+1}. ${question(q)} ${q.answer}`));
    path.append(textNode('span','',`叶子：${C.labelName(result.label)}`));
  }
  function explainSplit(node,rows,criterion){
    const box=$('dtSplitReason');box.hidden=!model||tab<1;
    if(box.hidden)return;
    const minLeaf=model.options.minLeaf,best=C.bestSplit(rows,criterion),prefix=`这个节点只分析${rows.length}个样本（苹果${C.counts(rows)[0]}、橙子${C.counts(rows)[1]}）。`;
    if(node.leaf&&C.impurity(rows,criterion)===0){box.textContent=prefix+'已经只有一种类别，不需要继续提问。';return;}
    if(node.leaf&&node.depth>=model.options.maxDepth){box.textContent=prefix+`已经达到最大深度${model.options.maxDepth}，本次停止追问。`;return;}
    const restricted=best&&(best.left.length<minLeaf||best.right.length<minLeaf);
    const limit=restricted?`如果不限制叶子大小，${question(best)}能分成${best.left.length}个和${best.right.length}个样本，${criterion==='gini'?'Gini下降量':'信息增益'}为${fmt(best.gain)}。但当前要求每片叶子至少${minLeaf}个样本，${Math.min(best.left.length,best.right.length)}＜${minLeaf}，所以这个切分被排除。`:'';
    if(node.leaf){box.textContent=prefix+limit+`没有满足限制且能降低不纯度的问题，保留为叶子。`;return;}
    const split=C.candidate(rows,node.feature,node.threshold,criterion);
    box.textContent=prefix+limit+`电脑在满足限制的候选中选择${question(node)}，分为${split.left.length}个和${split.right.length}个，${criterion==='gini'?'Gini下降量':'信息增益'}为${fmt(split.gain)}。`+(restricted?'想观察另一种切分，可在第03步把叶子至少样本数改为1，再重新长树；其他分支也可能随之改变。':'每个问题只比较这个节点内的样本，不把其他分支的水果混进来。');
  }
  function drawMetrics(){
    const criterion=currentCriterion(),node=selectedNode?findNode(selectedNode):null,rows=node?C.rowsAt(model,node):data.train;
    let split=tab===0?manual():node&&!node.leaf?C.candidate(rows,node.feature,node.threshold,criterion):!node&&model&&!model.root.leaf?C.candidate(rows,model.root.feature,model.root.threshold,criterion):null;
    const checked=tab!==0||questionChecked,visibleSplit=checked?split:null,before=C.impurity(rows,criterion);
    $('dtImpurityLabel').textContent=criterion==='gini'?'Gini不纯度':'信息熵';$('dtGainLabel').textContent=criterion==='gini'?'Gini下降量':'信息增益';
    $('dtNodeCount').textContent=String(rows.length);$('dtGini').textContent=fmt(before);$('dtGain').textContent=visibleSplit?fmt(visibleSplit.gain):'—';
    $('dtPredictionLabel').textContent=tab===3?'新水果预测':'节点多数类';$('dtPrediction').textContent=tab===3?'—':C.labelName(C.majority(rows));
    $('dtBeforeText').textContent=fmt(before);$('dtAfterText').textContent=visibleSplit?fmt(visibleSplit.weighted):'—';
    $('dtBeforeBar').style.width=before*100+'%';$('dtAfterBar').style.width=(visibleSplit?.weighted||0)*100+'%';
    const basket=$('dtBaskets');basket.replaceChildren();
    for(const [name,part]of split?[['否 · 左 / 下',split.left],['是 · 右 / 上',split.right]]:[['当前篮子',rows]]){const c=C.counts(part),box=textNode('div','dt-basket');box.append(textNode('b','',name),textNode('span','',`苹果 ${c[0]} · 橙子 ${c[1]}`),textNode('small','',`${part.length}个样本 · ${criterion==='gini'?'Gini':'熵'} ${fmt(C.impurity(part,criterion))}`));basket.append(box);}
    if(visibleSplit){const c=C.counts(rows);$('dtCalculation').textContent=`${criterion==='gini'?`切分前：1−(${c[0]}/${rows.length})²−(${c[1]}/${rows.length})²`:'切分前：−Σp×log₂p'}＝${fmt(before)}；切分后：${split.left.length}/${rows.length}×${fmt(C.impurity(split.left,criterion))}＋${split.right.length}/${rows.length}×${fmt(C.impurity(split.right,criterion))}＝${fmt(split.weighted)}；下降量：${fmt(before)}−${fmt(split.weighted)}＝${fmt(split.gain)}。`;}else $('dtCalculation').textContent=tab===0?'先猜这个问题能否让两篮更单一，点击“检查我的问题”后查看加权计算。':node?.leaf?'叶子按多数类回答；若两类一样多，约定预测苹果。':'点击节点查看这个问题的计算。';
    $('dtPath').hidden=true;
    if(tab===3&&probeAnswered&&model){const r=C.predict(model,{x:Number($('dtProbeX').value),y:Number($('dtProbeY').value)});$('dtPrediction').textContent=C.labelName(r.label);renderPath(r);$('dtDetail').textContent=`走过${r.path.length}个问题，到达叶子：苹果${r.node.counts[0]}、橙子${r.node.counts[1]}，按多数类预测${C.labelName(r.label)}。叶内占比${pct(Math.max(...r.node.counts)/r.node.count)}是样本统计，不是正确率保证。`;}
    else if(selectedId&&model){const p=model.train.find(p=>p.id===selectedId),r=C.predict(model,p);renderPath(r);$('dtDetail').textContent=`${p.id}的标签是${C.labelName(p.label)}，模型预测${C.labelName(r.label)}，${p.label===r.label?'分对了':'分错了'}。沿路径看看它经过哪些条件。`;}
    else if(node){$('dtDetail').textContent=`${node===model.root?'根节点':`第${node.depth}层节点`}负责${node.count}个样本，图中其他样本变淡。${node.leaf?'到达叶子，停止追问。':`接下来问：${question(node)} 否往左，是往右。`}`;}
    else $('dtDetail').textContent=tab===3?'新水果尚未判断。先选择你的猜测，再点击“开始判断”。':model?`当前树${model.nodes}个节点、${model.leaves}片叶子，训练准确率${pct(C.stats(model).accuracy)}。点击节点看它负责哪些样本。`:'先观察两篮，再按左侧步骤操作。条件问题会写在树的分支节点上。';
    if(model)explainSplit(node||model.root,rows,criterion);else $('dtSplitReason').hidden=true;
  }
  function drawTree(){
    const box=$('dtTreeView');box.replaceChildren();
    $('dtTreeCard').hidden=tab<1;
    const dialogDetail=$('dtTreeDialogDetail');dialogDetail.hidden=!selectedNode||!model;
    if(!dialogDetail.hidden)dialogDetail.textContent=$('dtDetail').textContent+' '+$('dtSplitReason').textContent;
    $('dtTreeExpand').disabled=!active||!model;
    if(!model){$('dtTreeSummary').textContent='先点击“长出下一层”或“重新长树”，再在这里查看完整结构。';box.textContent='树还没有长出来。';return;}
    $('dtTreeSummary').textContent=`实际深度${model.depth} · ${model.nodes}个节点 · ${model.leaves}片叶子 · ${model.options.criterion==='gini'?'Gini':'信息熵'} · ${model.options.minLeaf===1?'允许单样本叶子':`每片叶子至少${model.options.minLeaf}个样本`}。点选任一节点，对照左侧图中的样本与下方切分原因。`;
    $('dtTreeDialogSummary').textContent=$('dtTreeSummary').textContent;
    const route=tab===3&&probeAnswered?C.predict(model,{x:Number($('dtProbeX').value),y:Number($('dtProbeY').value)}):selectedId?C.predict(model,model.train.find(p=>p.id===selectedId)):null;
    const onPath=new Set(route?[...route.path.map(q=>q.node),route.node.id]:[]);
    const positions=new Map(),stepX=190,stepY=128,nodeW=172,nodeH=78;let leaf=0;
    function place(n){const x=n.leaf?34+nodeW/2+leaf++*stepX:(place(n.left)+place(n.right))/2;positions.set(n.id,{x,y:22+n.depth*stepY});return x;}
    place(model.root);
    const width=Math.max(320,leaf*stepX+50),height=model.depth*stepY+nodeH+44;
    const svg=el('svg',{viewBox:`0 0 ${width} ${height}`,role:'group','aria-label':`完整决策树，${model.nodes}个节点，${model.leaves}片叶子`,'data-dt-tree-svg':'true'});
    for(const n of C.flatten(model.root))if(!n.leaf){const p=positions.get(n.id);for(const [child,answer]of [[n.left,'否 ≤'],[n.right,'是 >']]){const c=positions.get(child.id),y=p.y+nodeH+22;svg.append(el('path',{d:`M ${p.x} ${p.y+nodeH} V ${y} H ${c.x} V ${c.y}`,class:'dt-tree-link'+(onPath.has(child.id)?' on-path':''),'data-dt-edge':child.id}),el('text',{x:c.x,y:c.y-9,'text-anchor':'middle',class:'dt-tree-answer'},answer));}}
    for(const n of C.flatten(model.root)){const p=positions.get(n.id),g=el('g',{class:'dt-node'+(n.leaf?' leaf':'')+(onPath.has(n.id)?' on-path':''),role:'button',tabindex:active?0:-1,'data-dt-node':n.id,'aria-pressed':String(selectedNode===n.id),'aria-disabled':String(!active),'aria-label':`${n.leaf?'叶子，预测'+C.labelName(n.prediction):question(n)}，${n.count}个样本，苹果${n.counts[0]}，橙子${n.counts[1]}`});g.append(el('rect',{x:p.x-nodeW/2,y:p.y,width:nodeW,height:nodeH,rx:12}),el('text',{x:p.x,y:p.y+24,'text-anchor':'middle',class:'dt-tree-title'},n.leaf?'叶子 · '+C.labelName(n.prediction):question(n)),el('text',{x:p.x,y:p.y+45,'text-anchor':'middle',class:'dt-tree-count'},`${n.count}个样本 · 第${n.depth}层`),el('text',{x:p.x,y:p.y+64,'text-anchor':'middle',class:'dt-tree-count'},`苹果 ${n.counts[0]} / 橙子 ${n.counts[1]}`));svg.append(g);}
    box.append(svg);
  }
  function drawRecords(){
    const body=$('dtCompareRows');body.replaceChildren();
    for(const [i,r]of records.entries()){
      const row=document.createElement('tr');row.dataset.dtRecord=String(i);row.dataset.selected=String(chosen===i);const choose=document.createElement('td'),radio=document.createElement('input');radio.type='radio';radio.name='dtSelected';radio.dataset.dtChoose=String(i);radio.checked=chosen===i;radio.disabled=!active||r.validation===null||testResult!==null;radio.setAttribute('aria-label',`选定方案${i+1}`);choose.append(radio);row.append(choose);
      for(const v of [`方案${i+1} · 最大深度${r.model.options.maxDepth} · 叶子≥${r.model.options.minLeaf} · ${r.model.options.criterion==='gini'?'Gini':'熵'}`,`${r.model.depth} / ${r.model.leaves}`,pct(r.train.accuracy),r.validation===null?'待检查':pct(r.validation.accuracy)])row.append(textNode('td','',v));
      const td=document.createElement('td'),b=textNode('button','secondary-button','查看这棵树');b.type='button';b.dataset.dtView=String(i);b.disabled=!active;td.append(b);row.append(td);body.append(row);
    }
  }
  function render(){
    if(!data)return;root.dataset.stage=String(tab);
    root.querySelectorAll('[data-dt-tab]').forEach(e=>{const on=Number(e.dataset.dtTab)===tab;e.setAttribute('aria-selected',String(on));e.tabIndex=on?0:-1;});
    for(let i=0;i<4;i++)$('dtPanel'+i).hidden=i!==tab;
    $('dtGuideNumber').textContent=String(tab+1).padStart(2,'0');$('dtGuideTitle').textContent=guides[tab][0];$('dtGuideAction').textContent=guides[tab][1];$('dtGuideProgress').textContent=model?`实际深度${model.depth} · ${model.leaves}片叶子`:'先观察，再动手';
    $('dtCompareCard').hidden=tab!==2;$('dtTakeawayTitle').textContent=knowledge[tab][0];$('dtTakeaway').textContent=knowledge[tab][1];
    $('dtTestSelection').textContent=chosen===null?'先检查验证数据，再在表格左侧选定一棵树。':`本次${testResult===null?'将验收':'已验收'}方案${chosen+1}：最大深度${records[chosen].model.options.maxDepth}，叶子至少${records[chosen].model.options.minLeaf}个样本，${records[chosen].model.options.criterion==='gini'?'Gini':'信息熵'}。查看其他树不会改变验收对象。`;
    $('dtThreshold0Value').textContent=fmt(Number($('dtThreshold0').value));for(const key of ['X','Y'])$('dtProbe'+key+'Value').textContent=fmt(Number($('dtProbe'+key).value),1);
    $('dtSelectedModel').textContent=chosen===null?'还没有选定方案，先用默认演示树（深度3、允许单样本叶子）体验路径。独立验收需先完成第03步。':`使用第03步选定的方案${chosen+1}：最大深度${records[chosen].model.options.maxDepth}，叶子至少${records[chosen].model.options.minLeaf}个样本。`;
    drawPlot();drawMetrics();drawTree();drawRecords();controls();
  }
  function controls(){
    root.querySelectorAll('button,input,select').forEach(e=>e.disabled=!active);
    root.querySelectorAll('[data-dt-node]').forEach(e=>{e.setAttribute('aria-disabled',String(!active));e.setAttribute('tabindex',active?'0':'-1');});
    if(!active)return;
    if(testResult!==null)for(const id of ['dtDepth','dtMinLeaf','dtCriterion3','dtFitTree','dtValidate'])$(id).disabled=true;
    $('dtValidate').disabled=testResult!==null||records.length<2||records.every(r=>r.validation!==null);
    $('dtTest').disabled=chosen===null||testResult!==null;
    for(const e of root.querySelectorAll('[data-dt-choose]'))e.disabled=testResult!==null||records[Number(e.dataset.dtChoose)].validation===null;
    $('dtGrowOne').disabled=growthDepth>=3;$('dtPredict').disabled=$('dtGuess').value==='';
    $('dtTreeExpand').disabled=!model;
  }
  function go(n){
    if(!active)return;tab=n;dragging=false;clearSelection();
    model=n===1?growth:n===2?viewModel:n===3?(chosen===null?C.fit(data.train,{maxDepth:3,minLeaf:1}):records[chosen].model):null;
    if(n===3){$('dtGuess').value='';$('dtProbeFeedback').textContent='先猜一猜，再开始判断。';}
    render();
  }
  root.querySelectorAll('[data-dt-tab]').forEach(b=>{b.addEventListener('click',()=>go(Number(b.dataset.dtTab)));b.addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key)||!active)return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?3:(tab+(e.key==='ArrowRight'?1:3))%4;go(n);$('dtTab'+n).focus();});});
  function manualChanged(){if(!active)return;questionChecked=false;selectedId=null;$('dtQuestionFeedback').textContent='问题已改变，先猜一猜，再检查。';render();}
  for(const id of ['dtFeature0','dtThreshold0','dtCriterion'])$(id).addEventListener('input',manualChanged);
  $('dtCheckQuestion').addEventListener('click',()=>{if(!active)return;questionChecked=true;const c=manual();const metric=$('dtCriterion').value==='gini'?'Gini':'信息熵';$('dtQuestionFeedback').textContent=c?`${question(c)} 否：${c.left.length}个，是：${c.right.length}个。${metric}从${fmt(c.before)}降到${fmt(c.weighted)}，下降${fmt(c.gain)}；右侧显示怎么算。`:'这条问题没有把样本分到两边，试着把线移到水果中间。';render();});
  $('dtBestQuestion').addEventListener('click',()=>{if(!active)return;const old=manual(),c=C.bestSplit(data.train,$('dtCriterion').value),metric=$('dtCriterion').value==='gini'?'Gini下降量':'信息增益';$('dtFeature0').value=c.feature;$('dtThreshold0').value=String(c.threshold);questionChecked=true;$('dtQuestionFeedback').textContent=`电脑选择：${question(c)} ${metric}${fmt(c.gain)}。${old?`你原来问题下降${fmt(old.gain)}。`:''}这只是当前节点的最佳问题。`;render();});
  function grow(all){if(!active)return;growthDepth=all?3:Math.min(3,growthDepth+1);growth=C.fit(data.train,{maxDepth:growthDepth,minLeaf:1,criterion:$('dtCriterion').value});model=growth;clearSelection();$('dtGrowFeedback').textContent=`沿用第01步的${model.options.criterion==='gini'?'Gini':'信息熵'}标准，已允许连续问${growthDepth}个问题，实际深度${model.depth}，${model.nodes}个节点、${model.leaves}片叶子。训练准确率${pct(C.stats(model).accuracy)}。点击节点，查看自己的样本与区域。`;render();}
  $('dtGrowOne').addEventListener('click',()=>grow(false));$('dtGrowAll').addEventListener('click',()=>grow(true));
  function chooseNode(e){if(!active||!model)return;const b=e.target.closest('[data-dt-node]');if(!b)return;selectedNode=Number(b.dataset.dtNode);selectedId=null;render();if(e.type==='keydown')$('dtTreeView').querySelector(`[data-dt-node="${selectedNode}"]`)?.focus();}
  $('dtTreeView').addEventListener('click',chooseNode);
  $('dtTreeView').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();chooseNode(e);}});
  function closeTree(){if($('dtTreeDialog').open)$('dtTreeDialog').close();}
  function openTree(recordIndex=null){
    if(!active||!model)return;
    treeReturnRecord=recordIndex;
    $('dtTreeDialogTitle').textContent=recordIndex===null?'完整决策树':`方案${recordIndex+1} · 完整决策树`;
    $('dtTreeDialogSlot').append($('dtTreeView'));
    if(!$('dtTreeDialog').open)$('dtTreeDialog').showModal();
    $('dtTreeClose').focus();
  }
  $('dtTreeExpand').addEventListener('click',()=>openTree());
  $('dtTreeClose').addEventListener('click',closeTree);
  $('dtTreeDialog').addEventListener('close',()=>{
    $('dtTreeHome').append($('dtTreeView'));
    const origin=treeReturnRecord===null?$('dtTreeExpand'):$('dtCompareRows').querySelector(`[data-dt-view="${treeReturnRecord}"]`);
    treeReturnRecord=null;
    if(active)origin?.focus();
  });
  function choosePoint(e){if(!active)return;const p=e.target.closest('[data-dt-point]');if(p){selectedId=p.dataset.dtPoint;selectedNode=null;render();}}
  $('dtPlot').addEventListener('click',choosePoint);$('dtPlot').addEventListener('keydown',e=>{if(!active)return;if(['Enter',' '].includes(e.key)){e.preventDefault();choosePoint(e);}if(e.target.closest('[data-dt-drag]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();$('dtThreshold0').value=String(Math.max(0,Math.min(10,Number($('dtThreshold0').value)+(['ArrowRight','ArrowUp'].includes(e.key)?.1:-.1))));manualChanged();}});
  const plot=$('dtPlot');
  function moveLine(e){const rect=plot.getBoundingClientRect();if(!rect.width||!rect.height)return;const raw=$('dtFeature0').value==='x'?((e.clientX-rect.left)*600/rect.width-54)/51.2:(544-(e.clientY-rect.top)*600/rect.height)/51.2;$('dtThreshold0').value=(Math.round(Math.max(0,Math.min(10,raw))*200)/200).toFixed(3);manualChanged();}
  plot.addEventListener('pointerdown',e=>{if(!active||tab!==0||!e.target.closest('[data-dt-drag]'))return;e.preventDefault();dragging=true;plot.setPointerCapture?.(e.pointerId);moveLine(e);});plot.addEventListener('pointermove',e=>{if(active&&dragging)moveLine(e);});for(const name of ['pointerup','pointercancel','lostpointercapture'])plot.addEventListener(name,()=>dragging=false);
  $('dtFitTree').addEventListener('click',()=>{
    if(!active||testResult!==null)return;
    const opts={maxDepth:Number($('dtDepth').value),minLeaf:Number($('dtMinLeaf').value),criterion:$('dtCriterion3').value},key=recordKey(opts),existing=records.find(r=>r.key===key);
    model=existing?.model||C.fit(data.train,opts);viewModel=model;clearSelection();
    if(!existing)records.push({key,model,train:C.stats(model),validation:null});
    $('dtFitFeedback').textContent=`${existing?'查看已有方案':'已保存方案'+records.length}：训练准确率${pct(C.stats(model).accuracy)}，实际深度${model.depth}、${model.leaves}片叶子。${existing?'同一设置不重复保存。':'换一个参数再长树，之后检查验证数据。'}`;render();
  });
  $('dtValidate').addEventListener('click',()=>{if(!active||testResult!==null||records.length<2)return;for(const r of records)if(r.validation===null)r.validation=C.stats(r.model,data.validation);$('dtValidationFeedback').textContent=`已用同一份32个验证样本检查${records.length}个方案。比较训练与验证成绩，用表格左侧圆点选定一棵树；相近时可考虑更简单的树。`;render();});
  $('dtCompareRows').addEventListener('change',e=>{if(!active||testResult!==null)return;const b=e.target.closest('[data-dt-choose]'),i=Number(b?.dataset.dtChoose);if(!b||!records[i]||records[i].validation===null)return;chosen=i;model=records[i].model;viewModel=model;clearSelection();$('dtValidationFeedback').textContent=`已选定方案${i+1}，验证准确率${pct(records[i].validation.accuracy)}。确认后，在表格下方用独立试卷验收这棵树。`;render();});
  $('dtCompareRows').addEventListener('click',e=>{
    if(!active)return;
    const b=e.target.closest('[data-dt-view]');if(!b)return;
    const i=Number(b.dataset.dtView),r=records[i];if(!r)return;
    model=r.model;viewModel=model;clearSelection();
    $('dtFitFeedback').textContent=`正在查看方案${i+1}：最大深度${model.options.maxDepth}、叶子至少${model.options.minLeaf}、${model.options.criterion==='gini'?'Gini':'信息熵'}。查看不改变选定方案。`;
    render();openTree(i);
  });
  for(const key of ['X','Y'])$('dtProbe'+key).addEventListener('input',()=>{if(!active)return;clearSelection();$('dtGuess').value='';$('dtProbeFeedback').textContent='新水果已改变，先重新猜测，再开始判断。';render();});
  $('dtGuess').addEventListener('change',()=>{if(!active)return;probeAnswered=false;render();});
  $('dtPredict').addEventListener('click',()=>{if(!active||$('dtGuess').value==='')return;probeAnswered=true;selectedNode=null;selectedId=null;const r=C.predict(model,{x:Number($('dtProbeX').value),y:Number($('dtProbeY').value)});$('dtProbeFeedback').textContent=`模型预测${C.labelName(r.label)}，${Number($('dtGuess').value)===r.label?'与你的猜测相同':'与你的猜测不同'}。新水果没有已知标签，这里不能判断谁答对；请沿右侧路径解释。`;render();});
  $('dtTest').addEventListener('click',()=>{if(!active||chosen===null||testResult!==null)return;testResult=C.stats(records[chosen].model,data.test);$('dtTestFeedback').textContent=`方案${chosen+1}：独立测试准确率${pct(testResult.accuracy)}，答对${testResult.correct}/${testResult.n}。验收已完成，模型设置与选择已锁定。新水果仍可继续试。`;render();});
  $('dtRestart').addEventListener('click',()=>{if(!active)return;records=[];chosen=null;testResult=null;growth=null;growthDepth=0;viewModel=null;questionChecked=false;clearSelection();$('dtValidationFeedback').textContent='先用两种不同设置分别长树。';$('dtTestFeedback').textContent='独立试卷尚未打开。';$('dtFitFeedback').textContent='先选择深度，再长树。';$('dtGrowFeedback').textContent='树还没有开始追问。';$('dtQuestionFeedback').textContent='先拖动问题线并猜一猜。';go(0);});
  window.DecisionTreeExperience={activate(){active=true;if(!data)init();render();},deactivate(){active=false;dragging=false;closeTree();controls();}};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)window.DecisionTreeExperience.deactivate();
    else if(!root.hidden&&!$('experiencePage').hidden&&!$('helpDialog').open)window.DecisionTreeExperience.activate();
  });
})();

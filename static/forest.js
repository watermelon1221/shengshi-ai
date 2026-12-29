'use strict';
(()=>{
  const $=id=>document.getElementById(id),root=$('forestWorkspace'),F=window.ForestCore,C=window.TreeCore;
  if(!root||!F||!C)return;
  const NS='http://www.w3.org/2000/svg',colors=['#6e9f83','#cba16b'],fmt=(v,n=2)=>Number(v).toFixed(n),pct=v=>(v*100).toFixed(1)+'%',name=C.labelName;
  const feature=k=>k==='x'?'甜度':'硬度',question=n=>`${feature(n.feature)} > ${fmt(n.threshold,3)}？`;
  const guides=[['多棵树一起投票','① 猜一猜 → ② 开始投票 → ③ 打开一棵树，解释它的选择。'],['树为什么不一样','① 看有放回抽样 → ② 点树上的节点看说明 → ③ 与完全相同的树比较。'],['组建自己的森林','① 用不同参数训练 → ② 检查验证数据并选定方案 → ③ 独立试卷验收。'],['新水果闯关','① 移动水果并猜类别 → ② 开始判断 → ③ 比较单树和森林，寻找意见分歧。']];
  const lessons=[['一棵树一票，少数服从多数','每棵树沿自己的条件回答，再用票数最多的类别作最终预测。森林的意见一致程度不等于预测正确率；新水果没有已知标签，猜中模型的答案也不能证明模型正确。'],['两种随机，让树有机会学到不同的规则','每棵树从原始训练集有放回抽取40次，重复与遗漏都正常；每个节点重新随机选择候选特征，再在候选中寻找Gini下降量最大的切分。复制相同的树不会增加新的判断依据，有差异的树也不保证一定更好。'],['多样的判断需要用新数据检验','树越多通常越稳定，也会增加计算量；过浅的树可能学不够，过深的树可能记住细节。用同一份验证数据选择方案，再用独立试卷验收；树更多、更深都不保证每次成绩提高。'],['找出分歧，再解释分歧','靠近分类边界时，树的意见可能不一致。切换到所选单棵树，比较它和整片森林的分类区域；点击成员查看路径，解释不同判断从何而来。分歧少也不保证答案正确。']];
  let active=false,tab=0,data=null,demo=null,copies=null,view=null,selectedTree=0,records=[],chosen=null,testResult=null;
  let voteSeen=0,sampleSeen=0,featureNode=1,answered=false,job=null,timer=null,training=null,dragging=false;
  let dialogForest=null,dialogIndex=0,dialogNode=null,dialogReturn=null,dialogZoom=1;
  const regionCache=new WeakMap();
  function html(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
  function svg(tag,attrs={},text){const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
  function init(){data=C.dataset();demo=F.fit(data.train);copies=F.copied(data.train);}
  function forest(){return tab===0?demo:tab===1?($('rfDiversity').value==='copies'?copies:demo):tab===2?(training?(training.trees.length?F.assemble(data.train,training.trees,training.opts):null):view):chosen===null?(view||demo):records[chosen].model;}
  function probe(){return tab===3?{x:Number($('rfProbeX').value),y:Number($('rfProbeY').value)}:{x:2.5,y:6.75};}
  function shown(f){return !f?0:tab===0?voteSeen:tab===3?(answered?f.trees.length:0):f.trees.length;}
  function stop(){
    if(timer!==null)clearTimeout(timer);
    if(job==='train'&&training)$('rfTrainStatus').textContent=`训练已暂停，保留${training.trees.length}棵。点击“继续本次训练”接着长树。`;
    timer=null;job=null;dragging=false;
  }
  function later(fn,ms){timer=setTimeout(()=>{timer=null;if(active)fn();},ms);}
  function selectOptions(e,values,value){e.replaceChildren();for(const[v,text]of values){const o=html('option','',text);o.value=String(v);e.append(o);}e.value=String(value);}
  function plotOptions(f){
    const raw=$('rfPlotMode').value,count=f?.trees.length||0;
    const value=raw.startsWith('tree:')&&count?'tree:'+selectedTree:'forest';
    selectOptions($('rfPlotMode'),[['forest',`整片森林 · ${count}棵树投票合成`],...Array.from({length:count},(_,i)=>['tree:'+i,`树${i+1} · 单棵树的分类区域`])],value);
  }
  function controls(){
    root.querySelectorAll('button,input,select').forEach(e=>e.disabled=!active);
    root.querySelectorAll('[data-rf-node],[data-rf-map-node]').forEach(e=>{e.setAttribute('tabindex',active?'0':'-1');e.setAttribute('aria-disabled',String(!active));});
    if(!active)return;
    $('rfStartVote').disabled=$('rfGuess0').value===''||job==='vote'||voteSeen===demo.trees.length;
    $('rfPauseVote').disabled=job!=='vote';$('rfPauseSample').disabled=job!=='sample';$('rfPauseTrain').disabled=job!=='train';
    $('rfSample').disabled=$('rfDiversity').value==='copies'||job==='sample';
    for(const id of ['rfTreeCount','rfMaxDepth','rfMaxFeatures','rfBootstrap'])$(id).disabled=training!==null||testResult!==null;
    $('rfTrain').disabled=job==='train'||testResult!==null;$('rfCancelTrain').disabled=!training;
    $('rfValidate').disabled=!!training||testResult!==null||records.length<2||records.every(r=>r.validation!==null);
    $('rfTest').disabled=!!training||chosen===null||testResult!==null;
    $('rfPredict').disabled=$('rfGuess3').value==='';
    $('rfInspectTree').disabled=!forest()?.trees.length;
    $('rfPlotMode').disabled=!forest()?.trees.length;
    root.querySelectorAll('[data-rf-choose]').forEach(e=>e.disabled=!!training||testResult!==null||records[Number(e.dataset.rfChoose)].validation===null);
    root.querySelectorAll('[data-rf-view]').forEach(e=>e.disabled=!!training);
    $('rfTrain').textContent=training?'继续本次训练':'训练森林并保存方案';
    $('rfStartVote').textContent=voteSeen>0&&voteSeen<demo.trees.length?'继续投票':'开始投票';
    $('rfSample').textContent=sampleSeen>0&&sampleSeen<40?'继续本次抽样':'给这棵树抽样';
  }
  function drawPlot(f){
    const box=$('rfPlot');box.replaceChildren();const xp=x=>54+x*51.2,yp=y=>544-y*51.2;
    const reveal=!!f&&(tab===1||tab===2||(tab===0&&voteSeen===5)||(tab===3&&answered));
    const mode=$('rfPlotMode').value,single=tab>=1&&mode.startsWith('tree:'),index=single?Number(mode.slice(5)):0,tree=f?.trees[index];
    $('rfPlotControls').hidden=tab<1;$('rfShowDisagreement').closest('label').hidden=tab!==3;
    if(reveal){
      const key=single?'tree'+index:'forest';let cache=regionCache.get(f);if(!cache){cache=new Map();regionCache.set(f,cache);}
      if(!cache.has(key)){
        const cells=[];for(let i=0;i<24;i++)for(let j=0;j<24;j++){const p={x:(i+.5)*10/24,y:(j+.5)*10/24},v=F.vote(f,p),label=key==='forest'?v.label:C.predict(tree,p).label;cells.push({i,j,label,counts:v.counts,close:v.disagreement>=.4});}cache.set(key,cells);
      }
      for(const c of cache.get(key)){const cell=svg('rect',{x:xp(c.i*10/24),y:yp((c.j+1)*10/24),width:512/24+.2,height:512/24+.2,fill:tab===3&&$('rfShowDisagreement').checked&&c.close?'#b48bc9':colors[c.label],opacity:.17,'data-rf-cell':true,'data-rf-label':c.label,'data-rf-apple':c.counts[0],'data-rf-orange':c.counts[1]});cell.append(svg('title',{},single?`树${index+1}预测${name(c.label)}`:`森林投票：苹果${c.counts[0]}票，橙子${c.counts[1]}票 → ${name(c.label)}`));box.append(cell);}
    }
    for(let n=0;n<=10;n+=2)box.append(svg('line',{x1:xp(n),y1:32,x2:xp(n),y2:544,stroke:'#ece7f1'}),svg('line',{x1:54,y1:yp(n),x2:566,y2:yp(n),stroke:'#ece7f1'}),svg('text',{x:xp(n),y:567,'text-anchor':'middle','font-size':12,fill:'#947da3'},n),svg('text',{x:42,y:yp(n)+4,'text-anchor':'end','font-size':12,fill:'#947da3'},n));
    for(const p of data.train){const a={fill:colors[p.label],stroke:'#fff','stroke-width':1.4};const dot=p.label?svg('rect',{...a,x:xp(p.x)-5,y:yp(p.y)-5,width:10,height:10,rx:1}):svg('circle',{...a,cx:xp(p.x),cy:yp(p.y),r:5.5});dot.append(svg('title',{},`${p.id} · ${name(p.label)} · 甜度${p.x} · 硬度${p.y}`));box.append(dot);}
    const p=probe(),movable=tab===3;const mark=svg('circle',{cx:xp(p.x),cy:yp(p.y),r:13,fill:'#fff',stroke:'#9263ad','stroke-width':3,'data-rf-probe':true,role:movable?'button':'img',tabindex:movable&&active?0:-1,'aria-label':`新水果，甜度${p.x}，硬度${p.y}。${movable?'可拖动或用方向键移动。':''}`});
    box.append(mark,svg('text',{x:xp(p.x),y:yp(p.y)+5,'text-anchor':'middle','font-size':14,fill:'#9263ad','pointer-events':'none'},shown(f)>0?'●':'?'),svg('text',{x:54,y:18,'font-size':12,fill:'#80698f'},'硬度 ↑'),svg('text',{x:566,y:590,'text-anchor':'end','font-size':12,fill:'#80698f'},'甜度 →'));
    $('rfPlotTitle').textContent=tab===3?'移动水果，寻找森林的分歧':tab===2?'所训练模型的分类区域':'同一份水果，交给不同的树';
    $('rfPlotCaption').textContent=!reveal?'40个练习水果和1颗紫色新水果。先猜类别，再公布判断。':`${single?`当前是树${index+1}的分类区域`:`当前是整片森林的分类区域：${f.trees.length}棵树在每个位置分别判断，再按多数投票合成`}。绿色预测苹果，橙色预测橙子。${tab===3&&$('rfShowDisagreement').checked?'紫色格表示森林少数方也获得至少40%的票；只有1棵树时没有分歧。':''}`;
  }
  function drawMembers(f){
    const list=$('rfMembers');list.replaceChildren();const trees=f?.trees||[],seen=shown(f),votes=trees.length?F.vote(f,probe()).results:[];
    $('rfMemberCount').textContent=trees.length+'棵树';
    selectOptions($('rfInspectTree'),trees.map((t,i)=>[i,`树${i+1} · 实际深度${t.depth} · ${t.leaves}片叶子`]),selectedTree);
    for(const[t,i]of trees.map((t,i)=>[t,i])){const b=html('button','rf-member');b.type='button';b.dataset.rfTree=String(i);b.setAttribute('aria-pressed',String(selectedTree===i));
      b.append(html('b','',`♧ 树${i+1}`),html('span','',`深度${t.depth} · ${t.leaves}片叶子`));
      if(i<seen){b.dataset.vote=String(votes[i].label);b.append(html('span','',`投给${name(votes[i].label)}`));}else b.append(html('span','',job==='train'?'已长成':'还未投票'));
      list.append(b);
    }
    $('rfMemberSummary').textContent=!f?'还没有森林。先点击训练。':tab===3&&answered?`所选树${selectedTree+1}判断${name(votes[selectedTree].label)}；整片森林判断${name(F.vote(f,probe()).label)}。区域切换只改变画面，下方票箱始终显示森林全体投票。点选成员，打开完整树解释判断。`:`点选成员可直接打开完整决策树。${tab===1?'下拉框切换树后，可单独观察它的抽样和节点。':'紫色边框标出正在对照的树。'}`;
    if(tab===1&&f){const t=trees[selectedTree],nodes=C.flatten(t.root);if(!nodes.some(n=>n.id===featureNode))featureNode=1;drawNodeMap(t);drawFeatures(f);}
  }
  function drawFeatures(f){
    const t=f.trees[selectedTree],node=C.flatten(t.root).find(n=>n.id===featureNode);
    const features=node?.features||['x','y'];
    $('rfFeatureResult').textContent=!node?'先选择图中的一个节点。':node.leaf?`节点${node.id}是叶子：苹果${node.counts[0]}、橙子${node.counts[1]}，按多数类投给${name(node.prediction)}，不再提问。`:`节点${node.id}负责${node.count}个样本计数，${node.featureFallback?`原先抽到的${node.drawnFeatures.map(feature).join('、')}在这里取值全相同，无法切分，因此补看另一特征；`:''}本次候选：${features.map(feature).join('、')}。比较候选阈值后选择“${question(node)}”，Gini下降${fmt(node.gain,3)}。${$('rfDiversity').value==='copies'?'复制树使用全部特征，结构完全相同。':'另一个节点会重新抽选，不能因为根节点用了甜度，就认为整棵树只问甜度。'}`;
  }
  function drawNodeMap(t){
    $('rfNodeMapTitle').textContent=`树${selectedTree+1} · 节点位置图`;
    const n=C.flatten(t.root).find(n=>n.id===featureNode);
    $('rfNodeLocation').textContent=n?`当前：树${selectedTree+1}的节点${n.id}，第${n.depth}层，${n.count}个样本计数。${n.id===1?'它是最上方的根节点。':`从根节点依次走${n.path.map(q=>q.answer==='否'?'左（否）':'右（是）').join(' → ')}。`}金色框标出当前节点。`:'';
    $('rfNodeMap').replaceChildren(treeDiagram(t,{compact:true,selected:featureNode,attribute:'data-rf-map-node'}));
  }
  function treeDiagram(t,{compact=false,selected=null,attribute='data-rf-node',onPath=new Set()}={}){
    const nodes=C.flatten(t.root),positions=new Map(),w=compact?62:172,h=compact?44:96,sx=compact?74:190,sy=compact?78:146;let leaf=0;
    function place(n){const x=n.leaf?20+w/2+leaf++*sx:(place(n.left)+place(n.right))/2;positions.set(n.id,{x,y:22+n.depth*sy});return x;}place(t.root);
    const s=svg('svg',{viewBox:`0 0 ${Math.max(compact?240:320,leaf*sx+40)} ${t.depth*sy+h+44}`,role:'group','aria-label':`树${compact?selectedTree+1:dialogIndex+1}的节点编号与完整结构`});
    for(const n of nodes)if(!n.leaf){const p=positions.get(n.id);for(const[c,answer]of [[n.left,'否 ≤'],[n.right,'是 >']]){const q=positions.get(c.id);s.append(svg('path',{d:`M${p.x} ${p.y+h} V${p.y+h+14} H${q.x} V${q.y}`,class:'dt-tree-link'+(onPath.has(c.id)?' on-path':'')}),svg('text',{x:q.x,y:q.y-6,'text-anchor':'middle',class:'dt-tree-answer'},compact?answer[0]:answer));}}
    for(const n of nodes){const p=positions.get(n.id),g=svg('g',{class:'dt-node'+(n.leaf?' leaf':'')+(onPath.has(n.id)?' on-path':''),role:'button',tabindex:active?0:-1,[attribute]:n.id,'aria-pressed':String(selected===n.id),'aria-label':`节点${n.id}，第${n.depth}层，${n.leaf?'叶子，'+name(n.prediction):question(n)}，${n.count}个样本计数`});g.append(svg('rect',{x:p.x-w/2,y:p.y,width:w,height:h,rx:compact?8:12}));
      g.append(svg('text',{x:p.x,y:p.y+(compact?18:19),'text-anchor':'middle',class:compact?'rf-map-number':'rf-node-number'},`节点${n.id}${compact?'':n.id===1?' · 根节点':n.leaf?' · 叶子':' · 分支'}`));
      g.append(svg('text',{x:p.x,y:p.y+(compact?34:42),'text-anchor':'middle',class:compact?'rf-map-kind':'dt-tree-title'},compact?(n.leaf?'叶子':feature(n.feature)):(n.leaf?'预测 · '+name(n.prediction):question(n))));
      if(!compact)g.append(svg('text',{x:p.x,y:p.y+64,'text-anchor':'middle',class:'dt-tree-count'},`第${n.depth}层 · ${n.count}个样本计数`),svg('text',{x:p.x,y:p.y+84,'text-anchor':'middle',class:'dt-tree-count'},`苹果${n.counts[0]} / 橙子${n.counts[1]}`));s.append(g);
    }return s;
  }
  function drawSampling(f){
    const box=$('rfSampleBag');box.replaceChildren();const copy=$('rfDiversity').value==='copies',tree=f.trees[selectedTree],seen=copy?40:sampleSeen,freq=Array(40).fill(0);
    for(const i of tree.draw.slice(0,seen))freq[i]++;
    for(const[p,i]of data.train.map((p,i)=>[p,i])){const cell=html('span','',`${p.id} × ${freq[i]}`);cell.dataset.count=String(freq[i]);cell.dataset.repeat=String(freq[i]>1);cell.dataset.current=String(seen>0&&tree.draw[seen-1]===i);cell.title=`${name(p.label)}，抽中${freq[i]}次`;box.append(cell);}
    $('rfSampleProgress').textContent=copy?'全部40个原始样本':`树${selectedTree+1} · 抽取${seen}/40次`;
    $('rfSampleSummary').textContent=copy?'相同树的对照：每棵树使用全部40个样本、全部2个特征，再复制相同规则。':seen?`树${selectedTree+1}已抽${seen}次，见过${freq.filter(n=>n>0).length}个不同水果，${freq.filter(n=>n===0).length}个尚未抽中。${seen===40?'抽样完成，重复与遗漏都被保留，模型正是用这40次抽样训练的。':'每次从原来的40个水果中抽一个，再放回去。'}`:'还没开始。点击“给这棵树抽样”，观察编号旁的次数。';
    $('rfDiversityFeedback').textContent=copy?'5棵树的规则完全相同，所以对同一颗水果会投一样的票。数量增加了，判断依据没有增加。':'每棵树各抽40次，节点再重新随机选特征。树可能相似，也可能产生不同意见。';
  }
  function drawVotes(f){
    const seen=shown(f),counts=[0,0],total=f?.trees.length||0;
    if(seen)for(const t of f.trees.slice(0,seen))counts[C.predict(t,probe()).label]++;
    $('rfAppleVotes').textContent=seen?counts[0]+'票':'—';$('rfOrangeVotes').textContent=seen?counts[1]+'票':'—';
    $('rfAppleBar').style.width=(total?counts[0]/total*100:0)+'%';$('rfOrangeBar').style.width=(total?counts[1]/total*100:0)+'%';
    $('rfVoteProgress').textContent=seen?`已收到${seen}/${total}票`:'等待投票';
    $('rfVoteResult').textContent=!seen?'先猜一猜，再让树投票。':seen<total?`已收到${seen}票：苹果${counts[0]}票，橙子${counts[1]}票。等待其他树，暂不公布最终结果。`:`${counts[0]}票苹果，${counts[1]}票橙子 → 最终预测${name(counts[1]>counts[0]?1:0)}。${counts[0]===counts[1]?'票数相同，按约定选择苹果。':`获胜方获得${pct(Math.max(...counts)/total)}的票。`}这反映投票意见，不是模型答对的概率。`;
  }
  const description=o=>`${o.trees}棵 · 最大深度${o.maxDepth||'不限制'} · ${o.maxFeatures===1?'节点随机1特征':'全部2特征'} · ${o.bootstrap?'有放回抽样':'全部样本'}`;
  function drawRecords(){
    const body=$('rfCompareRows');body.replaceChildren();for(const[r,i]of records.map((r,i)=>[r,i])){
      const row=html('tr');row.dataset.selected=String(chosen===i);const td=html('td'),input=html('input');input.type='radio';input.name='rfSelected';input.checked=chosen===i;input.dataset.rfChoose=String(i);input.setAttribute('aria-label',`选定方案${i+1}`);td.append(input);row.append(td,html('td','',`方案${i+1} · ${description(r.model.options)}`),html('td','',pct(r.train.accuracy)),html('td','',r.validation===null?'待检查':pct(r.validation.accuracy)));const last=html('td'),b=html('button','secondary-button','查看这片森林');b.type='button';b.dataset.rfView=String(i);last.append(b);row.append(last);body.append(row);
    }
    $('rfTestSelection').textContent=chosen===null?'还没有选定方案，请先检查验证数据，再选表格左侧圆点。':`本次${testResult===null?'将验收':'已验收'}方案${chosen+1}：${description(records[chosen].model.options)}。查看其他方案不会改变验收对象。`;
  }
  function render(){
    if(!data)return;root.dataset.stage=String(tab);const f=forest();selectedTree=Math.min(selectedTree,Math.max(0,(f?.trees.length||1)-1));
    for(let n=0;n<4;n++){$('rfPanel'+n).hidden=n!==tab;const b=$('rfTab'+n);b.setAttribute('aria-selected',String(n===tab));b.tabIndex=n===tab?0:-1;}
    $('rfGuideNumber').textContent=String(tab+1).padStart(2,'0');$('rfGuideTitle').textContent=guides[tab][0];$('rfGuideAction').textContent=guides[tab][1];
    $('rfProgress').textContent=training&&tab===2?`已长成${training.trees.length}/${training.opts.trees}棵`:f?`${f.trees.length}棵树 · ${job?'正在'+({vote:'投票',sample:'抽样',train:'训练'}[job]):'动手试一试'}`:'等待训练';
    $('rfSamplingCard').hidden=tab!==1;$('rfFeatureLab').hidden=tab!==1;$('rfCompareCard').hidden=tab!==2;
    $('rfTakeawayTitle').textContent=lessons[tab][0];$('rfTakeaway').textContent=lessons[tab][1];
    $('rfProbeXValue').textContent=fmt(Number($('rfProbeX').value));$('rfProbeYValue').textContent=fmt(Number($('rfProbeY').value));
    $('rfExploreModel').textContent=chosen===null?`尚未选定方案，当前使用${view?'最近查看的训练森林':'5棵树的演示森林'}。可直接体验，也可到03训练和选定方案。`:`使用03选定的方案${chosen+1}：${description(records[chosen].model.options)}。`;
    plotOptions(f);drawPlot(f);drawMembers(f);if(tab===1)drawSampling(f);drawVotes(f);drawRecords();controls();
  }
  function closeDialog(){if($('rfTreeDialog').open)$('rfTreeDialog').close();}
  function go(n){if(!active)return;stop();closeDialog();tab=n;selectedTree=0;featureNode=1;$('rfPlotMode').value='forest';render();}
  root.querySelectorAll('[data-rf-tab]').forEach(b=>{b.addEventListener('click',()=>go(Number(b.dataset.rfTab)));b.addEventListener('keydown',e=>{if(!active||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?3:(tab+(e.key==='ArrowLeft'?3:1))%4;go(n);$('rfTab'+n).focus();});});
  function voteStep(){if(!active||job!=='vote')return;voteSeen++;if(voteSeen>=5){job=null;$('rfIntroFeedback').textContent='5棵树已投完。对照票箱，再打开任意树看判断路径。';}render();if(job==='vote')later(voteStep,650);}
  $('rfStartVote').addEventListener('click',()=>{if(!active||$('rfGuess0').value===''||voteSeen>=5)return;stop();job='vote';$('rfIntroFeedback').textContent='树按顺序投票，先别急着公布最终答案。';render();later(voteStep,450);});
  $('rfPauseVote').addEventListener('click',()=>{if(!active)return;stop();$('rfIntroFeedback').textContent='投票已暂停，点击“继续投票”接着看。';render();});
  $('rfGuess0').addEventListener('change',()=>{if(!active)return;stop();voteSeen=0;render();});
  function sampleStep(){if(!active||job!=='sample')return;sampleSeen++;if(sampleSeen===40)job=null;render();if(job==='sample')later(sampleStep,95);}
  $('rfSample').addEventListener('click',()=>{if(!active||$('rfDiversity').value==='copies')return;stop();if(sampleSeen===40)sampleSeen=0;job='sample';render();later(sampleStep,95);});
  $('rfPauseSample').addEventListener('click',()=>{if(!active)return;stop();render();});
  function selectTree(i){if(selectedTree!==i){selectedTree=i;sampleSeen=0;featureNode=1;}if($('rfPlotMode').value.startsWith('tree:'))$('rfPlotMode').value='tree:'+i;}
  $('rfDiversity').addEventListener('change',()=>{if(!active)return;stop();selectedTree=0;featureNode=1;sampleSeen=0;$('rfPlotMode').value='forest';render();});
  $('rfInspectTree').addEventListener('change',()=>{if(!active)return;stop();selectTree(Number($('rfInspectTree').value));render();});
  function mapClick(e){if(!active)return;const b=e.target.closest('[data-rf-map-node]');if(!b)return;featureNode=Number(b.dataset.rfMapNode);render();if(e.type==='keydown')$('rfNodeMap').querySelector(`[data-rf-map-node="${featureNode}"]`)?.focus();}
  $('rfNodeMap').addEventListener('click',mapClick);$('rfNodeMap').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();mapClick(e);}});
  function trainStep(){
    if(!active||job!=='train'||!training)return;const j=training;try{j.trees.push(F.trainTree(data.train,j.opts,j.trees.length));}catch(e){stop();training=null;$('rfTrainStatus').textContent='本次训练未完成：'+e.message;render();return;}
    if(j.trees.length===j.opts.trees){const m=F.assemble(data.train,j.trees,j.opts);view=m;records.push({model:m,key:j.key,train:F.stats(m),validation:null});training=null;job=null;$('rfTrainStatus').textContent=`已保存方案${records.length}：${description(m.options)}。训练准确率${pct(records.at(-1).train.accuracy)}。换一组参数再训练，之后检查验证数据。`;}
    else $('rfTrainStatus').textContent=`正在训练：已长成${j.trees.length}/${j.opts.trees}棵树。每棵树独立抽样、在各节点重新选择候选特征。`;
    render();if(job==='train')later(trainStep,90);
  }
  $('rfTrain').addEventListener('click',()=>{
    if(!active||testResult!==null||job==='train')return;stop();
    if(!training){const opts=F.options({trees:Number($('rfTreeCount').value),maxDepth:Number($('rfMaxDepth').value),maxFeatures:Number($('rfMaxFeatures').value),bootstrap:$('rfBootstrap').value==='yes'}),key=JSON.stringify(opts),old=records.find(r=>r.key===key);
      if(old){view=old.model;selectedTree=0;$('rfTrainStatus').textContent='这组参数已经保存，正在查看已有方案。同一设置不重复保存。';render();return;}
      training={opts,key,trees:[]};selectedTree=0;
    }
    job='train';$('rfTrainStatus').textContent=`准备长树：${training.trees.length}/${training.opts.trees}棵。`;render();later(trainStep,30);
  });
  $('rfPauseTrain').addEventListener('click',()=>{if(!active)return;stop();render();});
  $('rfCancelTrain').addEventListener('click',()=>{if(!active)return;stop();training=null;$('rfTrainStatus').textContent='已放弃本次未完成的训练，之前保存的方案仍保留。';render();});
  $('rfValidate').addEventListener('click',()=>{if(!active||training||testResult!==null||records.length<2)return;for(const r of records)if(r.validation===null)r.validation=F.stats(r.model,data.validation);$('rfValidationFeedback').textContent=`已用同一份32个验证样本检查${records.length}个方案。比较成绩，在左侧圆点选定一个；独立试卷留到最后验收。`;render();});
  $('rfCompareRows').addEventListener('change',e=>{if(!active||training||testResult!==null)return;const b=e.target.closest('[data-rf-choose]'),i=Number(b?.dataset.rfChoose);if(!b||!records[i]?.validation)return;chosen=i;view=records[i].model;selectedTree=0;answered=false;$('rfValidationFeedback').textContent=`已选定方案${i+1}，验证准确率${pct(records[i].validation.accuracy)}。确认后在下方进行独立验收。`;render();});
  $('rfTest').addEventListener('click',()=>{if(!active||training||chosen===null||testResult!==null)return;testResult=F.stats(records[chosen].model,data.test);$('rfTestFeedback').textContent=`方案${chosen+1}：独立测试准确率${pct(testResult.accuracy)}，答对${testResult.correct}/${testResult.n}。验收完成，训练与选择已锁定；仍可查看森林并体验新水果。`;render();});
  $('rfRestart').addEventListener('click',()=>{if(!active)return;stop();training=null;records=[];chosen=null;testResult=null;view=null;answered=false;voteSeen=0;sampleSeen=0;$('rfValidationFeedback').textContent='先训练并保存两种不同参数的方案。';$('rfTestFeedback').textContent='独立试卷尚未打开。';$('rfTrainStatus').textContent='已重新开始，练习、验证与测试数据保持相同。';$('rfGuess0').value='';$('rfGuess3').value='';go(0);});
  function probeChanged(){if(!active)return;answered=false;$('rfGuess3').value='';$('rfExploreFeedback').textContent='水果位置已改变。先猜一猜，再点击“开始判断”。';render();}
  for(const k of ['X','Y'])$('rfProbe'+k).addEventListener('input',probeChanged);
  $('rfGuess3').addEventListener('change',()=>{if(!active)return;answered=false;render();});
  $('rfPredict').addEventListener('click',()=>{if(!active||$('rfGuess3').value==='')return;answered=true;$('rfExploreFeedback').textContent='已显示全体投票。新水果没有已知标签，看看哪些树同意、哪些不同意，再打开它们比较路径。';render();});
  $('rfPlotMode').addEventListener('change',()=>{if(!active)return;const v=$('rfPlotMode').value;if(v.startsWith('tree:')){stop();selectTree(Number(v.slice(5)));}render();});
  $('rfShowDisagreement').addEventListener('change',()=>{if(active)render();});
  const plot=$('rfPlot');function move(e){const rect=plot.getBoundingClientRect();if(!rect.width||!rect.height)return;const x=((e.clientX-rect.left)*600/rect.width-54)/51.2,y=(544-(e.clientY-rect.top)*600/rect.height)/51.2;$('rfProbeX').value=String(Math.round(Math.max(0,Math.min(10,x))*20)/20);$('rfProbeY').value=String(Math.round(Math.max(0,Math.min(10,y))*20)/20);probeChanged();}
  plot.addEventListener('pointerdown',e=>{if(!active||tab!==3||!e.target.closest('[data-rf-probe]'))return;e.preventDefault();dragging=true;plot.setPointerCapture?.(e.pointerId);move(e);});plot.addEventListener('pointermove',e=>{if(active&&dragging)move(e);});for(const n of ['pointerup','pointercancel','lostpointercapture'])plot.addEventListener(n,()=>dragging=false);
  plot.addEventListener('keydown',e=>{if(!active||tab!==3||!e.target.closest('[data-rf-probe]')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const id=['ArrowLeft','ArrowRight'].includes(e.key)?'rfProbeX':'rfProbeY',delta=['ArrowRight','ArrowUp'].includes(e.key)?.1:-.1;$(id).value=String(Math.max(0,Math.min(10,Number($(id).value)+delta)));probeChanged();plot.querySelector('[data-rf-probe]')?.focus();});
  function drawDialog(){
    const f=dialogForest,t=f.trees[dialogIndex],nodes=C.flatten(t.root),box=$('rfTreeDiagram');box.replaceChildren();selectOptions($('rfDialogTree'),f.trees.map((_,i)=>[i,'树'+(i+1)]),dialogIndex);
    $('rfDialogSummary').textContent=`树${dialogIndex+1} · 实际深度${t.depth} · ${t.nodes}个节点 · ${t.leaves}片叶子 · ${t.train.length}个训练样本计数${t.frequency?`，来自${t.frequency.filter(n=>n>0).length}个不同水果`:''}。`;
    const show=tab===1||tab===2||tab===0&&voteSeen===5||tab===3&&answered,route=show?C.predict(t,probe()):null,onPath=new Set(route?[...route.path.map(q=>q.node),route.node.id]:[]);
    const s=treeDiagram(t,{selected:dialogNode,onPath});s.style.width=dialogZoom*100+'%';s.style.maxWidth='none';box.append(s);
    const n=nodes.find(n=>n.id===dialogNode);$('rfTreeDetail').textContent=n?`节点${n.id}：苹果${n.counts[0]}、橙子${n.counts[1]}。${n.leaf?'到达叶子，按多数类投给'+name(n.prediction)+'。':`${n.featureFallback?'原先抽到的特征取值全相同，补看另一特征。':''}本次候选特征：${(n.features||['x','y']).map(feature).join('、')}；选择“${question(n)}”，Gini下降${fmt(n.gain,3)}。`}`:route?`新水果在这棵树中经过${route.path.length}个问题，最终投给${name(route.label)}。点选节点，查看计算依据。`:'先选节点看规则。当前尚未公布这颗新水果的投票路径。';
  }
  function openDialog(f,index,origin,title){if(!active||!f)return;stop();dialogForest=f;dialogIndex=index;dialogNode=tab===1?featureNode:null;dialogZoom=1;dialogReturn=origin;$('rfDialogTitle').textContent=title;drawDialog();$('rfTreeDialog').showModal();$('rfCloseTree').focus();controls();}
  $('rfShowNodeTree').addEventListener('click',()=>{if(active)openDialog(forest(),selectedTree,{nodeMap:true},'节点对照 · 完整决策树');});
  $('rfMembers').addEventListener('click',e=>{const b=e.target.closest('[data-rf-tree]');if(!b||!active)return;selectTree(Number(b.dataset.rfTree));stop();render();openDialog(forest(),selectedTree,{tree:selectedTree},'森林成员 · 完整决策树');});
  $('rfCompareRows').addEventListener('click',e=>{if(!active||training)return;const b=e.target.closest('[data-rf-view]'),i=Number(b?.dataset.rfView);if(!b||!records[i])return;view=records[i].model;selectedTree=0;render();openDialog(view,0,{record:i},`方案${i+1} · 森林成员`);});
  $('rfDialogTree').addEventListener('change',()=>{if(!active)return;dialogIndex=Number($('rfDialogTree').value);dialogNode=null;dialogZoom=1;if(tab===1){selectTree(dialogIndex);dialogNode=featureNode;render();}drawDialog();});
  for(const[id,delta]of [['rfZoomIn',.5],['rfZoomOut',-.5],['rfZoomFit',0]])$(id).addEventListener('click',()=>{if(!active||!dialogForest)return;dialogZoom=delta?Math.max(1,Math.min(5,dialogZoom+delta)):1;drawDialog();});
  function nodeClick(e){if(!active)return;const b=e.target.closest('[data-rf-node]');if(!b)return;dialogNode=Number(b.dataset.rfNode);if(tab===1){featureNode=dialogNode;render();}drawDialog();if(e.type==='keydown')$('rfTreeDiagram').querySelector(`[data-rf-node="${dialogNode}"]`)?.focus();}
  $('rfTreeDiagram').addEventListener('click',nodeClick);$('rfTreeDiagram').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();nodeClick(e);}});
  $('rfCloseTree').addEventListener('click',closeDialog);$('rfTreeDialog').addEventListener('close',()=>{const origin=dialogReturn;dialogReturn=null;dialogForest=null;if(active){const target=origin?.nodeMap?$('rfShowNodeTree'):origin?.record!==undefined?$('rfCompareRows').querySelector(`[data-rf-view="${origin.record}"]`):$('rfMembers').querySelector(`[data-rf-tree="${origin?.tree}"]`);target?.focus();}});
  window.ForestExperience={activate(){active=true;if(!data)init();render();},deactivate(){active=false;stop();closeDialog();controls();}};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)window.ForestExperience.deactivate();
    else if(!root.hidden&&!$('experiencePage').hidden&&!$('helpDialog').open)window.ForestExperience.activate();
  });
})();

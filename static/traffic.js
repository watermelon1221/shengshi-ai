'use strict';
(() => {
  const $=id=>document.getElementById(id),root=$('trafficWorkspace'),C=window.TrafficCore;if(!root||!C)return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const svg=(tag,attrs,text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
  const names=['南北','东西'],scenarioName=id=>C.SCENARIOS.find(row=>row.id===id).name;
  let active=false,mode='manual',amount=180,trainer=new C.Trainer(),beforeShown=false,source='',serial=0,testIndex=0,manualIndex=0;
  let run=null,frame=0,last=null,acc=0,training=false,pausedTraining=false;
  const sessions=new Map([[180,trainer]]),saved=[],comparisonResults=new Map();
  let display=new C.Simulation(C.makePlan('balanced',5001)),duel=null,untrainedMetrics=null;
  function message(text){$('tfStatus').textContent=text;}
  function stopClock(){if(frame)cancelAnimationFrame(frame);frame=0;last=null;acc=0;}
  function stop(){stopClock();training=false;pausedTraining=false;run=null;}
  function target(){return Number($('tfAmount').value);}
  function completeTraining(){return trainer.episodes>=amount;}
  function comparisonKey(){return[$('tfCompareScenario').value,701+testIndex*10,Number($('tfFixed').value)].join('|');}
  function comparisonMetrics(q){return comparisonResults.get(comparisonKey())?.get(JSON.stringify(q));}
  function frozenSource(){
    if(source==='current'&&completeTraining())return{q:C.copyQ(trainer.q),label:'当前方案 · '+amount+'轮'};
    if(source==='before'&&beforeShown)return{q:{},label:'训练前的AI · 尚未学习'};
    const row=saved.find(item=>String(item.id)===source);return row?{q:C.copyQ(row.q),label:row.name+' · '+row.episodes+'轮'}:null;
  }
  function syncSources(){
    const entries=[];if(completeTraining())entries.push(['current','当前方案 · '+amount+'轮']);
    for(const row of saved)entries.push([String(row.id),row.name+' · '+row.episodes+'轮']);
    if(!entries.some(([value])=>value===source))source=entries[0]?.[0]||'';
    $('tfSource').replaceChildren();for(const[value,text]of entries.length?entries:[['','请先在02完成训练或保存方案']]){const n=el('option',text);n.value=value;$('tfSource').append(n);}$('tfSource').value=source;
  }
  function controls(){
    const locked=training||Boolean(run&&!run.paused),done=completeTraining();
    root.querySelectorAll('button,select').forEach(n=>n.disabled=!active||locked);
    root.querySelectorAll('[data-tf-mode]').forEach(n=>{n.disabled=!active;n.setAttribute('aria-selected',String(n.dataset.tfMode===mode));n.tabIndex=n.dataset.tfMode===mode?0:-1;});
    $('tfTrain').disabled=!active||mode!=='learn'||locked||done;
    $('tfTrain').textContent=training?'正在学习…':done?'已完成'+amount+'轮，无需重训':trainer.episodes||trainer.sim?'继续训练到'+amount+'轮':'开始训练'+amount+'轮';
    $('tfSlow').disabled=!active||mode!=='learn'||locked||done;
    $('tfTest').disabled=$('tfSave').disabled=!active||mode!=='learn'||locked||!done;
    for(const[id,direction]of[['tfNorth',0],['tfEast',1]])$(id).disabled=!active||mode!=='manual'||run?.kind!=='manual'||run.paused||display.phase!=='green'||display.age<C.MIN_GREEN||display.green===direction;
    $('tfPause').hidden=mode==='compare'||(!run&&!pausedTraining&&!training);$('tfPause').disabled=!active;
    $('tfPause').textContent=pausedTraining?'继续训练':run?.paused?'继续运行':'暂停';
    $('tfComparePause').hidden=!duel||!run||run.kind!=='duel';$('tfComparePause').disabled=!active;$('tfComparePause').textContent=run?.paused?'继续比较':'暂停比较';
    $('tfCompareStart').disabled=!active||locked||mode!=='compare'||!frozenSource();
    $('tfSource').disabled=!active||locked||!frozenSource();
    $('tfTrainHint').textContent=training?'正在真实模拟并更新行动值。画面显示正在训练的这一轮，进度只计完整结束的轮次。':done?'已完成这'+amount+'轮，参数和曲线保留。可以测试或主动保存，切换目标后再切回来无需重训。':trainer.episodes||trainer.sim?'已保留完整经验和未结束的这一轮；点击继续训练即可。':'从空白行动值表出发，完成目标后再用新车流测试。';
  }
  function signalText(sim){
    if(sim.done)return'本轮180秒已结束；剩余排队车辆仍计入成绩。';
    if(sim.phase==='yellow')return names[sim.green]+'黄灯 · 还剩'+sim.transition+'秒，随后全红1秒；所有方向停止进入路口。';
    if(sim.phase==='red')return'全红过渡 · 还剩'+sim.transition+'秒，接下来'+names[sim.target]+'通行。';
    return names[sim.green]+'绿灯 · 已保持'+sim.age+'秒'+(sim.age<C.MIN_GREEN?'，再等'+(C.MIN_GREEN-sim.age)+'秒可以切换。':'，可继续通行或申请切换。');
  }
  function drawScene(node,sim,fraction=0){
    node.replaceChildren();const add=(tag,attrs,text)=>{const n=svg(tag,attrs,text);node.append(n);return n;};
    add('rect',{width:640,height:500,fill:'#edf3e7'});
    for(const[x,y,w,h]of[[28,30,205,125],[408,30,202,125],[28,345,205,125],[408,345,202,125]]){add('rect',{x,y,width:w,height:h,rx:18,fill:'#e0ebd5'});}
    add('text',{x:70,y:70,fill:'#8b9d80','font-size':13},'校园');add('text',{x:470,y:430,fill:'#8b9d80','font-size':13},'慢行 · 等待');
    add('path',{d:'M268 0H372V198H640V302H372V500H268V302H0V198H268Z',fill:'#657871'});
    add('path',{d:'M320 0V180M320 320V500M0 250H250M390 250H640',stroke:'#b9c4b5','stroke-width':2,'stroke-dasharray':'11 10',fill:'none'});
    add('rect',{x:270,y:200,width:100,height:100,fill:'#71817a'});
    for(let i=0;i<5;i++){const shift=i*18;for(const[x,y,w,h]of[[276+shift,180,9,10],[276+shift,310,9,10],[250,207+shift,10,9],[380,207+shift,10,9]])add('rect',{x,y,width:w,height:h,fill:'#d4dccb',opacity:.8});}
    for(const[x1,y1,x2,y2]of[[273,177,315,177],[325,323,367,323],[247,257,247,298],[393,202,393,244]])add('line',{x1,y1,x2,y2,stroke:'#f0f1d9','stroke-width':3});
    const arrows=[[294,112,'↓'],[346,402,'↑'],[160,285,'→'],[485,233,'←']];for(const[x,y,text]of arrows)add('text',{x,y,'text-anchor':'middle',fill:'#d9e1cc','font-size':24},text);
    for(const[x,y,group]of[[245,157,0],[383,322,0],[216,311,1],[412,158,1]]){
      const color=sim.phase==='red'||group!==sim.green?'#d27d6d':sim.phase==='yellow'?'#e5bc63':'#79bc9b';
      add('rect',{x:x-10,y:y-12,width:20,height:25,rx:5,fill:'#344a43'});add('circle',{cx:x,cy:y,r:6,fill:color});
    }
    const positions=(side,i,passing=false)=>{
      const distance=passing?-fraction*205:i*27;
      return side===0?[294,158-distance,0]:side===1?[346,342+distance,180]:side===2?[226-distance,276,-90]:[414+distance,224,90];
    };
    const car=(item,i,passing=false)=>{const[x,y,rotation]=positions(item.side,i,passing),group=svg('g',{transform:`translate(${x} ${y}) rotate(${rotation})`});group.append(svg('rect',{x:-9,y:-12,width:18,height:24,rx:4,fill:item.wait>=35?'#cc785e':item.wait>=20?'#d8a15f':'#a8c3af',stroke:'#425e50','stroke-width':1}),svg('rect',{x:-6,y:-4,width:12,height:7,rx:2,fill:'#e0ebe0'}));node.append(group);};
    sim.queues.forEach((queue,side)=>{queue.slice(0,6).forEach((item,i)=>car(item,i));const coords=[[237,38],[404,472],[62,327],[574,178]][side];add('rect',{x:coords[0]-25,y:coords[1]-15,width:50,height:24,rx:6,fill:'#f8faf4',opacity:.95});add('text',{x:coords[0],y:coords[1]+2,'text-anchor':'middle',fill:'#476351','font-size':12},queue.length+'辆');});
    if(!sim.done)for(const item of sim.departed)car(item,0,true);
    add('rect',{x:270,y:228,width:100,height:44,rx:7,fill:'#f5f7ed',opacity:.94});
    add('text',{x:320,y:246,'text-anchor':'middle',fill:'#426352','font-size':12},sim.done?'本轮结束':sim.phase==='green'?names[sim.green]+'通行':sim.phase==='yellow'?'黄灯过渡':'全红过渡');
    add('text',{x:320,y:262,'text-anchor':'middle',fill:'#798d70','font-size':10},sim.done?'保留剩余排队':sim.phase==='green'?'绿灯 '+sim.age+'秒':sim.transition+'秒');
    node.setAttribute('aria-label',signalText(sim)+'南北排队'+sim.groups()[0]+'辆，东西排队'+sim.groups()[1]+'辆。');
  }
  function metrics(prefix,sim){const m=sim.metrics();$(prefix+'Time').textContent=String(m.time);$(prefix+'Passed').textContent=m.passed+'辆';$(prefix+'Queued').textContent=m.queued+'辆';$(prefix+'Average').textContent=m.average.toFixed(1)+'秒';$(prefix+'Longest').textContent=m.maxWait+'秒';}
  function draw(fraction=0){
    if(mode==='compare'&&duel){drawScene($('tfFixedScene'),duel.fixed,fraction);drawScene($('tfAIScene'),duel.ai,fraction);metrics('tfFixed',duel.fixed);metrics('tfAI',duel.ai);return;}
    drawScene($('tfScene'),display,fraction);metrics('tf',display);$('tfSignal').textContent=signalText(display);
    $('tfLiveFeedback').textContent=mode==='manual'?display.t?display.lastEvent+' 当前南北'+display.groups()[0]+'辆、东西'+display.groups()[1]+'辆。':'先点“开始我的指挥”，再观察两边排队。':training||run?.kind==='slow'?trainer.lastChoice:run?.kind==='before'?'尚未学习的行动表在未知状态下优先保持当前绿灯；安全规则仍会防止另一边永远不放行。':'画面与曲线来自实际模拟，测试时不再更新经验。';
    if(mode==='learn'){$('tfDecision').textContent=$('tfSceneTitle').textContent.startsWith('训练前')?'当前画面是训练前的AI：空白行动表在两种行动得分相同时保持当前绿灯，仍遵守36秒上限。此处只观看，不更新经验。':trainer.lastChoice;$('tfRewardDetail').textContent=display.t?'刚过去1秒有'+display.lastCost+'辆车等待：等待成本+'+display.lastCost+'，奖励'+(display.lastCost?'−'+display.lastCost:'0')+'。本轮累计等待'+display.cost+'车·秒。':'每辆车每等待1秒，成本增加1；奖励＝等待成本的负数。';}
    $('tfManualHint').textContent=run?.kind==='manual'?'画面按4倍模拟速度运行。'+signalText(display):'一次试玩为180秒模拟交通，画面按4倍速度运行。你的操作不会训练AI。';
  }
  function chart(){
    const node=$('tfChart');node.replaceChildren();const history=trainer.history,max=Math.max(10,...history.map(row=>row.average))*1.1;
    for(let i=0;i<4;i++){const value=max*i/3,y=180-value/max*150;node.append(svg('line',{x1:48,y1:y,x2:600,y2:y,stroke:'#e5ecdf'}),svg('text',{x:40,y:y+4,'text-anchor':'end'},value.toFixed(0)+'秒'));}
    if(history.length)node.append(svg('polyline',{points:history.map((row,i)=>(48+i/Math.max(1,history.length-1)*552)+','+(180-row.average/max*150)).join(' '),fill:'none',stroke:'#6b9677','stroke-width':2}));else node.append(svg('text',{x:135,y:105},'训练后，查看每轮真实等待时间。'));
    node.append(svg('text',{x:48,y:208},'第1轮'),svg('text',{x:600,y:208,'text-anchor':'end'},'第'+trainer.episodes+'轮'));
  }
  function progress(){const n=trainer.episodes;$('tfProgressText').textContent='已训练 '+n+' / '+amount+'轮'+(trainer.sim&&!trainer.sim.done?' · 本轮'+trainer.sim.t+'/180秒':'');$('tfProgress').style.width=Math.min(100,n/amount*100)+'%';$('tfProgressBar').setAttribute('aria-valuemax',amount);$('tfProgressBar').setAttribute('aria-valuenow',n);}
  function savedTable(){
    const detailed=mode==='compare';
    $('tfSavedArea').hidden=mode==='manual'||(detailed?!saved.length&&!beforeShown&&!untrainedMetrics:!saved.length);
    const headings=detailed?['方案','已训练','平均已等待','本轮最长等待','已通行','剩余排队','累计等待成本','已到达','操作']:['方案','已训练','操作'];
    $('tfSavedHead').replaceChildren(...headings.map(text=>el('th',text)));
    $('tfSavedNote').textContent=detailed?'尚未在当前条件下完成比较的方案显示“待比较”。完成180秒比较后，才显示该方案和未训练AI的六项测试数据；其他方案仍需分别比较。请用相同车流的结果判断模型效果。':'只在点击“保存方案对照”后出现，最多3个。保存的是独立经验副本，后续训练不会改变它。';
    if(!detailed)$('tfSavedNote').append(el('strong',' 模型好不好，请到03“同场比一比”，用相同车流看结果。'));
    $('tfSaved').replaceChildren();
    const entries=[];if(detailed&&(saved.length||beforeShown||untrainedMetrics))entries.push({id:'untrained',name:'未训练AI',episodes:'—',q:{},reference:true});entries.push(...saved);
    for(const item of entries){
      const row=el('tr');row.append(el('td',item.name),el('td',item.episodes==='—'?'未训练':item.episodes+'轮'));
      if(detailed){const m=comparisonMetrics(item.q);const values=m?[m.average.toFixed(1)+'秒',m.maxWait+'秒',m.passed+'辆',m.queued+'辆',m.totalWait+'车·秒',m.arrived+'辆']:Array(6).fill('待比较');row.append(...values.map(value=>el('td',value)));}
      const cell=el('td');if(item.reference)cell.append(el('span','仅作参考','tf-pill'));else{const view=el('button','用此方案对照','tf-small'),remove=el('button','删除','tf-small');view.type=remove.type='button';view.dataset.tfUse=item.id;remove.dataset.tfDelete=item.id;cell.append(view,remove);}row.append(cell);$('tfSaved').append(row);
    }
  }
  function render(){
    root.dataset.mode=mode;$('tfSingle').hidden=mode==='compare';$('tfCompare').hidden=mode!=='compare';$('tfSingle').setAttribute('aria-labelledby',mode==='learn'?'tfTabLearn':'tfTabManual');
    for(const panel of root.querySelectorAll('[data-tf-panel]'))panel.hidden=panel.dataset.tfPanel!==mode;$('tfLearning').hidden=mode!=='learn';
    $('tfCoachTitle').textContent=mode==='manual'?'先试一试：你能兼顾两个方向吗？':mode==='learn'?'看见等待成本，才知道AI为什么改变决定':'同样的来车，看看谁让车辆等得更少';
    $('tfCoachText').textContent=mode==='manual'?'① 选车流并开始 → ② 观察哪边在等 → ③ 决定保持还是切灯。不要让另一边一直等。':mode==='learn'?'先看训练前的表现，再选择轮数训练。画面展示真实学习过程；完成目标后，测试新车流或保存方案。':'① 选择训练方案 → ② 选择新车流 → ③ 开始比较。两边同时运行；结果出来后比较平均等待、最长等待和剩余排队。';
    progress();chart();syncSources();savedTable();draw();controls();
  }
  function clearDuel(){duel=null;untrainedMetrics=comparisonMetrics({})||null;$('tfResult').hidden=true;$('tfResultRows').replaceChildren();const plan=C.makePlan($('tfCompareScenario').value,701+testIndex*10);for(const prefix of['tfFixed','tfAI']){const sim=new C.Simulation(plan);drawScene($(prefix+'Scene'),sim);metrics(prefix,sim);}$('tfFixedTitle').textContent='固定红绿灯 · 每边'+$('tfFixed').value+'秒';$('tfAITitle').textContent=frozenSource()?.label||'AI红绿灯 · 请先选方案';$('tfPlanLabel').textContent='测试车流 '+(testIndex===0?'A':testIndex+1)+' · 不参与训练';savedTable();}
  function showTraining(){
    display=trainer.sim||new C.Simulation(C.makePlan('balanced',20000));
    $('tfSceneTitle').textContent='学习现场 · '+trainer.episodes+'轮已完成';
  }
  function modeChange(value){if(!active)return;stop();mode=value;if(value==='manual'){display=new C.Simulation(C.makePlan($('tfManualScenario').value,5001));$('tfSceneTitle').textContent='准备出发 · 由你指挥';}else if(value==='learn'){showTraining();}else clearDuel();render();message(value==='manual'?'点击“开始我的指挥”。自己的操作不会训练AI。':value==='learn'?completeTraining()?'已恢复'+amount+'轮训练，无需重训。可以测试或保存。':'选择训练轮数，开始学习；各目标进度分别保留。':'先选方案和新车流，再开始同场比较。');}
  function finishDuel(){
    const a=duel.ai.metrics(),b=duel.fixed.metrics(),diff=b.average-a.average;$('tfResult').hidden=false;
    $('tfResultTitle').textContent=Math.abs(diff)<.05?'这次两边的平均等待接近':diff>0?'这次AI让车辆平均少等'+diff.toFixed(1)+'秒':'这次固定红绿灯让车辆平均少等'+(-diff).toFixed(1)+'秒';
    $('tfResultText').textContent=duel.label+'；'+scenarioName(duel.scenario)+'，共'+a.arrived+'辆来车。测试已结束，AI经验保持不变。';
    $('tfResultRows').replaceChildren();for(const[label,key,unit,digits]of[['平均已等待','average','秒',1],['本轮最长等待','maxWait','秒',0],['已通行','passed','辆',0],['剩余排队','queued','辆',0],['累计等待成本','totalWait','车·秒',0],['已到达','arrived','辆',0]]){const row=el('tr');row.append(el('th',label),el('td',b[key].toFixed(digits)+unit),el('td',a[key].toFixed(digits)+unit));$('tfResultRows').append(row);}
    const results=comparisonResults.get(duel.key)||new Map();results.set(JSON.stringify(duel.q),a);untrainedMetrics=C.evaluate({},duel.scenario,duel.seed,duel.fixedSeconds).ai;results.set('{}',untrainedMetrics);comparisonResults.set(duel.key,results);savedTable();
    message('比较结束。两边收到相同的'+a.arrived+'辆来车；看看平均等待的改善是否也照顾了最长等待。');
  }
  function tickRun(){
    if(run.kind==='manual')display.tick();else if(run.kind==='before')C.policyTick(display,{});else if(run.kind==='slow'){trainer.tick();display=trainer.sim;}else{C.fixedTick(duel.fixed,duel.fixedSeconds);C.policyTick(duel.ai,duel.q);}
    const ended=run.kind==='duel'?duel.ai.done:run.kind==='slow'?trainer.episodes>=run.finishEpisode:display.done;
    if(ended){const kind=run.kind;stopClock();run=null;if(kind==='duel')finishDuel();else if(kind==='slow'){syncSources();message('这一轮真实学习结束，当前已完成'+trainer.episodes+'/'+amount+'轮。'+(completeTraining()?'目标已完成，可以测试或保存。':'可以继续慢看，或快速训练到所选目标。'));}else message((kind==='manual'?'我的指挥':'训练前的AI')+'结束：通行'+display.passed+'辆，平均已等待'+display.metrics().average.toFixed(1)+'秒；仍有'+display.metrics().queued+'辆排队。');render();return false;}return true;
  }
  function animate(time){
    frame=0;if(!active||!run||run.paused)return;if(last===null)last=time;
    const speed=run.kind==='manual'?4:8;acc+=Math.min(100,time-last)*speed/1000;last=time;
    while(acc>=1&&run){acc--;if(!tickRun())break;}draw(Math.min(1,acc));progress();controls();if(run&&!run.paused)frame=requestAnimationFrame(animate);
  }
  function schedule(){last=null;frame=requestAnimationFrame(animate);controls();}
  function fastFrame(){
    frame=0;if(!active||!training)return;
    for(let i=0;i<600&&trainer.episodes<amount;i++)trainer.tick();display=trainer.sim;
    $('tfSceneTitle').textContent='真实训练 · '+scenarioName(display.plan.scenario);progress();draw();chart();controls();
    if(completeTraining()){training=false;pausedTraining=false;syncSources();controls();message('已完成'+amount+'轮真实训练。点击“测试当前方案”进入同场比较；想保留时再点击“保存方案对照”。');}else frame=requestAnimationFrame(fastFrame);
  }
  function train(){if(!active||mode!=='learn'||training||run&&!run.paused||completeTraining())return;stop();training=true;pausedTraining=false;message('正在训练：每轮模拟180秒，三种车流轮流出现，进度只统计完整轮次。');controls();frame=requestAnimationFrame(fastFrame);}
  function startComparison(){
    const model=frozenSource();if(!active||mode!=='compare'||training||run&&!run.paused||!model)return;stop();clearDuel();
    const scenario=$('tfCompareScenario').value,seed=701+testIndex*10,plan=C.makePlan(scenario,seed);duel={ai:new C.Simulation(plan),fixed:new C.Simulation(plan),q:model.q,label:model.label,sourceId:source,scenario,seed,key:comparisonKey(),fixedSeconds:Number($('tfFixed').value)};
    $('tfAITitle').textContent=model.label;run={kind:'duel',paused:false};draw();message('正在比较'+model.label+'与固定灯。8倍模拟速度；两边收到完全相同的来车，AI经验冻结。');schedule();
  }
  function pause(){if(training){stopClock();training=false;pausedTraining=true;message('训练已暂停，当前经验和本轮进度均已保留。');render();return;}if(pausedTraining){train();return;}if(!run)return;if(run.paused){run.paused=false;schedule();message('继续运行。');}else{stopClock();run.paused=true;message('已暂停，点击继续运行。');controls();}}
  function suspend(){if(training||run&&!run.paused)pause();}
  root.querySelectorAll('[data-tf-mode]').forEach(n=>n.addEventListener('click',()=>modeChange(n.dataset.tfMode)));
  root.querySelector('.tf-tabs').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const tabs=[...root.querySelectorAll('[data-tf-mode]')],i=tabs.indexOf(event.target);if(i<0)return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?2:(i+(event.key==='ArrowLeft'?2:1))%3;tabs[next].click();tabs[next].focus();});
  $('tfManualStart').addEventListener('click',()=>{if(!active||mode!=='manual'||training||run&&!run.paused)return;stop();display=new C.Simulation(C.makePlan($('tfManualScenario').value,5001+manualIndex++));$('tfSceneTitle').textContent='由你指挥 · '+scenarioName(display.plan.scenario);run={kind:'manual',paused:false};message('指挥开始，4倍模拟速度。南北先亮绿灯，满8秒后可申请切换。');draw();schedule();});
  for(const[id,dir]of[['tfNorth',0],['tfEast',1]])$(id).addEventListener('click',()=>{if(!active||run?.kind!=='manual'||run.paused)return;const error=display.request(dir);message(error||'已申请'+names[dir]+'通行：先黄灯2秒，再全红1秒。');draw();controls();});
  $('tfManualScenario').addEventListener('change',()=>{if(!active||run&&!run.paused)return;stop();display=new C.Simulation(C.makePlan($('tfManualScenario').value,5001));$('tfSceneTitle').textContent='准备出发 · '+scenarioName(display.plan.scenario);draw();controls();message('车流已更换，请重新开始指挥。');});
  $('tfBefore').addEventListener('click',()=>{if(!active||mode!=='learn'||training||run&&!run.paused)return;stop();beforeShown=true;display=new C.Simulation(C.makePlan('balanced',701));$('tfSceneTitle').textContent='训练前的AI · 空白行动值表';run={kind:'before',paused:false};syncSources();savedTable();draw();message('观察训练前的AI，8倍模拟速度。它没有学习经验，只有相同的固定安全规则；03会列出未训练AI参考行。');schedule();});
  $('tfTrain').addEventListener('click',train);$('tfPause').addEventListener('click',pause);$('tfComparePause').addEventListener('click',pause);
  $('tfSlow').addEventListener('click',()=>{if(!active||mode!=='learn'||training||run&&!run.paused||completeTraining())return;stop();run={kind:'slow',paused:false,finishEpisode:trainer.episodes+1};$('tfSceneTitle').textContent='慢看第'+(trainer.episodes+1)+'轮真实学习';message('8倍速度观看一轮真实学习。动作和奖励会更新经验；完成后计入所选训练目标。');schedule();});
  $('tfAmount').addEventListener('change',()=>{if(!active||training||run&&!run.paused)return;stop();sessions.set(amount,trainer);amount=target();trainer=sessions.get(amount)||new C.Trainer();sessions.set(amount,trainer);showTraining();source=completeTraining()?'current':'';clearDuel();render();message(completeTraining()?'已恢复'+amount+'轮训练，无需重训，可以测试或保存。':'已切换到'+amount+'轮目标，目前完成'+trainer.episodes+'轮；其他目标的完整进度保留。');});
  $('tfReset').addEventListener('click',()=>{if(!active||training||run&&!run.paused)return;stop();trainer=new C.Trainer();sessions.set(amount,trainer);source='';showTraining();clearDuel();render();message('已清空当前'+amount+'轮目标的经验；其他目标进度和主动保存的方案保留。');});
  $('tfTest').addEventListener('click',()=>{if(!active||mode!=='learn'||training||run&&!run.paused||!completeTraining())return;source='current';modeChange('compare');startComparison();});
  $('tfSave').addEventListener('click',()=>{if(!active||mode!=='learn'||training||run&&!run.paused||!completeTraining())return;const digest=JSON.stringify(trainer.q);if(saved.some(row=>JSON.stringify(row.q)===digest)){message('这个方案已保存，无需重复保存。');return;}if(saved.length>=3){message('最多保存3个方案；请先删除一个再保存。');return;}saved.push({id:++serial,name:'方案'+serial,episodes:trainer.episodes,q:C.copyQ(trainer.q)});syncSources();savedTable();controls();message('已保存方案'+serial+'（'+trainer.episodes+'轮）的独立经验副本。模型好不好，请到03“同场比一比”，用相同车流看结果。');});
  $('tfSaved').addEventListener('click',event=>{if(!active||training||run&&!run.paused)return;const button=event.target.closest('button');if(!button)return;if(button.dataset.tfDelete){const i=saved.findIndex(row=>String(row.id)===button.dataset.tfDelete);if(i<0)return;stop();saved.splice(i,1);syncSources();clearDuel();savedTable();controls();message('方案已删除，当前训练经验保留。');}else if(button.dataset.tfUse){source=button.dataset.tfUse;modeChange('compare');message('已选中'+frozenSource().label+'，点击“开始同场比较”。');}});
  $('tfCompareStart').addEventListener('click',startComparison);
  for(const id of['tfSource','tfCompareScenario','tfFixed'])$(id).addEventListener('change',()=>{if(!active||training||run&&!run.paused)return;stop();if(id==='tfSource')source=$('tfSource').value;clearDuel();controls();message('对照条件已改变，旧结果已清除。请重新开始比较。');});
  $('tfNewPlan').addEventListener('click',()=>{if(!active||training||run&&!run.paused)return;stop();testIndex++;clearDuel();controls();message('已换一份未参与训练的来车时间表。两边仍使用完全相同的车流，请开始比较。');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)suspend();});window.addEventListener('blur',()=>{if(active)suspend();});window.addEventListener('pagehide',suspend);
  window.TrafficExperience={activate(){active=true;render();},deactivate(){suspend();active=false;controls();}};
  clearDuel();render();
})();


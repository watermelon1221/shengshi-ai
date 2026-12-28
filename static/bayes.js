'use strict';
(()=>{
  const $=id=>document.getElementById(id),root=$('bayesWorkspace'),B=window.BayesCore;
  if(!root||!B)return;
  const names=B.labelName,pct=v=>(v*100).toFixed(1)+'%',num=v=>Number(v.toPrecision(6)).toString();
  const feature=id=>B.FEATURES.find(f=>f.id===id).name;
  const examples=['免费体验新课程，活动详情 https://activity.example/try 。','明天下午有免费科普讲座，欢迎同学参加。','运动会安排见 https://school.example/sport 。','明天请带好美术课的画笔。'];
  const guides=[['还没看内容，先看样本比例','① 调整样本数量 → ② 猜哪类更多 → ③ 点击查看初步判断。'],['每条线索，都让判断更新一次','① 先猜 → ② 打开“免费” → ③ 打开“链接” → ④ 点击数字查来源。'],['给没见过的情况留一点机会','① 不平滑时计算 → ② 改成 α=1 再计算 → ③ 比较通知得分。'],['从样本中统计，再判断新消息','① 编辑消息 → ② 选特征并训练 → ③ 先猜再测试 → ④ 做重复证据实验。']];
  const lessons=[['先验：还没看内容，先参考已有样本','先验概率 = 样本箱中某类的数量 ÷ 样本总数。它只是当前样本给出的起点，不代表校园里所有消息的真实比例；两类一样多时，没有理由只凭数量偏向其中一类。'],['后验：看到线索后，更新原来的判断','先验乘上各条线索在该类别下出现或未出现的概率，再将两类得分换成总和为100%的比例。条件概率的方向不能颠倒：“广告里有免费”的比例，不等于“有免费就是广告”的概率。模型不理解全文，真实通知也可能被误判。'],['平滑：样本中没见过，不等于绝对不可能','对每个特征的“出现 / 未出现”分别加 α 个计数，所以分母要加 2α。平滑避免零概率，但不能补齐所有知识，也不保证立即改判正确。此处先验仍由原始类别数量统计。'],['朴素：在类别已知时，假设各条特征彼此独立','这个假设让概率可以直接连乘，统计快、模型小；现实线索常有关联，重复证据可能让模型过于自信。这里训练的是“出现 / 未出现”的伯努利朴素贝叶斯，训练靠数样本，不需要学习率和训练轮次。预测概率不等于真实正确率。']];
  let active=false,tab=0,initialized=false,priorShown=false,seen=0,smoothShown=false,customShown=false;
  let model=null,dirty=true,training=null,timer=null,running=false,trail=[],smoothHistory=[],evidence=null,editor=0;
  const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
  function init(){restoreEditors();initialized=true;}
  function restoreEditors(){const rows=B.dataset();for(const[k,id]of [[0,'nbNoticeEditor'],[1,'nbAdsEditor']])$(id).value=rows.filter(r=>r.label===k).map(r=>r.text).join('\n');}
  function current(){return tab===0?B.fit(B.bag(Number($('nbNoticeCount').value),Number($('nbAdCount').value)),['free'],0):tab===1?B.fit(B.dataset(),['free','link'],0):tab===2?B.fit(B.zeroDataset(),['free'],Number($('nbAlpha2').value)):model;}
  function message(){return tab===0?'内容暂时盖住':tab===1?examples[Number($('nbExample').value)]:tab===2?'明天下午有免费科普讲座。':$('nbNewMessage').value;}
  function stop(){if(timer!==null)clearTimeout(timer);timer=null;running=false;}
  function schedule(){timer=setTimeout(()=>{timer=null;if(active&&running)trainStep();},Number($('nbCountSpeed').value));}
  function buttonText(){return training?(running?'正在统计样本…':'继续本次统计'):'统计样本，训练模型';}
  function controls(){
    root.querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=!active);
    if(!active)return;
    $('nbPrior').disabled=$('nbGuess0').value==='';
    $('nbNextClue').disabled=$('nbGuess1').value===''||seen===2;
    $('nbNextClue').textContent=seen===0?'打开第1条线索':seen===1?'打开第2条线索':'两条线索已打开';
    $('nbSmoothPredict').disabled=$('nbGuess2').value==='';
    $('nbTrain').textContent=buttonText();$('nbTrain').disabled=running;
    $('nbPauseTrain').disabled=!running;
    $('nbCancelTrain').disabled=!training;
    for(const id of ['nbNoticeEditor','nbAdsEditor','nbRestoreData','nbAlpha3'])$(id).disabled=!!training;
    root.querySelectorAll('[data-nb-feature]').forEach(e=>e.disabled=!!training);
    $('nbCustomPredict').disabled=!!training||!model||dirty||$('nbGuess3').value===''||!$('nbNewMessage').value.trim();
  }
  function samples(box,rows){
    box.replaceChildren();for(const r of rows){const line=el('div','nb-sample');line.dataset.label=String(r.label);line.append(el('b','',names(r.label)),el('span','',r.text));box.append(line);}
    if(!rows.length)box.append(el('p','lr-note','当前样本中没有符合条件的消息。平滑补的是计数，不会凭空生成真实消息。'));
  }
  function summary(m){
    $('nbBagSummary').replaceChildren();if(!m)return;
    for(const c of m.classes){const d=el('div','',names(c.label));d.append(el('strong','',c.n+'条'));$('nbBagSummary').append(d);}
  }
  function countTable(m){
    const box=$('nbCounts');box.replaceChildren();if(!m)return;
    $('nbTableCaption').textContent=`原始样本计数 · ${m.rows.length}条 · 当前 α=${m.alpha}，点击比例查来源`;
    for(const[id,i]of m.ids.map((id,i)=>[id,i])){
      const row=el('tr');row.append(el('th','',feature(id)));
      for(const c of m.classes){const td=el('td'),b=el('button','nb-count-button',`${c.counts[i]}/${c.n}`);b.type='button';b.dataset.nbEvidence=JSON.stringify({label:c.label,id,present:true});b.title=`查看${names(c.label)}中出现“${feature(id)}”的${c.counts[i]}条消息`;td.append(b);row.append(td);}box.append(row);
    }
  }
  function clues(m){
    const box=$('nbClues');box.replaceChildren();if(!m||tab===0||tab===3)return;
    const obs=B.observations(message(),m.ids),open=tab===1?seen:(smoothShown?1:0);
    for(const[id,i]of m.ids.map((id,i)=>[id,i])){const card=el('div','nb-clue');card.dataset.open=String(i<open);card.append(el('strong','',`线索${i+1} · ${feature(id)}`),el('span','',i<open?(obs[i]?'出现了':'没有出现'):'等待打开'));box.append(card);}
  }
  function showEvidence(m){
    const box=$('nbEvidence');box.hidden=!m||!evidence;if(box.hidden)return;
    if(evidence.id===null){const c=m.classes[evidence.label];$('nbEvidenceTitle').textContent=`先验 ${c.n}/${m.rows.length}：样本箱中${c.n}条${names(c.label)}，共${m.rows.length}条消息。`;samples($('nbEvidenceSamples'),m.rows.filter(r=>r.label===c.label));return;}
    if(!m.ids.includes(evidence.id)){evidence=null;box.hidden=true;return;}
    const rows=B.evidence(m,evidence.label,evidence.id,evidence.present),c=m.classes[evidence.label];
    $('nbEvidenceTitle').textContent=`${names(c.label)}中${evidence.present?'出现':'未出现'}“${feature(evidence.id)}”：${rows.length}/${c.n}。${m.alpha?`平滑后 (${rows.length}+${m.alpha})/(${c.n}+2×${m.alpha}) = ${num((rows.length+m.alpha)/(c.n+2*m.alpha))}。`:''}下面是原始匹配消息。`;
    samples($('nbEvidenceSamples'),rows);
  }
  function showCounting(){
    const box=$('nbCounting');box.hidden=tab!==3||!training;if(box.hidden)return;
    const j=training,r=j.at?j.rows[j.at-1]:null;
    $('nbCountingMessage').textContent=r?r.text:'准备从第一条消息开始统计…';
    $('nbCountingClass').textContent=r?`样本已由人标为${names(r.label)} → 放进${names(r.label)}箱。已处理${j.at}/${j.rows.length}条。`:'训练需要已标好类别的消息。';
    const cards=$('nbCountingFeatures');cards.replaceChildren();const obs=r?B.observations(r.text,j.ids):[];
    for(const[id,i]of j.ids.map((id,i)=>[id,i])){const c=el('div','nb-clue');c.dataset.open=String(!!r);c.append(el('strong','',feature(id)),el('span','',r?(obs[i]?'出现 → 出现计数加1':'未出现 → 未出现计数加1'):'等待统计'));cards.append(c);}
    const rows=$('nbCountingRows');rows.replaceChildren();for(const[id,i]of j.ids.map((id,i)=>[id,i])){const tr=el('tr');tr.append(el('th','',feature(id)));for(const label of [0,1])tr.append(el('td','',`${j.features[label][i]} / ${j.counts[label]-j.features[label][i]}`));rows.append(tr);}
  }
  function factor(value,label,info,zero=false){const b=el('button','nb-factor');b.append(el('span','',info.id===null?'先验':`${info.present?'有':'无'}${feature(info.id)}`),el('b','',value));b.type='button';b.title=label;b.setAttribute('aria-label',label);b.dataset.nbEvidence=JSON.stringify(info);b.dataset.zero=String(zero);return b;}
  function recipes(m,r){
    const box=$('nbRecipes');box.replaceChildren();for(const c of r.classes){
      const card=el('div','nb-recipe');card.append(el('h4','',names(c.label)+'得分'));
      const row=el('div','nb-factor-row');row.append(factor(num(c.prior),'先验：点击查看该类全部样本',{label:c.label,id:null}));
      for(const f of c.factors){row.append(el('span','','×'),factor(num(f.p),`${f.present?'出现':'未出现'}“${feature(f.id)}”：(${f.matches}+${m.alpha})/(${f.n}+2×${m.alpha})，点击查看来源`,{label:c.label,id:f.id,present:f.present},f.p===0));}
      card.append(row,el('div','nb-score',`= ${num(c.score)}${c.factors.length?'':' · 还没加入线索'}`));box.append(card);
    }
  }
  function history(){
    const box=$('nbTrail');box.replaceChildren();
    if(tab===1)for(const s of trail){const line=el('div');line.append(el('strong','',s.title),el('span','',s.text));box.append(line);}
    const smooth=$('nbSmoothHistory');smooth.replaceChildren();for(const s of smoothHistory){const d=el('div');d.append(el('strong','',`α=${s.alpha} · 通知得分 ${num(s.score)}`),el('span','',`校园通知 ${pct(s.p)}；${s.score===0?'一项为0，整个乘积变成0。':'通知不再被判为绝对不可能，但仍可能被误判。'}`));smooth.append(d);}
  }
  function renderResult(m){
    const reveal=tab===0?priorShown:tab===1?seen>0:tab===2?smoothShown:customShown&&m&&!dirty;
    $('nbResults').hidden=!reveal;
    $('nbResultTitle').textContent=reveal?(tab===0?'初步判断 · 先验概率':tab===1?`加入${seen}条线索后的判断`:'看到线索后的判断 · 后验概率'):'先猜，暂不公布判断';
    $('nbResultPrompt').textContent=tab===3&&(!m||dirty)?'先训练模型，再输入新消息测试。修改样本或参数后，需要重新训练。':reveal?'点击计算中的任意数字，查看它来自哪些训练消息。':'完成左边的操作，再来观察概率怎样变化。';
    if(!reveal)return;
    const r=B.predict(m,message(),tab===0?0:tab===1?seen:m.ids.length);recipes(m,r);
    for(const[c,id]of [[0,'nbNotice'],[1,'nbAd']]){$(id+'Probability').textContent=r.probabilities?pct(r.probabilities[c]):'无法计算';$(id+'Bar').style.width=(r.probabilities?r.probabilities[c]*100:0)+'%';}
    const guess=$('nbGuess'+tab).value,answer=r.tie?'tie':String(r.label);
    $('nbVerdict').textContent=r.impossible?'两类得分都为0，无法换成概率，也不能强行选一类。请开启平滑，或增加合适的训练样本。':r.tie?'两类一样可能。仅凭当前信息，模型无法偏向任何一类。':`模型更倾向${names(r.label)}。${guess===answer?'与你的猜测一致。':'与你的猜测不同，看看哪条线索改变了判断。'}${tab===2?'这条消息实际是校园通知：模型没有读懂“讲座”，因此可能判断错误。':''}`;
    $('nbNormalize').textContent=r.impossible?'两个得分相加仍为0，因此无法换算概率；开启平滑后再试一次。':`将得分变成比例：通知 ${num(r.classes[0].score)} ÷ (${num(r.classes[0].score)} + ${num(r.classes[1].score)}) = ${pct(r.probabilities[0])}；广告同理。${tab===0?'目前只用了样本比例。':'得分本身不要求相加等于1。'}这些是模型估计，并非正确率。`;
  }
  function render(){
    if(!initialized)return;const m=current();root.dataset.stage=String(tab);
    for(let i=0;i<4;i++){$('nbPanel'+i).hidden=i!==tab;$('nbTab'+i).setAttribute('aria-selected',String(i===tab));$('nbTab'+i).tabIndex=i===tab?0:-1;}
    $('nbGuideNumber').textContent=String(tab+1).padStart(2,'0');$('nbGuideTitle').textContent=guides[tab][0];$('nbGuideAction').textContent=guides[tab][1];
    $('nbProgress').textContent=tab===0?'先有起点，再看线索':tab===1?`已打开${seen}/2条线索`:tab===2?`平滑 α=${$('nbAlpha2').value}`:training?`已统计${training.at}/${training.rows.length}条`:dirty?'等待训练':'模型已就绪';
    $('nbTakeawayTitle').textContent=lessons[tab][0];$('nbTakeaway').textContent=lessons[tab][1];
    $('nbNoticeCountValue').textContent=$('nbNoticeCount').value+'条';$('nbAdCountValue').textContent=$('nbAdCount').value+'条';
    $('nbMiddleTitle').textContent=tab===0?'盖住内容，只看样本比例':tab===1?'打开线索，回到样本查概率':tab===2?'没出现过“免费”的通知样本':'训练素材与统计结果';
    $('nbMessage').dataset.covered=String(tab===0);$('nbMessage').textContent=tab===0?'✉ 这条消息的内容暂时盖住':message();
    $('nbMessage').hidden=tab===3;$('nbBagWrap').hidden=tab!==0;$('nbClues').hidden=tab===0||tab===3;$('nbEditor').hidden=tab!==3||!!training;$('nbBagSummary').hidden=tab===3&&(!m||dirty);
    $('nbTableWrap').hidden=tab===0||!m||tab===3&&dirty;
    $('nbNoticeLabel').hidden=editor!==0;$('nbAdsLabel').hidden=editor!==1;$('nbEditNotice').setAttribute('aria-pressed',String(editor===0));$('nbEditAds').setAttribute('aria-pressed',String(editor===1));
    $('nbDuplicate').hidden=tab!==3;
    summary(m);clues(m);countTable(m);if(tab===0)samples($('nbSamples'),m.rows);showEvidence(m);showCounting();renderResult(m);history();controls();
  }
  function go(n){if(!active)return;stop();if(training)$('nbTrainStatus').textContent=`统计已暂停，保留${training.at}/${training.rows.length}条进度。返回后点击“继续本次统计”。`;tab=n;evidence=null;render();}
  root.querySelectorAll('[data-nb-tab]').forEach(b=>{b.addEventListener('click',()=>go(Number(b.dataset.nbTab)));b.addEventListener('keydown',e=>{if(!active||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?3:(tab+(e.key==='ArrowLeft'?3:1))%4;go(n);$('nbTab'+n).focus();});});
  function resetGuess(id){$(id).value='';evidence=null;}
  for(const id of ['nbNoticeCount','nbAdCount'])$(id).addEventListener('input',()=>{if(!active)return;priorShown=false;resetGuess('nbGuess0');$('nbFeedback0').textContent='样本比例变了。再猜一次，看看初步判断会怎样变化。';render();});
  $('nbPrior').addEventListener('click',()=>{if(!active||$('nbGuess0').value==='')return;priorShown=true;$('nbFeedback0').textContent='右边只参考两类数量，没有偷看消息内容。试试把其中一类减少，再猜一次。';render();});
  function resetClues(){seen=0;trail=[];resetGuess('nbGuess1');$('nbFeedback1').textContent='先猜，再依次打开两条线索。新消息未加入训练样本。';render();}
  $('nbExample').addEventListener('change',()=>{if(active)resetClues();});$('nbResetClues').addEventListener('click',()=>{if(active)resetClues();});
  $('nbNextClue').addEventListener('click',()=>{
    if(!active||$('nbGuess1').value===''||seen===2)return;const m=current();
    if(seen===0){const r=B.predict(m,message(),0);trail=[{title:'还没打开线索',text:`通知 ${pct(r.probabilities[0])} · 广告 ${pct(r.probabilities[1])}`}];}
    seen++;const r=B.predict(m,message(),seen),id=m.ids[seen-1];trail.push({title:`加入线索${seen}：${r.observed[seen-1]?'出现':'未出现'}“${feature(id)}”`,text:`通知 ${pct(r.probabilities[0])} · 广告 ${pct(r.probabilities[1])}`});
    $('nbFeedback1').textContent=seen===1?'已打开“免费”。先看概率怎样改变，再打开第2条线索。':'两条线索都已加入。注意“没有出现”也会参与乘法；点击右边数字可以回查原始消息。';render();
    $('nbClues').children[seen-1]?.classList.add('nb-flash');
  });
  $('nbAlpha2').addEventListener('change',()=>{if(!active)return;smoothShown=false;evidence=null;$('nbFeedback2').textContent='平滑参数已改变。点击计算，将新结果加入对照。';render();});
  $('nbSmoothPredict').addEventListener('click',()=>{if(!active||$('nbGuess2').value==='')return;smoothShown=true;const m=current(),r=B.predict(m,message());if(!smoothHistory.some(s=>s.alpha===m.alpha))smoothHistory.push({alpha:m.alpha,score:r.classes[0].score,p:r.probabilities[0]});$('nbFeedback2').textContent=m.alpha===0?'通知中“免费”的计数是0，0/10让通知总得分直接变成0。试着开启平滑。':`通知中“免费”的概率变成 (0+${m.alpha})/(10+2×${m.alpha})。得分不再为0，但模型仍可能误判：平滑不是保证答对。`;render();});
  for(let i=0;i<4;i++)$('nbGuess'+i).addEventListener('change',()=>{if(!active)return;if(i===0)priorShown=false;else if(i===1){seen=0;trail=[];}else if(i===2)smoothShown=false;else customShown=false;evidence=null;render();});
  root.addEventListener('click',e=>{if(!active)return;const b=e.target.closest('[data-nb-evidence]');if(!b)return;evidence=JSON.parse(b.dataset.nbEvidence);showEvidence(current());});
  function markDirty(){
    if(!active||training)return;dirty=true;customShown=false;evidence=null;resetGuess('nbGuess3');
    $('nbTrainBar').style.width='0%';$('nbTrainStatus').textContent='样本或参数已改变。重新训练后，才能用新的模型判断。';render();
  }
  for(const id of ['nbNoticeEditor','nbAdsEditor'])$(id).addEventListener('input',markDirty);
  $('nbAlpha3').addEventListener('change',markDirty);root.querySelectorAll('[data-nb-feature]').forEach(e=>e.addEventListener('change',markDirty));
  $('nbEditNotice').addEventListener('click',()=>{if(active){editor=0;render();}});$('nbEditAds').addEventListener('click',()=>{if(active){editor=1;render();}});
  $('nbRestoreData').addEventListener('click',()=>{if(!active||training)return;restoreEditors();markDirty();});
  function trainStep(){
    if(!training||!active||!running)return;const j=training,r=j.rows[j.at];
    const obs=B.observations(r.text,j.ids);j.counts[r.label]++;obs.forEach((v,i)=>{if(v)j.features[r.label][i]++;});j.at++;
    $('nbTrainBar').style.width=(100*j.at/j.rows.length)+'%';
    $('nbTrainStatus').textContent=`已统计 ${j.at}/${j.rows.length} 条：通知${j.counts[0]}条、广告${j.counts[1]}条。${j.ids.map((id,i)=>`${feature(id)}：通知${j.features[0][i]} / 广告${j.features[1][i]}`).join('；')}。`;
    if(j.at===j.rows.length){
      model=B.fit(j.rows,j.ids,j.alpha);training=null;running=false;dirty=false;customShown=false;
      $('nbTrainStatus').textContent=`训练完成：${model.rows.length}条消息、${model.ids.length}个特征、α=${model.alpha}。概率表已生成。现在输入一条新消息，先猜再测试。这里通过计数学习，不需要训练轮次。`;render();return;
    }$('nbProgress').textContent=`已统计${j.at}/${j.rows.length}条`;showCounting();schedule();
  }
  $('nbTrain').addEventListener('click',()=>{
    if(!active||running)return;
    if(!training){try{
      const rows=B.parseLines($('nbNoticeEditor').value,$('nbAdsEditor').value),ids=[...root.querySelectorAll('[data-nb-feature]:checked')].map(e=>e.dataset.nbFeature),alpha=Number($('nbAlpha3').value);
      if(ids.length<2||ids.length>4)throw Error('请选择2～4条不同特征。');B.fit(rows,ids,alpha);
      training={rows,ids,alpha,at:0,counts:[0,0],features:[ids.map(()=>0),ids.map(()=>0)]};dirty=true;customShown=false;evidence=null;resetGuess('nbGuess3');$('nbTrainBar').style.width='0%';
    }catch(e){$('nbTrainStatus').textContent=e.message;return;}}
    running=true;$('nbTrainStatus').textContent=`准备统计${training.rows.length}条消息，逐条记录每个特征的“出现 / 未出现”。`;render();schedule();
  });
  $('nbCancelTrain').addEventListener('click',()=>{if(!active||!training)return;stop();training=null;dirty=true;customShown=false;$('nbTrainBar').style.width='0%';$('nbTrainStatus').textContent='本次统计已放弃。编辑样本后可以重新训练。';render();});
  $('nbPauseTrain').addEventListener('click',()=>{if(!active||!training||!running)return;stop();$('nbTrainStatus').textContent=`统计已暂停在${training.at}/${training.rows.length}条，可对照中间的计数；点击“继续本次统计”再往下看。`;render();});
  $('nbNewMessage').addEventListener('input',()=>{if(!active)return;customShown=false;resetGuess('nbGuess3');render();});
  $('nbCustomPredict').addEventListener('click',()=>{
    if(!active||training||!model||dirty||$('nbGuess3').value==='')return;
    try{B.observations(message(),model.ids);}catch(e){$('nbFeedback3').textContent=e.message;return;}
    customShown=true;$('nbFeedback3').textContent='结果只依据这次训练得到的概率表。点击每个概率可查看来源；不在所选特征里的词，不会参与判断。新消息的真实类别需要由人确认。';render();
  });
  $('nbDuplicateCompare').addEventListener('click',()=>{
    if(!active)return;const a=B.predict(B.fit(B.dataset(),['free'],0),'免费体验'),b=B.predict(B.fit(B.dataset(),['free','free_copy'],0),'免费体验');
    const box=$('nbDuplicateValues');box.replaceChildren();for(const[title,p]of [['只记录一次',a.probabilities[1]],['同一特征记录两次',b.probabilities[1]]]){const d=el('div','',title);d.append(el('strong','',pct(p)),el('span','','广告概率'));box.append(d);}
    $('nbDuplicateFeedback').textContent='同一证据算一次：广告得分0.5×0.8；算两次：0.5×0.8×0.8。通知同理用0.2。模型从80.0%变成94.1%，却没有得到任何新信息。这里故意复制“免费”特征，明确展示独立性假设失效；这不是模型更准确的证明。';controls();
  });
  window.BayesExperience={activate(){active=true;if(!initialized)init();render();},deactivate(){active=false;stop();if(training)$('nbTrainStatus').textContent=`统计已暂停，保留${training.at}/${training.rows.length}条进度。返回后点击“继续本次统计”。`;controls();}};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)window.BayesExperience.deactivate();
    else if(!root.hidden&&!$('experiencePage').hidden&&!$('helpDialog').open)window.BayesExperience.activate();
  });
})();

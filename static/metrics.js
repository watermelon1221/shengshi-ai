'use strict';
(()=>{
  const $=id=>document.getElementById(id),root=$('metricsWorkspace'),C=window.MetricsCore;if(!root||!C)return;
  const pct=v=>v===null?'未定义':(100*v).toFixed(1)+'%',num=v=>Number(v.toFixed(3)).toString();
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const svg=(tag,attrs,text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;};
  const guides=[['先看真实类别，再看模型预测','① 看一条消息 → ② 选择它属于哪种结果 → ③ 放进格子，直到分完。'],['用不同分母，回答不同问题','① 选一个指标 → ② 点亮计算范围 → ③ 点格子查看具体消息。'],['同一模型，换门槛会发生什么？','① 保存0.50 → ② 拖动门槛观察换格 → ③ 再保存两种门槛作对照。'],['95%的准确率，可能漏掉所有广告','① 先判断 → ② 打开完整成绩单 → ③ 对照两种错误，再谈用途。']];
  const lessons=[['混淆矩阵：真实类别与预测类别的交叉表','每条消息只进一个格子。行固定看真实类别，列固定看模型预测；对角线是正确判断，另外两个格子是不同方向的错误。矩阵由真实标签与模型输出共同得到，无法单靠模型得分判断是否分对。'],['分母不同，问题就不同','准确率看全部样本；精确率问“被拦的有多准”，看预测广告这一列；召回率问“真正的广告拦全没有”，看真实广告这一行。F1是精确率和召回率的调和平均，一项很低会拖低F1，不能当作两者的普通平均。'],['门槛带来取舍，不会改变真实类别','降低门槛会让拦截范围扩大，召回率不会下降，但可能误拦更多通知；精确率不保证每一步都单调变化。提高门槛则可能漏掉更多广告。门槛选择要结合用途，再用独立的新数据检验效果；这里比较固定课堂样本，不代表真实泛化表现。'],['类别不平衡时，只看准确率容易误解','95条通知与5条广告，全部放行也能有95%准确率，却一个广告都拦不住。比较完整矩阵、精确率和召回率，才能看清模型做了什么。F1也不是万能分数，它不考虑正确放行数量，也不能替你决定漏判和误判的代价。']];
  let active=false,initialized=false,tab=0,rows=null,sorted=0,explained=false,metric='accuracy',selected=null,lastCell=null,records=[],challenge=false,probe=null,multi=false;
  const multiMatrix=[[8,1,1],[2,7,1],[1,0,9]],animals=['猫','狗','兔'];
  function init(){rows=C.dataset();initialized=true;drawMulti();}
  function result(){return tab===0?C.evaluate(rows.slice(0,sorted),.5):tab===1?C.evaluate(rows,.5):tab===2?C.evaluate(rows,Number($('cmThreshold').value)):C.evaluate(C.imbalanced($('cmChallengeView').value),.5);}
  function revealed(){return tab===0?sorted===rows.length:tab===1?explained:tab===2?true:challenge;}
  function focusMetric(){return tab===2?$('cmFocusMetric').value:metric;}
  function controls(){
    root.querySelectorAll('button,input,select').forEach(e=>e.disabled=!active);
    $('cmAdvanced').querySelectorAll('button,select').forEach(e=>e.disabled=!active||tab!==1);
    root.querySelectorAll('[data-cm-probe]').forEach(e=>{e.setAttribute('tabindex',active?'0':'-1');e.setAttribute('aria-disabled',String(!active));});
    if(!active)return;
    $('cmPlaceButton').disabled=sorted===rows.length||$('cmPlace').value==='';$('cmPlace').disabled=sorted===rows.length;
    $('cmRevealChallenge').disabled=$('cmChallengeGuess').value==='';
    $('cmStats').querySelectorAll('button').forEach(e=>e.disabled=!revealed());
    root.querySelectorAll('[data-cm-cell]').forEach(e=>e.disabled=tab===3&&!challenge);
    $('cmClearComparison').disabled=records.length===0;
  }
  function showCurrent(){
    const r=rows[sorted];$('cmMessageArea').hidden=tab!==0;
    $('cmMessage').replaceChildren();
    if(r){$('cmMessage').append(el('b','',`${r.id} · 第${sorted+1}/${rows.length}条`),el('span','',r.text));$('cmActual').textContent=r.label?'广告推广':'校园通知';$('cmPredicted').textContent=r.score>=.5?'预测广告 → 拦截':'预测通知 → 放行';}
    else{$('cmMessage').textContent='12条消息已分拣完成，四个格子合起来正好12条。';$('cmActual').textContent='真实标签已核对';$('cmPredicted').textContent='现在给这份结果打分';}
  }
  function drawMatrix(r){
    const show=tab!==3||challenge,formula=revealed()?C.formula(r,focusMetric()):null;
    for(const key of C.CELLS){const suffix=key.toUpperCase(),b=$('cmCell'+suffix);$('cmCount'+suffix).textContent=show?String(r.counts[key]):'?';b.dataset.num=String(!!formula?.numerator.includes(key));b.dataset.den=String(!!formula?.denominator.includes(key));b.dataset.selected=String(selected===key);b.dataset.new=String(lastCell===key);b.setAttribute('aria-pressed',String(selected===key));b.setAttribute('aria-label',`${C.LABELS[key]}，${show?r.counts[key]+'条':'尚未揭晓'}，点击查看对应消息`);}
    $('cmMatrixKey').hidden=!revealed();$('cmMatrixCaption').textContent=tab===0?`已分拣${sorted}/${rows.length}条。行看真实类别，列看模型预测。点击已有格子可回查消息。`:tab===3&&!challenge?'真实类别与模型预测分开看；先做左侧判断，再打开成绩单。':'行看真实类别，列看模型预测。点击格子查看对应消息。';
  }
  function evidence(r){
    const box=$('cmEvidence');box.hidden=selected===null||tab===3&&!challenge;if(box.hidden)return;
    const matches=r.entries.filter(e=>e.cell===selected),list=$('cmEvidenceSamples');list.replaceChildren();$('cmEvidenceTitle').textContent=`${C.LABELS[selected]} · ${matches.length}条`;
    for(const e of matches){const card=el('div','cm-sample');card.dataset.cmSample=e.id;card.append(el('b','',`${e.id} · 真实${e.label?'广告':'通知'} → ${e.predicted?'拦截':'放行'}`),el('span','',e.text));if(tab===2)card.append(el('div','',`广告得分 ${num(e.score)}，当前门槛 ${num(r.threshold)}`));list.append(card);}
    if(!matches.length)list.append(el('p','lr-note','这个格子暂时没有消息。'));
  }
  function drawMetrics(r){
    const show=revealed(),key=focusMetric();$('cmStats').hidden=!show;$('cmFormula').hidden=!show;$('cmMetricCounts').hidden=!show;
    for(const m of C.METRICS){$('cm'+m[0].toUpperCase()+m.slice(1)).textContent=show?pct(r[m]):'—';root.querySelector(`[data-cm-metric="${m}"]`).setAttribute('aria-pressed',String(show&&key===m));}
    $('cmResultTitle').textContent=show?tab===3?'完整成绩单 · 看清两种错误':'点一个指标，查看它在算什么':tab===0?'先分拣，再统计':tab===1?'先选一个问题，再拆开计算':'先判断，再看完整成绩单';
    $('cmResultPrompt').textContent=tab===0?(sorted===rows.length?'分拣完成。点击指标卡，比较同一批消息的不同成绩。':`已经整理${sorted}条；分完后再一起看成绩，先掌握四个格子的含义。`):tab===1?'点击左侧计算，再点下面指标卡，比较哪些格子进入分子和分母。':tab===2?'门槛改变，四格和指标实时更新。点击指标卡可改变矩阵高亮。':'准确率相同，漏判与误判可以完全不同。';
    if(!show){$('cmResultNote').textContent='';return;}
    const f=C.formula(r,key),formula=$('cmFormula');formula.replaceChildren();formula.append(el('b','',f.title),el('p','',f.question),el('strong','',f.expression+' = '+pct(r[key])));
    formula.append(el('p','',r[key]===null?f.undefinedReason:key==='f1'?'正确拦截在分子、分母里都计两份；再把漏掉广告与误拦通知加入分母。正确放行不参与F1。':`分子数${f.num}条，分母数${f.den}条。点矩阵中的格子，可核对真实消息。`));
    if(key==='f1')formula.append(el('p','',r.precision===null||r.recall===null||r.precision+r.recall===0?'本页按2TP/(2TP+FP+FN)计算F1；只要分母不为0，就可计算。当正确拦截为0而有漏判或误判时，F1为0。':`精确率 ${pct(r.precision)}，召回率 ${pct(r.recall)}；F1 = 2 × 精确率 × 召回率 ÷ (精确率 + 召回率)。`));
    const counts=$('cmMetricCounts');counts.replaceChildren();for(const[label,value]of [[key==='f1'?'分子 · 正确拦截计两份':'分子 · 符合的数量',f.num],['分母 · 这次计算的总量',f.den]]){const c=el('div','',label);c.append(el('b','',String(value)));counts.append(c);}
    $('cmResultNote').textContent=key==='precision'?'精确率的分母只看被拦下的消息。没有拦截消息时，这个问题无从计算，不会把它写成100%。':key==='recall'?'召回率的分母只看真正的广告。它不把普通通知算进去。':key==='f1'?'F1不包含正确放行数量，也不表达不同错误的实际代价。不能只凭F1替所有场景选模型。':'准确率把两种正确结果相加，再除以所有样本。类别数量相差很大时，还需要看其他指标。';
  }
  function drawChart(r){
    const box=$('cmScoreChart');box.replaceChildren();if(tab!==2)return;
    // Match the confusion matrix: actual ads above notices; intercept left, pass right.
    // Scores descend left to right so score >= threshold remains on the intercept side.
    const xp=s=>42+(1-s)*474,yp=l=>l?75:145,threshold=Number($('cmThreshold').value);
    for(let i=0;i<=10;i+=2){const x=xp(i/10);box.append(svg('line',{x1:x,y1:45,x2:x,y2:170,stroke:'#ece3f2'}),svg('text',{x,y:195,'text-anchor':'middle','font-size':11,fill:'#8e769f'},(i/10).toFixed(1)));}
    box.append(svg('text',{x:42,y:22,'font-size':11,fill:'#8e769f'},'拦截（预测广告）'),svg('text',{x:516,y:22,'text-anchor':'end','font-size':11,fill:'#8e769f'},'放行（预测通知）'),svg('text',{x:42,y:51,'font-size':10,fill:'#b08a58'},'真实广告'),svg('text',{x:42,y:121,'font-size':10,fill:'#6e937b'},'真实通知'));
    const lx=xp(threshold);box.append(svg('rect',{'data-cm-intercept-area':true,x:42,y:35,width:Math.max(0,lx-42),height:140,fill:'#eadcf5',opacity:.5}),svg('line',{'data-cm-threshold-line':true,x1:lx,y1:32,x2:lx,y2:175,stroke:'#986ab3','stroke-width':2,'stroke-dasharray':'5 4'}),svg('text',{x:Math.max(65,Math.min(490,lx)),y:220,'text-anchor':'middle','font-size':11,fill:'#9767ad'},`门槛 ${threshold.toFixed(2)}`),svg('text',{x:279,y:244,'text-anchor':'middle','font-size':10,fill:'#8e769f'},'广告得分：左高 → 右低'));
    for(const e of r.entries){const g=svg('g',{'data-cm-probe':e.id,'data-cm-chart-cell':e.cell,role:'button',tabindex:active?0:-1,'aria-label':`${e.id}，真实${e.label?'广告':'通知'}，得分${num(e.score)}，${e.predicted?'拦截':'放行'}`});const x=xp(e.score),y=yp(e.label),wrong=e.label!==e.predicted;g.append(svg('circle',{cx:x,cy:y,r:11,fill:e.label?'#d0aa77':'#85ac94',stroke:wrong?'#bd7482':probe===e.id?'#a57aba':'#fff','stroke-width':wrong||probe===e.id?3:1.5}),svg('text',{x,y:y+26,'text-anchor':'middle','font-size':9,fill:'#8b719e'},e.id));box.append(g);}
  }
  function drawComparison(){
    $('cmComparison').hidden=tab!==2;const body=$('cmComparisonRows');body.replaceChildren();
    for(const[r,i]of records.map((r,i)=>[r,i])){const tr=el('tr');tr.dataset.cmRecord=String(i);for(const value of [r.threshold.toFixed(2),r.counts.fn+'条',r.counts.fp+'条',pct(r.accuracy),pct(r.precision),pct(r.recall),pct(r.f1)])tr.append(el('td','',value));const td=el('td'),b=el('button','secondary-button','回看此门槛');b.type='button';b.dataset.cmView=String(i);td.append(b);tr.append(td);body.append(tr);}
  }
  function drawChallenge(r){
    $('cmImbalanceArea').hidden=tab!==3;$('cmChallengeComparison').hidden=tab!==3||!challenge;
    const wall=$('cmDotWall');wall.replaceChildren();if(tab!==3)return;
    for(const e of r.entries){const dot=el('span','',e.label?'广':'通');dot.dataset.label=String(e.label);dot.dataset.wrong=String(challenge&&e.label!==e.predicted);dot.title=`${e.id} · 真实${e.label?'广告':'通知'}${challenge?`，${e.predicted?'拦截':'放行'}，${e.label===e.predicted?'正确':'错误'}`:''}`;wall.append(dot);}
    const cards=$('cmChallengeCards');cards.replaceChildren();if(!challenge)return;
    for(const[mode,title]of [['pass','方案A · 全部放行'],['filter','方案B · 尝试识别广告']]){const v=C.evaluate(C.imbalanced(mode)),c=el('div');c.append(el('h4','',title),el('strong','',`准确率 ${pct(v.accuracy)}`),el('p','',`漏掉广告${v.counts.fn}条 · 误拦通知${v.counts.fp}条`));const table=el('table','cm-table');for(const key of ['precision','recall','f1']){const tr=el('tr');tr.append(el('th','',C.formula(v,key).title),el('td','',pct(v[key])));table.append(tr);}c.append(table);if(v.precision===null)c.append(el('p','lr-note','A没有拦下任何消息，精确率分母为0，显示未定义；F1按计数公式为0。'));cards.append(c);}
  }
  function render(){
    if(!initialized)return;root.dataset.stage=String(tab);const r=result();
    for(let i=0;i<4;i++){$('cmPanel'+i).hidden=i!==tab;$('cmTab'+i).setAttribute('aria-selected',String(i===tab));$('cmTab'+i).tabIndex=i===tab?0:-1;}
    $('cmGuideNumber').textContent=String(tab+1).padStart(2,'0');$('cmGuideTitle').textContent=guides[tab][0];$('cmGuideAction').textContent=guides[tab][1];$('cmProgress').textContent=tab===0?`已分拣 ${sorted}/${rows.length} 条`:tab===1?'同一批12条消息':tab===2?`门槛 ${Number($('cmThreshold').value).toFixed(2)}`:'5条广告 · 95条通知';
    $('cmViewTitle').textContent=tab===0?'检查这一条消息':tab===1?'同一份结果，换个问题看':tab===2?'消息怎样随门槛换格子？':`100条消息 · ${$('cmChallengeView').value==='pass'?'方案A':'方案B'}`;
    $('cmThresholdValue').textContent=Number($('cmThreshold').value).toFixed(2);$('cmTakeawayTitle').textContent=lessons[tab][0];$('cmTakeaway').textContent=lessons[tab][1];
    $('cmAdvanced').hidden=tab!==1;
    $('cmScoreArea').hidden=tab!==2;showCurrent();drawMatrix(r);evidence(r);drawMetrics(r);drawChart(r);drawComparison();drawChallenge(r);controls();
  }
  function go(n){if(!active)return;tab=n;selected=null;lastCell=null;probe=null;render();}
  root.querySelectorAll('[data-cm-tab]').forEach(b=>{b.addEventListener('click',()=>go(Number(b.dataset.cmTab)));b.addEventListener('keydown',e=>{if(!active||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?3:(tab+(e.key==='ArrowLeft'?3:1))%4;go(n);$('cmTab'+n).focus();});});
  $('cmPlace').addEventListener('change',()=>{if(active)controls();});
  $('cmPlaceButton').addEventListener('click',()=>{
    if(!active||sorted===rows.length||!$('cmPlace').value)return;
    const e=C.evaluate([rows[sorted]],.5).entries[0],guess=$('cmPlace').value;
    if(guess!==e.cell){$('cmPlaceFeedback').textContent=`再看一次：它真实是${e.label?'广告':'通知'}，模型判断为${e.predicted?'广告 → 拦截':'通知 → 放行'}。先沿真实类别找行，再沿预测找列；这条还没有入格。`;return;}
    sorted++;lastCell=e.cell;selected=e.cell;$('cmPlace').value='';metric='accuracy';
    $('cmPlaceFeedback').textContent=`${e.id}：${C.LABELS[e.cell]}，已放入对应格子。${sorted===rows.length?'12条都整理完成！现在看看右边的成绩，再去02拆开各个指标。':'继续检查下一条。'}`;render();
  });
  $('cmRestartSort').addEventListener('click',()=>{if(!active)return;sorted=0;selected=null;lastCell=null;$('cmPlace').value='';$('cmPlaceFeedback').textContent='已重新开始，消息与预测保持相同。先看真实类别，再找模型预测。';render();});
  root.querySelectorAll('[data-cm-cell]').forEach(b=>b.addEventListener('click',()=>{if(!active||tab===3&&!challenge)return;selected=b.dataset.cmCell;lastCell=null;render();}));
  $('cmMetric').addEventListener('change',()=>{if(!active)return;metric=$('cmMetric').value;explained=false;selected=null;render();});
  $('cmExplainMetric').addEventListener('click',()=>{if(!active)return;metric=$('cmMetric').value;explained=true;$('cmMetricFeedback').textContent=C.formula(result(),metric).question+' 看看中间的高亮格子，再核对右边的分子和分母。';render();});
  root.querySelectorAll('[data-cm-metric]').forEach(b=>b.addEventListener('click',()=>{if(!active||!revealed())return;metric=b.dataset.cmMetric;if(tab===1)$('cmMetric').value=metric;if(tab===2)$('cmFocusMetric').value=metric;selected=null;render();}));
  $('cmFocusMetric').addEventListener('change',()=>{if(active){selected=null;render();}});
  function thresholdChanged(){if(!active)return;lastCell=null;selected=null;probe=null;$('cmScoreDetail').textContent='点击图中消息编号，可查看真实类别、得分和当前判断。';const r=result();$('cmThresholdFeedback').textContent=`门槛 ${r.threshold.toFixed(2)}：拦下${r.counts.tp+r.counts.fp}条，其中广告${r.counts.tp}条、通知${r.counts.fp}条；漏掉广告${r.counts.fn}条。真实类别与模型得分保持相同。`;render();}
  $('cmThreshold').addEventListener('input',thresholdChanged);
  $('cmResetThreshold').addEventListener('click',()=>{if(!active)return;$('cmThreshold').value='.5';thresholdChanged();});
  $('cmSaveThreshold').addEventListener('click',()=>{if(!active)return;const r=result();if(records.some(v=>v.threshold===r.threshold)){$('cmThresholdFeedback').textContent='这个门槛已经保存，换一个门槛再加入对照。';return;}records.push(r);$('cmThresholdFeedback').textContent=`已保存门槛${r.threshold.toFixed(2)}，现在换一个门槛继续比较。`;render();});
  $('cmComparisonRows').addEventListener('click',e=>{if(!active)return;const b=e.target.closest('[data-cm-view]');if(!b)return;$('cmThreshold').value=String(records[Number(b.dataset.cmView)].threshold);thresholdChanged();});
  $('cmClearComparison').addEventListener('click',()=>{if(active){records=[];render();}});
  function probeClick(e){if(!active||tab!==2)return;const b=e.target.closest('[data-cm-probe]');if(!b)return;probe=b.dataset.cmProbe;const r=result().entries.find(r=>r.id===probe);selected=r.cell;$('cmScoreDetail').textContent=`${r.id}：${r.text} 真实${r.label?'广告':'通知'}，广告得分${num(r.score)}，${r.predicted?'达到':'低于'}当前门槛${num(Number($('cmThreshold').value))} → ${C.LABELS[r.cell]}。`;render();if(e.type==='keydown')$('cmScoreChart').querySelector(`[data-cm-probe="${probe}"]`)?.focus();}
  $('cmScoreChart').addEventListener('click',probeClick);$('cmScoreChart').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();probeClick(e);}});
  $('cmChallengeGuess').addEventListener('change',()=>{if(!active)return;challenge=false;selected=null;render();});
  $('cmRevealChallenge').addEventListener('click',()=>{if(!active||$('cmChallengeGuess').value==='')return;challenge=true;metric='recall';$('cmChallengeFeedback').textContent='两个方案都错5条，所以准确率同为95%。A漏掉全部广告；B少漏广告，却会误拦4条通知。换方案查看四格，再思考哪种错误更不能接受。';render();});
  $('cmChallengeView').addEventListener('change',()=>{if(active){selected=null;render();}});
  function drawMulti(){
    const body=$('cmMultiRows'),p=Number($('cmPositiveClass').value);body.replaceChildren();
    for(let i=0;i<3;i++){const tr=el('tr');tr.append(el('th','',animals[i]));for(let j=0;j<3;j++){const td=el('td'),b=el('button','cm-cell');b.type='button';b.dataset.cmMulti=i+','+j;b.dataset.correct=String(i===j);b.dataset.num=String(multi&&i===p&&j===p);b.dataset.den=String(multi&&(i===p||j===p));b.append(el('strong','',String(multiMatrix[i][j])));b.setAttribute('aria-label',`真实${animals[i]}，预测${animals[j]}，${multiMatrix[i][j]}个`);td.append(b);tr.append(td);}body.append(tr);}
    const box=$('cmMultiResult');box.replaceChildren();if(!multi){box.textContent='先选类别，再点击“点亮这个类别的计算范围”。';return;}
    const r=C.multiclass(multiMatrix,p);box.append(el('b','',`关注“${animals[p]}”，其余合为“非${animals[p]}”`));
    for(const key of ['precision','recall','f1'])box.append(el('p','',`${C.formula(r,key).title}：${C.formula(r,key).expression} = ${pct(r[key])}`));
    box.append(el('p','',`整个三分类任务的准确率＝(8+7+9)/30＝${pct(r.overallAccuracy)}。`),el('p','',`其他类之间的错误，在“${animals[p]} vs 非${animals[p]}”中可能成为正确的负类判断；因此这里的二分类准确率与原三分类准确率含义不同。`));
  }
  $('cmShowMulti').addEventListener('click',()=>{if(active&&tab===1){multi=true;drawMulti();controls();}});$('cmPositiveClass').addEventListener('change',()=>{if(active&&tab===1){multi=false;drawMulti();controls();}});
  $('cmMultiRows').addEventListener('click',e=>{if(!active||tab!==1)return;const b=e.target.closest('[data-cm-multi]');if(!b)return;const[i,j]=b.dataset.cmMulti.split(',').map(Number);$('cmMultiCellNote').textContent=`真实是${animals[i]}，模型预测成${animals[j]}：共${multiMatrix[i][j]}个样本。${i===j?'这是对角线上的正确判断。':'这是不同类别之间的混淆。'}`;});
  window.MetricsExperience={activate(){active=true;if(!initialized)init();render();drawMulti();controls();},deactivate(){active=false;controls();}};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)window.MetricsExperience.deactivate();
    else if(!root.hidden&&!$('experiencePage').hidden&&!$('helpDialog').open)window.MetricsExperience.activate();
  });
})();

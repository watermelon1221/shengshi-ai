'use strict';
(() => {
 const K=window.NNAttentionCore,f=v=>String(Number(v.toFixed(6))),pair=v=>'('+v.map(f).join(', ')+')',percent=v=>(v*100).toFixed(2)+'%',btn=(a,t,p=false)=>`<button type="button" class="course-button ${p?'primary':'secondary'}" data-nna16-visual="${a}">${t}</button>`;
 const matrix=M=>`<div class="nna16-matrix">${M.map(row=>`<span>${row.map(f).join('　')}</span>`).join('')}</div>`;
 window.NNAttentionVisual=function(){
  const state={context:'阅读',project:2,query:2,phase:0,source:1,position:false,maskQuery:0,causal:true};let root=null,timer=null,playing=false;const bound=new WeakSet(),n=id=>root?.querySelector('#nna16'+id),run=()=>K.row(state.context,state.query),sel=(id,value)=>{for(const o of n(id).options){if(o.value===String(value))o.setAttribute('selected','');else o.removeAttribute('selected');}};
  function controls(){if(!root)return;for(const a of ['step','play','pause']){const b=root.querySelector('[data-nna16-visual="'+a+'"]');if(b)b.disabled=a==='pause'?!playing:playing||state.phase===4;}for(const id of ['Context','Query'])n(id).disabled=playing;n('Progress').textContent=`${['尚未计算匹配','① 已算匹配分数','② 已算Softmax权重','③ 已算各来源的贡献','④ 已汇总新的向量'][state.phase]}${playing?' · 正在演示':''}`;}
  function pause(){clearTimeout(timer);timer=null;playing=false;controls();}
  function context(){const r=K.run(state.context);n('ContextCards').innerHTML=`<div class="nna16-token-cards">${r.words.map((w,i)=>`<div class="${i===2?'book':''}"><small>位置${i+1}</small><b>${w}</b><span>查表向量 ${pair(r.X[i])}</span></div>`).join('')}</div><p class="nna16-caption">另一组文本：学生 ${state.context==='阅读'?'整理':'阅读'} 图书。“图书”在两组中都是(0,1)；下方使用同一组权重比较。</p>`;}
  function projection(){const r=K.run(state.context),i=state.project,x=r.X[i];n('ProjectRows').innerHTML=r.words.map((word,j)=>`<tr class="${i===j?'selected':''}" data-nna16-project="${j}"><th><button type="button" data-nna16-project="${j}" aria-pressed="${i===j}">${word}</button></th><td>${pair(r.X[j])}</td><td>${pair(r.Q[j])}</td><td>${pair(r.K[j])}</td><td>${pair(r.V[j])}</td></tr>`).join('');n('ProjectDetails').innerHTML=`<h4>当前位置：${r.words[i]}，x=${pair(x)}</h4><div class="nna16-three">${[['Q查询',K.WQ,r.Q[i]],['K键',K.WK,r.K[i]],['V值',K.WV,r.V[i]]].map(([name,W,v])=>`<div class="nna16-projection-card"><h4>${name}</h4>${matrix(W)}<p>${pair(x)} × 上述矩阵</p><p>第1分量：${f(x[0])}×${W[0][0]} + ${f(x[1])}×${W[1][0]} = <b>${f(v[0])}</b></p><p>第2分量：${f(x[0])}×${W[0][1]} + ${f(x[1])}×${W[1][1]} = <b>${f(v[1])}</b></p><strong>${pair(v)}</strong></div>`).join('')}</div>`;}
  function connections(r){const p=state.phase,ys=[76,180,284];return `<svg class="nna16-connections" viewBox="0 0 600 370" role="img" aria-label="查询位置${r.query+1}${r.words[r.query]}与三个来源位置的注意力连线，${p<2?'尚未计算权重':'粗细表示真实权重，非预测正确率'}"><defs><marker id="nna16LineArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#9b73b7"/></marker></defs><rect x="20" y="135" width="160" height="90" rx="12" fill="#f0e4f8" stroke="#ad8ac2"/><text x="100" y="165" text-anchor="middle">查询：${r.words[r.query]}</text><text x="100" y="191" text-anchor="middle">q=${pair(r.q)}</text>${r.words.map((word,j)=>`<path class="${j===state.source?'chosen':''}" d="M180 180C300 180 320 ${ys[j]} 406 ${ys[j]}" fill="none" stroke="${j===state.source?'#8754a3':'#bca2ce'}" stroke-width="${p>=2?2+10*r.alpha[j]:2}" marker-end="url(#nna16LineArrow)"/><rect x="410" y="${ys[j]-34}" width="165" height="68" rx="10" fill="${j===state.source?'#eee0f7':'#faf6fd'}" stroke="#d3bddf"/><text x="492" y="${ys[j]-6}" text-anchor="middle">${j+1} · ${word}</text><text x="492" y="${ys[j]+17}" text-anchor="middle">${p>=2?'权重 '+percent(r.alpha[j]):'权重待算'}</text><path d="M190 180C300 180 320 ${ys[j]} 406 ${ys[j]}" fill="none" stroke="transparent" stroke-width="22" data-nna16-source="${j}" tabindex="0" role="button" aria-label="追踪来源${word}"/></g>`.replace('</g>','')).join('')}<text x="300" y="348" text-anchor="middle">点击连线或下方表格行，追踪一个来源位置</text></svg>`;}
  function attention(){const r=run(),s=state.phase;n('Query').innerHTML=r.words.map((w,i)=>`<option value="${i}">${i+1} · ${w}</option>`).join('');sel('Query',state.query);n('Connections').innerHTML=connections(r);n('AttentionRows').innerHTML=r.words.map((w,j)=>`<tr class="${state.source===j?'selected':''}" data-nna16-source="${j}"><th><button type="button" data-nna16-source="${j}" aria-pressed="${state.source===j}">${j+1} · ${w}${j===state.query?'（自己）':''}</button></th><td>${pair(r.K[j])}</td><td>${s>=1?f(r.dot[j])+' ÷ √2 = '+f(r.score[j]):'待算'}</td><td>${s>=2?f(r.alpha[j]):'待算'}</td><td>${pair(r.V[j])}</td><td>${s>=3?pair(r.contributions[j]):'待算'}</td></tr>`).join('');const j=state.source,m=Math.max(...r.score),es=r.score.map(v=>Math.exp(v-m)),total=es.reduce((a,b)=>a+b,0);n('SourceCalculation').innerHTML=`<p class="nna16-equation" role="status">查询${r.words[state.query]}，来源${r.words[j]}：q=${pair(r.q)}，k=${pair(r.K[j])}${s>=1?`<br>q·k=${f(r.q[0])}×${f(r.K[j][0])}+${f(r.q[1])}×${f(r.K[j][1])}=${f(r.dot[j])}；s=${f(r.dot[j])}÷√2≈<b>${f(r.score[j])}</b>`:'<br>先点击计算，核对匹配分数。'}${s>=2?`<br>稳定Softmax先减本行最大值m=${f(m)}<br>α来源=exp(${f(r.score[j])}−${f(m)})÷Σexp(s−m)=${f(es[j])}÷${f(total)}≈<b>${f(r.alpha[j])}</b><br>本行三个权重之和≈${f(r.alpha.reduce((a,b)=>a+b,0))}`:''}${s>=3?`<br>贡献=α×v=${f(r.alpha[j])}×${pair(r.V[j])}=<b>${pair(r.contributions[j])}</b>`:''}</p>`;
   n('Output').innerHTML=s===4?`<p class="nna16-equation">z${state.query+1} = ${r.contributions.map(pair).join(' + ')} = <b>${pair(r.output)}</b></p><p>输出仍是2个数，是这个位置汇总上下文后的表示；不是词语或类别概率，也尚未执行后续完整Transformer层。</p>`:'<p class="nna16-caption">最终汇总向量在第④步显示；第③步先分别核对三个来源的加权贡献。</p>';controls();}
  function comparison(){const a=K.row('阅读',2),b=K.row('整理',2);n('ComparisonContent').innerHTML=`<table class="ml-table nna16-comparison"><thead><tr><th>文本</th><th>图书原始x</th><th>图书查询q</th><th>对三词的权重</th><th>图书汇总z</th></tr></thead><tbody>${[a,b].map(r=>`<tr><th>${r.words.join(' ')}</th><td>${pair(r.X[2])}</td><td>${pair(r.q)}</td><td>${r.alpha.map(f).join(' / ')}</td><td>${pair(r.output)}</td></tr>`).join('')}</tbody></table><p>“图书”的x和q不变；中间词改变后，它的k和v会变，因此匹配权重与加权结果都可能改变。两组使用同一WQ、WK、WV，不加位置信息、不开遮挡。</p>`;}
  function position(){const r=K.permutation(state.position);n('PositionContent').innerHTML=`<div class="nna16-two">${[[r.wordsA,r.a,r.bookA],[r.wordsB,r.b,r.bookB]].map(([words,result,z])=>`<div class="nna16-projection-card"><h4>${words.join(' → ')}</h4><p>输入X：${result.X.map(pair).join('；')}</p><p>图书的输出：<b>${pair(z)}</b></p></div>`).join('')}</div><p class="nna16-equation" role="status">${state.position?'加入同一套位置P后，交换内容会改变词与位置的搭配；本例图书结果不同。':'没有位置信息：前两词的键、值同步换序，对图书的加权总和不变。'}</p>`;}
  function mask(){const r=K.run(state.context,state.causal),i=state.maskQuery;n('MaskQuery').innerHTML=r.words.map((w,j)=>`<option value="${j}">${j+1} · ${w}</option>`).join('');sel('MaskQuery',i);n('MaskRows').innerHTML=r.words.map((w,j)=>`<tr class="${r.allowed[i][j]?'':'masked'}"><th>${j+1} · ${w}</th><td>${r.allowed[i][j]?'允许（自己/可见位置）':'未来位置，不允许'}</td><td>${r.allowed[i][j]?f(r.scores[i][j]):'−∞（遮挡后）'}</td><td>${f(r.weights[i][j])}</td></tr>`).join('');n('MaskResult').textContent=`${state.causal?'因果遮挡开启':'双向查看，无因果遮挡'}；查询${r.words[i]}，该行权重和≈${f(r.weights[i].reduce((a,b)=>a+b,0))}，汇总=${pair(r.Z[i])}。${state.causal&&i===2?'最后一词没有未来位置可遮，因此这一行与双向可能相同。':''}`;}
  function advance(){state.phase=Math.min(4,state.phase+1);attention();}
  function tick(){if(!playing||!root)return;advance();if(state.phase===4)pause();else timer=setTimeout(tick,850);}
  function play(){pause();if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){state.phase=4;attention();return;}playing=true;tick();}
  function reset(){pause();state.phase=0;attention();}
  const example=window.NNAttentionContent.scalarExample;
  const scalar=state.scalar={weights:example.weights,values:[...example.values],answer:null,result:null};
  function scalarPractice(){
   const host=n('ScalarVisual');
   host.innerHTML=`<form autocomplete="off">
    <div class="nna16-values">${example.weights.map((w,i)=>`<label class="course-field">值 ${i+1} · 权重 ${w}
     <input type="number" min="-100" max="100" required data-nna16-value="${i}"></label>`).join('')}</div>
    <div class="course-actions">
     <label class="course-field">我的手算结果<input id="nna16Guess" type="number" step="any" required placeholder="填入加权和"></label>
     <button type="submit" class="course-button primary">核对手算</button>
     <button type="button" class="course-button secondary" id="nna16Original">恢复原题</button>
    </div>
    <p class="nna16-caption">三个值都可以改，范围为 −100 到 100 的整数。仅原题有模型历史回答。</p>
   </form><div id="nna16ScalarResult" role="status" aria-atomic="true"></div>`;
   const form=host.querySelector('form'),inputs=[...form.querySelectorAll('[data-nna16-value]')];
   const guess=n('Guess'),result=n('ScalarResult');
   function draw(){
    const check=scalar.result;
    if(!check){result.replaceChildren();return;}
    const {terms,output,weightSum,matches,history}=check;
    const signed=x=>x<0?'('+f(x)+')':f(x);
    const products=example.weights.map((w,i)=>f(w)+' × '+signed(scalar.values[i]));
    result.innerHTML=`<p class="nna16-equation">
     <b>${matches?'你的手算和复算结果一致。':'你的手算和复算结果不同，请逐项核对。'}</b><br>
     ${products.join(' + ')} = ${terms.map(signed).join(' + ')} = <b>${f(output)}</b><br>
     只把权重相加，得到 ${example.weights.join(' + ')} = ${f(weightSum)}。
    </p>`;
    if(!history){
     result.insertAdjacentHTML('beforeend','<p>这组值已经改变，本次只核对手算和程序的乘加结果。</p>');
     return;
    }
    result.insertAdjacentHTML('beforeend',`<h4>历史模型回答</h4><blockquote></blockquote>
     <p class="nna16-caption">${history.model} · ${history.source} · 本次没有调用聊天模型</p>
     <p>${history.matches?'原答的加权和正确。':`原答列对了乘式，但在求和时误写成 ${history.reported}，三项实际相加得到 ${f(output)}。`}
     原答还混淆了加权输出和权重和。权重和 ${f(weightSum)} 表示分配给三个位置的总份额。</p>`);
    result.querySelector('blockquote').textContent=history.answer;
   }
   function restore(){
    inputs.forEach((input,i)=>input.value=scalar.values[i]??'');
    guess.value=scalar.answer??'';
    draw();
   }
   form.addEventListener('input',event=>{
    if(event.target!==guess){
     scalar.values=inputs.map(input=>input.value===''?null:input.valueAsNumber);
     guess.value='';
    }
    scalar.answer=guess.value===''?null:guess.valueAsNumber;
    scalar.result=null;
    draw();
   });
   form.addEventListener('submit',event=>{
    event.preventDefault();
    scalar.result=K.checkScalar(example,scalar.values,scalar.answer);
    draw();
   });
   n('Original').addEventListener('click',()=>{
    scalar.values=[...example.values];
    scalar.answer=scalar.result=null;
    restore();
    guess.focus();
   });
   restore();
  }
  function mount(el){root=el;
   n('ContextVisual').innerHTML=`<section class="nna16-visual"><h3>同一个“图书”，放在不同上下文里</h3><label class="course-field">选择本课配图使用的文本<select id="nna16Context"><option value="阅读">学生 阅读 图书</option><option value="整理">学生 整理 图书</option></select></label><div id="nna16ContextCards"></div><p class="nna16-caption">切换文本会更新Q/K/V与遮挡演示，并从匹配计算第0步重新开始；Python保持原样。</p></section>`;
   n('ProjectionVisual').innerHTML=`<section class="nna16-visual"><h3>点一个词，查看三种变换怎样算</h3><table class="ml-table nna16-projections"><thead><tr><th>词元</th><th>输入x</th><th>查询q</th><th>键k</th><th>值v</th></tr></thead><tbody id="nna16ProjectRows"></tbody></table><div id="nna16ProjectDetails"></div></section>`;
   n('AttentionVisual').innerHTML=`<section class="nna16-visual"><h3>一个查询，逐步算出一行注意力</h3><label class="course-field">当前从哪个位置发出查询？<select id="nna16Query"></select></label><div class="course-actions">${btn('step','计算下一步',true)}${btn('play','自动演示',true)}${btn('pause','暂停')}${btn('reset','从匹配重新开始')}</div><p id="nna16Progress" role="status"></p><div id="nna16Connections"></div><table class="ml-table nna16-attention-table"><thead><tr><th>来源</th><th>键k</th><th>匹配分数s</th><th>权重α</th><th>值v</th><th>加权贡献αv</th></tr></thead><tbody id="nna16AttentionRows"></tbody></table><div id="nna16SourceCalculation"></div><div id="nna16Output"></div><p class="nna16-caption">这一段默认双向、无位置信息；下节另设因果遮挡对照，不会悄悄改变这里的计算。</p></section>`;
   scalarPractice();
   n('ComparisonVisual').innerHTML='<section class="nna16-visual"><h3>保留图书的输入，只换中间词</h3><div id="nna16ComparisonContent"></div></section>';
   n('PositionVisual').innerHTML='<label class="course-field">是否加上本课人为位置向量？<select id="nna16Position"><option value="off">不加位置，只看内容</option><option value="on">加P₀、P₁、P₂作对照</option></select></label><div id="nna16PositionContent"></div>';
   n('BlockVisual').innerHTML=`<section class="nna16-visual"><h3>一种常见Transformer模块 · 结构示意</h3><div class="nna16-block">${[['词向量 + 位置信息','得到每个位置的输入X'],['自注意力（多头 + 输出投影）','各位置汇总其他可见位置的信息'],['残差相加：X + 注意力分支输出','保留原输入并加入新信息'],['LayerNorm','在每位置的特征维度归一化'],['前馈网络 FFN','各位置共享参数的非线性变换'],['残差相加 + LayerNorm','再加回FFN输入，形成模块输出']].map(([title,description],i)=>`<div><small>${i+1}</small><b>${title}</b><span>${description}</span></div>`).join('')}</div><p class="nna16-caption">主线手算只到一个注意力头的加权汇总，未执行本图完整数值。前馈网络不会在这一步直接混合不同位置，位置间联系主要由注意力建立。</p></section>`;
   n('MaskVisual').innerHTML=`<section class="nna16-visual"><h3>只能看自己与前面：在Softmax前遮挡</h3><div class="nna16-two"><label class="course-field">查看查询位置<select id="nna16MaskQuery"></select></label><label class="course-field">允许看到哪些位置？<select id="nna16Causal"><option value="on">因果遮挡：自己和前面</option><option value="off">双向查看：全部三个位置</option></select></label></div><table class="ml-table"><thead><tr><th>来源位置</th><th>可见性</th><th>Softmax前分数</th><th>Softmax后权重</th></tr></thead><tbody id="nna16MaskRows"></tbody></table><p id="nna16MaskResult" class="nna16-equation" role="status"></p><p class="nna16-caption">本段独立控制遮挡，不改上面的双向主线；已禁止位置的权重实际为0，其余位置重新归一化。</p></section>`;
   sel('Context',state.context);sel('Position',state.position?'on':'off');sel('Causal',state.causal?'on':'off');context();projection();attention();comparison();position();mask();
   if(bound.has(root))return;bound.add(root);
   root.addEventListener('click',e=>{if(!root)return;const t=e.target.closest('[data-nna16-visual],[data-nna16-project],[data-nna16-source]');if(!t||t.disabled)return;const d=t.dataset;if(d.nna16Project!==undefined){state.project=Number(d.nna16Project);projection();return;}if(d.nna16Source!==undefined){pause();state.source=Number(d.nna16Source);attention();return;}const a=d.nna16Visual;if(a==='step'){pause();advance();}if(a==='play')play();if(a==='pause')pause();if(a==='reset')reset();});
   root.addEventListener('keydown',e=>{if(root&&['Enter',' '].includes(e.key)&&e.target.hasAttribute('data-nna16-source')&&e.target.tagName.toLowerCase()==='path'){e.preventDefault();pause();state.source=Number(e.target.dataset.nna16Source);attention();}});
   root.addEventListener('change',e=>{if(!root)return;const t=e.target;if(t.id==='nna16Context'){pause();state.context=t.value;state.phase=0;context();projection();attention();mask();}if(t.id==='nna16Query'){state.query=Number(t.value);reset();}if(t.id==='nna16Position'){state.position=t.value==='on';position();}if(t.id==='nna16MaskQuery'){state.maskQuery=Number(t.value);mask();}if(t.id==='nna16Causal'){state.causal=t.value==='on';mask();}});
  }
  return{mount,pause,deactivate(){pause();root=null;},evidence(){return K.snapshot({...state,playing:false,current:run(),contextComparison:{reading:K.row('阅读',2),organizing:K.row('整理',2)},positionComparison:K.permutation(state.position),mask:K.run(state.context,state.causal),matrices:{WQ:K.WQ,WK:K.WK,WV:K.WV},note:'人为二维单头前向，无训练；主线双向且无位置；mask独立；结构图未执行完整Transformer'})}};
 };
})();

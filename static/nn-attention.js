'use strict';
(() => {
 const C=window.NNAttentionContent,K=window.NNAttentionCore;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fresh=()=>C.cells.map(c=>({...c,source:c.code,outputs:[],execution:null,stale:false,ranSource:null,status:'尚未运行',notice:null}));
 const visual=new window.NNAttentionVisual();
 const state={view:'lesson',cells:fresh(),counter:0,current:null,busy:false,batch:false,epoch:0,message:'先看同一词的上下文，再逐步核对Q/K/V、匹配、权重和加权汇总。',restoreArmed:false,reflection:{...Object.fromEntries(Object.keys(C.reflection).map(k=>[k,''])),student:{name:'',classroom:'',number:''},saved:null}};
 let root=null,active=false;const bound=new WeakSet();
 const f=v=>!Number.isFinite(v)?'非有限数':Math.abs(v)>1e5?Number(v).toExponential(3):String(Number(v.toFixed(6)));
 const $=id=>document.getElementById(id),cell=id=>state.cells.find(c=>c.id===id);
 const button=(action,label,extra='')=>`<button type="button" class="course-button ${['run','all','download','reflection-save','feature-calculate','pair-train','pair-validate','coach-train','coach-validate','save'].includes(action)?'primary':'secondary'}" data-nna16-action="${action}" ${extra}>${label}</button>`;
 function message(text,error=false){state.message=text;const n=$('nna16Status');if(n){n.textContent=text;n.classList.toggle('error',error);}}
 function runNotice(id,text,error=false,destination=''){const c=cell(id);if(!c)return;c.notice=text?{text,error,destination}:null;const n=$('nna16RunNotice-'+id);if(!n)return;n.hidden=!text;n.classList.toggle('error',error);n.replaceChildren();if(!text)return;const span=document.createElement('span');span.textContent=text;n.append(span);if(destination){const b=document.createElement('button');b.type='button';b.className='course-button secondary';b.dataset.nna16Action='run-help';b.dataset.destination=destination;b.textContent='前往'+cell(destination).title;n.append(b);}}
 const python=new window.CoursePython(event=>{
   const c=cell(state.current);
   if(event.type==='stopped'){invalidateKernel();message(event.message);return;}
   if(event.type==='loading'){message(event.message);if(c)runNotice(c.id,event.message);return;}
   if(event.type==='ready'){message('Python已就绪，正在执行当前代码。计算在本浏览器完成。');if(c)runNotice(c.id,'Python已就绪，正在执行本格代码…');return;}
   if(event.type==='stream'&&c){c.outputs.push({output_type:'stream',name:event.name,text:[event.text]});paintOutput(c);}
   if(event.type==='image'&&c){c.outputs.push({output_type:'display_data',data:{'image/png':event.data},metadata:{}});paintOutput(c);}
 },{});
 function markLater(id){const affected=new Set([id]);for(const c of state.cells)if(c.requires.some(key=>affected.has(key))){affected.add(c.id);if(c.execution!==null){c.stale=true;paintOutput(c);runNotice(c.id,'依赖的代码已变动，以下保留历史输出。请重新运行相关代码格。',true);}}}
 function invalidateKernel(){for(const c of state.cells)if(c.execution!==null){c.stale=true;c.status='环境已清空，以下为历史输出';paintOutput(c);runNotice(c.id,'Python变量已清空，以下保留历史输出。请从①重新运行。',true);}state.counter=0;}
 function stop(reason='执行已停止，Python变量已清空。请从头运行。'){state.epoch++;const running=cell(state.current);if(running){running.status='已停止，本次输出可能不完整';running.stale=true;}if(running)runNotice(running.id,reason,true);python.stop(reason);state.busy=false;state.batch=false;state.current=null;invalidateKernel();message(reason);controls();}
 function controls(){if(!root)return;root.querySelectorAll('[data-nna16-action="run"],[data-nna16-action="all"],[data-nna16-action="restart-all"],[data-nna16-action="restore"],[data-nna16-code]').forEach(n=>n.disabled=state.busy);root.querySelectorAll('[data-nna16-action="stop"]').forEach(n=>n.disabled=!state.busy);root.setAttribute('aria-busy',String(state.busy));}
 function paintOutput(c){const holder=$('nna16Output-'+c.id),status=$('nna16CellState-'+c.id);if(status)status.textContent=`${c.execution===null?'[ ]':'['+c.execution+']'} ${c.status}${c.stale?' · 输出已过期，请重新运行':''}`;if(!holder)return;holder.replaceChildren();if(!c.outputs.length){const p=document.createElement('p');p.textContent=c.status==='尚未运行'?'尚未运行，不显示预设结果。':'本格暂无输出。';holder.append(p);}for(const output of c.outputs){if(output.output_type==='display_data'){const img=document.createElement('img');img.src='data:image/png;base64,'+output.data['image/png'];img.alt='这段Python代码实际生成的图形';holder.append(img);}else{const pre=document.createElement('pre');pre.textContent=output.output_type==='error'?output.traceback.join('\n'):output.text.join('');if(output.name==='stderr'||output.output_type==='error')pre.className='ml-python-error';holder.append(pre);}}holder.classList.toggle('stale',c.stale);}
 async function execute(id,token){const c=cell(id);state.current=id;markLater(id);c.outputs=[];c.status='正在运行…';c.stale=false;c.execution=++state.counter;const source=c.source;paintOutput(c);runNotice(id,'正在运行本格代码；首次需要从本站加载Python，请稍候。');try{await python.run(source);if(token!==state.epoch)return false;c.status='运行完成';c.ranSource=source;c.stale=false;paintOutput(c);runNotice(id,'本格已运行完成，请查看下方实际输出。');return true;}catch(error){if(token!==state.epoch)return false;c.status='运行失败，请根据提示修改';c.stale=false;const raw=String(error.message||error);c.outputs.push({output_type:'error',ename:raw.match(/([A-Za-z]+Error):/)?.[1]||'ExecutionError',evalue:raw,traceback:raw.split('\n')});paintOutput(c);runNotice(id,raw.includes('NameError')?'缺少前面的Python变量，请先运行前面的数据代码，再按顺序运行本格。':'本格运行失败，请查看下方错误信息，修改后重试。',true,raw.includes('NameError')?'data':'');message(raw.includes('NameError')?'有变量尚未定义：请先运行前面的准备或计算代码格，或点击“清空变量并从头运行全部”。':raw.includes('SyntaxError')?'Python语法有误，请检查报错行附近的括号、冒号和缩进。':raw.includes('ModuleNotFoundError')?'本课程已提供pandas、NumPy、Matplotlib与scikit-learn。其他库未必可用；运行时不会去外网安装。':'代码未完成，请查看本格的真实错误信息，修正后重试。',true);return false;}}
 async function run(ids,reset=false){if(state.busy)return;if(reset){python.stop('正在重建空白环境');invalidateKernel();}state.busy=true;state.batch=ids.length>1;const token=++state.epoch;controls();let success=true;for(const id of ids){if(token!==state.epoch){success=false;break;}if(!await execute(id,token)){success=false;break;}}if(token!==state.epoch)return;state.busy=false;state.batch=false;state.current=null;if(success)message(ids.length>1?'本课代码已运行完成。请核对注意力分数、权重行和，以及两种上下文的图书汇总向量。':'本格已运行完成。若上游数据或参数变了，请继续重跑依赖它的代码。');controls();}
 function codeCard(c){return`<section class="ml-code-card" id="nna16Cell-${c.id}"><div class="ml-code-heading"><span class="course-tag">Python代码格</span><h4>${esc(c.title)}</h4>${button('run','▶ 运行本格',`data-cell="${c.id}"`)}</div><div class="nna16-run-notice" id="nna16RunNotice-${c.id}" role="status" hidden></div><p><b>你来做：</b>${esc(c.task)}</p><label class="ml-code-label" for="nna16Code-${c.id}">可以修改的Python代码（Tab缩进，Ctrl+Enter运行本格）</label><textarea class="ml-code-editor" id="nna16Code-${c.id}" data-nna16-code="${c.id}" spellcheck="false" rows="${Math.min(18,c.source.split('\n').length+1)}" aria-label="${esc(c.title)}代码">${esc(c.source)}</textarea><p class="ml-code-explain">${esc(c.explain)}</p><p class="ml-cell-state" id="nna16CellState-${c.id}" role="status"></p><div class="ml-code-output" id="nna16Output-${c.id}" aria-label="${esc(c.title)}实际输出"></div></section>`;}
 function chapterMarkdown(chapter){
 const holder=document.createElement('div');holder.innerHTML=chapter.html;
 const walk=node=>{
   if(node.nodeType===3)return node.textContent;
   if(node.nodeType!==1)return '';
   if(node.hasAttribute('data-nna16-code-slot')||node.hasAttribute('data-nna16-note-slot')||node.classList.contains('ml-finish'))return '';
   if(['nna16ContextVisual','nna16ProjectionVisual','nna16AttentionVisual','nna16ComparisonVisual','nna16PositionVisual','nna16BlockVisual','nna16MaskVisual'].includes(node.id))return '\n\n### 注意力计算与Transformer配图快照\n\n'+({nna16ContextVisual:'学生/阅读或整理/图书，图书初始向量(0,1)不变，所有二维向量和矩阵人为指定，无训练。',nna16ProjectionVisual:'同X右乘各2×2投影WQ/WK/WV，3×2输出，点击词行核对每分量乘加；12投影权重，无投影偏置。',nna16AttentionVisual:'查询选择后逐步点积除√2→按行Softmax→各来源αv→汇总z；自注意力可含自己，缩放点积不是余弦；行和1不代表答案正确概率。',nna16ComparisonVisual:'图书x/q不变，仅上下文中间词替换，k/v和权重随之改变，同一W计算z不同。',nna16PositionVisual:'交换前两词，无位置时最后图书输出相同；人为P(0,0)/(.2,0)/(.4,0)加输入后可区分该例顺序。',nna16BlockVisual:'常见后归一化模块的结构示意：词+位置、多头注意力+输出投影、残差+LN、FFN、残差+LN；数值未执行完整模块，多头各自参数。',nna16MaskVisual:'因果遮挡先把未来分数视作负无穷，再按行Softmax，未来权重0、允许自己；第3词无未来所以可能与双向相同，独立于主线。'})[node.id]+'\n\n';
   if(node.hasAttribute('data-tex'))return '\n\n$$\n'+node.getAttribute('data-tex')+'\n$$\n\n';
   if(node.tagName==='TABLE'){
     const rows=Array.from(node.querySelectorAll('tr')).map(row=>Array.from(row.children).map(c=>c.textContent.replace(/\|/g,'/')));
     if(!rows.length)return '';
     return '\n\n'+rows.map((row,i)=>'| '+row.join(' | ')+' |'+(i===0?'\n| '+row.map(()=>'---').join(' | ')+' |':'')).join('\n')+'\n\n';
   }
   const children=Array.from(node.childNodes).map(walk).join('');
   if(/^H[1-6]$/.test(node.tagName))return '\n\n'+ '#'.repeat(Number(node.tagName[1]))+' '+children+'\n\n';
   if(node.tagName==='B'||node.tagName==='STRONG')return '**'+children+'**';
   if(node.tagName==='SUMMARY')return '\n\n### '+children+'\n\n';
   if(node.tagName==='P'||node.tagName==='DIV'||node.tagName==='SECTION'||node.tagName==='DETAILS')return children+'\n\n';
   return children;
 };
 return '## '+chapter.title+'\n\n'+Array.from(holder.childNodes).map(walk).join('').replace(/\n{3,}/g,'\n\n');
 }
 const reflectionLabels=C.reflection;
 const studentLabels={name:'姓名',classroom:'班级',number:'学号'};
 // 题目或顺序变化时更新版本。草稿状态与导出的作答、运行记录分开。
 const draftKey='shengshi.nn-attention.reflection',draftVersion=1;
 const answerKeys=Object.keys(reflectionLabels);
 const draft={keep:false,pending:null,notice:''};
 function readDraft(){
   draft.pending=null;
   draft.notice='';
   try{
     const raw=localStorage.getItem(draftKey);
     if(raw===null)return;
     let data;
     try{data=JSON.parse(raw);}catch{}
     if(data?.version===draftVersion&&Array.isArray(data.answers)&&data.answers.length===answerKeys.length&&data.answers.every(v=>typeof v==='string')){
       draft.pending=data.answers;
       return;
     }
     localStorage.removeItem(draftKey);
     draft.notice='已清除版本不符或损坏的本课草稿。';
   }catch{draft.notice='无法读取本机草稿，仍可在本页作答、保存说明和下载。';}
 }
 function writeDraft(){
   const answers=answerKeys.map(k=>state.reflection[k]);
   try{
     if(draft.keep&&answers.some(v=>v.trim())){
       localStorage.setItem(draftKey,JSON.stringify({version:draftVersion,answers}));
       draft.notice='三题文字已保留在当前浏览器。取消勾选会删除本机草稿，保留本页作答。';
     }else{
       localStorage.removeItem(draftKey);
       draft.pending=null;
       draft.notice=draft.keep?'输入作答后将自动保留草稿。':'本机草稿已清除。';
     }
   }catch{
     draft.notice=draft.keep?'无法保留最新草稿，请及时保存说明并下载。':'无法清除本机草稿，换人前请清除此网站的浏览器数据。';
     draft.keep=false;
   }
   paintDraft();
 }
 function paintDraft(){
   const keep=$('nna16KeepDraft'),pending=!!draft.pending;
   keep.checked=draft.keep;
   keep.disabled=pending;
   $('nna16DraftJump').hidden=$('nna16DraftRestore').hidden=!pending;
   $('nna16DraftClear').textContent=pending?'清除本机草稿':'换人清空作答和草稿';
   const status=$('nna16DraftStatus');
   const text=draft.notice||(pending?'此浏览器有一份本课草稿。可以恢复并继续保留，或清除旧草稿。':'默认仅在本页保留作答，刷新会清空。');
   if(status.textContent!==text)status.textContent=text;
 }
 function draftControls(){
   return `<div class="nna16-draft"><div class="course-actions">
     <label><input id="nna16KeepDraft" type="checkbox" autocomplete="off" aria-describedby="nna16DraftHelp nna16DraftStatus">在这台电脑保留草稿</label>
     ${button('draft-restore','恢复草稿并继续保留','id="nna16DraftRestore" hidden')}
     ${button('draft-clear','换人清空作答和草稿','id="nna16DraftClear"')}
   </div><small id="nna16DraftHelp">只保留三题文字，不含下方个人信息、代码或输出。共用电脑请在离开前清空。</small>
   <small id="nna16DraftStatus" role="status"></small></div>`;
 }
 function restoreDraft(){
   if(!draft.pending)return;
   const r=state.reflection;
   if(answerKeys.some(k=>r[k])&&!window.confirm('恢复草稿会覆盖本页三题的作答，是否继续？'))return;
   answerKeys.forEach((k,i)=>{r[k]=draft.pending[i];});
   r.saved=null;
   draft.pending=null;
   draft.keep=true;
   draft.notice='草稿已恢复，将继续保留修改。下载前请重新保存说明。';
   drawReflection();
   $('nna16Answer-'+answerKeys[0]).focus();
 }
 function clearDraft(){
   if(!draft.pending){
     const r=state.reflection;
     for(const k of answerKeys)r[k]='';
     for(const k of Object.keys(studentLabels))r.student[k]='';
     r.saved=null;
     drawReflection();
   }
   draft.keep=false;
   writeDraft();
   $('nna16KeepDraft').focus();
 }
 function savedReflection(){const r=state.reflection;return !!(r.saved&&Object.keys(reflectionLabels).every(k=>r[k]===r.saved[k])&&Object.keys(studentLabels).every(k=>r.student[k]===r.saved.student[k]));}
 function reflectionStatus(text){const n=$('nna16ReflectionState');if(n)n.textContent=text;}
 function drawReflection(){$('nna16Reflection').innerHTML=`<section class="nna16-note" aria-labelledby="nna16ReflectionTitle"><h3 id="nna16ReflectionTitle">用自己的话解释本课</h3><p class="nna16-response-intro">请独立作答，写出理由或计算过程；暂时不懂可以写出具体疑问。先保存，再下载TXT交给老师。</p>${draftControls()}<div class="nna16-student-fields">${Object.entries(studentLabels).map(([k,label])=>`<label for="nna16Student-${k}" class="course-field">${label}（选填）<input type="text" id="nna16Student-${k}" data-nna16-student="${k}" value="${esc(state.reflection.student[k])}" autocomplete="off" maxlength="80"></label>`).join('')}</div>${Object.entries(reflectionLabels).map(([k,label])=>`<label for="nna16Answer-${k}" class="course-field nna16-response-question">${esc(label)}<textarea id="nna16Answer-${k}" data-nna16-reflection="${k}" autocomplete="off" rows="4" placeholder="写下你的判断、计算过程或具体疑问" aria-describedby="nna16ReflectionState"></textarea></label>`).join('')}<div class="course-actions">${button('reflection-save','保存这份说明')}</div><p id="nna16ReflectionState" role="status">${savedReflection()?'已保存这份说明，可以下载TXT交给老师。':state.reflection.saved?'回答或学生信息有未保存的修改，请重新保存。':'尚未保存。完成三道题后点击“保存这份说明”，再下载学习记录TXT。'}</p></section>`;
   for(const k of answerKeys)$('nna16Answer-'+k).value=state.reflection[k];
   paintDraft();
 }
 function saveReflection(){const r=state.reflection,keys=Object.keys(reflectionLabels),missing=keys.find(k=>!r[k].trim());root.querySelectorAll('[data-nna16-reflection]').forEach(n=>n.removeAttribute('aria-invalid'));if(missing){reflectionStatus('请先填写第'+(keys.indexOf(missing)+1)+'题；不确定可以写出具体疑问，再保存这份说明。');const n=root.querySelector('[data-nna16-reflection="'+missing+'"]');n.setAttribute('aria-invalid','true');n.focus();return;}r.saved={...Object.fromEntries(keys.map(k=>[k,r[k]])),student:{...r.student},savedAt:new Date().toISOString()};reflectionStatus('已保存这份说明，可以下载TXT交给老师。');}
 function savedAnswers(){const record=state.reflection.saved;return record?Object.entries(reflectionLabels).map(([key,question])=>({question,answer:record[key]})):[];}
 function responseMarkdown(){const r=state.reflection,record=r.saved||r;return '## 用自己的话解释本课\n\n'+(r.saved?(savedReflection()?'以下为已保存的回答。':'以下为上次已保存的回答；页面另有未保存修改。'):'以下为尚未保存的草稿。')+'\n\n'+Object.entries(studentLabels).map(([k,label])=>label+'：'+(record.student[k]||'未填写')).join('\n\n')+'\n\n'+Object.entries(reflectionLabels).map(([k,label])=>'### '+label+'\n\n学生回答：\n\n'+(record[k]||'尚未作答')).join('\n\n');}
 function textRecord(){const record=state.reflection.saved;const savedAt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(record.savedAt));return ['省实 AI · 神经网络与生成','第'+C.number+'课：'+C.title,'用自己的话解释本课','',...Object.entries(studentLabels).map(([k,label])=>label+'：'+(record.student[k]||'未填写')),'保存时间：'+savedAt+'（北京时间）','','以下为学生主动保存的回答。',...savedAnswers().flatMap(({question,answer})=>['','────────────────────',question,'','学生回答：',answer]),'','────────────────────','本文件仅收录题目、学生信息和已保存的回答。'].join('\n').replace(/\r?\n/g,'\r\n');}
 function downloadResponses(){if(!state.reflection.saved||!savedReflection()){reflectionStatus(state.reflection.saved?'回答或学生信息有未保存的修改，请先点击“保存这份说明”，再下载TXT。':'请先填写三道题并点击“保存这份说明”，再下载学习记录TXT。');$('nna16ReflectionState').scrollIntoView?.({block:'center'});return;}const safe=v=>v.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/g,'').slice(0,40),who=['classroom','number','name'].map(k=>safe(state.reflection.saved.student[k].trim())).filter(Boolean).join('-');download('notes','第'+C.number+'课-学习记录'+(who?'-'+who:'')+'.txt');}
 function evidence(){return{format:'神经网络与生成第16课讲义与短Python',reference:K.snapshot(C.reference),visual:visual.evidence(),reflection:{...state.reflection,questions:{...reflectionLabels},savedAnswers:savedAnswers(),confirmed:!!savedReflection()},cells:state.cells.map(c=>({id:c.id,status:c.status,execution:c.execution,stale:c.stale,source:c.source,outputs:K.snapshot(c.outputs)}))};}
 function notebook(){const out=[];C.chapters.forEach((chapter,i)=>{out.push({cell_type:'markdown',metadata:{},source:[chapterMarkdown(chapter)+'\n']});for(const c of state.cells.filter(c=>c.chapter===i)){out.push({cell_type:'markdown',metadata:{},source:[`### ${c.title}\n\n${c.task}\n\n${c.explain}\n\n状态：${c.status}${c.stale?'；历史输出已过期':''}\n`]});out.push({cell_type:'code',metadata:{shengshi:{stale:c.stale,status:c.status}},source:c.source.split('\n').map((s,j,a)=>s+(j<a.length-1?'\n':'')),execution_count:c.execution,outputs:K.snapshot(c.outputs)});}});out.push({cell_type:'markdown',metadata:{},source:[responseMarkdown()+'\n']});out.push({cell_type:'markdown',metadata:{},source:['## 我的学习记录\n\n### 可核对的运行记录\n\n```json\n'+JSON.stringify(evidence(),null,2)+'\n```\n']});return {nbformat:4,nbformat_minor:5,metadata:{kernelspec:{display_name:'Python 3',language:'python',name:'python3'},language_info:{name:'python',version:'3.12'},shengshi:{course:'神经网络与生成 / 注意力与Transformer怎样联系上下文？',evidence:evidence()}},cells:out.map((c,i)=>({id:'nna16-'+i,...c}))};}
 function download(kind,filename){const body=kind==='notebook'?JSON.stringify(notebook(),null,2):'\ufeff'+textRecord(),url=URL.createObjectURL(new Blob([body],{type:kind==='notebook'?'application/x-ipynb+json':'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=filename||'注意力与Transformer怎样联系上下文-我的Notebook.ipynb';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function runChecked(ids,reset=false){if(state.busy)return;if(ids.length===1){const c=cell(ids[0]),missing=c.requires.find(id=>{const r=cell(id);return r.execution===null||r.stale||r.status!=='运行完成';});if(missing){const text='请先运行'+cell(missing).title+'，再运行本格。';runNotice(c.id,text,true,missing);message(text,true);return;}}run(ids,reset);}
 function render(){if(!active||!root)return;root.innerHTML=`<div class="course-lesson-top"><div><p class="course-kicker">神经网络与生成 / 第16课 · 讲义与短Python</p><h1 id="nna16Title" tabindex="-1">${esc(C.title)}</h1></div>${button('back','课程路线')}</div><div class="ml-reading-intro"><p><b>本课问题：一个位置怎样汇总其他位置的信息，形成结合上下文的表示？</b></p><p>用三个词和小矩阵，算清一次注意力，再联系位置、遮挡和Transformer结构。28行短Python核对实际结果。</p>${button('draft-jump','有本机草稿，前往恢复或清除','id="nna16DraftJump" hidden')}</div><nav class="ml-chapter-nav" aria-label="第16课章节">${C.chapters.map((c,i)=>`<a href="#nna16Chapter-${i}">${String(i+1).padStart(2,'0')} ${esc(c.short)}</a>`).join('')}</nav><article class="ml-textbook nna16-textbook">${C.chapters.map((c,i)=>`<section class="ml-chapter" id="nna16Chapter-${i}"><header><span class="course-tag">${String(i+1).padStart(2,'0')} · 建议${c.duration}</span><h2>${esc(c.title)}</h2></header>${c.html}</section>`).join('')}</article><details class="course-teacher"><summary>教师说明</summary><p>五节45分钟。三词学生/阅读或整理/图书，X人为二维；WQ[[1,0],[1,1]]、WK[[1,1],[0,1]]、WV[[1,0],[.5,1]]，共12投影权重无偏置；本课新表不是前课训练成果。每词x可查看QKV完整2分量计算。默认图书q(1,1)，点积2/3/1、除√2，权重约.283995/.575975/.140029，z(1.217973,.716005)；整理上下文z(.735673,.380015)。四阶段匹配/Softmax/贡献/汇总逐步显示，可选真实查询行与来源，双向无位置，非余弦、权重非答案置信，输出非类别。√dk方差解释含独立/均值0方差1近似假设；矩阵尺寸明确。上下文对照同词x/q不变而k/v变。无位置双向注意力对同步排列等变，前两词交换后末词z不变；人为位置P演示(.2/.4)可区分。因果遮挡独立，先未来−∞再softmax，未来权重0、自己可见，末词无未来不强求变化。Transformer结构采用后归一化、两个残差与LN、FFN、注意力输出投影，多头各自参数，均概念图非完整执行。三格28行NumPy真实前向，无helper/前课依赖，causal开关和query可改，图代码独立。后台/离开停动画和代码、减少动态完成、菜单保留，刷新后仅可恢复主动保留的三题文字。三题主动保存、TXT无代码、Notebook完整推导/实际输出/QKV与遮挡位置快照，本地资源无需客户端Python。</p></details>`;
 $('nna16PythonControls').innerHTML=`<section class="ml-toolbar" aria-label="Python运行控制">${button('all','按顺序运行本课代码')}${button('restart-all','清空变量并从头运行本课代码')}${button('stop','停止运行')}${button('reset','只清空Python变量')}${button('restore',state.restoreArmed?'确认恢复初始代码与输出':'恢复本课初始代码')}<p id="nna16Status" role="status">${esc(state.message)}</p><small>参考图表供阅读；下方只显示当前代码实际运行的输出。</small></section>`;
 for(const c of state.cells){root.querySelector(`[data-nna16-code-slot="${c.id}"]`).innerHTML=codeCard(c);paintOutput(c);if(c.notice)runNotice(c.id,c.notice.text,c.notice.error,c.notice.destination);}root.querySelectorAll('[data-tex]').forEach(n=>window.katex?.render(n.dataset.tex,n,{displayMode:true,throwOnError:false,strict:'ignore'}));visual.mount(root);drawReflection();controls();}
 function bind(){if(bound.has(root))return;bound.add(root);
 root.addEventListener('input',e=>{if(!active)return;const n=e.target,id=n.dataset.nna16Code;if(id){const c=cell(id);c.source=n.value;if(c.execution!==null){c.stale=true;c.status='代码已修改，尚未重新运行';paintOutput(c);}markLater(id);message('代码已修改，请重跑本格及依赖格。');}const k=n.dataset.nna16Reflection,studentKey=n.dataset.nna16Student;if(k){state.reflection[k]=n.value;if(draft.keep)writeDraft();n.removeAttribute('aria-invalid');}if(studentKey)state.reflection.student[studentKey]=n.value;if(k||studentKey)reflectionStatus(savedReflection()?'内容与已保存说明一致，可以下载TXT。':'回答或学生信息已修改，请重新保存这份说明后再下载TXT。');});
 root.addEventListener('change',e=>{
   if(!active||e.target.id!=='nna16KeepDraft'||draft.pending)return;
   draft.keep=e.target.checked;
   writeDraft();
 });
 root.addEventListener('keydown',e=>{if(!active)return;const n=e.target,id=n.dataset.nna16Code;if(id&&e.ctrlKey&&e.key==='Enter'){e.preventDefault();runChecked([id]);}if(id&&e.key==='Tab'){e.preventDefault();const a=n.selectionStart,b=n.selectionEnd;n.value=n.value.slice(0,a)+'    '+n.value.slice(b);n.selectionStart=n.selectionEnd=a+4;n.dispatchEvent(new Event('input',{bubbles:true}));}});
 root.addEventListener('click',e=>{if(!active)return;const n=e.target.closest('[data-nna16-action]');if(!n||n.disabled)return;const a=n.dataset.nna16Action;if(a==='back'){window.Courses.showNeuralOutline();return;}
 if(a==='run')runChecked([n.dataset.cell]);if(a==='all'||a==='restart-all')runChecked(state.cells.map(c=>c.id),a==='restart-all');if(a==='stop')stop();if(a==='reset')stop('Python变量已清空，历史输出标过期。');if(a==='run-help'){const target=$('nna16Cell-'+n.dataset.destination);if(target?.closest('details'))target.closest('details').open=true;target?.scrollIntoView?.({block:'start'});target?.querySelector('[data-nna16-action="run"]')?.focus?.({preventScroll:true});}
 if(a==='restore'){if(!state.restoreArmed){state.restoreArmed=true;n.textContent='确认恢复初始代码与输出';message('再次点击恢复代码和输出，已填说明保留。');return;}stop();state.cells=fresh();state.restoreArmed=false;state.message='代码已恢复，已填说明保留。';render();}
 if(a==='draft-jump')$('nna16DraftRestore').focus();
 if(a==='draft-restore')restoreDraft();
 if(a==='draft-clear')clearDraft();
 if(a==='reflection-save')saveReflection();if(a==='download')download('notebook');if(a==='notes-download')downloadResponses();
 });}
 function deactivate(){visual.deactivate();if(state.busy)stop('已离开本课，代码停止并清空变量。');active=false;root=null;}
 function suspend(){visual.pause();if(active&&state.busy)stop('页面离开前台，代码已停止，历史输出标过期。');}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});window.addEventListener('blur',suspend);window.addEventListener('pagehide',()=>python.stop());
 window.addEventListener('storage',e=>{
   if(e.key!==draftKey&&e.key!==null)return;
   draft.keep=false;
   readDraft();
   if(active)paintDraft();
 });
 window.NNAttentionCourse={mount(element){root=element;active=true;if(!draft.keep)readDraft();bind();render();},deactivate,canLeave(){return true;},get active(){return active;}};
})();

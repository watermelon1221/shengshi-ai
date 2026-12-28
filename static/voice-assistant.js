'use strict';
(() => {
  const $=id=>document.getElementById(id),C=window.VoiceAssistantCore,timer=new C.Timer();
  let active=false,ready=true,recording=false,starting=false,recognizing=false,epoch=0,rec=null,controller=null,clock=null;
  let pending='',last='',notes=[],history=[],math=null,noteId=0;
  const status=text=>$('vaStatus').textContent=text;
  function say(text){if(!$('vaRead').checked||!active||recording||starting)return;try{window.speechSynthesis?.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='zh-CN';window.speechSynthesis?.speak(u);}catch{}}
  function reply(text){history.push({who:'assistant',text});history=history.slice(-30);renderHistory();say(text);}
  function renderHistory(){const root=$('vaHistory');root.replaceChildren();for(const item of history){const row=document.createElement('div');row.className='va-message '+item.who;const label=document.createElement('b');label.textContent=item.who==='user'?'你':'助手';const p=document.createElement('p');p.textContent=item.text;row.append(label,p);root.append(row);}root.scrollTop=root.scrollHeight;}
  function controls(){
    $('vaMic').disabled=!ready||recognizing||starting;
    $('vaMic').textContent=starting?'正在打开麦克风…':recording?'说完了，识别文字':'点击说话';
    $('vaExecute').disabled=recognizing||recording||starting||!$('vaInput').value.trim();
    $('vaInput').disabled=recognizing||recording||starting;
    $('vaCancel').hidden=!(starting||recording||recognizing);
    $('vaMic').setAttribute('aria-pressed',String(recording));
    $('vaExamples').querySelectorAll('button').forEach(b=>b.disabled=recording||starting||recognizing);
  }
  function renderTimer(){
    const sec=Math.ceil(timer.left()/1000);$('vaTime').textContent=`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;
    $('vaTimerState').textContent={idle:'还没有计时',running:'正在倒计时',paused:'已暂停',done:'时间到！'}[timer.state];
    $('vaPause').textContent=timer.state==='paused'?'继续计时':'暂停计时';$('vaPause').disabled=!['running','paused'].includes(timer.state);$('vaReset').disabled=timer.state==='idle';
    $('vaTimerCard').classList.toggle('va-done',timer.state==='done');
  }
  function tick(){if(timer.tick()){reply('时间到！你的倒计时已完成。');if(active)status('时间到！倒计时已完成。');else window.ExperienceNavigation?.notify('语音指令助手：时间到，倒计时已完成！');}renderTimer();}
  function renderNotes(){
    $('vaNoteEmpty').hidden=notes.length>0;const root=$('vaNotes');root.replaceChildren();
    for(const note of notes){const row=document.createElement('div');row.className='va-note';const input=document.createElement('textarea');input.value=note.text;input.maxLength=500;input.rows=2;input.setAttribute('aria-label','编辑便签');input.addEventListener('input',()=>note.text=input.value.slice(0,500));const del=document.createElement('button');del.type='button';del.className='va-small';del.textContent='删除';del.addEventListener('click',()=>{notes=notes.filter(n=>n.id!==note.id);renderNotes();});row.append(input,del);root.append(row);}
    $('vaExport').disabled=!notes.length;
  }
  function act(result){
    $('vaChoices').replaceChildren();
    if(result.type==='ask'){pending=result.pending;reply(result.message);return;}
    if(result.type==='error'){reply(result.message);return;}
    pending='';
    if(result.type==='cancel-pending'){reply('已取消这条未完成的指令。');return;}
    if(result.type==='choices'){reply(result.message);for(const choice of result.choices){const b=document.createElement('button');b.type='button';b.textContent=choice.name;b.addEventListener('click',()=>act({type:'navigate',id:choice.id,name:choice.name}));$('vaChoices').append(b);}return;}
    if(result.type==='navigate'){if(window.ExperienceNavigation?.openTask(result.id)!==true){reply('当前页面正在处理任务，请稍后再打开。');return;}reply(`已打开“${result.name}”。回到语音指令助手可以继续使用。`);return;}
    if(result.type==='math'){math=result;$('vaEquation').textContent=`${result.expression} = ${result.value}`;$('vaMathEmpty').hidden=true;last='math';reply(`${result.expression}，等于 ${result.value}。`);return;}
    if(result.type==='note'){if(notes.length>=20){reply('最多保留20条便签，请先导出或删除一些。');return;}notes.push({id:++noteId,text:result.text});renderNotes();last='note';reply('记好了：'+result.text);return;}
    if(result.type==='notes'){reply(notes.length?`这里有${notes.length}条便签，可在卡片中编辑、删除或导出。`:'还没有便签。可以说“记一下，明天带科学课本”。');$('vaNotesCard').scrollIntoView?.({behavior:'smooth',block:'nearest'});return;}
    if(result.type==='timer'){
      last='timer';tick();
      if(result.action==='start'){if(['running','paused'].includes(timer.state)){reply('已有一个倒计时，请先取消当前计时，再开始新的计时。');return;}timer.start(result.seconds);reply(`已开始${result.seconds}秒倒计时。可以说“暂停一下”或“还剩多久”。`);}
      if(result.action==='pause')reply(timer.pause()?'计时已暂停。':'目前没有正在运行的倒计时。');
      if(result.action==='resume')reply(timer.resume()?'继续计时。':'目前没有暂停的倒计时。');
      if(result.action==='cancel'){timer.cancel();reply('倒计时已取消。');}
      if(result.action==='status')reply(timer.state==='idle'?'还没有设置倒计时。':`还剩${Math.ceil(timer.left()/1000)}秒，${timer.state==='paused'?'已暂停':timer.state==='done'?'已结束':'正在计时'}。`);
      renderTimer();
    }
  }
  function execute(){if(!active||recording||starting||recognizing)return;const text=$('vaInput').value.trim();if(!text)return;history.push({who:'user',text});$('vaInput').value='';act(C.parse(text,window.ExperienceNavigation?.tasks()||[],{pending,last}));controls();}
  async function cleanup(old=rec){if(rec===old)rec=null;if(!old)return;clearTimeout(old.limit);old.node&&(old.node.port.onmessage=null);for(const node of [old.source,old.node,old.gain])try{node?.disconnect();}catch{}old.stream?.getTracks().forEach(t=>t.stop());try{await old.context?.close();}catch{}}
  function cancel(){epoch++;controller?.abort();controller=null;recording=starting=recognizing=false;cleanup();$('vaLevel').value=0;controls();}
  async function start(){
    if(!active||!ready||recording||starting||recognizing)return;
    const token=++epoch;starting=true;controls();status('请允许麦克风，说完后点击“说完了，识别文字”。');
    window.speechSynthesis?.cancel();
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('当前地址无法使用麦克风，请在本机localhost或HTTPS访问；也可以直接打字。');
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      if(token!==epoch||!active){stream.getTracks().forEach(t=>t.stop());return;}
      const AudioCtx=window.AudioContext||window.webkitAudioContext;
      if(!AudioCtx){stream.getTracks().forEach(t=>t.stop());throw Error('当前浏览器不支持录音，请使用新版Edge或Chrome，或直接打字。');}
      const session={stream,chunks:[],bytes:0};rec=session;const context=new AudioCtx();session.context=context;await context.resume();
      if(token!==epoch||!active){await cleanup(session);return;}
      await context.audioWorklet.addModule('/static/voice-dino-processor.js?v=1.12');
      if(token!==epoch||!active){await cleanup(session);return;}
      const node=new AudioWorkletNode(context,'dino-pcm'),source=context.createMediaStreamSource(stream),gain=context.createGain();gain.gain.value=0;
      Object.assign(session,{node,source,gain});
      session.limit=setTimeout(()=>{if(token===epoch&&recording)finish();},20000);
      for(const track of stream.getTracks())track.addEventListener?.('ended',()=>{if(token===epoch&&(recording||starting)){cancel();status('麦克风连接已中断，可以重新录音或直接打字。');}},{once:true});
      node.port.onmessage=event=>{if(token!==epoch||!recording||!rec)return;const {pcm,level}=event.data;if(rec.bytes+pcm.byteLength>640000){finish();return;}rec.chunks.push(pcm);rec.bytes+=pcm.byteLength;$('vaLevel').value=Math.min(1,level*5);status(`正在听 · ${(rec.bytes/32000).toFixed(1)}秒 / 20秒 · 说完请点击识别`);if(rec.bytes>=640000)finish();};
      source.connect(node);node.connect(gain);gain.connect(context.destination);starting=false;recording=true;controls();status('正在听，请说一句指令。');
    }catch(error){if(token===epoch){cancel();status(error.name==='NotAllowedError'?'麦克风未获允许。可在浏览器地址栏允许麦克风，或直接打字。':error.message||'无法开启麦克风，可以直接打字。');}}
  }
  async function finish(){
    if(!recording||!rec)return;
    const token=epoch,parts=rec.chunks;recording=false;recognizing=true;controls();await cleanup();$('vaLevel').value=0;
    if(token!==epoch||!active)return;
    const body=new Blob(parts,{type:'application/octet-stream'});
    if(body.size<16000){recognizing=false;controls();status('录音太短，请说完整的一句话后再识别。');return;}
    const requestController=new AbortController();controller=requestController;const timeout=setTimeout(()=>requestController.abort(),60000);status('正在本机识别…首次使用需要加载模型。');
    let recognized=false;
    try{
      const response=await fetch('/api/voice-assistant/transcribe',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body,signal:requestController.signal});
      const data=await window.readExperienceJSON(response);
      if(token!==epoch||!active)return;
      if(!response.ok)throw Error(typeof data?.detail==='string'?data.detail:'识别失败，请重试。');
      if(typeof data?.text!=='string'||!data.text.trim())throw Error('未识别到文字，请重新录音或直接打字。');
      $('vaInput').value=data.text;status('识别完成：请检查下面的文字，可修改后点击“执行指令”。');
      recognized=true;
    }
    catch(error){
      if(token!==epoch||!active)return;
      if(error.name==='AbortError')status('识别已取消或超时，可以重试或直接打字。');
      else status(error instanceof TypeError?'无法连接语音服务，请重试或直接打字。':error.message);
    }
    finally{clearTimeout(timeout);if(token===epoch){recognizing=false;controller=null;controls();if(recognized)$('vaInput').focus();}}
  }
  $('vaMic').addEventListener('click',()=>recording?finish():start());
  $('vaCancel').addEventListener('click',()=>{cancel();status('录音或识别已取消。');});
  $('vaForm').addEventListener('submit',event=>{event.preventDefault();execute();});$('vaInput').addEventListener('input',controls);
  $('vaInput').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();execute();}});
  $('vaExamples').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{$('vaInput').value=b.dataset.command;controls();$('vaInput').focus();status('示例已填入，点击执行，也可以改成你自己的指令。');}));
  $('vaPause').addEventListener('click',()=>act({type:'timer',action:timer.state==='paused'?'resume':'pause'}));$('vaReset').addEventListener('click',()=>act({type:'timer',action:'cancel'}));
  $('vaExport').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([notes.map((n,i)=>`${i+1}. ${n.text}`).join('\n\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='省实AI-我的便签.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  $('vaClearHistory').addEventListener('click',()=>{history=[];pending='';renderHistory();reply('执行记录已清空。倒计时和便签仍保留在当前页面。');});
  function deactivate(){active=false;cancel();window.speechSynthesis?.cancel();}
  window.addEventListener('blur',()=>{if(recording||starting||recognizing){cancel();status('已停止录音。回到页面后请重新点击说话。');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel();window.speechSynthesis?.cancel();}else tick();});window.addEventListener('pagehide',deactivate);
  window.VoiceAssistant={activate(available=true){active=true;ready=available;tick();if(!clock)clock=setInterval(tick,250);if(!history.length)reply('你好！你可以让我打开项目、倒计时、计算或记事。先试一句，也可以点击下方示例。');controls();status(ready?'点麦克风说一句，或直接在下方打字。':'本地语音模型未就绪，仍可用文字执行指令。');},deactivate};
  renderTimer();renderNotes();controls();
})();

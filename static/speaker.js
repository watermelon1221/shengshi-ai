'use strict';
(() => {
  const $=id=>document.getElementById(id);
  let active=false,ready=true,busy=false,epoch=0,session='',profiles=[],recorder=null,controller=null,timer=null;
  const clips={enroll:null,compare:null},urls={enroll:'',compare:''};
  const status=(message)=>{$('speakerStatus').textContent=message;};
  function controls(){
    $('speakerWorkspace').querySelectorAll('button,input,select').forEach(node=>node.disabled=busy||!ready);
    $('speakerRegister').disabled=busy||!ready||!clips.enroll;
    $('speakerCompare').disabled=busy||!ready||!clips.compare||!$('speakerTarget').value;
    $('speakerCancel').hidden=!busy;
    $('speakerCancel').disabled=false;
    $('speakerThresholdValue').textContent=Number($('speakerThreshold').value).toFixed(2);
    $('speakerName').disabled=busy||!ready||Boolean($('speakerAddTo').value);
    $('speakerRegister').firstChild.textContent=$('speakerAddTo').value?'补充登记这个声音':'登记这个声音';
  }
  async function request(path,options={}){
    const currentEpoch=epoch;
    const headers={...options.headers};if(session)headers.Authorization=`Bearer ${session}`;
    let response;
    try { response=await fetch(path,{...options,headers,signal:controller?.signal}); }
    catch (error) {
      if(error.name==='AbortError')throw error;
      throw new Error('无法连接声纹服务，请检查本机服务后重试。');
    }
    const value=await window.readExperienceJSON(response);
    if(currentEpoch!==epoch)throw new DOMException('操作已取消','AbortError');
    if(!response.ok){
      if(response.status===401){session='';profiles=[];clearResult();renderProfiles();}
      throw new Error(typeof value?.detail==='string'?value.detail:'操作未完成，请重试。');
    }
    return value;
  }
  async function ensureSession(){
    if(session)return;
    const result=await request('/api/speaker/session',{method:'POST'});
    if(!result?.session)throw new Error('未能开启声纹体验，请重试。');
    session=result.session;
  }
  async function refresh(){
    await ensureSession();
    const result=await request('/api/speaker/profiles');
    if(!Array.isArray(result?.profiles))throw new Error('声纹列表读取失败，请重新刷新。');
    profiles=result.profiles;renderProfiles();
  }
  function option(value,text){const node=document.createElement('option');node.value=value;node.textContent=text;return node;}
  function renderProfiles(){
    const selected=$('speakerTarget').value,add=$('speakerAddTo').value;
    $('speakerTarget').replaceChildren(option('','请选择已登记声纹'));
    $('speakerAddTo').replaceChildren(option('','新建声纹'));
    const root=$('speakerProfiles');root.replaceChildren();
    $('speakerProfileCount').textContent=`${profiles.length} / 12 个声纹`;
    for(const profile of profiles){
      $('speakerTarget').append(option(profile.id,`${profile.name} · ${profile.sample_count} 段`));
      if(profile.sample_count<3)$('speakerAddTo').append(option(profile.id,`补充：${profile.name}（${profile.sample_count}/3）`));
      const row=document.createElement('div');row.className='sp-profile';
      const name=document.createElement('strong');name.textContent=profile.name;
      const detail=document.createElement('span');detail.textContent=`${profile.sample_count} 段登记录音`;
      const remove=document.createElement('button');remove.className='sp-remove';remove.type='button';remove.textContent='删除';remove.setAttribute('aria-label',`删除 ${profile.name} 的声纹`);
      remove.addEventListener('click',()=>action(async()=>{await request(`/api/speaker/profiles/${profile.id}`,{method:'DELETE'});clearResult();await refresh();status('已删除此声纹。');}));
      row.append(name,detail,remove);root.append(row);
    }
    if(!profiles.length){const empty=document.createElement('p');empty.className='sp-empty';empty.textContent='还没有登记声纹。先录一段声音，留下你的声音名片。';root.append(empty);}
    $('speakerTarget').value=profiles.some(p=>p.id===selected)?selected:(profiles[0]?.id||'');
    $('speakerAddTo').value=profiles.some(p=>p.id===add&&p.sample_count<3)?add:'';
    controls();
  }
  function clearResult(){$('speakerResult').hidden=true;$('speakerResult').removeAttribute('data-match');}
  function clearClip(kind){
    if(urls[kind])URL.revokeObjectURL(urls[kind]);urls[kind]='';clips[kind]=null;
    const player=$(kind==='enroll'?'speakerEnrollAudio':'speakerCompareAudio');player.pause();player.removeAttribute('src');player.hidden=true;
    if(kind==='compare')clearResult();controls();
  }
  function clip(kind,blob){
    if(urls[kind])URL.revokeObjectURL(urls[kind]);
    clips[kind]=blob;urls[kind]=URL.createObjectURL(blob);
    const player=$(kind==='enroll'?'speakerEnrollAudio':'speakerCompareAudio');player.src=urls[kind];player.hidden=false;
    if(kind==='compare')clearResult();controls();
  }
  function cancel(message='操作已取消，麦克风已关闭。'){
    epoch++;clearInterval(timer);timer=null;recorder?.close();recorder=null;controller?.abort();controller=null;busy=false;
    $('speakerRecording').hidden=true;status(message);controls();
  }
  async function action(task){
    if(busy||!ready)return;busy=true;const token=epoch;controller=new AbortController();controls();
    try{await task(token);}
    catch(error){if(token===epoch){const messages={NotAllowedError:'麦克风权限未允许，请在地址栏授权后再试。',NotFoundError:'没有找到麦克风，请连接设备后再试。',NotReadableError:'麦克风正被其他程序占用，请关闭后再试。'};status(messages[error.name]||error.message||'操作没有完成，请重试。');}}
    finally{if(token===epoch){busy=false;controller=null;controls();}}
  }
  async function record(kind){await action(async token=>{
    for(const id of ['speakerEnrollAudio','speakerCompareAudio'])$(id).pause();clearClip(kind);
    status('正在开启麦克风…');const opened=await window.WorkshopAudio.open();
    if(token!==epoch||!active){opened.close();return;}recorder=opened;
    let remaining=5;$('speakerRecording').hidden=false;$('speakerRecording').textContent='正在录音 · 5 秒';
    status('请自然、连续说话。录音会在 5 秒后自动停止。');
    timer=setInterval(()=>{remaining=Math.max(0,remaining-1);$('speakerRecording').textContent=`正在录音 · ${remaining} 秒`;},1000);
    try{const blob=await opened.record(5000);if(token===epoch){clip(kind,blob);status('录音已准备好。可先试听，再点击登记或开始比对。');}}
    finally{opened.close();if(recorder===opened)recorder=null;if(token===epoch){clearInterval(timer);timer=null;$('speakerRecording').hidden=true;}}
  });}
  async function convert(file){
    if(file.size>8*1024*1024)throw new Error('声音文件不能超过 8 MB。');
    const Context=window.AudioContext||window.webkitAudioContext;if(!Context)throw new Error('浏览器不支持音频转换，请使用新版 Edge 或 Chrome。');
    const context=new Context();
    try{
      const decoded=await context.decodeAudioData(await file.arrayBuffer());
      if(decoded.duration<2||decoded.duration>10)throw new Error('请选择 2–10 秒的单人讲话录音。');
      const length=Math.floor(decoded.duration*16000),buffer=new ArrayBuffer(44+length*2),view=new DataView(buffer);
      const word=(offset,text)=>Array.from(text).forEach((letter,i)=>view.setUint8(offset+i,letter.charCodeAt(0)));
      word(0,'RIFF');view.setUint32(4,36+length*2,true);word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,16000,true);view.setUint32(28,32000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);word(36,'data');view.setUint32(40,length*2,true);
      const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i));
      for(let i=0;i<length;i++){
        const position=i*decoded.sampleRate/16000,left=Math.floor(position),mix=position-left;
        const value=channels.reduce((sum,ch)=>sum+ch[left]*(1-mix)+(ch[Math.min(left+1,ch.length-1)]||0)*mix,0)/channels.length;
        view.setInt16(44+i*2,Math.max(-1,Math.min(1,value))*32767,true);
      }
      return new Blob([buffer],{type:'audio/wav'});
    }finally{await context.close();}
  }
  for(const kind of ['enroll','compare']){
    $(kind==='enroll'?'speakerRecordEnroll':'speakerRecordCompare').addEventListener('click',()=>record(kind));
    const input=$(kind==='enroll'?'speakerFileEnroll':'speakerFileCompare');
    input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';if(!file)return;action(async token=>{clearClip(kind);const blob=await convert(file);if(token===epoch){clip(kind,blob);status('音频已准备好，可以试听。');}});});
  }
  $('speakerRegister').addEventListener('click',()=>action(async()=>{
    const profileId=$('speakerAddTo').value,existing=profiles.find(p=>p.id===profileId),name=existing?.name||$('speakerName').value.trim();
    if(!name)throw new Error('请先填写声纹名称。');await ensureSession();
    status('正在提取并登记声纹…');const form=new FormData();form.append('name',name);form.append('profile_id',profileId);form.append('sample',clips.enroll,'enroll.wav');
    const result=await request('/api/speaker/enroll',{method:'POST',body:form});await refresh();$('speakerTarget').value=result.profile.id;
    clearClip('enroll');clearResult();
    status(`已登记“${result.profile.name}” · ${result.profile.sample_count} 段录音 · 清晰讲话 ${result.quality.speech_duration} 秒。`);
  }));
  $('speakerCompare').addEventListener('click',()=>action(async()=>{
    if(!$('speakerTarget').value)throw new Error('请先登记并选择要比对的声纹。');
    status('正在比对两段声音…');const form=new FormData();form.append('profile_id',$('speakerTarget').value);form.append('threshold',$('speakerThreshold').value);form.append('sample',clips.compare,'compare.wav');
    const result=await request('/api/speaker/compare',{method:'POST',body:form});
    $('speakerResult').hidden=false;$('speakerResult').dataset.match=String(result.match);
    $('speakerVerdict').textContent=result.match?'声音相似，达到比对阈值':'声音差异较大，未达到比对阈值';
    $('speakerScore').textContent=result.similarity.toFixed(3);$('speakerScoreBar').style.width=`${Math.max(0,result.similarity)*100}%`;
    $('speakerComparedName').textContent=`与“${result.name}”比对 · 阈值 ${result.threshold.toFixed(2)}${result.near_threshold?' · 接近阈值，建议再录一段核对':''}`;
    $('speakerResultNote').textContent=result.score_note;status(`比对完成 · 清晰讲话 ${result.quality.speech_duration} 秒 · ${result.quality.elapsed_ms} ms`);
  }));
  $('speakerTarget').addEventListener('change',()=>{clearResult();controls();});
  $('speakerAddTo').addEventListener('change',controls);
  $('speakerThreshold').addEventListener('input',()=>{clearResult();controls();});
  $('speakerCancel').addEventListener('click',()=>cancel());
  $('speakerRefresh').addEventListener('click',()=>action(async()=>{await refresh();status('登记列表已更新。');}));
  function deactivate(){active=false;cancel('录音已关闭。');for(const kind of ['enroll','compare'])$(kind==='enroll'?'speakerEnrollAudio':'speakerCompareAudio').pause();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)deactivate();else if(!$('speakerWorkspace').hidden&&!$('experiencePage').hidden)active=true;});
  window.addEventListener('pagehide',()=>{deactivate();for(const value of Object.values(urls))if(value)URL.revokeObjectURL(value);});
  window.SpeakerExperience={activate(modelReady=true){active=true;ready=modelReady;controls();status(ready?'先登记一段讲话，再用另一段声音比对。':'声纹模型未就绪，请完整复制最新便携版。');},deactivate};
  controls();
})();

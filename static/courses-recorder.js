'use strict';
(() => {
  // One bounded, explicitly started recording. Nothing is stored on the server.
  class CourseRecorder {
    constructor(onState, onResult) { this.onState=onState;this.onResult=onResult;this.epoch=0;this.phase='idle';this.session=null;this.controller=null; }
    update(phase,message,level=0){this.phase=phase;this.onState({phase,message,level});}
    async cleanup(session=this.session){
      if(this.session===session)this.session=null;if(!session)return;
      clearTimeout(session.limit);if(session.node)session.node.port.onmessage=null;
      for(const node of [session.source,session.node,session.gain])try{node?.disconnect();}catch{}
      session.stream?.getTracks().forEach(t=>t.stop());try{await session.context?.close();}catch{}
    }
    cancel(message='已取消。可以重新录音，或选择文字备用。'){
      this.epoch++;this.controller?.abort();this.controller=null;this.cleanup();this.update('idle',message);
    }
    async start(){
      if(this.phase!=='idle')return;const token=++this.epoch;
      this.update('starting','请允许麦克风；说完一句话后，点击“说完了，识别文字”。');
      try{
        if(!navigator.mediaDevices?.getUserMedia)throw Error('当前地址无法使用麦克风。请使用本机 localhost 或 HTTPS，也可选择文字备用。');
        const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
        if(token!==this.epoch){stream.getTracks().forEach(t=>t.stop());return;}
        const session={stream,chunks:[],bytes:0};this.session=session;
        const AudioCtx=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtx)throw Error('浏览器不支持录音，请使用新版 Edge / Chrome，或选择文字备用。');
        const context=new AudioCtx();session.context=context;await context.resume();
        if(token!==this.epoch){await this.cleanup(session);return;}
        await context.audioWorklet.addModule('/static/voice-dino-processor.js?v=1.12');
        if(token!==this.epoch){await this.cleanup(session);return;}
        const node=new AudioWorkletNode(context,'dino-pcm'),source=context.createMediaStreamSource(stream),gain=context.createGain();gain.gain.value=0;
        Object.assign(session,{node,source,gain});
        for(const track of stream.getTracks())track.addEventListener?.('ended',()=>{if(token===this.epoch)this.cancel('麦克风连接已中断，请重试或选择文字备用。');},{once:true});
        node.port.onmessage=event=>{
          if(token!==this.epoch||this.phase!=='recording')return;
          const {pcm,level}=event.data;
          if(session.bytes+pcm.byteLength>640000){this.finish();return;}
          session.chunks.push(pcm);session.bytes+=pcm.byteLength;
          this.update('recording',`正在录音 ${(session.bytes/32000).toFixed(1)} / 20 秒 · 说完请点击识别`,Math.min(1,level*5));
          if(session.bytes>=640000)this.finish();
        };
        source.connect(node);node.connect(gain);gain.connect(context.destination);
        this.update('recording','正在听。请说一句指令，然后点击“说完了，识别文字”。');
        session.limit=setTimeout(()=>{if(token===this.epoch)this.finish();},20000);
      }catch(error){if(token===this.epoch)this.cancel(error.name==='NotAllowedError'?'麦克风未获允许。可在地址栏允许麦克风，或选择文字备用。':error.message||'无法录音，请重试或选择文字备用。');}
    }
    async finish(){
      if(this.phase!=='recording'||!this.session)return;
      const token=this.epoch,body=new Blob(this.session.chunks,{type:'application/octet-stream'});
      this.update('recognizing','正在本机识别，首次使用需要加载语音模型…');await this.cleanup();
      if(token!==this.epoch)return;
      if(body.size<16000){this.update('idle','录音太短。请说完整的一句话再识别。');return;}
      const controller=new AbortController();this.controller=controller;const timeout=setTimeout(()=>controller.abort(),60000);
      try{
        const response=await fetch('/api/voice-assistant/transcribe',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body,signal:controller.signal});
        const data=await response.json();if(token!==this.epoch)return;
        if(!response.ok)throw Error(typeof data?.detail==='string'?data.detail:'语音识别失败，请重试。');
        if(typeof data?.text!=='string'||!data.text.trim())throw Error('没有识别出文字，请重试。');
        this.update('idle','识别完成。先核对原始识别文字，再检查准备执行的事情。');this.onResult({text:data.text.slice(0,500),model:data.model||'本地语音模型'});
      }catch(error){
        if(token!==this.epoch)return;
        const message=error.name==='AbortError'?'识别超时或已取消，请重试或选择文字备用。':
          error instanceof SyntaxError||error instanceof TypeError?'无法使用语音识别服务，请检查本机服务或选择文字备用。':error.message;
        this.update('idle',message);
      }
      finally{clearTimeout(timeout);if(token===this.epoch)this.controller=null;}
    }
  }
  window.CourseRecorder=CourseRecorder;
})();

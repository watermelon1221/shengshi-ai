(function(root){
  'use strict';
  const WIDTH=900,HEIGHT=400,FLOOR=320;
  class DinoWorld{
    constructor(random=Math.random){this.random=random;this.reset();}
    reset(){this.phase='ready';this.y=0;this.velocity=0;this.duckTime=0;this.distance=0;this.cleared=0;this.time=0;this.spawn=1;this.obstacles=[];this.nextBird=false;}
    get level(){return Math.min(3,1+Math.floor(this.cleared/5));}
    get crouching(){return this.duckTime>0&&this.y<1;}
    start(){if(['ready','paused'].includes(this.phase))this.phase='running';}
    pause(){if(this.phase==='running')this.phase='paused';}
    jump(){if(this.phase!=='running'||this.y>1)return false;this.velocity=750;this.duckTime=0;return true;}
    duck(){if(this.phase!=='running')return false;this.duckTime=1.35;return true;}
    player(){return {x:117,y:FLOOR-this.y-(this.crouching?27:61),width:this.crouching?65:43,height:this.crouching?27:61};}
    step(dt){
      if(this.phase!=='running')return [];
      dt=Math.max(0,Math.min(.04,dt));this.time+=dt;this.distance+=dt*(22+this.level*3);this.duckTime=Math.max(0,this.duckTime-dt);
      this.velocity-=1500*dt;this.y=Math.max(0,this.y+this.velocity*dt);if(this.y===0)this.velocity=0;
      this.spawn-=dt;const events=[];const speed=255+this.level*22;
      if(this.spawn<=0){
        const bird=this.nextBird;this.nextBird=!this.nextBird;
        this.obstacles.push({x:WIDTH+20,y:bird?FLOOR-68:FLOOR-49,width:bird?48:29,height:bird?28:49,bird,counted:false});
        this.spawn=2.9+this.random()*.45;
      }
      const player=this.player();
      for(const obstacle of this.obstacles){
        obstacle.x-=speed*dt;
        if(player.x+player.width-4>obstacle.x&&player.x+5<obstacle.x+obstacle.width&&player.y+player.height-3>obstacle.y&&player.y+4<obstacle.y+obstacle.height){this.phase='over';events.push('hit');break;}
        if(!obstacle.counted&&obstacle.x+obstacle.width<player.x){obstacle.counted=true;this.cleared++;events.push(this.cleared%5===0?'level':'clear');if(this.cleared>=15){this.phase='won';events.push('won');break;}}
      }
      this.obstacles=this.obstacles.filter(obstacle=>obstacle.x>-90);return events;
    }
  }
  function pixelDino(ctx,world){
    const crouch=world.crouching,x=113,y=FLOOR-world.y;
    ctx.save();ctx.translate(x,y);ctx.fillStyle='#76967e';
    if(crouch){ctx.fillRect(0,-25,48,20);ctx.fillRect(38,-29,31,20);ctx.fillRect(-13,-29,17,10);ctx.fillRect(53,-9,16,4);}
    else{ctx.fillRect(2,-42,31,35);ctx.fillRect(22,-68,32,31);ctx.fillRect(17,-57,13,33);ctx.fillRect(-14,-41,20,9);ctx.fillRect(-20,-49,8,13);ctx.fillRect(30,-29,17,6);ctx.fillRect(42,-25,5,9);ctx.fillRect(40,-37,15,5);}
    const stride=world.phase==='running'&&world.y===0?Math.sin(world.time*15)*5:0;
    ctx.fillRect(7,-7,7,8+stride);ctx.fillRect(25,-7,7,8-stride);ctx.fillRect(7,1+stride,13,4);ctx.fillRect(25,1-stride,13,4);
    ctx.fillStyle='#f8faf2';ctx.fillRect(crouch?57:42,crouch?-25:-61,4,4);ctx.restore();
  }
  class DinoController{
    constructor(){
      this.$=id=>root.document.getElementById(id);this.canvas=this.$('voiceDinoCanvas');this.ctx=this.canvas.getContext('2d');this.world=new DinoWorld();
      this.active=false;this.mode='voice';this.listening=false;this.starting=false;this.epoch=0;this.connectTimer=null;this.stream=null;this.context=null;this.processor=null;this.source=null;this.gain=null;this.socket=null;this.raf=null;this.lastTime=0;this.feedbackUntil=0;this.best=0;
      try{this.best=Number(root.localStorage.getItem('zj-voice-dino-best'))||0;}catch{}
      this.$('voiceDinoMic').addEventListener('click',()=>this.listening||this.starting?this.stopMic('麦克风已关闭，游戏已暂停。'):this.startMic());
      this.$('voiceDinoStart').addEventListener('click',()=>this.start());
      this.$('voiceDinoPause').addEventListener('click',()=>{if(this.world.phase==='running'){this.stopMic(this.mode==='voice'?'游戏已暂停，继续前请重新开启麦克风。':'游戏已暂停，点击继续游戏即可恢复。');}else this.start();this.update();});
      this.$('voiceDinoReset').addEventListener('click',()=>{this.stopMic();this.world.reset();this.$('voiceDinoHeard').textContent='等待口令';this.update();this.draw();});
      this.$('voiceDinoVoiceMode').addEventListener('click',()=>this.setMode('voice'));this.$('voiceDinoKeyMode').addEventListener('click',()=>this.setMode('keyboard'));
      this.$('voiceDinoJump').addEventListener('click',()=>this.command('jump'));this.$('voiceDinoDuck').addEventListener('click',()=>this.command('duck'));
      root.document.addEventListener('keydown',event=>{
        if(!this.active||root.document.hidden||/INPUT|TEXTAREA|SELECT|BUTTON/.test(event.target?.tagName)||event.isComposing||event.repeat)return;
        if(['ArrowUp',' ','w','W','ArrowDown','s','S'].includes(event.key)){event.preventDefault();this.command(['ArrowDown','s','S'].includes(event.key)?'duck':'jump');}
      });
      root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden){this.stopMic(this.mode==='voice'?'页面已隐藏，麦克风已关闭，游戏已暂停。':'页面已隐藏，游戏已暂停。');root.cancelAnimationFrame(this.raf);this.raf=null;this.update();}else if(this.active)this.animate();});
      root.addEventListener('pagehide',()=>this.deactivate());
    }
    status(text,kind=''){this.$('voiceDinoStatus').textContent=text;this.$('voiceDinoStatus').dataset.kind=kind;}
    activate(){this.active=true;this.update();this.draw();this.animate();}
    deactivate(){this.active=false;this.world.pause();this.stopMic();root.cancelAnimationFrame(this.raf);this.raf=null;this.update();}
    setMode(mode){if(this.mode===mode)return;this.world.pause();this.stopMic();this.mode=mode;this.status(mode==='voice'?'开启麦克风后，说“跳”或“蹲”。':'键盘已就绪：↑ 或空格跳跃，↓ 下蹲。');this.update();}
    command(action){if(!this.active||root.document.hidden)return;const worked=action==='jump'?this.world.jump():this.world.duck();if(worked){this.$('voiceDinoFeedback').textContent=action==='jump'?'跳！ ↑':'蹲！ ↓';this.feedbackUntil=performance.now()+700;}}
    start(){
      if(!this.active||root.document.hidden||this.mode==='voice'&&!this.listening)return;
      if(['over','won'].includes(this.world.phase))this.world.reset();this.world.start();
      this.status(this.mode==='voice'?'正在聆听：说“跳”跳跃，说“蹲”下蹲。':'键盘控制：↑ 或空格跳跃，↓ 下蹲。');
      this.canvas.focus?.();this.update();
    }
    stopMic(message=this.mode==='voice'?'开启麦克风后，说“跳”或“蹲”。':'键盘已就绪：↑ 或空格跳跃，↓ 下蹲。'){
      this.epoch++;clearTimeout(this.connectTimer);this.connectTimer=null;this.starting=false;this.listening=false;this.world.pause();
      if(this.socket){this.socket.onopen=this.socket.onmessage=this.socket.onerror=this.socket.onclose=null;try{this.socket.close();}catch{}this.socket=null;}
      if(this.processor){this.processor.port.onmessage=null;this.processor.disconnect();this.processor=null;}
      this.source?.disconnect();this.source=null;this.gain?.disconnect();this.gain=null;
      const stream=this.stream;this.stream=null;stream?.getTracks().forEach(track=>track.stop());
      const context=this.context;this.context=null;context?.close().catch(()=>{});this.$('voiceDinoLevel').style.width='0%';this.status(message);this.update();
    }
    async startMic(){
      if(!this.active||this.mode!=='voice'||this.starting||this.listening||root.document.hidden)return;
      const Context=root.AudioContext||root.webkitAudioContext;
      if(!root.navigator.mediaDevices?.getUserMedia||!Context||!root.AudioWorkletNode||!root.WebSocket){this.status('当前浏览器不支持实时声音采集，请用新版 Chrome/Edge，或选择键盘试玩。','error');return;}
      const epoch=++this.epoch;this.starting=true;this.status('请允许麦克风权限，正在准备本机口令模型…');this.update();
      let opened=null,timeout;
      try{
        opened=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
        if(epoch!==this.epoch||!this.active||root.document.hidden){opened.getTracks().forEach(track=>track.stop());return;}
        this.stream=opened;const context=new Context();this.context=context;await context.resume();
        if(epoch!==this.epoch)return;
        await context.audioWorklet.addModule('/static/voice-dino-processor.js?v=1.12');if(epoch!==this.epoch)return;
        const scheme=root.location.protocol==='https:'?'wss:':'ws:';
        const socket=new root.WebSocket(`${scheme}//${root.location.host}/api/voice-dino/listen`);this.socket=socket;
        timeout=this.connectTimer=setTimeout(()=>{if(epoch===this.epoch){this.stopMic('连接口令模型超时，请重新开启麦克风。');}},10000);
        socket.onmessage=event=>{
          if(epoch!==this.epoch||!this.active)return;
          let packet;try{packet=JSON.parse(event.data);}catch{return;}
          if(packet.type==='ready'&&!this.listening){
            clearTimeout(timeout);
            try{
              this.source=context.createMediaStreamSource(opened);this.processor=new root.AudioWorkletNode(context,'dino-pcm');this.gain=context.createGain();this.gain.gain.value=0;
              this.processor.port.onmessage=event=>{
                if(epoch!==this.epoch||!this.listening)return;
                if(socket.readyState!==1||socket.bufferedAmount>6400){this.stopMic('本机声音处理较慢，游戏已暂停，请重新开启麦克风。');return;}
                this.$('voiceDinoLevel').style.width=Math.min(100,event.data.level*400)+'%';socket.send(event.data.pcm);
              };
              this.source.connect(this.processor);this.processor.connect(this.gain);this.gain.connect(context.destination);
              this.starting=false;this.listening=true;this.status('正在聆听：说“跳”跳跃，说“蹲”下蹲。准备好后点击开始。');this.update();
              opened.getTracks().forEach(track=>track.addEventListener('ended',()=>{if(epoch===this.epoch)this.stopMic('麦克风已断开，游戏已暂停。');}));
            }catch{this.stopMic('麦克风声音处理启动失败，请重新开启。');}
          }else if(packet.type==='command'&&this.listening&&['jump','duck'].includes(packet.command)){
            this.$('voiceDinoHeard').textContent=packet.command==='jump'?'跳 ↑':'蹲 ↓';this.command(packet.command);
          }else if(packet.type==='error'){this.stopMic(typeof packet.message==='string'?packet.message:'声音控制暂不可用。');this.$('voiceDinoStatus').dataset.kind='error';}
        };
        socket.onerror=()=>{if(epoch===this.epoch){clearTimeout(timeout);this.stopMic('声音服务连接失败，请检查网站启动窗口，再重新开启。');}};
        socket.onclose=()=>{if(epoch===this.epoch){clearTimeout(timeout);this.stopMic('声音连接已断开，游戏已暂停。请重新开启麦克风。');}};
      }catch(error){
        if(epoch!==this.epoch)return;
        const messages={NotAllowedError:'麦克风权限未允许，请在地址栏授权后重试。',NotFoundError:'没有找到麦克风，请连接设备后重试。',NotReadableError:'麦克风被其他程序占用，请关闭占用程序后重试。'};
        this.stopMic(messages[error.name]||'麦克风启动失败，请使用新版 Chrome/Edge 或选择键盘试玩。');this.$('voiceDinoStatus').dataset.kind='error';
      }finally{if(epoch===this.epoch&&!this.socket){this.starting=false;this.update();}}
    }
    update(){
      const w=this.world,ready=this.mode==='keyboard'||this.listening;
      this.$('voiceDinoScore').textContent=String(Math.floor(w.distance+w.cleared*25)).padStart(4,'0');this.$('voiceDinoBest').textContent=String(this.best).padStart(4,'0');
      this.$('voiceDinoStage').textContent=`第 ${w.level} 关 / 3`;this.$('voiceDinoProgress').textContent=`已避开 ${w.cleared} / 15 个障碍`;
      this.$('voiceDinoProgressBars').querySelectorAll('span').forEach((bar,i)=>bar.classList.toggle('completed',w.cleared>i));
      this.$('voiceDinoVoiceMode').setAttribute('aria-pressed',String(this.mode==='voice'));this.$('voiceDinoKeyMode').setAttribute('aria-pressed',String(this.mode==='keyboard'));
      this.$('voiceDinoMic').hidden=this.mode!=='voice';this.$('voiceDinoMicLabel').textContent=this.starting?'取消开启':this.listening?'关闭麦克风':'开启麦克风';
      this.$('voiceDinoOverlay').hidden=w.phase==='running';this.$('voiceDinoStart').disabled=!ready;
      this.$('voiceDinoPause').disabled=!ready||['ready','over','won'].includes(w.phase);this.$('voiceDinoPause').textContent=w.phase==='running'?'暂停游戏':'继续游戏';
      this.$('voiceDinoJump').disabled=this.$('voiceDinoDuck').disabled=w.phase!=='running';
      const titles={ready:this.mode==='voice'?'用声音，开启冒险。':'用键盘，开启冒险。',paused:'歇一会，再出发。',over:'碰到了，再试一次！',won:'三关通过，你做到了！'};
      this.$('voiceDinoOverlayTitle').textContent=titles[w.phase]||'';
      this.$('voiceDinoOverlayText').textContent=w.phase==='over'&&this.mode==='voice'?'留意前方的障碍提示，提前说出口令。':w.phase==='won'?'你已经避开15个障碍，再来挑战一次吧。':this.mode==='voice'?'说“跳”越过仙人掌，说“蹲”躲过飞鸟。':'↑ / 空格跳跃，↓ 下蹲，也可点击下方按钮。';
      this.$('voiceDinoStart').textContent=!ready?'先开启麦克风':w.phase==='paused'?'继续闯关':['over','won'].includes(w.phase)?'再闯一次':'开始闯关';
    }
    animate(){
      if(!this.active||root.document.hidden||this.raf!==null)return;
      this.lastTime=performance.now();
      const frame=time=>{
        this.raf=null;if(!this.active||root.document.hidden)return;
        const events=this.world.step((time-this.lastTime)/1000);this.lastTime=time;
        if(events.includes('hit')||events.includes('won')){
          const score=Math.floor(this.world.distance+this.world.cleared*25);this.best=Math.max(this.best,score);
          try{root.localStorage.setItem('zj-voice-dino-best',String(this.best));}catch{}
          const won=events.includes('won');
          if(this.mode==='voice')this.stopMic(won?'闯关成功！麦克风已关闭。':'游戏结束，麦克风已关闭。重新开启后再试一次。');
          else this.status(won?'闯关成功！':'游戏结束。点击“再闯一次”重新开始。');
        }
        if(events.includes('level')&&!events.includes('won')){this.$('voiceDinoFeedback').textContent=`第 ${this.world.level} 关！`;this.feedbackUntil=time+1400;}
        this.$('voiceDinoFeedback').parentElement.hidden=time>this.feedbackUntil;this.update();this.draw();this.raf=root.requestAnimationFrame(frame);
      };
      this.raf=root.requestAnimationFrame(frame);
    }
    draw(){
      const ctx=this.ctx,w=this.world;ctx.fillStyle='#f6f8f0';ctx.fillRect(0,0,WIDTH,HEIGHT);
      ctx.fillStyle='#edf1e5';for(let i=0;i<5;i++){const x=((i*240-w.distance*.8)%1200+1200)%1200-120;ctx.beginPath();ctx.moveTo(x,FLOOR);ctx.lineTo(x+110,160+(i%2)*25);ctx.lineTo(x+240,FLOOR);ctx.fill();}
      ctx.strokeStyle='#d8e1cf';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,FLOOR+6);ctx.lineTo(WIDTH,FLOOR+6);ctx.stroke();
      ctx.fillStyle='#cedac4';for(let i=0;i<21;i++){const x=((i*48-w.distance*9)%1008+1008)%1008;ctx.fillRect(x,FLOOR+19+(i%3)*6,11,2);}
      ctx.fillStyle='#f0dfac';ctx.beginPath();ctx.arc(760,100,25,0,Math.PI*2);ctx.fill();
      pixelDino(ctx,w);
      for(const o of w.obstacles){
        ctx.fillStyle=o.bird?'#ae8eab':'#96aa82';
        if(o.bird){const flap=Math.sin(w.time*12)>0?0:9;ctx.fillRect(o.x,o.y+9,44,13);ctx.fillRect(o.x+10,o.y-2+flap,23,10);ctx.fillRect(o.x+30,o.y+18-flap,13,9);ctx.fillStyle='#f6f8f0';ctx.fillRect(o.x+4,o.y+11,3,3);}
        else{ctx.fillRect(o.x+8,o.y,13,49);ctx.fillRect(o.x-3,o.y+19,12,9);ctx.fillRect(o.x-3,o.y+8,6,15);ctx.fillRect(o.x+20,o.y+26,12,8);ctx.fillRect(o.x+27,o.y+13,6,18);}
        if(o.x>200){ctx.fillStyle=o.bird?'#a483a1':'#8b9f79';ctx.font='13px "Microsoft YaHei", sans-serif';ctx.textAlign='center';ctx.fillText(o.x>160+(255+w.level*22)*1.08?(o.bird?'飞鸟':'仙人掌'):(o.bird?'说「蹲」 ↓':'说「跳」 ↑'),Math.min(WIDTH-50,o.x+15),o.y-28);}
      }
    }
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={DinoWorld,DinoController};
  if(root.document){let instance;root.VoiceDino={activate(){if(!instance)instance=new DinoController();instance.activate();},deactivate(){instance?.deactivate();}};}
})(typeof window!=='undefined'?window:globalThis);

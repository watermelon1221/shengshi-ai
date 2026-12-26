(function(root) {
  'use strict';
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const W = 960, H = 600, PLAYER_Y = 445;

  // Pure simulation is shared by the canvas UI and deterministic gameplay tests.
  class SurfWorld {
    constructor(random = Math.random) { this.random = random; this.reset(); }
    reset() {
      this.phase = 'ready'; this.x = .5; this.targetX = .5; this.distance = 0;
      this.shells = 0; this.lives = 3; this.invincible = 0; this.time = 0;
      this.spawnClock = 1.4; this.objects = []; this.particles = []; this.lastSafeLane = 2;
    }
    start() { this.phase = 'running'; }
    spawnRow() {
      const lanes = [.17,.335,.5,.665,.83];
      // A neighboring lane always stays open, so obstacle rows remain navigable.
      const safe = clamp(this.lastSafeLane + Math.floor(this.random()*3)-1,0,4);
      this.lastSafeLane = safe;
      const blocked = [];
      const count = this.distance > 350 ? 3 : this.distance > 100 ? 2 : 1;
      const candidates = [0,1,2,3,4].filter(lane=>lane!==safe);
      for(let i=0;i<count;i++) {
        const index = Math.floor(this.random()*candidates.length);
        const lane = candidates.splice(index,1)[0]; blocked.push(lane);
        const kind = this.random() > .73 ? 'log' : 'rock';
        this.objects.push({x:lanes[lane],y:-65,kind,r:kind==='log'?31:28,variant:this.random()});
      }
      this.objects.push({x:lanes[safe],y:-145,kind:'shell',r:15,variant:this.random()});
      return {safe,blocked};
    }
    step(dt) {
      if(this.phase!=='running') return [];
      dt = clamp(dt,0,.05); this.time+=dt;
      const speed = 155 + Math.min(115,this.distance*.12);
      this.distance += dt*speed/13;
      this.x += (clamp(this.targetX,.09,.91)-this.x)*(1-Math.exp(-9*dt));
      this.invincible = Math.max(0,this.invincible-dt);
      this.spawnClock-=dt;
      if(this.spawnClock<=0){ this.spawnRow(); this.spawnClock=1.45; }
      const events=[];
      for(const object of this.objects) {
        object.y+=speed*dt;
        if(object.hit)continue;
        const dx=(object.x-this.x)*W,dy=object.y-PLAYER_Y;
        if(Math.abs(dx)<object.r+14 && Math.abs(dy)<object.r+17) {
          if(object.kind==='shell'){
            object.hit=true;this.shells++;events.push('shell');
            for(let i=0;i<8;i++)this.particles.push({x:object.x*W,y:object.y,vx:(this.random()-.5)*150,vy:-this.random()*140,life:.7});
          }else if(this.invincible<=0){
            object.hit=true;this.lives--;this.invincible=2.1;events.push('hit');
            if(this.lives<=0){this.phase='gameover';events.push('gameover');break;}
          }
        }
      }
      this.objects=this.objects.filter(o=>o.y<H+100 && !o.hit);
      for(const particle of this.particles){particle.x+=particle.vx*dt;particle.y+=particle.vy*dt;particle.vy+=90*dt;particle.life-=dt;}
      this.particles=this.particles.filter(p=>p.life>0);
      return events;
    }
  }

  function cameraPosition(centerX, origin=.5, sensitivity=1.8, inverted=false) {
    const offset = Math.abs(centerX-origin)<.025 ? 0 : centerX-origin;
    return clamp(.5+offset*sensitivity*(inverted?-1:1),.09,.91);
  }
  const core={SurfWorld,cameraPosition,clamp};
  if(typeof module!=='undefined' && module.exports) module.exports=core;
  if(!root.document)return;

  let instance;
  root.SurfExperience={
    activate(){ if(!instance)instance=new SurfController();instance.activate(); },
    deactivate(){ instance?.deactivate(); },
    setTrackingAvailable(available){ instance?.setTrackingAvailable(available); }
  };

  class SurfController {
    constructor() {
      this.$=id=>root.document.getElementById(id);
      this.canvas=this.$('surfCanvas');this.ctx=this.canvas.getContext('2d');
      this.capture=root.document.createElement('canvas');this.captureCtx=this.capture.getContext('2d');
      this.world=new SurfWorld();this.active=false;this.mode='camera';this.stream=null;
      this.epoch=0;this.trackingTimer=null;this.request=null;this.frameId=null;
      this.lastVisible=0;this.visible=false;this.stableFrames=0;this.rawX=.5;this.origin=.5;
      this.previousX=null;this.pauseReason='';this.keys=new Set();this.touchDirection=0;
      this.dragging=false;this.best=0;this.cameraStarting=false;
      try{this.best=Number(root.localStorage.getItem('zhijue-surf-best'))||0;}catch{}
      this.$('surfBest').textContent=Math.floor(this.best)+' m';
      this.$('surfEnableCamera').addEventListener('click',()=>this.stream?this.stopCamera('摄像头已关闭'):this.enableCamera());
      this.$('surfCameraMode').addEventListener('click',()=>this.setMode('camera'));
      this.$('surfKeyboardMode').addEventListener('click',()=>this.setMode('keyboard'));
      this.trackingAvailable = true;
      this.$('surfStart').addEventListener('click', () => {
        if (this.mode === 'camera' && !this.stream) this.enableCamera();
        else this.start();
      });
      this.$('surfQuickKeys').addEventListener('click', () => {
        this.setMode('keyboard');
        this.start();
      });
      this.$('surfPause').addEventListener('click',()=>this.togglePause());
      this.$('surfSensitivity').addEventListener('input',()=>{this.$('surfSensitivityValue').textContent=Number(this.$('surfSensitivity').value).toFixed(1)+'×';this.updateTarget();});
      this.$('surfInvert').addEventListener('change',()=>this.updateTarget());
      this.$('surfRecenter').addEventListener('click',()=>{
        if(!this.isTracked())return;
        this.origin=this.rawX;this.updateTarget();this.notice('中心已校准，左右移动试试');
      });
      root.document.getElementById('helpDialog').addEventListener('close',()=>{if(this.active)this.overlay();});
      root.addEventListener('keydown',event=>this.keydown(event));
      root.addEventListener('keyup',event=>this.keys.delete(event.code));
      root.addEventListener('blur',()=>{this.keys.clear();this.touchDirection=0;if(this.active)this.pause('manual');});
      root.document.addEventListener('visibilitychange',()=>{
        if(root.document.hidden){this.pause('hidden');this.stopCamera('页面已隐藏，摄像头已关闭。回来后重新开启即可。');}
      });
      root.addEventListener('pagehide',()=>this.deactivate());
      this.canvas.addEventListener('pointerdown',event=>{
        if(!this.active||this.mode!=='keyboard')return;
        this.dragging=true;this.canvas.setPointerCapture(event.pointerId);this.pointer(event);
      });
      this.canvas.addEventListener('pointermove',event=>{if(this.dragging)this.pointer(event);});
      ['pointerup','pointercancel','lostpointercapture'].forEach(name=>this.canvas.addEventListener(name,()=>{this.dragging=false;}));
      [['surfTouchLeft',-1],['surfTouchRight',1]].forEach(([id,direction])=>{
        this.$(id).addEventListener('pointerdown',event=>{event.preventDefault();this.$(id).setPointerCapture(event.pointerId);this.touchDirection=direction;});
        ['pointerup','pointercancel','lostpointercapture'].forEach(name=>this.$(id).addEventListener(name,()=>{this.touchDirection=0;}));
      });
      this.overlay();
    }
    activate() {
      if(this.active)return;
      this.active=true;this.lastFrame=0;this.overlay();
      const frame=timestamp=>{
        if(!this.active)return;
        const dt=this.lastFrame?Math.min(.05,(timestamp-this.lastFrame)/1000):0;this.lastFrame=timestamp;
        if(this.mode==='camera'&&this.world.phase==='running'&&!this.isTracked())this.pause('tracking');
        if(this.mode==='keyboard'&&this.world.phase==='running'){
          let direction=this.touchDirection;
          if(this.keys.has('ArrowLeft')||this.keys.has('KeyA'))direction-=1;
          if(this.keys.has('ArrowRight')||this.keys.has('KeyD'))direction+=1;
          if(direction)this.world.targetX=clamp(this.world.targetX+direction*dt*.72,.09,.91);
        }
        const events=this.world.step(dt);
        if(events.includes('hit'))this.notice('碰到障碍了，小心下一道浪！');
        if(events.includes('gameover')){this.saveBest();this.overlay();}
        this.draw(timestamp/1000);this.hud();
        this.frameId=root.requestAnimationFrame(frame);
      };
      this.frameId=root.requestAnimationFrame(frame);
    }
    deactivate() {
      this.active=false;this.pause('hidden');this.stopCamera();this.saveBest();
      root.cancelAnimationFrame(this.frameId);clearTimeout(this.noticeTimer);
      this.keys.clear();this.touchDirection=0;this.dragging=false;
    }
    setTrackingAvailable(available) {
      this.trackingAvailable = available;
      if (!available && this.mode === 'camera') this.stopCamera();
      this.overlay();
    }
    setMode(mode) {
      if(mode===this.mode)return;
      this.pause('manual');this.stopCamera();this.mode=mode;this.keys.clear();this.touchDirection=0;
      this.$('surfCameraMode').classList.toggle('active',mode==='camera');
      this.$('surfKeyboardMode').classList.toggle('active',mode==='keyboard');
      this.$('surfCameraMode').setAttribute('aria-pressed',String(mode==='camera'));
      this.$('surfKeyboardMode').setAttribute('aria-pressed',String(mode==='keyboard'));
      this.$('surfModeBadge').textContent=mode==='camera'?'体感模式':'键盘模式';
      const keyboard = mode === 'keyboard';
      this.$('surfWorkspace').classList.toggle('surf-keyboard', keyboard);
      this.$('surfKeyboardHelp').hidden = !keyboard;
      this.$('surfSteps').hidden = this.$('surfPreview').hidden = keyboard;
      this.$('surfSensitivity').disabled=mode!=='camera';this.$('surfInvert').disabled=mode!=='camera';
      this.status(mode==='keyboard'?'键盘已就绪。方向键 / A、D 移动，空格暂停。':'摄像头尚未开启');
      this.overlay();
    }
    isTracked(){return this.visible&&this.stableFrames>=2&&performance.now()-this.lastVisible<1200;}
    async enableCamera() {
      if(!this.active||this.mode!=='camera'||this.cameraStarting||!this.trackingAvailable)return;
      if (!root.navigator.mediaDevices?.getUserMedia) { this.overlay(); return; }
      this.cameraStarting=true;const epoch=++this.epoch;let opened=null;
      this.$('surfEnableCamera').disabled=true;this.status('请允许摄像头权限，然后让上半身进入画面。');
      this.overlay();
      try{
        opened=await root.navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
        if(epoch!==this.epoch||!this.active||this.mode!=='camera'||root.document.hidden){opened.getTracks().forEach(t=>t.stop());return;}
        this.stream=opened;const video=this.$('surfVideo');video.srcObject=opened;
        await video.play();
        if(epoch!==this.epoch||!this.active)return;
        if(!video.videoWidth||!video.videoHeight)throw new Error('VideoNotReady');
        this.$('surfVideo').hidden=false;this.$('surfCameraPlaceholder').hidden=true;this.$('surfCameraGuide').hidden=false;
        video.parentElement.style.aspectRatio=`${video.videoWidth}/${video.videoHeight}`;
        this.$('surfEnableCamera').textContent='关闭摄像头';
        opened.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(epoch===this.epoch)this.stopCamera('摄像头连接已断开，请重新开启。');}));
        this.status('正在寻找你…请一人站在画面中央。');this.track(epoch);
      }catch(error){
        if(epoch!==this.epoch)return;
        opened?.getTracks().forEach(t=>t.stop());this.stream=null;this.$('surfVideo').srcObject=null;
        const messages={NotAllowedError:'摄像头权限未允许，请在地址栏授权，或选择键盘试玩。',NotFoundError:'没有找到摄像头，请连接设备，或选择键盘试玩。',NotReadableError:'摄像头被其他程序占用，请关闭占用程序后重试。'};
        this.status(messages[error.name]||'摄像头启动失败，请重新开启或选择键盘试玩。','error');
      }finally{
        if(epoch===this.epoch){this.cameraStarting=false;this.$('surfEnableCamera').disabled=false;this.overlay();}
      }
    }
    stopCamera(message='摄像头尚未开启') {
      this.epoch++;clearTimeout(this.trackingTimer);this.request?.abort();this.request=null;
      const stream=this.stream;this.stream=null;stream?.getTracks().forEach(track=>track.stop());
      this.cameraStarting=false;this.visible=false;this.stableFrames=0;this.previousX=null;
      this.$('surfVideo').srcObject=null;this.$('surfVideo').hidden=true;
      this.$('surfCameraPlaceholder').hidden=false;this.$('surfCameraGuide').hidden=true;this.$('surfPlayerBox').hidden=true;
      this.$('surfEnableCamera').textContent='开启摄像头';this.$('surfEnableCamera').disabled=false;this.$('surfRecenter').disabled=true;
      if(this.mode==='camera'){
        this.pause('tracking');this.status(message);this.overlay();
      }
    }
    async track(epoch) {
      if(epoch!==this.epoch||!this.active||!this.stream||this.mode!=='camera')return;
      const started=performance.now();let timer;
      try{
        const video=this.$('surfVideo');
        this.capture.width=320;this.capture.height=Math.max(1,Math.round(320*video.videoHeight/video.videoWidth));
        this.captureCtx.save();this.captureCtx.translate(this.capture.width,0);this.captureCtx.scale(-1,1);
        this.captureCtx.drawImage(video,0,0,this.capture.width,this.capture.height);this.captureCtx.restore();
        const blob=await new Promise(resolve=>this.capture.toBlob(resolve,'image/jpeg',.72));
        if(epoch!==this.epoch)return;
        if(!blob)throw new Error('EmptyFrame');
        const form=new FormData();form.append('image',blob,'frame.jpg');if(this.previousX!==null)form.append('previous_x',this.previousX);
        const controller=new AbortController();this.request=controller;timer=setTimeout(()=>controller.abort(),4000);
        const response=await root.fetch('/api/surf/track',{method:'POST',body:form,signal:controller.signal});
        if(epoch!==this.epoch)return;
        if(response.status===429){this.status('本机正在处理另一项任务，稍后继续追踪。');return;}
        if(response.status===503){this.setTrackingAvailable(false);return;}
        const result=await response.json();
        if(!response.ok)throw new Error(typeof result.detail==='string'?result.detail:'TrackingError');
        if(epoch!==this.epoch)return;
        this.acceptTracking(result);
      }catch(error){
        if(epoch!==this.epoch)return;
        this.visible=false;this.stableFrames=0;this.pause('tracking');this.$('surfPlayerBox').hidden=true;
        this.status(error.name==='AbortError'?'追踪响应较慢，正在重试。也可切换键盘模式。':error.message==='Failed to fetch'?'本机服务连接中断，请检查启动窗口。':error.message==='EmptyFrame'?'摄像头还没准备好，正在重试。':error.message,'error');
        this.overlay();
      }finally{
        clearTimeout(timer);
        if(epoch===this.epoch){
          this.request=null;
          this.trackingTimer=setTimeout(()=>this.track(epoch),Math.max(70,170-(performance.now()-started)));
        }
      }
    }
    acceptTracking(result) {
      if(result.visible){
        if(!Number.isFinite(result.center_x)||!Array.isArray(result.box)||result.box.length!==4)return;
        this.visible=true;this.stableFrames++;this.lastVisible=performance.now();this.rawX=result.center_x;this.previousX=result.center_x;
        this.updateTarget();
        const box=result.box,element=this.$('surfPlayerBox');
        element.hidden=false;element.style.left=box[0]*100+'%';element.style.top=box[1]*100+'%';
        element.style.width=(box[2]-box[0])*100+'%';element.style.height=(box[3]-box[1])*100+'%';
        this.status(this.isTracked()?(result.people_count>1?'画面中有多人，跟随主要人物。建议只留一位玩家。':'已找到你！左右移动身体试试。'):'正在稳定追踪…','ready');
      }else{
        this.visible=false;this.stableFrames=0;this.$('surfPlayerBox').hidden=true;
        // Preserve player position while paused; never auto-continue into an obstacle.
        this.pause('tracking');this.status('没有找到你，请让上半身清晰入镜。');
      }
      this.$('surfRecenter').disabled=!this.isTracked();this.overlay();
    }
    updateTarget() {
      if(this.mode!=='camera')return;
      this.world.targetX=cameraPosition(this.rawX,this.origin,Number(this.$('surfSensitivity').value),this.$('surfInvert').checked);
      this.$('surfPositionDot').style.left=this.world.targetX*100+'%';
    }
    status(message,kind='') {
      const status = this.$('surfTrackingStatus');
      if (status.textContent !== message) status.textContent = message;
      status.className = 'surf-tracking-status ' + kind;
    }
    start() {
      if(!this.active||root.document.hidden||this.mode==='camera'&&!this.isTracked())return;
      if(this.world.phase==='ready'||this.world.phase==='gameover'){
        const target=this.mode==='camera'?this.world.targetX:.5;
        this.world.reset();this.world.x=target;this.world.targetX=target;
      }
      this.world.start();this.pauseReason='';this.keys.clear();this.canvas.focus({preventScroll:true});this.overlay();
    }
    pause(reason) {
      this.keys.clear();this.touchDirection=0;
      if(this.world.phase==='running'){this.world.phase='paused';this.pauseReason=reason;this.saveBest();this.overlay();}
    }
    togglePause(){if(!this.active)return;if(this.world.phase==='running')this.pause('manual');else if(this.world.phase==='paused')this.start();}
    keydown(event) {
      if(!this.active||event.altKey||event.ctrlKey||event.metaKey||event.target?.matches('input,button,select,textarea')||this.$('helpDialog').open)return;
      if(['Space','ArrowLeft','ArrowRight','KeyA','KeyD'].includes(event.code))event.preventDefault();
      if(event.code==='Space'&&!event.repeat){this.togglePause();return;}
      if(this.mode==='keyboard')this.keys.add(event.code);
    }
    pointer(event){if(this.mode!=='keyboard')return;const rect=this.canvas.getBoundingClientRect();this.world.targetX=clamp((event.clientX-rect.left)/rect.width,.09,.91);}
    saveBest(){
      if(this.world.distance>this.best){this.best=this.world.distance;try{root.localStorage.setItem('zhijue-surf-best',String(Math.floor(this.best)));}catch{}this.$('surfBest').textContent=Math.floor(this.best)+' m';}
    }
    notice(text){this.$('surfGameToast').textContent=text;this.$('surfGameToast').hidden=false;clearTimeout(this.noticeTimer);this.noticeTimer=setTimeout(()=>{this.$('surfGameToast').hidden=true;},1800);}
    overlay() {
      const phase=this.world.phase,tracked=this.mode==='keyboard'||this.isTracked();
      this.$('surfOverlay').hidden=phase==='running';this.$('surfPause').disabled=!['running','paused'].includes(phase);
      this.$('surfPause').textContent=phase==='paused'?'▶':'Ⅱ';this.$('surfPause').setAttribute('aria-label',phase==='paused'?'继续游戏':'暂停游戏');
      const camera = this.mode === 'camera';
      const missing = this.trackingAvailable === null ? '本机服务未连接。可用键盘试玩，或启动服务后刷新。'
        : !this.trackingAvailable ? '本机缺少人体检测模型。可用键盘试玩，或补齐原包模型后刷新。'
        : !root.navigator.mediaDevices?.getUserMedia ? '当前浏览器不能使用摄像头。可用键盘试玩，或在本机浏览器中打开网站。' : '';
      const title = this.$('surfOverlayTitle'), text = this.$('surfOverlayText');
      const start = this.$('surfStart'), keys = this.$('surfQuickKeys');
      const label = this.$('surfPhase');
      const state = {ready:'等待开始', running:camera?'体感操控中':'键盘操控中', paused:'已暂停', gameover:'本轮结束'}[phase];
      if (label.textContent !== state) label.textContent = state;
      this.$('surfEnableCamera').hidden = !camera || !!missing;
      this.$('surfWorkspace').classList.toggle('surf-unavailable', !!missing);
      if (camera && missing) this.status(missing, 'error');
      if (phase === 'running') return;

      const resume = phase === 'paused', ended = phase === 'gameover';
      const result = '航程 ' + Math.floor(this.world.distance) + ' 米，收集 ' + this.world.shells + ' 枚贝壳。';
      this.$('surfOverlayEyebrow').textContent = ended ? '本轮成绩' : resume ? '当前进度' : '操控方式';
      title.textContent = ended ? '本轮结束' : resume ? '已暂停' : camera && !tracked ? '准备出发' : '准备好了';
      text.textContent = ended ? result : resume ? result + '继续后从这里出发。'
        : !camera ? '用方向键或 A、D 控制浪板，也可以直接拖动画面。'
        : missing || (tracked ? '已找到你。左右移动身体，确认浪板跟着你移动。'
        : '允许使用摄像头，让上半身入镜。也可以直接用键盘试玩。');
      start.hidden = camera && !!missing;
      start.disabled = !tracked && (this.cameraStarting || !!this.stream);
      start.textContent = tracked ? (ended ? '再冲一次' : resume ? '继续冲浪' : '开始冲浪')
        : this.cameraStarting ? '等待摄像头授权…' : this.stream ? '等待人物入镜…' : '开启摄像头';
      keys.hidden = !camera;
      keys.textContent = resume ? '用键盘继续' : ended ? '用键盘再试一次' : '用键盘开始';
      keys.classList.toggle('alternative', !start.hidden);
      this.$('surfOverlayHint').textContent = !camera || missing ? '← → 控制方向 · 空格暂停或继续'
        : this.$('surfTrackingStatus').classList.contains('error') ? this.$('surfTrackingStatus').textContent
        : this.stream && !tracked ? '请一人站在画面中央，稳定后再开始。' : '摄像头画面只在本机处理，不保存。';
    }
    hud(){
      const state=`${Math.floor(this.world.distance)}:${this.world.shells}:${this.world.lives}`;
      if(this.hudState===state)return;
      this.hudState=state;
      const text=Math.floor(this.world.distance)+' ';
      this.$('surfDistance').replaceChildren(root.document.createTextNode(text));const unit=root.document.createElement('em');unit.textContent='m';this.$('surfDistance').append(unit);
      this.$('surfShells').textContent='◈ '+this.world.shells;
      this.$('surfLives').textContent=Array.from({length:3},(_,i)=>i<this.world.lives?'♥':'♡').join(' ');
      this.$('surfLives').setAttribute('aria-label',`剩余 ${this.world.lives} 次机会`);
      if(this.mode==='keyboard')this.$('surfPositionDot').style.left=this.world.x*100+'%';
    }
    draw(time) {
      const c=this.ctx,w=this.world;
      c.clearRect(0,0,W,H);
      const sea=c.createLinearGradient(0,0,0,H);sea.addColorStop(0,'#a7e2e1');sea.addColorStop(.55,'#85cfda');sea.addColorStop(1,'#70c3d4');c.fillStyle=sea;c.fillRect(0,0,W,H);
      const offset=w.distance*13;
      // Sandy shores and foamy water remain decorative; collisions use visible objects.
      for(const side of [0,1]){
        c.save();if(side){c.translate(W,0);c.scale(-1,1);}
        c.fillStyle='#f1dfb4';c.beginPath();c.moveTo(0,0);c.lineTo(48,0);
        for(let y=0;y<=H;y+=20)c.lineTo(43+Math.sin((y+offset*.2)/100)*17,y);
        c.lineTo(0,H);c.closePath();c.fill();
        c.strokeStyle='#e5faf3b0';c.lineWidth=8;c.beginPath();
        for(let y=0;y<=H;y+=12){const x=54+Math.sin((y+offset*.2)/100)*17;if(y)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();
        for(let y=0;y<H;y+=170){const py=(y+offset*.55)%770-90;this.palm(c,16,py,.7);}
        c.restore();
      }
      c.lineWidth=2;
      for(let row=-1;row<8;row++){
        const y=((row*95+offset*.75)%760+760)%760-80;
        for(let col=0;col<7;col++){
          const x=93+col*123+Math.sin(row+col)*14;
          c.strokeStyle=(row+col)%3===0?'#eafffa85':'#5bb1c52f';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+14,y+7,x+34,y);c.stroke();
        }
      }
      // Wake trails behind the surfboard as the ocean scrolls toward the player.
      const px=w.x*W,py=PLAYER_Y;
      c.strokeStyle='#e9ffff9c';c.lineWidth=3;
      for(const sign of [-1,1]){c.beginPath();c.moveTo(px+sign*12,py-14);c.quadraticCurveTo(px+sign*35,py-70,px+sign*26,py-115);c.stroke();}
      for(const object of w.objects){
        const x=object.x*W,y=object.y;
        if(object.kind==='shell')this.shell(c,x,y,time);
        else if(object.kind==='log')this.log(c,x,y,object.variant);
        else this.rock(c,x,y,object.variant);
      }
      if(w.invincible<=0||Math.floor(time*12)%2===0)this.surfer(c,px,py,clamp((w.targetX-w.x)*3,-.4,.4),time);
      for(const p of w.particles){c.globalAlpha=Math.max(0,p.life/.7);c.fillStyle='#fff3ae';c.beginPath();c.arc(p.x,p.y,4,0,Math.PI*2);c.fill();}c.globalAlpha=1;
    }
    palm(c,x,y,scale){
      c.save();c.translate(x,y);c.scale(scale,scale);c.strokeStyle='#b59f73';c.lineWidth=8;c.beginPath();c.moveTo(0,30);c.quadraticCurveTo(8,0,0,-17);c.stroke();
      const leaves=[[-40,-25],[-35,-1],[-20,-44],[22,-43],[39,-21],[31,4]];
      for(const [lx,ly] of leaves){c.fillStyle='#75ad8d';c.beginPath();c.moveTo(0,-17);c.quadraticCurveTo(lx*.4,ly-20,lx,ly);c.quadraticCurveTo(lx*.6,ly+5,0,-17);c.fill();}c.restore();
    }
    rock(c,x,y,variant){
      c.fillStyle='#579aa238';c.beginPath();c.ellipse(x+3,y+12,39,23,0,0,Math.PI*2);c.fill();
      c.fillStyle='#6a8b8b';c.beginPath();c.moveTo(x-31,y+9);c.lineTo(x-24,y-18);c.lineTo(x-5,y-32);c.lineTo(x+20,y-25);c.lineTo(x+33,y+3);c.lineTo(x+19,y+20);c.lineTo(x-16,y+23);c.closePath();c.fill();
      c.fillStyle='#8ba5a0';c.beginPath();c.moveTo(x-24,y-18);c.lineTo(x-5,y-32);c.lineTo(x+20,y-25);c.lineTo(x+3,y-7);c.lineTo(x-20,y+4);c.closePath();c.fill();
      c.strokeStyle='#ddf6efb0';c.lineWidth=3;c.beginPath();c.ellipse(x,y+18,36,13,0,0,Math.PI);c.stroke();
      if(variant>.6){c.fillStyle='#abc0a6';c.beginPath();c.ellipse(x-4,y-16,12,5,-.3,0,Math.PI*2);c.fill();}
    }
    log(c,x,y,variant){
      c.save();c.translate(x,y);c.rotate((variant-.5)*.5);
      c.fillStyle='#3f849b30';c.beginPath();c.ellipse(2,10,44,17,0,0,Math.PI*2);c.fill();
      c.fillStyle='#b5916e';c.fillRect(-36,-10,72,20);c.beginPath();c.ellipse(-36,0,8,10,0,0,Math.PI*2);c.fill();
      c.fillStyle='#d8bd92';c.beginPath();c.ellipse(36,0,8,10,0,0,Math.PI*2);c.fill();c.strokeStyle='#9f7c5d';c.lineWidth=2;c.beginPath();c.moveTo(-27,-3);c.lineTo(28,-3);c.moveTo(-21,5);c.lineTo(19,5);c.stroke();c.restore();
    }
    shell(c,x,y,time){
      c.save();c.translate(x,y+Math.sin(time*3+x)*2);c.fillStyle='#f5e8ae';c.strokeStyle='#d8bd72';c.lineWidth=1.3;
      c.beginPath();c.moveTo(-4,12);c.quadraticCurveTo(-23,-1,-12,-11);c.quadraticCurveTo(0,-21,12,-11);c.quadraticCurveTo(23,-1,4,12);c.closePath();c.fill();c.stroke();
      for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(0,10);c.lineTo(i*5,-10+Math.abs(i)*3);c.stroke();}
      c.restore();
    }
    surfer(c,x,y,tilt,time){
      c.save();c.translate(x,y);c.rotate(tilt);
      c.fillStyle='#327e9430';c.beginPath();c.ellipse(5,7,20,40,0,0,Math.PI*2);c.fill();
      c.fillStyle='#ffdfb6';c.strokeStyle='#fff9dd';c.lineWidth=3;c.beginPath();c.ellipse(0,0,13,38,0,0,Math.PI*2);c.fill();c.stroke();
      c.strokeStyle='#e7a590';c.lineWidth=4;c.beginPath();c.moveTo(0,-32);c.lineTo(0,32);c.stroke();
      c.lineCap='round';c.strokeStyle='#bb826c';c.lineWidth=6;c.beginPath();c.moveTo(-2,3);c.lineTo(-8,16);c.lineTo(-4,24);c.moveTo(4,4);c.lineTo(10,13);c.lineTo(8,22);c.stroke();
      c.fillStyle='#5174a1';c.beginPath();c.ellipse(0,1,10,8,0,0,Math.PI*2);c.fill();
      c.strokeStyle='#d99d7a';c.lineWidth=6;c.beginPath();c.moveTo(-7,-12);c.lineTo(-19,-5);c.lineTo(-24,-12);c.moveTo(7,-12);c.lineTo(19,-6);c.lineTo(25,-11);c.stroke();
      c.fillStyle='#db8b7c';c.beginPath();c.ellipse(0,-11,10,14,0,0,Math.PI*2);c.fill();
      c.fillStyle='#edbb91';c.beginPath();c.arc(0,-28,9,0,Math.PI*2);c.fill();
      c.fillStyle='#5d5358';c.beginPath();c.ellipse(0,-32,10,5,-.1,Math.PI,Math.PI*2);c.fill();
      c.restore();
    }
  }
})(typeof window!=='undefined'?window:globalThis);

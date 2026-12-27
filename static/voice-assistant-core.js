'use strict';
(() => {
  const digits={'零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
  function number(text){
    if(/^\d+(\.\d+)?$/.test(text))return Number(text);
    if(!/^[零〇一二两三四五六七八九十百千万点]+$/.test(text))throw Error('这个数字暂时读不懂，请改用阿拉伯数字。');
    const parts=text.split('点');if(parts.length>2)throw Error('小数格式不正确。');
    let total=0,section=0,current=0;
    if(!/[十百千万]/.test(parts[0]))section=Number([...parts[0]].map(c=>digits[c]).join(''));
    else for(const c of parts[0]){if(c in digits)current=digits[c];else if(c==='万'){total+=(section+current)*10000;section=current=0;}else{section+=(current||1)*({'十':10,'百':100,'千':1000}[c]);current=0;}}
    const fraction=parts[1] ? Number('0.'+[...parts[1]].map(c=>{if(!(c in digits))throw Error('小数点后请逐位读数字。');return digits[c];}).join('')) : 0;
    return total+section+current+fraction;
  }
  function calculate(raw){
    if(raw.length>120)throw Error('算式太长，请分成短一些的算式。');
    let s=raw.replace(/计算一下|帮我计算|请计算|请问|帮我算一下|帮我算|算一下|计算|等于多少|是多少|等于几|多少|等于|结果是|结果|[？?。！!，,\s]/g,'')
      .replace(/乘以|乘/g,'*').replace(/除以|除/g,'/').replace(/加上|加/g,'+').replace(/减去|减/g,'-').replace(/负/g,'-')
      .replace(/[×xX]/g,'*').replace(/÷/g,'/').replace(/（/g,'(').replace(/）/g,')');
    const tokens=s.match(/[零〇一二两三四五六七八九十百千万点]+|\d+(?:\.\d+)?|[+*/()\-]/g)||[];
    if(tokens.join('')!==s||!tokens.length)throw Error('目前支持数字、括号和加减乘除，例如“二十五乘以十二”。');
    let i=0;
    function value(){const t=tokens[i++];if(t==='+'||t==='-')return(t==='-'?-1:1)*value();if(t==='('){const n=sum();if(tokens[i++]!==')')throw Error('请检查括号是否成对。');return n;}if(!t||/^[*/)]$/.test(t))throw Error('请补全算式。');return number(t);}
    function product(){let n=value();while(tokens[i]==='*'||tokens[i]==='/'){const op=tokens[i++],v=value();if(op==='/'&&v===0)throw Error('除数不能为0，请修改算式。');n=op==='*'?n*v:n/v;}return n;}
    function sum(){let n=product();while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],v=product();n=op==='+'?n+v:n-v;}return n;}
    const result=sum();if(i!==tokens.length||!Number.isFinite(result)||Math.abs(result)>1e12)throw Error('请检查算式；结果需在一万亿以内。');
    return {expression:tokens.map(t=>/^[+*/()\-]$/.test(t)?({'*':'×','/':'÷'}[t]||t):String(number(t))).join(' '),value:Number(result.toPrecision(12))};
  }
  const aliases={doodle:['涂鸦','简笔画识别'],translation:['翻译','中英翻译'],poetry:['诗词助手','诗歌助手','写诗'],chat:['聊天机器人','聊天'],summary:['摘要','关键词'],stt:['语音转文字'],tts:['文字转语音'],speaker:['声纹'],voice_dino:['声控恐龙','小恐龙'],meme:['表情包'],surf:['冲浪'],digits:['手写数字识别'],detect:['物体检测'],pose:['人体姿态'],voice_assistant:['语音助手','指令助手']};
  const clean=s=>s.toLowerCase().replace(/[\s·：:与、]/g,'');
  function parse(raw,tasks=[],context={}){
    const text=String(raw||'').trim(),s=text.replace(/[。！？!?，,\s]/g,'');
    if(!s)return{type:'error',message:'先说一句话或输入指令。'};
    if(text.length>500)return{type:'error',message:'每次最多500字，请缩短指令。'};
    if(context.pending&&/^(取消|算了|不用了)$/.test(s))return{type:'cancel-pending'};
    const note=text.match(/^(?:请|帮我)?(?:记一下|记住|记一条|添加便签|记事|帮我记下)[，,:：\s]*(.*)$/s);
    if(note)return note[1].trim()?{type:'note',text:note[1].trim()}:{type:'ask',pending:'note',message:'要记下什么？输入内容后点击执行。'};
    if(/^(?:查看|打开|看看)(?:我的)?(?:便签|记事|笔记)$/.test(s))return{type:'notes'};
    if(/计时|倒计时/.test(s)||context.pending==='timer'){
      if(/暂停/.test(s))return{type:'timer',action:'pause'};
      if(/继续|恢复/.test(s))return{type:'timer',action:'resume'};
      if(/取消|清零|停止|结束/.test(s))return{type:'timer',action:'cancel'};
      if(/还剩|剩余|多久/.test(s))return{type:'timer',action:'status'};
      const units={小时:3600,分钟:60,分:60,秒钟:1,秒:1};
      // “一分半”的半属于分钟，“一小时半分钟”的半则是下一段的数量。
      const pattern=/([负負−－﹣-]?)([\d.零〇一二两三四五六七八九十百千万点]+|半)(小时|分钟|分|秒钟|秒)(半(?!小时|分|秒))?/g;
      let seconds=0;
      for(const [,sign,amount,unit,half] of s.matchAll(pattern)){
        if(sign)return{type:'error',message:'计时时长不能是负数，请重新输入。'};
        try{
          const count=amount==='半' ? 0.5 : number(amount);
          seconds+=(count+(half ? 0.5 : 0))*units[unit];
        }catch(e){return{type:'error',message:e.message};}
      }
      if(!seconds)return{type:'ask',pending:'timer',message:'要计时多久？例如“1分30秒”。'};
      if(seconds<1||seconds>7200)return{type:'error',message:'计时范围是1秒到2小时，请重新输入。'};
      return{type:'timer',action:'start',seconds:Math.round(seconds)};
    }
    if(context.last==='timer'&&/^(暂停一下|暂停|继续|继续一下|还剩多久|还剩多少|取消|停止)$/.test(s))return{type:'timer',action:/暂停/.test(s)?'pause':/继续/.test(s)?'resume':/取消|停止/.test(s)?'cancel':'status'};
    const nav=/打开|进入|带我去|体验|我想玩|我想用|切换/.test(s);
    if(nav){
      const q=clean(s.replace(/请|帮我|打开|进入|带我去|体验一下|体验|我想玩|我想用|我想|切换到|切换|这个|项目|功能/g,''));
      const exact=tasks.filter(t=>t.implemented!==false&&[t.name,...(aliases[t.id]||[])].some(n=>q===clean(n)));
      if(exact.length===1)return{type:'navigate',id:exact[0].id,name:exact[0].name};
      const matches=tasks.filter(t=>t.implemented!==false&&[t.name,...(aliases[t.id]||[])].some(n=>q.includes(clean(n))||clean(n).includes(q)&&q.length>=2));
      if(matches.length===1)return{type:'navigate',id:matches[0].id,name:matches[0].name};
      if(matches.length>1)return{type:'choices',choices:matches.slice(0,8),message:'有几个项目符合你的意思，请选择要打开的项目。'};
      return{type:'error',message:'没有找到这个项目。试试“打开涂鸦识别”或使用页面上的项目菜单。'};
    }
    if(context.pending==='note')return{type:'note',text};
    if(/加|减|乘|除|[+\-*/×÷]|计算|算一下/.test(s)){try{return{type:'math',...calculate(text)};}catch(e){return{type:'error',message:e.message};}}
    return{type:'error',message:'我可以打开本站项目、倒计时、计算或记事。试试下面的示例，也可以把说法写完整一些。'};
  }
  class Timer{
    constructor(){this.state='idle';this.remaining=0;this.deadline=0;}
    left(now=Date.now()){return this.state==='running'?Math.max(0,this.deadline-now):this.remaining;}
    start(seconds,now=Date.now()){this.remaining=seconds*1000;this.deadline=now+this.remaining;this.state='running';}
    pause(now=Date.now()){if(this.state!=='running')return false;this.remaining=this.left(now);this.state='paused';return true;}
    resume(now=Date.now()){if(this.state!=='paused')return false;this.deadline=now+this.remaining;this.state='running';return true;}
    cancel(){this.state='idle';this.remaining=0;this.deadline=0;}
    tick(now=Date.now()){if(this.state==='running'&&this.left(now)===0){this.state='done';this.remaining=0;return true;}return false;}
  }
  const api={parse,calculate,number,Timer};if(typeof module!=='undefined')module.exports=api;else window.VoiceAssistantCore=api;
})();

'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const root=$('semanticWorkspace');
  const inputs=[$('ssSentenceA'),$('ssSentenceB')];
  const examples=[
    ['我想买一本书。','我打算购买一本书。'],
    ['明天我们一起去图书馆看书。','这家餐厅的面条很好吃。'],
    ['我喜欢这本书。','我不喜欢这本书。']
  ];
  let active=false,ready=true,busy=false,epoch=0,controller=null,result=null;
  const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
  function status(message='',error=false){$('ssStatus').textContent=message;$('ssStatus').dataset.error=String(error);}
  function controls(){
    const unavailable=busy||!active||!ready;
    root.querySelectorAll('textarea,button').forEach(node=>node.disabled=unavailable);
    $('ssCompare').textContent=busy?'正在比较…':'开始比较';
    $('ssVisual').setAttribute('aria-busy',String(busy));
    inputs.forEach((input,i)=>{$('ssCount'+i).textContent=input.value.length+' / 200';});
  }
  function cancel(){epoch++;controller?.abort();controller=null;busy=false;}
  function renderResult(){
    const panel=$('ssResult');panel.replaceChildren();
    $('ssResultEmpty').hidden=Boolean(result);panel.hidden=!result;
    if(!result)return;
    const score=result.comparisons[0].score;
    panel.append(el('div',score.toFixed(3),'ss-score'),el('p','文本相似度','ss-score-label'));
    const track=el('div',undefined,'ss-track'),fill=el('i',undefined,'ss-fill');
    fill.style.left=(score<0?(1+score)*50:50)+'%';fill.style.width=Math.abs(score)*50+'%';
    track.append(el('i',undefined,'ss-zero'),fill);panel.append(track);
    const range=el('div',undefined,'ss-range');range.append(el('span','−1'),el('span','0'),el('span','1'));panel.append(range);
    const pair=el('div',undefined,'ss-compared-pair');
    [result.reference,result.comparisons[0].text].forEach((text,i)=>{const item=el('div');item.append(el('span','文本 '+(i?'B':'A')),el('p',text));pair.append(item);});
    panel.append(pair,el('p',`${result.model} · 用时 ${result.elapsed_ms} ms`,'ss-model-note'));
  }
  function clearResult(){result=null;renderResult();status();}
  function validResult(value,texts){
    return value&&value.reference===texts[0]&&typeof value.model==='string'&&Number.isFinite(value.elapsed_ms)&&Array.isArray(value.comparisons)&&value.comparisons.length===1&&value.comparisons[0]?.text===texts[1]&&Number.isFinite(value.comparisons[0].score)&&Math.abs(value.comparisons[0].score)<=1;
  }
  async function compare(event){
    event?.preventDefault();
    if(busy||!active||!ready)return;
    const texts=inputs.map(input=>input.value.trim());
    if(inputs.some(input=>input.value.length>200)||texts.some(text=>!text)){
      status('请在两边各输入1～200字，再点击比较。',true);return;
    }
    const current=++epoch;controller=new AbortController();busy=true;result=null;renderResult();
    status('正在比较两段文本，首次使用需要加载本机模型，请稍等。');controls();
    try{
      const response=await fetch('/api/semantic/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({texts}),signal:controller.signal});
      const value=await window.readExperienceJSON(response);if(current!==epoch||!active)return;
      if(!response.ok)throw new Error(typeof value?.detail==='string'?value.detail:'本次比较未完成，请重试。');
      if(!validResult(value,texts))throw new Error('本次比较结果不完整，请重试。');
      result=value;renderResult();status('比较完成');
    }catch(error){
      if(current!==epoch||!active)return;
      if(error.name!=='AbortError')status(error instanceof TypeError?'无法连接文本比较服务，请检查本机服务后重试。':error.message||'本次比较未完成，请重试。',true);
    }finally{if(current===epoch){busy=false;controller=null;controls();}}
  }
  inputs.forEach(input=>input.addEventListener('input',()=>{clearResult();controls();}));
  $('ssForm').addEventListener('submit',compare);
  root.querySelectorAll('[data-ss-example]').forEach(button=>button.addEventListener('click',()=>{
    if(busy||!active||!ready)return;
    examples[Number(button.dataset.ssExample)].forEach((text,i)=>{inputs[i].value=text;});clearResult();controls();
  }));
  $('ssSwap').addEventListener('click',()=>{
    if(busy||!active||!ready)return;
    const original=inputs[0].value;inputs[0].value=inputs[1].value;inputs[1].value=original;clearResult();controls();
  });
  $('ssClear').addEventListener('click',()=>{
    if(busy||!active||!ready)return;
    inputs.forEach(input=>input.value='');clearResult();controls();inputs[0].focus();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&active&&busy){cancel();status('比较已暂停，请重新点击“开始比较”。');controls();}
  });
  window.addEventListener('pagehide',()=>{active=false;cancel();controls();});
  window.SemanticExperience={
    activate(modelReady=true){active=true;ready=modelReady;renderResult();controls();if(!ready)status('本机BGE模型未就绪，请完整复制便携版后重试。',true);else if($('ssStatus').dataset.error==='true')status();},
    deactivate(){active=false;cancel();status();controls();}
  };
  renderResult();controls();
})();

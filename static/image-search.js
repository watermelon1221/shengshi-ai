'use strict';
(() => {
  const $=id=>document.getElementById(id),root=$('imageSearchWorkspace');
  let active=false,ready=true,busy=false,epoch=0,queryEpoch=0,controller=null,stream=null,cameraStarting=false,queryLoading=false;
  let sources=[],selected='',state=null,query=null,queryURL='',results=null;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function status(text='',error=false){$('isStatus').textContent=text;$('isStatus').dataset.error=String(error);}
  function clearResults(){results=null;$('isResults').replaceChildren();$('isResultEmpty').hidden=false;$('isResultMeta').textContent='等待搜索';$('isResultEmpty').textContent='上传或拍摄一张图片，点击“开始搜索”，相似图片会出现在这里。';closeCompare();}
  function controls(){
    root.querySelectorAll('button,input,select').forEach(n=>n.disabled=busy||!active||queryLoading);
    const own=selected.startsWith('gallery:');
    $('isUploadGallery').disabled=busy||!active||!ready||!own||!state||state.count>=1000||queryLoading;
    $('isGalleryFiles').disabled=$('isUploadGallery').disabled;
    $('isDeleteGallery').hidden=!own;$('isReadonly').hidden=!selected.startsWith('dataset:');
    $('isIndex').disabled=busy||!active||!ready||!state?.count||state.count>1000||state.indexed_count===state.count||queryLoading;
    $('isSearch').disabled=busy||!active||!ready||!query||!state?.count||state.indexed_count!==state.count||state.count>1000||Boolean(stream)||cameraStarting||queryLoading;
    $('isSearch').textContent=busy?'正在处理…':'开始搜索';
    $('isCapture').disabled=busy||!active||!stream||!$('isVideo').videoWidth;
    $('isCamera').disabled=busy||!active||cameraStarting||queryLoading;
    $('isCamera').textContent=cameraStarting?'正在打开…':stream?'关闭摄像头':'摄像头拍一张';
    $('isCancel').hidden=!busy;$('isCancel').disabled=false;
    $('isClearQuery').disabled=busy||!active||!query||queryLoading;
    $('isEmptyLibrary').hidden=Boolean(state?.count);
    $('isLibraryCount').textContent=state?`${state.count} 张图片 · ${state.indexed_count} 张已整理特征`:'先创建图库，或选择已有图片数据集';
    $('isIndexHint').textContent=!state?.count?'先在图片库中添加图片，再选择查询图片。':state.count>1000?'这个数据集超过1000张，请选择较小的数据集。':state.indexed_count!==state.count?'还有图片未整理。请先点击“整理图库”，完成后即可搜索。':'图库已就绪，上传或拍摄查询图片，即可开始搜索。';
    $('isQueryEmpty').hidden=Boolean(query)||Boolean(stream);$('isQueryPreview').hidden=!query||Boolean(stream);$('isVideo').hidden=!stream;$('isCapture').hidden=!stream;
    $('isGallery').setAttribute('aria-busy',String(busy));
    $('isSourceSelect').value=selected;
  }
  async function request(path,options={},token=epoch){
    const response=await fetch('/api/image-search'+path,{...options,signal:controller?.signal});
    const value=await window.readExperienceJSON(response);if(token!==epoch||!active)throw new DOMException('已取消','AbortError');
    if(!response.ok)throw Error(typeof value.detail==='string'?value.detail:'操作未完成，请重试。');return value;
  }
  function begin(){busy=true;controller=new AbortController();controls();return ++epoch;}
  function end(token){if(token===epoch){busy=false;controller=null;controls();}}
  function cancel(){epoch++;controller?.abort();controller=null;busy=false;controls();}
  function error(e){
    if(e.name==='AbortError')return;
    if(e instanceof SyntaxError || e instanceof TypeError){
      status('无法读取图库服务，请检查本机服务后重试。',true);
      return;
    }
    status(e.message||'操作未完成，请重试。',true);
  }
  function selectOptions(){
    const list=$('isSourceSelect');list.replaceChildren();const empty=el('option','选择搜索图库 / 已有图片数据集');empty.value='';list.append(empty);
    for(const [kind,label] of [['gallery','我的搜索图库'],['dataset','已有图片数据集（只读引用）']]){
      const group=el('optgroup');group.label=label;for(const source of sources.filter(s=>s.kind===kind)){const option=el('option',`${source.name}（${source.count}张）`);option.value=source.id;group.append(option);}list.append(group);
    }list.value=selected;
  }
  async function loadState(token=epoch){
    if(!selected){state=null;renderGallery();controls();return;}
    const next=await request('/source?source='+encodeURIComponent(selected),{},token);
    if(results&&results.signature!==next.signature)clearResults();
    state=next;const item=sources.find(s=>s.id===selected);if(item)item.count=state.count;selectOptions();renderGallery();controls();
  }
  async function refresh(){
    if(busy||!active)return;const token=begin();
    try{sources=await request('/sources',{},token);if(selected&&!sources.some(s=>s.id===selected)){selected='';clearResults();}selectOptions();await loadState(token);status(ready?'已刷新图片库。':'本地DINOv2模型未就绪，请完整复制便携程序。',!ready);}
    catch(e){if(token===epoch){state=null;clearResults();renderGallery();error(e);}}finally{end(token);}
  }
  function renderGallery(){
    const gallery=$('isGallery');gallery.replaceChildren();if(!state)return;
    for(const item of state.items){
      const card=el('div',undefined,'is-thumb'),img=el('img');img.src=item.url;img.alt=item.name;img.loading='lazy';
      const view=el('button',undefined,'is-thumb-view');view.type='button';view.title='放大查看：'+item.name;view.append(img);view.addEventListener('click',()=>compare(item,false));
      const caption=el('span',item.name,'is-thumb-name');caption.title=item.name;card.append(view,caption);
      if(!state.read_only){const del=el('button','×','is-thumb-delete');del.type='button';del.setAttribute('aria-label','从搜索图库删除：'+item.name);del.addEventListener('click',()=>removeImage(item));card.append(del);}
      if(!item.indexed)card.append(el('span','待整理','is-pending'));gallery.append(card);
    }
  }
  async function create(){
    const name=$('isName').value.trim();if(!name){status('请先给图库起一个名称。',true);$('isName').focus();return;}
    const token=begin();try{const body=new FormData();body.append('name',name);const source=await request('/galleries',{method:'POST',body},token);sources.unshift(source);selected=source.id;state=null;clearResults();selectOptions();await loadState(token);$('isLibraryPanel').open=true;$('isName').value='';status('图库已创建。点击“添加图片到图库”，可一次选择多张。');}
    catch(e){if(token===epoch)error(e);}finally{end(token);}
  }
  async function upload(files){
    if(busy||!active||!state||!selected.startsWith('gallery:')||!files.length)return;
    if(files.length+state.count>1000){status('一个图库最多1000张，请减少本次上传数量。',true);return;}
    const source=selected,token=begin();clearResults();let added=0,duplicate=0,failed=0,firstError='';
    try{
      for(let i=0;i<files.length;i++){
        if(token!==epoch||!active)return;
        status(`正在添加并整理 ${i+1} / ${files.length}：${files[i].name}。首次使用需加载本机模型。`);$('isProgress').hidden=false;$('isProgress').max=files.length;$('isProgress').value=i;
        const file=files[i];if(file.size>8*1024*1024||!/^image\/(jpeg|png|webp)$/.test(file.type)){failed++;firstError||='请使用8MB以内的JPG、PNG或WebP。';continue;}
        const body=new FormData();body.append('image',file,file.name);
        try{const value=await request('/galleries/'+source.split(':')[1]+'/images',{method:'POST',body},token);value.duplicate?duplicate++:added++;}
        catch(e){if(e.name==='AbortError')throw e;failed++;firstError||=e.message;}
      }
      await loadState(token);status(`新增${added}张，跳过${duplicate}张重复图片${failed?`，${failed}张未成功（${firstError}）`:''}。`,failed>0);
    }catch(e){if(token===epoch)error(e);}finally{if(token===epoch)$('isProgress').hidden=true;end(token);}
  }
  async function removeImage(item){
    if(busy||!active)return;const token=begin();clearResults();
    try{await request('/galleries/'+selected.split(':')[1]+'/images/'+item.id,{method:'DELETE'},token);await loadState(token);status('已从搜索图库删除这张图片。');}catch(e){if(token===epoch)error(e);}finally{end(token);}
  }
  async function removeGallery(){
    if(busy||!selected.startsWith('gallery:'))return;
    if(!window.confirm(`删除搜索图库“${state?.name||''}”及其中的图片？`))return;
    const key=selected,token=begin();
    try{await request('/galleries/'+key.split(':')[1],{method:'DELETE'},token);sources=sources.filter(s=>s.id!==key);selected='';state=null;clearResults();selectOptions();renderGallery();status('已删除搜索图库。');}catch(e){if(token===epoch)error(e);}finally{end(token);}
  }
  async function index(){
    if(busy||!state?.count)return;const token=begin();clearResults();$('isProgress').hidden=false;status('正在整理图库特征，首次需要加载本机模型。');
    try{
      const body=new FormData();body.append('source',selected);
      const response=await fetch('/api/image-search/index',{method:'POST',body,signal:controller.signal});
      if(!response.ok){const v=await window.readExperienceJSON(response);throw Error(v.detail||'整理未完成，请重试。');}
      const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',complete=false;
      function line(s){if(!s.trim())return;const value=JSON.parse(s);if(value.error)throw Error(value.error);$('isProgress').max=value.total;$('isProgress').value=value.done;status(`正在整理图库特征 ${value.done} / ${value.total}`);if(value.complete)complete=true;}
      try{while(true){const {done,value}=await reader.read();if(token!==epoch||!active){await reader.cancel();return;}buffer+=decoder.decode(value||new Uint8Array(),{stream:!done});let idx;while((idx=buffer.indexOf('\n'))>=0){line(buffer.slice(0,idx));buffer=buffer.slice(idx+1);}if(done)break;}line(buffer);}
      finally{reader.releaseLock();}
      if(!complete)throw Error('整理中断，已完成的特征会保留，可以再次整理。');await loadState(token);status('图库已就绪，可以开始搜索。');
    }catch(e){if(token===epoch)error(e);}finally{if(token===epoch)$('isProgress').hidden=true;end(token);}
  }
  function stopCamera(){cameraStarting=false;stream?.getTracks().forEach(t=>t.stop());stream=null;$('isVideo').srcObject=null;controls();}
  async function camera(){
    if(stream){queryEpoch++;stopCamera();return;}if(busy||cameraStarting||!active)return;
    const token=++queryEpoch;cameraStarting=true;controls();
    try{if(!navigator.mediaDevices?.getUserMedia)throw Error('当前地址无法开启摄像头，请在localhost或HTTPS访问，也可上传图片。');const incoming=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:'environment'},audio:false});
      if(token!==queryEpoch||!active){incoming.getTracks().forEach(t=>t.stop());return;}stream=incoming;cameraStarting=false;$('isVideo').srcObject=stream;controls();await $('isVideo').play();if(token!==queryEpoch||!active)return;controls();status('将物品放入画面，点击“拍下作为查询图”；拍摄后关闭摄像头。');
      incoming.getTracks().forEach(track=>track.addEventListener('ended',()=>{if(incoming===stream){queryEpoch++;stopCamera();status('摄像头已断开，可以重新开启或上传图片。');}}));
    }catch(e){if(token===queryEpoch){stopCamera();status(e.name==='NotAllowedError'?'摄像头未获允许，可在地址栏允许摄像头，或上传图片。':e.message,true);}}
  }
  async function setQuery(file){
    if(!file||busy||!active)return;
    if(file.size>8*1024*1024||!/^image\/(jpeg|png|webp)$/.test(file.type)){status('请选择8MB以内的JPG、PNG或WebP。',true);return;}
    const token=++queryEpoch,url=URL.createObjectURL(file),image=new Image();queryLoading=true;controls();
    try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('这张图片无法读取，请换一张。'));image.src=url;});
      if(token!==queryEpoch||!active){URL.revokeObjectURL(url);return;}if(image.naturalWidth*image.naturalHeight>24_000_000)throw Error('请使用2400万像素以内的图片。');
      stopCamera();if(queryURL)URL.revokeObjectURL(queryURL);query=file;queryURL=url;$('isQueryPreview').src=url;$('isQueryName').textContent=file.name||'摄像头拍摄';clearResults();controls();status('查询图片已准备好。点击“开始搜索”。');
    }catch(e){URL.revokeObjectURL(url);if(token===queryEpoch)error(e);}finally{if(token===queryEpoch){queryLoading=false;controls();}}
  }
  function capture(){if(!stream||busy||!$('isVideo').videoWidth)return;const token=queryEpoch,canvas=document.createElement('canvas');const video=$('isVideo');const ratio=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(token===queryEpoch&&active&&blob)setQuery(new File([blob],'摄像头拍摄.jpg',{type:'image/jpeg'}));},'image/jpeg',.92);}
  function closeCompare(){if($('isCompareDialog').open)$('isCompareDialog').close();$('isCompareQuery').removeAttribute('src');$('isCompareResult').removeAttribute('src');}
  function compare(item,withQuery=true){
    $('isCompareTitle').textContent=withQuery?'并排对照':'图库图片';$('isCompareQueryWrap').hidden=!withQuery||!query;$('isCompareImages').classList.toggle('single',!withQuery||!query);
    if(withQuery&&query)$('isCompareQuery').src=queryURL;$('isCompareResult').src=item.url;$('isCompareName').textContent=item.name;$('isCompareScore').textContent=Number.isFinite(item.score)?`相似度 ${item.score.toFixed(3)} · 这是特征相似度，不是识别正确率。`:'';$('isCompareDialog').showModal();
  }
  function renderResults(){
    $('isResultEmpty').hidden=true;$('isResultMeta').textContent=`从${results.count}张图片中找到前${results.results.length}张 · ${results.elapsed_ms} ms`;
    const list=$('isResults');list.replaceChildren();for(const [i,item] of results.results.entries()){
      const card=el('button',undefined,'is-result');card.type='button';const image=el('img');image.src=item.url;image.alt=item.name;const rank=el('span',String(i+1).padStart(2,'0'),'is-rank'),name=el('strong',item.name),score=el('span',`相似度 ${item.score.toFixed(3)}`,'is-score'),hint=el('span','点击并排对照 ↗','is-result-hint');card.append(image,rank,name,score,hint);card.addEventListener('click',()=>compare(item));list.append(card);
    }
  }
  async function search(){
    if(busy||!active||!query||!state?.count)return;const token=begin();clearResults();status('正在本机搜索相似图片…');
    const body=new FormData();body.append('source',selected);body.append('signature',state.signature);body.append('top_k',$('isTopK').value);body.append('image',query,query.name||'查询图片.jpg');
    try{results=await request('/search',{method:'POST',body},token);if(results.signature!==state.signature)throw Error('图库已变化，请刷新后重试。');renderResults();status('搜索完成。点击结果图片，可与查询图片并排对照。');}
    catch(e){if(token===epoch){clearResults();error(e);}}finally{end(token);}
  }
  $('isCreateForm').addEventListener('submit',e=>{e.preventDefault();if(!busy)create();});$('isRefresh').addEventListener('click',refresh);$('isDeleteGallery').addEventListener('click',removeGallery);
  $('isSourceSelect').addEventListener('change',async()=>{if(busy)return;selected=$('isSourceSelect').value;state=null;clearResults();renderGallery();const token=begin();try{await loadState(token);status();}catch(e){if(token===epoch)error(e);}finally{end(token);}});
  $('isUploadGallery').addEventListener('click',()=>$('isGalleryFiles').click());$('isGalleryFiles').addEventListener('change',()=>{const files=[...$('isGalleryFiles').files];$('isGalleryFiles').value='';upload(files);});
  $('isIndex').addEventListener('click',index);$('isCancel').addEventListener('click',()=>{cancel();$('isProgress').hidden=true;clearResults();status('已停止后续处理，已提交的图片或特征会保留。请点击“刷新图库”查看最新状态。');state=null;renderGallery();controls();});
  $('isQueryUpload').addEventListener('click',()=>$('isQueryFile').click());$('isQueryFile').addEventListener('change',()=>{const file=$('isQueryFile').files[0];$('isQueryFile').value='';setQuery(file);});$('isCamera').addEventListener('click',camera);$('isCapture').addEventListener('click',capture);$('isVideo').addEventListener('loadedmetadata',controls);
  $('isClearQuery').addEventListener('click',()=>{queryEpoch++;stopCamera();query=null;if(queryURL)URL.revokeObjectURL(queryURL);queryURL='';$('isQueryPreview').removeAttribute('src');$('isQueryName').textContent='';clearResults();controls();});$('isSearch').addEventListener('click',search);$('isTopK').addEventListener('change',clearResults);$('isCloseCompare').addEventListener('click',closeCompare);
  function deactivate(){active=false;queryEpoch++;queryLoading=false;cancel();stopCamera();closeCompare();$('isProgress').hidden=true;}
  window.addEventListener('blur',()=>{if(stream||cameraStarting){queryEpoch++;stopCamera();status('摄像头已关闭，返回后可重新开启。');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){queryEpoch++;queryLoading=false;stopCamera();if(busy){cancel();state=null;clearResults();renderGallery();status('操作已中断，已提交的内容会保留，请刷新图库。');}controls();}});window.addEventListener('pagehide',()=>{deactivate();if(queryURL)URL.revokeObjectURL(queryURL);});
  window.ImageSearchExperience={activate(modelReady=true){active=true;ready=modelReady;controls();refresh();},deactivate};
  clearResults();controls();
})();

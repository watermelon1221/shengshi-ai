/* Exact classroom KNN. Evaluation rows never take part in fitting feature ranges. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CourseSixCore=api;})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  const ks=[1,3,5,7],copy=v=>JSON.parse(JSON.stringify(v));
  const train=[
    [8,4.5,0],[7,5.6,1],[5.2,4,1],[7,1.8,0],[8.5,6,0],
    [9.8,4,1],[4.6,5.8,1],[2,2,0],[3.4,1,0],[4.5,2,0],
    [9.5,1.2,0],[11,2.2,0],[12,4,1],[2,7,1],[4,8,1],
    [6.5,9,1],[8.5,8.7,1],[10,8,1],[11.8,6.7,1],[2.2,4.8,0]
  ].map(([x,y,label],i)=>({id:'T'+String(i+1).padStart(2,'0'),x,y,label}));
  const probe={id:'Q',x:7,y:4};
  const validation=[
    [2.8,2.7,0],[4.1,1.1,0],[6.1,2.5,0],[9.5,2.4,0],[8.9,4.9,0],[3.2,4.5,0],
    [5.7,4.8,1],[7.4,6.8,1],[10.6,4.8,1],[3,7.7,1],[6,7.7,1],[10.7,6.8,1]
  ].map(([x,y,label],i)=>({id:'V'+String(i+1).padStart(2,'0'),x,y,label}));
  const test=[
    [2.7,1.2,0],[4.3,2.9,0],[7.7,2.2,0],[10.4,1.1,0],[9.1,6.8,0],[3.1,3.9,0],
    [4.3,6.7,1],[6.1,5.3,1],[11.2,4.1,1],[2.9,6.2,1],[6.9,8,1],[11.1,7.8,1]
  ].map(([x,y,label],i)=>({id:'E'+String(i+1).padStart(2,'0'),x,y,label}));
  function valid(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y);}
  function build(points=train,{k=3,unit='cm',normalize=false}={}){
    if(!Array.isArray(points)||points.length<k||!ks.includes(k)||!['cm','mm'].includes(unit)||typeof normalize!=='boolean'||points.some(p=>!valid(p)||![0,1].includes(p.label)||typeof p.id!=='string'))throw Error('请使用本课的有效样本与参数。');
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y),range={xMin:Math.min(...xs),xMax:Math.max(...xs),yMin:Math.min(...ys),yMax:Math.max(...ys)};
    return{train:copy(points),k,unit,normalize,range};
  }
  function transform(model,p){if(!valid(p))throw Error('输入特征无效。');const factor=model.unit==='mm'?10:1,r=model.range,raw={x:p.x*factor,y:p.y};
    // Cancel the unit factor algebraically to keep exact ranking stable under unit conversion.
    return model.normalize?{x:(p.x-r.xMin)/(r.xMax-r.xMin||1),y:(p.y-r.yMin)/(r.yMax-r.yMin||1)}:raw;
  }
  // Classroom measurements are in tenths of a centimetre. Use one integer
  // numerator so equal distances stay equal before breaking ties by row order.
  function gridSquared(model,p,q){
    const onGrid=v=>Number.isSafeInteger(v*10)&&v*10/10===v;
    if(![p.x,p.y,q.x,q.y].every(onGrid))return;
    const x=p.x*10-q.x*10,y=p.y*10-q.y*10;
    // The unit experiment changes x only. Normalization cancels this conversion.
    let sx=model.unit==='mm'?1:10,sy=10;
    if(model.normalize){
      const {xMin,xMax,yMin,yMax}=model.range;
      if(![xMin,xMax,yMin,yMax].every(onGrid))return;
      sx=xMax*10-xMin*10||10;
      sy=yMax*10-yMin*10||10;
    }
    const numerator=(x*sy)**2+(y*sx)**2,denominator=(sx*sy)**2;
    if(Number.isSafeInteger(numerator)&&Number.isSafeInteger(denominator))return numerator/denominator;
  }
  function components(model,p,q){
    const a=transform(model,p),b=transform(model,q),dx=a.x-b.x,dy=a.y-b.y;
    const squared=gridSquared(model,p,q);
    if(squared===undefined)return{a,b,dx,dy,squared:dx*dx+dy*dy,distance:Math.hypot(dx,dy)};
    return{a,b,dx,dy,squared,distance:Math.sqrt(squared)};
  }
  function predict(model,q=probe){if(!valid(q))throw Error('输入特征无效。');const sorted=model.train.map((p,index)=>({...p,index,...components(model,p,q)})).sort((a,b)=>a.squared-b.squared||a.index-b.index),neighbors=sorted.slice(0,model.k),votes=[0,0];for(const p of neighbors)votes[p.label]++;
    return{sorted,neighbors,votes,label:votes[1]>votes[0]?1:0,support:Math.max(...votes)/model.k};
  }
  function evaluate(model,rows){if(!Array.isArray(rows)||!rows.length||rows.some(p=>!valid(p)||![0,1].includes(p.label)))throw Error('检查数据无效。');const results=rows.map(p=>({...p,predicted:predict(model,p).label}));const correct=results.filter(p=>p.label===p.predicted).length;return{rows:results,correct,n:rows.length,accuracy:correct/rows.length};}
  const configKey=o=>`${o.k}-${o.normalize?'scaled':'raw'}`;
  function prepare(k,normalize){const model=build(train,{k,normalize});return{id:configKey({k,normalize}),k,normalize,model};}
  function fresh(){return{step:0,name:'',opening:{label:'',reason:'',submitted:false},distance:{guess:'',revealed:false,selected:'T18',answer:'',checked:false},vote:{k:1,guess:'',reason:'',revealed:false,records:[]},scale:{guess:'',revealed:false,selected:'T01',answer:'',checked:false},evaluation:{k:3,normalize:true,guess:'',firstGuess:'',schemes:[],chosen:'',reason:'',locked:null,result:null,selected:'',selectedRow:'',pool:'validation'},notes:{neighbor:'',k:'',scale:'',limit:''}};}
  return{ks,train:copy(train),probe:copy(probe),validation:copy(validation),test:copy(test),build,transform,components,predict,evaluate,prepare,configKey,fresh};
});

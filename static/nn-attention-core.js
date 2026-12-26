'use strict';
((r,f)=>{const k=f();if(typeof module==='object'&&module.exports)module.exports=k;else r.NNAttentionCore=k;})(typeof window==='undefined'?globalThis:window,()=>{
 const snapshot=v=>JSON.parse(JSON.stringify(v)),WQ=[[1,0],[1,1]],WK=[[1,1],[0,1]],WV=[[1,0],[.5,1]],embeddings={'学生':[1,0],'阅读':[1,1],'整理':[-1,1],'图书':[0,1]},positions=[[0,0],[.2,0],[.4,0]];
 function multiply(A,B){if(!A.length||!B.length||!A.every(r=>r.length===B.length)||!B.every(r=>r.length===B[0].length)||![...A.flat(),...B.flat()].every(Number.isFinite))throw Error('矩阵维度或数值不合法');return A.map(row=>B[0].map((_,j)=>row.reduce((sum,v,i)=>sum+v*B[i][j],0)));}
 function softmax(scores){const allowed=scores.filter(Number.isFinite);if(!allowed.length||scores.some(v=>Number.isNaN(v)||v===Infinity))throw Error('注意力至少保留一个有限分数');const max=Math.max(...allowed),e=scores.map(v=>v===-Infinity?0:Math.exp(v-max)),total=e.reduce((a,b)=>a+b,0);return e.map(v=>v/total);}
 function compute(X,causal=false){const Q=multiply(X,WQ),K=multiply(X,WK),V=multiply(X,WV),dots=multiply(Q,K[0].map((_,i)=>K.map(row=>row[i]))),scores=dots.map(row=>row.map(v=>v/Math.sqrt(2))),weights=scores.map((row,i)=>softmax(row.map((s,j)=>causal&&j>i?-Infinity:s))),Z=multiply(weights,V);return{X:snapshot(X),Q,K,V,dots,scores,allowed:scores.map((row,i)=>row.map((_,j)=>!causal||j<=i)),weights,Z,causal};}
 function run(context='阅读',causal=false){if(!['阅读','整理'].includes(context))throw Error('请选择阅读或整理');const words=['学生',context,'图书'],X=words.map(w=>[...embeddings[w]]);return{context,words,...compute(X,causal)};}
 function row(context='阅读',query=2,causal=false){if(!Number.isInteger(query)||query<0||query>2)throw Error('查询位置越界');const r=run(context,causal);return{...r,query,q:r.Q[query],dot:r.dots[query],score:r.scores[query],alpha:r.weights[query],output:r.Z[query],contributions:r.V.map((v,j)=>v.map(x=>x*r.weights[query][j]))};}
 function permutation(withPosition=false){const wordsA=['学生','阅读','图书'],wordsB=['阅读','学生','图书'],input=words=>words.map((w,i)=>embeddings[w].map((v,j)=>v+(withPosition?positions[i][j]:0))),a=compute(input(wordsA)),b=compute(input(wordsB));return{withPosition,positions:snapshot(positions),wordsA,wordsB,a,b,bookA:a.Z[2],bookB:b.Z[2]};}
 function checkScalar(example,values,answer){
  const {weights,history}=example;
  const output=multiply([weights],values.map(v=>[v]))[0][0];
  const original=values.every((v,i)=>v===example.values[i]);
  const matches=value=>Math.abs(output-value)<=1e-6;
  return {
   terms:weights.map((weight,i)=>weight*values[i]),
   weightSum:weights.reduce((a,b)=>a+b,0),output,
   matches:matches(answer),
   history:original?{...history,matches:matches(history.reported)}:null
  };
 }
 return{snapshot,WQ,WK,WV,embeddings,positions,multiply,softmax,compute,run,row,permutation,checkScalar};
});

// Independent paired-seed arena for learned value vs fixed heuristic.
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { readFileSync, writeFileSync } from "node:fs";
import { play, features, rng } from "./value-mixed.mjs";
const dot=(a,b)=>a.reduce((z,x,i)=>z+x*b[i],0);
export function predict(s,model){
  if(s.phase==="finished")return s.players.map(p=>s.winnerIds.includes(p.id)?1/s.winnerIds.length:0);
  const x=features(s).map(row=>model.columns.map((idx,j)=>(row[idx]-model.mean[j])/model.scale[j]));
  const logits=x.map(row=>{
    if(model.kind==="linear")return dot(row,model.w);
    const h=model.b.map((b,j)=>Math.tanh(b+row.reduce((sum,z,i)=>sum+z*model.W[i][j],0)));
    return dot(h,model.v);
  });
  const a=Math.max(...logits),z=logits.map(x=>Math.exp(x-a)),total=z.reduce((s,z)=>s+z,0);return z.map(x=>x/total);
}
function jobRun({seed,swap,model,against,k}){
  const a=swap?1:0;const policies=Array.from({length:2},(_,i)=>i===a?"learned":against);
  const options={record:false,k,evaluators:policies.map(p=>p==="learned"?(s,i)=>predict(s,model)[i]:null)};
  const r=play(seed,2,policies,options);
  return {share:r.y[a],margin:r.scores[a]-r.scores[1-a]};
}
if(!isMainThread){
  parentPort.on("message",m=>{try{parentPort.postMessage({id:m.id,result:jobRun(m.job)});}catch(e){parentPort.postMessage({id:m.id,error:String(e.stack||e)});}});
}else{
  const path=process.argv[2];const out=process.argv[3];const workers=Number(process.argv[4]||3);
  const w=JSON.parse(readFileSync(path,"utf8")),model=w.models[w.selected];
  const jobs=[];for(let i=0;i<48;i++)for(const swap of [false,true])jobs.push({seed:2100000+i,swap,model,against:"builder",k:3});
  const pool=Array.from({length:workers},()=>new Worker(new URL(import.meta.url)));
  let next=0;const result=[];
  await Promise.all(pool.map(worker=>new Promise((resolve,reject)=>{
    const step=()=>{if(next>=jobs.length){resolve();return}const id=next++;worker.postMessage({id,job:jobs[id]});};
    worker.on("message",m=>{if(m.error){reject(new Error(m.error));return}result[m.id]=m.result;step()});worker.on("error",reject);step();
  })));
  await Promise.all(pool.map(x=>x.terminate()));
  const pairs=Array.from({length:48},(_,i)=>(result[2*i].share+result[2*i+1].share)/2);
  const r=rng(9817),boot=[];for(let j=0;j<2000;j++){let v=0;for(let k=0;k<pairs.length;k++)v+=pairs[Math.floor(r()*pairs.length)];boot.push(v/pairs.length);}
  boot.sort((a,b)=>a-b);
  const data={model:w.selected,opponent:"builder",games:result.length,share:result.reduce((a,x)=>a+x.share,0)/result.length,margin:result.reduce((a,x)=>a+x.margin,0)/result.length,ci95:[boot[50],boot[1949]],winner:result.filter(x=>x.share===1).length,ties:result.filter(x=>x.share===.5).length};
  writeFileSync(out,JSON.stringify(data,null,2));console.log(JSON.stringify(data));
}

// Offline evolutionary tournament. Snapshot each generation; no production writes.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { getScores } from "../src/engine/index.js";
import { play, rng } from "./value-mixed.mjs";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { performance } from "node:perf_hooks";
const base=[1,1.12,1,0.65,5,0.8,3]; // roads,cities,monastery,fields,reserve scale,opponent coefficient,reserve cap
const bounds=[[.2,2],[.2,2],[.2,2],[.15,2],[.25,8],[.25,1.6],[.5,6]];
export function evaluateGenome(s,i,w){
  const sc=getScores(s).byPlayer,phase=Math.min(1,(s.turnNumber-1)/71);
  const values=s.players.map(p=>{
    const a=sc[p.id],q=a.pending;
    return a.confirmed+w[0]*q.roads+w[1]*q.cities+w[2]*q.monasteries+w[3]*q.fields+Math.min(w[6],(1-phase)*w[4])*p.meeplesLeft;
  });
  return values[i]-w[5]*Math.max(...values.filter((_,j)=>j!==i));
}
function mut(w,r,sigma){
  const a=w.slice();const count=1+Math.floor(r()*3);for(let n=0;n<count;n++){
    const i=Math.floor(r()*a.length);
    const normal=Math.sqrt(-2*Math.log(Math.max(1e-10,r())))*Math.cos(2*Math.PI*r());
    const [l,h]=bounds[i];a[i]=Math.max(l,Math.min(h,a[i]+sigma*(h-l)*normal));
  }return a;
}
function matchup(job){
  const {a,b,seed,swap,k}=job;
  const w=swap?[b,a]:[a,b], r=play(seed,2,["custom","custom"],{record:false,k,evaluators:w.map(g=>(s,i)=>evaluateGenome(s,i,g))});
  const i=swap?1:0;return {credit:r.y[i],margin:r.scores[i]-r.scores[1-i]};
}
if(!isMainThread){
  parentPort.on("message",m=>{
    try{parentPort.postMessage({id:m.id,result:matchup(m.job)});}catch(e){parentPort.postMessage({id:m.id,error:String(e.stack||e)});}
  });
}else{
  const path=process.argv[2]||"/tmp/tilearena-evolution.json";
  const gens=Number(process.argv[3]||4);
  const workers=Number(process.argv[4]||3);
  const popCount=16, start=performance.now();
  const pilot=process.argv.includes("--pilot");
  const previous=process.argv.includes("--resume")&&existsSync(path)?JSON.parse(readFileSync(path,"utf8")):null;
  const pool=Array.from({length:workers},()=>new Worker(new URL(import.meta.url),{workerData:null}));
  async function run(jobs){
    const results=[];let next=0;
    await Promise.all(pool.map(worker=>new Promise((resolve,reject)=>{
      const onErr=e=>{worker.removeListener("message",onMessage);reject(e)};
      const step=()=>{
        if(next>=jobs.length){worker.removeListener("message",onMessage);worker.removeListener("error",onErr);resolve();return}
        let id=next++;worker.postMessage({id,job:jobs[id]});
      };
      const onMessage=m=>{if(m.error){onErr(new Error(m.error));return}results[m.id]=m.result;step()};
      worker.on("message",onMessage);worker.on("error",onErr);step();
    })));
    return results;
  }
  const baseline=base.slice();let incumbent=previous?.incumbent??baseline.slice();
  const history=previous?.history??[];
  const initializer=rng(731929+history.length*104729);
  let population=previous?.population??[incumbent,...Array.from({length:popCount-1},(_,i)=>mut(i%2&&history.length?history[history.length-1].top.weights:incumbent,initializer,.16))];
  const elapsedBefore=history.length?(history[history.length-1].seconds||0):0;
  // 3 independent paired seed matchups per candidate, vs fixed varied opponents and current champion.
  for(let gen=history.length;gen<gens;gen++){
    const r=pilot?initializer:rng(731929+gen*104729);
    const candidates=[...population,...population.map(w=>mut(w,r,pilot?Math.max(.05,.13-gen*.018):Math.max(.035,.13-gen*.006)))];
    const opponents=[baseline,incumbent,[.9,1,1,1.35,6.4,1.15,3.8]];
    const jobs=[];
    for(const a of candidates)for(let k=0;k<opponents.length;k++)for(let swap of [false,true])jobs.push({a,b:opponents[k],seed:600000+gen*1000+k,swap,k:3});
    const result=await run(jobs);
    const scored=candidates.map((w,i)=>{
      const rows=result.slice(i*6,(i+1)*6);
      return {weights:w,credit:rows.reduce((s,x)=>s+x.credit,0)/rows.length,margin:rows.reduce((s,x)=>s+x.margin,0)/rows.length};
    }).sort((a,b)=>b.credit-a.credit||b.margin-a.margin);
    // Filter duplicates; keep old incumbent regardless of noisy selection.
    population=[incumbent];const seen=new Set([JSON.stringify(incumbent)]);
    for(const s of scored){const k=JSON.stringify(s.weights);if(seen.has(k))continue;seen.add(k);population.push(s.weights);if(population.length===popCount)break;}
    while(population.length<popCount)population.push(mut(incumbent,r,.1));
    const contender=scored.find(x=>JSON.stringify(x.weights)!==JSON.stringify(incumbent))?.weights??incumbent;
    // Independent validation seeds; paired seats; hold promotion unless wins exceed a pre-set margin.
    const evalJobs=[];
    for(let k=0;k<24;k++)for(const swap of [false,true])evalJobs.push({a:contender,b:incumbent,seed:900000+gen*1000+k,swap,k:3});
    const evalResult=await run(evalJobs),share=evalResult.reduce((a,x)=>a+x.credit,0)/evalResult.length,margin=evalResult.reduce((a,x)=>a+x.margin,0)/evalResult.length;
    const pairCredits=Array.from({length:24},(_,i)=>(evalResult[2*i].credit+evalResult[2*i+1].credit)/2);
    const br=rng(gen+1994),bootstrap=[];
    for(let j=0;j<1000;j++){let v=0;for(let i=0;i<24;i++)v+=pairCredits[Math.floor(br()*24)];bootstrap.push(v/24);}
    bootstrap.sort((a,b)=>a-b);
    const ci=[bootstrap[25],bootstrap[974]];
    const promoted=share>=.60 && ci[0]>.50;
    if(promoted)incumbent=contender;
    if(!population.some(w=>JSON.stringify(w)===JSON.stringify(incumbent)))population[population.length-1]=incumbent;
    const data={generation:gen+1,candidates:candidates.length,selectionGames:jobs.length,validationGames:evalJobs.length,top:scored[0],contender,validation:{share,margin,ci, promoted},incumbent,seconds:elapsedBefore+(performance.now()-start)/1000};
    history.push(data);writeFileSync(path,JSON.stringify({popCount,history,baseline,incumbent,...(pilot?{}:{population})},null,2));console.log(JSON.stringify(data));
  }
  await Promise.all(pool.map(w=>w.terminate()));
}

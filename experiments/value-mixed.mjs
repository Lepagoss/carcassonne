// Isolated experiment. Rules always delegated to production engine.
import { createGame, applyMove, getValidPlacements, getValidMeepleSpots, getScores, getRemainingTiles } from "../src/engine/index.js";
import { performance } from "node:perf_hooks";
import { writeFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export const rng = seed => () => {seed=(seed+0x6d2b79f5)|0;let n=Math.imul(seed^(seed>>>15),seed|1);n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;};
const pick=(a,r)=>a[Math.floor(r()*a.length)];
export const kinds=["random","builder","farmer","attacker"];
const stages=new Set([6,12,18,24,30,36,42,48,54,60,66,70]);
export function publicCopy(s){
  const counts=getRemainingTiles(s);
  return {...s,deck:Object.keys(counts).sort().flatMap(k=>Array(counts[k]).fill(k)),rngState:null};
}
export function features(s) {
  const N=s.players.length;const progress=Math.min(1,(s.turnNumber-1)/71);
  const a=getScores(s).byPlayer;
  const raw=s.players.map((p,i)=>{
    const x=a[p.id],q=x.pending;let followers=[0,0,0,0];
    for(const t of Object.values(s.board)) if(t.meeple?.playerId===p.id){
      const k=["city","road","monastery","field"].indexOf(t.meeple.type);if(k>=0)followers[k]++;
    }
    return [p.score,q.roads,q.cities,q.monasteries,q.fields,p.meeplesLeft*2,...followers,x.total];
  });
  return raw.map((v,i)=>{
    const other=raw.filter((_,j)=>i!==j);const mean=v.map((_,k)=>other.reduce((sum,z)=>sum+z[k],0)/(N-1));const max=v.map((_,k)=>Math.max(...other.map(z=>z[k])));
    const d=v.map((z,k)=>z-mean[k]),m=v.map((z,k)=>z-max[k]);const all=[...d,...m];
    // Relative order and stage-specific information; no current drawn tile or hidden deck.
    const relativeTurn=(i-s.currentPlayerIndex+N)%N;
    return [...all,...all.map(x=>x*progress),relativeTurn/(N-1),relativeTurn/(N-1)*(1-progress),progress,N/5];
  });
}
function scoreFor(s,i,kind){
  const ps=getScores(s).byPlayer,progress=Math.min(1,(s.turnNumber-1)/71);
  const weights=kind==="farmer"?[.7,1.05,.8,1.3]:kind==="builder"?[1,1.12,1,0.65]:[.85,1,.85,1];
  const scores=s.players.map(p=>{
    const a=ps[p.id],q=a.pending;
    return a.confirmed+weights[0]*q.roads+weights[1]*q.cities+weights[2]*q.monasteries+weights[3]*q.fields+Math.min(3, (1-progress)*5)*p.meeplesLeft;
  });
  return scores[i]-Math.max(...scores.filter((_,j)=>j!==i))*(kind==="attacker"?1.15:0.8);
}
export function candidates(s,r,k=3){
  const placements=getValidPlacements(s).slice();
  const result=[];
  // Sample distinct placements without replacement; include no-meeple and one legal meeple where possible.
  for(let j=0;j<k&&placements.length;j++){
    const [p]=placements.splice(Math.floor(r()*placements.length),1);
    result.push({...p,meeple:null});
    const spots=getValidMeepleSpots(s,p);if(spots.length)result.push({...p,meeple:pick(spots,r)});
  }
  return result;
}
export function choose(s,r,kind="builder",k=3,evaluator=null){
  if(kind==="random"){
    const p=pick(getValidPlacements(s),r);const spots=getValidMeepleSpots(s,p);return {...p,meeple:spots.length&&r()<.8?pick(spots,r):null};
  }
  const obs=publicCopy(s),seat=s.currentPlayerIndex;
  let best=null,bestValue=-Infinity;
  for(const a of candidates(obs,r,k)){
    const after=applyMove(obs,a);
    const value=evaluator?evaluator(after,seat):scoreFor(after,seat,kind);
    if(value>bestValue){bestValue=value;best=a;}
  }
  if(!best)throw new Error("No candidate");
  return best;
}
export function play(g, count, policies, option={}){
  const s0=createGame({players:Array.from({length:count},(_,i)=>({name:"p"+i})),seed:"mixed-v1-"+String(g)});
  let s=s0;const rs=s0.players.map((_,i)=>rng((g*130003+i*41917+37291)>>>0));const rows=[];let turns=0;
  while(s.phase==="playing"){
    if(option.record!==false && stages.has(s.turnNumber)) rows.push({game:g,turn:s.turnNumber,n:count,features:features(s),policies});
    const i=s.currentPlayerIndex;
    const a=choose(s,rs[i],policies[i],option.k??3,option.evaluators?.[i]);
    s=applyMove(s,a);turns++;
  }
  const winnerIds=s.winnerIds;
  const y=s.players.map(p=>winnerIds.includes(p.id)?1/winnerIds.length:0);
  return {rows:rows.map(x=>({...x,y})),turns,scores:s.players.map(p=>p.score),y};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const start=Number(process.argv[2]),n=Number(process.argv[3]),dest=process.argv[4];
  if(!Number.isInteger(start)||!Number.isInteger(n)||n<1||!dest)throw new Error("Usage: node value-mixed.mjs START COUNT OUTPUT");
  const t=performance.now(),rows=[];let moves=0;let gameCounts={};
  for(let g=start;g<start+n;g++){
    const playerCount=2+g%4;const r=rng(g+321432);const policy=Array.from({length:playerCount},()=>pick(kinds,r));
    const a=play(g,playerCount,policy);moves+=a.turns;rows.push(...a.rows);gameCounts[playerCount]=(gameCounts[playerCount]||0)+1;
    if((g-start+1)%100===0)console.log(start,g-start+1,((performance.now()-t)/1000).toFixed(1));
  }
  writeFileSync(dest,JSON.stringify({rows,moves,gameCounts,seconds:(performance.now()-t)/1000}));
  console.log("DONE",start,n,rows.length,moves,((performance.now()-t)/1000).toFixed(1));
}

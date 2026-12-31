// Adapted ideas from KataGo: playout-cap randomization and priority by policy surprise.
// Fixed and reproducible seeded scenario allocation, independent of validation outcomes.
import {seededRandom} from "./search-rng.js";
export function trainingBudget({gameId,turn,deepFraction=.2,fastSimulations=12,deepSimulations=96}={}){
  if(!Number.isFinite(deepFraction)||deepFraction<0||deepFraction>1||!Number.isSafeInteger(fastSimulations)||fastSimulations<1||!Number.isSafeInteger(deepSimulations)||deepSimulations<fastSimulations||!Number.isSafeInteger(turn)||turn<1)
    throw new RangeError("Invalid training budget");
  const deep=seededRandom("cap-v1:"+gameId+":"+turn)()<deepFraction;
  return {simulations:deep?deepSimulations:fastSimulations,recordPolicy:deep,recordOutcome:true,deep};
}
export function surpriseWeights(rows,{mix=.5,clip=8}={}){
  if(!Number.isFinite(mix)||mix<0||mix>1||!Number.isFinite(clip)||clip<0)throw new RangeError("Invalid surprise weight parameters");
  const kl=rows.map(({teacher,prior})=>{
    if(!Array.isArray(teacher)||teacher.length!==prior?.length||!teacher.length||teacher.some(x=>!Number.isFinite(x)||x<0)||prior.some(x=>!Number.isFinite(x)||x<0))throw new Error("Invalid policy distribution");
    const tSum=teacher.reduce((a,b)=>a+b,0),pSum=prior.reduce((a,b)=>a+b,0);
    if(tSum<=0||pSum<=0)throw new Error("Empty policy distribution");
    const d=teacher.reduce((sum,v,i)=>{
      const t=v/tSum,p=Math.max(1e-8,prior[i]/pSum);return t?sum+t*Math.log(t/p):sum;
    },0);
    return Math.max(0,Math.min(clip,d));
  });
  const sum=kl.reduce((a,b)=>a+b,0);return kl.map(v=>sum?(1-mix)+mix*rows.length*v/sum:1);
}

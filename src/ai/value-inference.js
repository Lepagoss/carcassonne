// Pure ES inference for the actually trained 48-feature checkpoints; no PyTorch / network.
// Only legacy base-game feature schema, frozen from experiments/value-mixed.mjs.
import {getScores} from "../engine/index.js";
export function valueFeatures(s){
  if(s.version!==1||s.ruleset)throw new RangeError("Legacy base feature schema required");
  const n=s.players.length,progress=Math.min(1,(s.turnNumber-1)/71),a=getScores(s).byPlayer;
  const raw=s.players.map(p=>{
    const v=a[p.id],q=v.pending,followers=[0,0,0,0];
    for(const t of Object.values(s.board))if(t.meeple?.playerId===p.id){
      const k=["city","road","monastery","field"].indexOf(t.meeple.type);if(k>=0)followers[k]++;
    }
    return [p.score,q.roads,q.cities,q.monasteries,q.fields,p.meeplesLeft*2,...followers,v.total];
  });
  return raw.map((v,i)=>{
    const others=raw.filter((_,j)=>j!==i),mean=v.map((_,k)=>others.reduce((sum,z)=>sum+z[k],0)/(n-1)),
      max=v.map((_,k)=>Math.max(...others.map(z=>z[k])));
    const d=v.map((z,k)=>z-mean[k]),m=v.map((z,k)=>z-max[k]),all=[...d,...m];
    const relativeTurn=(i-s.currentPlayerIndex+n)%n;
    return [...all,...all.map(x=>x*progress),relativeTurn/(n-1),relativeTurn/(n-1)*(1-progress),progress,n/5];
  });
}
const silu=x=>x/(1+Math.exp(-x));
const softmax=a=>{const m=Math.max(...a),z=a.map(v=>Math.exp(v-m)),sum=z.reduce((x,y)=>x+y,0);return z.map(v=>v/sum);};
function dense(x,w,b){
  if(!Array.isArray(w)||!Array.isArray(b)||w.length!==b.length||w[0]?.length!==x.length)throw new Error("Checkpoint shape mismatch");
  return w.map((row,i)=>row.reduce((sum,v,j)=>sum+v*x[j],b[i]));
}
function contextRows(h){
  const n=h.length,avg=h[0].map((_,k)=>h.reduce((a,x)=>a+x[k],0)/n),mx=h[0].map((_,k)=>Math.max(...h.map(x=>x[k])));
  return h.map(v=>[...v,...avg,...mx]);
}
function baseValidate(chk){
  if(!Array.isArray(chk?.mean)||!Array.isArray(chk.scale)||chk.mean.length!==48||chk.scale.length!==48||
    chk.mean.some(x=>!Number.isFinite(x))||chk.scale.some(x=>!Number.isFinite(x)||x<=0)||!chk.state)
    throw new Error("Invalid checkpoint normalizer");
}
export function createValuePredictor(checkpoint,{kind="mlp"}={}){
  baseValidate(checkpoint);const q=checkpoint.state;
  const layer=(x,prefix)=>dense(x,q[prefix+".weight"],q[prefix+".bias"]);
  const predictRows=rows=>{
    if(rows.length<2||rows.length>5||rows.some(r=>r.length!==48||r.some(x=>!Number.isFinite(x))))throw new Error("Invalid feature rows");
    const x=rows.map(r=>r.map((v,i)=>(v-checkpoint.mean[i])/checkpoint.scale[i]));
    if(kind==="mlp"){
      let h=x;
      // All encoder layers in torch Sequential; activations/Dropout are parameterless.
      const indices=Object.keys(q).filter(k=>/^encoder\.\d+\.weight$/.test(k)).map(k=>Number(k.split(".")[1])).sort((a,b)=>a-b);
      for(const i of indices)h=h.map(r=>layer(r,"encoder."+i).map(silu));
      const contextual=Boolean(checkpoint.config[2]),rowsOut=contextual?contextRows(h):h;
      return softmax(rowsOut.map(r=>layer(layer(r,"out.0").map(silu),"out.2")[0]));
    }
    if(kind==="gated"){
      const h=x.map(r=>layer(layer(r,"encoder.0").map(silu),"encoder.2").map(silu));
      const g=softmax(layer(layer(x[0].slice(-2),"gating.0").map(silu),"gating.2"));
      return softmax(contextRows(h).map(r=>layer(layer(r,"experts.0").map(silu),"experts.3").reduce((z,v,i)=>z+v*g[i],0)));
    }
    throw new Error("Unsupported checkpoint type");
  };
  return Object.assign(s=>{
    if(s.version!==1||s.ruleset)throw new RangeError("Legacy base feature schema required");
    if(s.phase==="finished"){const ids=new Set(s.winnerIds);return s.players.map(p=>ids.has(p.id)?1/ids.size:0);}
    return predictRows(valueFeatures(s));
  },{predictRows});
}

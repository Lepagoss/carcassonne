// Offline base-game search prototype. No DOM, network, or production integration.
// Inspired by root sequential halving / common random numbers, not a full MCTS tree yet.
import { applyMove, getRemainingTiles, getScores, getValidMeepleSpots, getValidPlacements, getFeatureInfo } from "../engine/index.js";
import { shuffle, seededRandom } from "./search-rng.js";

const TYPES=["city","road","monastery","field"];
const WEIGHTS=[1,1.12,1,.65,5,.8,3];
const clock=()=>globalThis.performance?.now?.()??Date.now();
function baseOnly(s) {
  if(s.version!==1 || s.ruleset || s.phase!=="playing" || !s.currentTileId || ![2,3,4,5].includes(s.players?.length))
    throw new RangeError("Search v2 supports legacy base games only; unsupported rules/phase must use a separate adapter");
}
export function publicBaseState(s) {
  baseOnly(s);
  const c=getRemainingTiles(s),deck=[];
  for(const id of Object.keys(c).sort()){
    if(!Number.isSafeInteger(c[id])||c[id]<0)throw new RangeError("Invalid public tile count "+id);
    for(let i=0;i<c[id];i++)deck.push(id);
  }
  // Whitelist verified public, engine-required base fields, rather than copying any private future fields.
  return {version:1,phase:s.phase,turnNumber:s.turnNumber,currentPlayerIndex:s.currentPlayerIndex,
    players:structuredClone(s.players),board:structuredClone(s.board),deck,currentTileId:s.currentTileId,
    finalBreakdown:null,winnerIds:[],lastMove:null,lastEvents:[]};
}
function rootMoveKey(a){return `${a.x},${a.y},${a.rotation},${a.meeple?.type??"-"},${a.meeple?.segmentId??"-"}`;}
function candidates(s,shouldStop) {
  // For now keep symmetric rotations separate: do not incorrectly merge distinct internal segments.
  const out=[],seen=new Set();
  const placements=getValidPlacements(s);
  if(!placements.length)return {moves:[],complete:true};
  for(const p of placements){
    if(shouldStop())return {moves:out.length?out:[{...placements[0],meeple:null}],complete:false};
    for(const meeple of [null,...getValidMeepleSpots(s,p)]){
      const a={...p,meeple},k=rootMoveKey(a);
      if(!seen.has(k)){out.push(a);seen.add(k);}
    }
  }
  return {moves:out,complete:true};
}
function softmax(v,t=1){
  const m=Math.max(...v),z=v.map(x=>Math.exp((x-m)/t)),sum=z.reduce((a,b)=>a+b,0);
  return z.map(x=>x/sum);
}
function sorted(s,by){
  return s.slice().sort((a,b)=>by(b)-by(a)||a.key.localeCompare(b.key));
}
function finiteVector(v,n){return Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);}
function exactOutcome(s){
  const winners=new Set(s.winnerIds??[]);if(!winners.size)throw new Error("Terminal state without winners");
  return s.players.map(p=>winners.has(p.id)?1/winners.size:0);
}
function marginVector(raw){
  return raw.map((v,i)=>v-Math.max(...raw.filter((_,j)=>j!==i)));
}
export function geometricFeatureVector(s) {
  // Object geometry is exposed by the same component index used by scoring; no rule replication.
  const n=s.players.length,pidx=new Map(s.players.map((p,i)=>[p.id,i]));
  const geom=Array.from({length:n},()=>({open:Object.fromEntries(TYPES.map(x=>[x,0])),near:Object.fromEntries(TYPES.map(x=>[x,0])),
    contested:Object.fromEntries(TYPES.map(x=>[x,0])),leading:Object.fromEntries(TYPES.map(x=>[x,0])),owned:Object.fromEntries(TYPES.map(x=>[x,0]))}));
  if(s.phase==="finished")return geom;
  const visited=new Set();
  for(const tile of Object.values(s.board)){
    if(!tile.meeple)continue;
    const k=`${tile.x},${tile.y}:${tile.meeple.segmentId}`;
    if(visited.has(k))continue;
    const f=getFeatureInfo(s,{x:tile.x,y:tile.y,segmentId:tile.meeple.segmentId});
    for(const seg of f.segments)visited.add(`${seg.x},${seg.y}:${seg.segmentId}`);
    if(!TYPES.includes(f.type)||!f.followers.length)continue;
    const holders=new Set(f.followers.map(m=>m.playerId)),open=f.type==="monastery"?(f.missing?.length??0):(f.openEdges??0);
    for(const id of holders){
      const g=geom[pidx.get(id)];if(!g)continue;
      g.owned[f.type]+=f.segments?.length??1;
      if(f.leaderIds.includes(id))g.leading[f.type]+=f.points;
      if(holders.size>1)g.contested[f.type]+=f.points;
      if(f.type!=="field"&&!f.complete){g.open[f.type]+=open;if(open<=2)g.near[f.type]+=f.points;}
    }
  }
  return geom;
}
export function baseValue(s,{weights=WEIGHTS,geometry=true,model=null}={}) {
  const score=getScores(s).byPlayer,n=s.players.length;
  if(s.phase==="finished"){
    const raw=s.players.map(p=>p.score);
    return {prob:exactOutcome(s),margin:marginVector(raw),raw};
  }
  const progress=Math.min(1,(s.turnNumber-1)/71),g=geometry?geometricFeatureVector(s):null;
  const raw=s.players.map((p,i)=>{
    const q=score[p.id].pending,m=s.players[i].meeplesLeft;
    const near=g?g[i].near.city+g[i].near.road+g[i].near.monastery:0;
    const contested=g?g[i].contested.city+g[i].contested.road+g[i].contested.field:0;
    const open=g?g[i].open.city+g[i].open.road+g[i].open.monastery:0;
    return score[p.id].confirmed+weights[0]*q.roads+weights[1]*q.cities+weights[2]*q.monasteries+weights[3]*q.fields
      +Math.min(weights[6],(1-progress)*weights[4])*m
      +(1-progress)*(.16*near-.08*open-.03*contested);
  });
  const margin=marginVector(raw);
  let prob=softmax(raw,Math.max(3,14*(1-progress)));
  // Learned evaluator receives public observation only. Optional output must represent seat vector.
  if(model){
    const v=model(publicBaseState(s));
    if(!finiteVector(v,n)||v.some(x=>x<0)||v.reduce((a,b)=>a+b,0)<=0)throw new Error("Invalid value model vector");
    prob=v.map(x=>x/v.reduce((a,b)=>a+b,0));
  }
  return {prob,margin,raw};
}
function rankRolloutMove(s,random,options) {
  const obs=publicBaseState(s),p=obs.currentPlayerIndex;
  const all=getValidPlacements(obs);
  if(!all.length)throw new Error("Playing state has no placement");
  // Randomized bounded expansion during rollouts, always using the current tile's public legality.
  const pick=shuffle(all.slice(),random).slice(0,options.rolloutPlacements);
  let best=null,quality=-Infinity;
  for(const a of pick){
    const spots=getValidMeepleSpots(obs,a);
    const variants=[null,...(spots.length?[spots[Math.floor(random()*spots.length)]]:[])];
    for(const meeple of variants){
      const move={...a,meeple},after=applyMove(obs,move);
      // A rollout player optimizes their own utility, not root player's points (max-n intuition).
      const v=baseValue(after,{weights:options.weights,geometry:false});
      const q=v.prob[p]+.0001*v.margin[p];
      if(q>quality){quality=q;best=move;}
    }
  }
  return best;
}
function sampleRollout(obs,move,scenario,options){
  // Identical deck order and rollout RNG seed for each root candidate in a paired scenario.
  const rngDeck=seededRandom(`deck:${scenario}`),rngMoves=seededRandom(`moves:${scenario}`);
  let sim=applyMove({...obs,deck:shuffle([...obs.deck],rngDeck)},move);
  let depth=0;
  while(sim.phase==="playing"&&depth<options.horizon){
    if(options.shouldStop())return null; // discard incomplete paired round; no truncated result masquerading as full search
    sim=applyMove(sim,rankRolloutMove(sim,rngMoves,options));depth++;
  }
  return baseValue(sim,{weights:options.weights,geometry:options.geometry,model:options.valueModel});
}
function statistic(r,seat){
  const n=r.samples.length;
  if(!n)return {n:0,prob:r.immediate.prob[seat],margin:r.immediate.margin[seat],se:null};
  const probs=r.samples.map(x=>x.prob[seat]),mean=probs.reduce((a,b)=>a+b,0)/n;
  const variance=n>1?probs.reduce((sum,z)=>sum+(z-mean)**2,0)/(n-1):null;
  return {n,prob:mean,margin:r.samples.reduce((a,b)=>a+b.margin[seat],0)/n,se:variance===null?null:Math.sqrt(variance/n)};
}
function combined(r,seat){const s=statistic(r,seat);return s.prob+.0001*s.margin;}
export function puctScore({mean,prior,parentVisits,visits,c=1.5}){
  // Reserved for the subsequent full decision/chance tree; unit-testable and not represented as a full MCTS.
  return mean+c*prior*Math.sqrt(Math.max(1,parentVisits))/(1+visits);
}
export function searchBaseMove(state,opts={}) {
  const start=clock(),obs=publicBaseState(state),seat=obs.currentPlayerIndex;
  const budgetMs=opts.budgetMs??1000,maxSim=opts.simulations??48,
    shortlistSize=opts.rootCandidates??8,horizon=opts.horizon??6,seed=String(opts.seed??"search-v2"),
    shouldStop=()=>Boolean(opts.signal?.aborted)||clock()-start>=budgetMs;
  if(!Number.isFinite(budgetMs)||budgetMs<0||!Number.isSafeInteger(maxSim)||maxSim<0||!Number.isSafeInteger(shortlistSize)||shortlistSize<1||!Number.isSafeInteger(horizon)||horizon<0)throw new RangeError("Invalid search options");
  const config={weights:opts.weights??WEIGHTS,geometry:opts.geometry!==false,valueModel:opts.valueModel??null,horizon,
    rolloutPlacements:opts.rolloutPlacements??2,shouldStop};
  if(config.weights.length!==7||config.weights.some(w=>!Number.isFinite(w)))throw new RangeError("Invalid weights");
  if(!Number.isSafeInteger(config.rolloutPlacements)||config.rolloutPlacements<1)throw new RangeError("Invalid rollout placements");
  const mode=opts.mode??"racing";if(!["racing","uniform","greedy"].includes(mode))throw new RangeError("Invalid search mode");
  // At least one legal fallback even when wall-clock budget expired before enumeration.
  const enumeration=candidates(obs,shouldStop),legal=enumeration.moves;
  if(!legal.length)throw new Error("Engine has no legal move for this base state");
  const fallback=legal[0];let ranked=[];
  for(const move of legal){
    if(shouldStop())break;
    const after=applyMove(obs,move);
    const immediate=baseValue(after,{weights:config.weights,geometry:config.geometry,model:config.valueModel});
    // Learned root prior is an opaque caller-supplied scorer of public before/after, never receives hidden sequence.
    const extra=opts.policyPrior?opts.policyPrior(obs,move,after.phase==="finished"?after:publicBaseState(after)):0;
    if(!Number.isFinite(extra))throw new Error("Invalid policy prior score");
    ranked.push({move,key:rootMoveKey(move),immediate,prior:immediate.prob[seat]+.0001*immediate.margin[seat]+extra,samples:[]});
  }
  if(!ranked.length)return {move:fallback,reason:"legal-fallback",legalCount:enumeration.complete?legal.length:null,legalEnumerated:legal.length,rankedCount:0,simulations:0,elapsedMs:clock()-start,alternatives:[]};
  ranked=sorted(ranked,r=>r.prior);
  // Dynamic root cap: enough candidates to compare at least one full paired scenario.
  const k=Math.min(shortlistSize,ranked.length,Math.max(1,maxSim));
  let active=ranked.slice(0,k),best=active[0],spent=0,used=0,rounds=0;
  // Gumbel exploration is enabled only in training, reproducible by seed and sampled without replacement.
  if(opts.explore&&ranked.length>k&&k>=3){
    const r=seededRandom(seed+":gumbel");
    const noise=ranked.slice(1).map(o=>({...o,gumbel:o.prior-.05*Math.log(-Math.log(Math.max(1e-12,r())))}));
    active=[ranked[0],...sorted(noise,x=>x.gumbel).slice(0,k-1).map(x=>ranked.find(y=>y.key===x.key))];
  } else if(k>=4 && ranked.length>k) {
    // Preserve one candidate on another tile location / meeple style instead of only near-identical rotations.
    const distinct=ranked.find(r=>!active.some(a=>a.move.x===r.move.x&&a.move.y===r.move.y)&&!active.includes(r));
    if(distinct)active[k-1]=distinct;
  }
  const shortlist=active.slice();
  let scenario=0;
  if(mode!=="greedy"){
    while(active.length&&spent+active.length<=maxSim&&!shouldStop()){
      const survivors=active.length,remaining=maxSim-spent;
      const stages=Math.max(1,Math.ceil(Math.log2(survivors)));
      // Successive halving distributes root budget over stages; uniform ablation never removes candidates.
      const per=mode==="uniform"?Math.floor(remaining/survivors):Math.max(1,Math.floor(remaining/(survivors*stages)));
      let complete=0;
      for(let j=0;j<per&&spent+survivors<=maxSim&&!shouldStop();j++){
        const results=[],id=`${seed}:scenario:${scenario++}`;
        for(const candidate of active){
          if(shouldStop())break;
          const out=sampleRollout(obs,candidate.move,id,config);spent++;
          if(out===null)break;
          results.push(out);
        }
        if(results.length!==survivors)break; // all actions use same number of samples in a completed pair
        results.forEach((v,i)=>active[i].samples.push(v));used+=survivors;complete++;
      }
      if(!complete)break;
      active=sorted(active,r=>combined(r,seat));best=active[0];rounds++;
      if(mode==="racing"&&active.length>1)active=active.slice(0,Math.ceil(active.length/2));
      if(mode==="uniform"||active.length===1)break;
    }
  }
  const alternatives=shortlist.map(r=>({move:r.move,prior:r.prior,...statistic(r,seat),selected:r===best}));
  return {move:best.move,reason:used?"paired-rollout":"ranked-fallback",legalCount:enumeration.complete?legal.length:null,legalEnumerated:legal.length,rankedCount:ranked.length,
    shortlist:shortlist.length,rounds,simulations:used,attempted:spent,elapsedMs:clock()-start,alternatives};
}

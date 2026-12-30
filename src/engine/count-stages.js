import {followersAt} from "./pieces.js";
// Isolated Count scoring protocol. Candidate for authoritative integration:
// no session currently exposes these decisions. Release figures remain reserved
// until the caller processes the ready feature (including wagon/fairy rules).
import {buildFeatures,segmentKey} from './dsu.js';
import {coordKey} from './geometry.js';
import {tileDefinitions} from './tile-registry.js';
import {countReleaseOptions,countReleaseOrder,releaseCountFigures} from './count-rules.js';
import {EngineError} from './errors.js';
const key=f=>f.segments.map(p=>segmentKey(p.x,p.y,p.segmentId)).sort().join('|');
const fail=()=>{throw new EngineError('COUNT_INVALID_SCORING_CHOICE');};
const cellAt=(s,p)=>s.board[coordKey(p.x,p.y)];
const partAt=(s,defs,p,role)=>{
 const t=defs.get(cellAt(s,p)?.tileId);if(!t)return null;
 if(role==='monastery'||role==='shrine')return t.monastery||t.shrine?{id:'monastery',placeable:true}:null;
 return (role==='city'?t.cities:role==='road'?t.roads:t.fields).find(f=>f.id===p.segmentId);
};
const target=(s,defs,p,role)=>partAt(s,defs,p,role)?.placeable!==false&&!!partAt(s,defs,p,role);
const safe=(s,p)=>!s.fantasy?.dragon||s.fantasy.dragon.x!==p.x||s.fantasy.dragon.y!==p.y;
const adjacentCount=(s,p)=>{let n=0;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(cellAt(s,{x:p.x+dx,y:p.y+dy}))n++;return n;};
function completedFeatures(s,defs){
 const index=buildFeatures(s.board,defs),result=[];
 for(const f of index.features.values())if((f.type==='city'||f.type==='road')&&f.openEdges===0&&f.segments.some(p=>target(s,defs,p,f.type)))result.push({role:f.type,segments:f.segments,targets:f.segments.filter(p=>target(s,defs,p,f.type))});
 for(const c of Object.values(s.board)){
  const t=defs.get(c.tileId);if((t?.monastery||t?.shrine)&&!c.setup&&adjacentCount(s,c)===9){const part={x:c.x,y:c.y,segmentId:'monastery'};result.push({role:t.shrine?'shrine':'monastery',segments:[part],targets:[part]});}
 }
 return result;
}
export function newCountCompletedFeatures(before,after,defs=tileDefinitions(after)){
 const old=new Set(completedFeatures(before,defs).map(key));return completedFeatures(after,defs).filter(f=>!old.has(key(f))).sort((a,b)=>key(a).localeCompare(key(b),'en'));
}
export function beginCountScoringPlan(before,after,actorId,defs=tileDefinitions(after)){
 const s=structuredClone(after);if(!s.count?.cityEnabled||s.count.pending)fail();
 s.count.pending={kind:'score-plan',turnActor:actorId,features:newCountCompletedFeatures(before,after,defs),featureIndex:0,featureSelected:false,order:countReleaseOrder(s,actorId),playerIndex:0,released:[]};
 return s;
}
export function countScoreOptions(s){
 const p=s.count?.pending;if(p?.kind!=='score-plan')return null;
 const feature=p.features[p.featureIndex];if(!feature)return {kind:'done'};
 if(!p.featureSelected&&p.features.length-p.featureIndex>1)return {kind:'feature-order',actorId:p.turnActor,options:p.features.slice(p.featureIndex).map(f=>({key:key(f),role:f.role,targets:structuredClone(f.targets)}))};
 if(p.playerIndex>=p.order.length)return {kind:'ready',feature:structuredClone(feature),released:structuredClone(p.released)};
 const actorId=p.order[p.playerIndex];return {kind:'release',actorId,role:feature.role,targets:structuredClone(feature.targets.filter(p=>safe(s,p))),figures:structuredClone(feature.targets.some(p=>safe(s,p))?countReleaseOptions(s,feature.role,actorId):[])};
}
// Multiple completed features have no directly verified publisher ordering.
// This candidate makes order explicit instead of relying on DSU iteration order.
export function selectCountScoreFeature(s,id,featureKey){
 const o=countScoreOptions(s);if(o?.kind!=='feature-order'||o.actorId!==id||!o.options.some(f=>f.key===featureKey))fail();
 const next=structuredClone(s),p=next.count.pending,i=p.features.findIndex((f,i)=>i>=p.featureIndex&&key(f)===featureKey);
 [p.features[p.featureIndex],p.features[i]]=[p.features[i],p.features[p.featureIndex]];p.featureSelected=true;return next;
}
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.segmentId===b?.segmentId;
export function submitCountScoreRelease(s,id,choices){
 const o=countScoreOptions(s);if(o?.kind!=='release'||o.actorId!==id||!Array.isArray(choices)||new Set(choices.map(c=>c.uid)).size!==choices.length||choices.some(c=>!o.figures.some(f=>f.uid===c.uid)||!o.targets.some(p=>same(p,c.target))))fail();
 const {state:next,figures}=releaseCountFigures(s,id,o.role,choices.map(c=>c.uid));
 next.count.pending.released.push(...figures.map(f=>({...f,target:structuredClone(choices.find(c=>c.uid===f.uid).target)})));next.count.pending.playerIndex++;
 return next;
}
// Caller must finish the authoritative feature: the selected figures are not
// returned here because a scored wagon may continue to another eligible feature.
export function advanceCountScoringPlan(s,processedUids=[]){
 const o=countScoreOptions(s);if(!o||!['ready','done'].includes(o.kind))fail();const next=structuredClone(s);
 if(o.kind==='done'){if(processedUids.length)fail();next.count.pending=null;return next;}
 if(!Array.isArray(processedUids)||new Set(processedUids).size!==processedUids.length||processedUids.length!==o.released.length||o.released.some(r=>!processedUids.includes(r.uid)))fail();
 const p=next.count.pending;p.featureIndex++;p.featureSelected=false;p.playerIndex=0;p.released=[];return next;
}
// Final market releases exactly one figure each in clockwise cycles. A blocked
// market is a no-op; the caller must attach selected farmers before final score.
export function beginCountMarket(s,actorId,defs=tileDefinitions(s)){
 if(!s.count?.cityEnabled||s.count.pending)fail();const next=structuredClone(s);
 const index=buildFeatures(next.board,defs),fields=[...index.features.values()].filter(f=>f.type==='field').map(f=>f.segments.filter(p=>target(next,defs,p,'field'))).filter(xs=>xs.length);
 next.count.pending={kind:'market',order:countReleaseOrder(next,actorId),cursor:0,fields};return next;
}
export function countMarketOptions(s){
 const p=s.count?.pending;if(p?.kind!=='market')return null;
 for(let i=0;i<p.order.length;i++){const index=(p.cursor+i)%p.order.length,actorId=p.order[index],figures=countReleaseOptions(s,'field',actorId);if(figures.length)return {kind:'market-release',actorId,index,figures:structuredClone(figures),targets:structuredClone(p.fields.flat().filter(p=>safe(s,p)))};}
 return {kind:'done'};
}
export function submitCountMarketRelease(s,id,choice){
 const o=countMarketOptions(s);if(o?.kind!=='market-release'||o.actorId!==id||!o.figures.some(f=>f.uid===choice?.uid)||!o.targets.some(t=>same(t,choice.target)))fail();
 const {state:next,figures}=releaseCountFigures(s,id,'field',[choice.uid]);next.count.pending.cursor=(o.index+1)%next.count.pending.order.length;
 return {state:next,figure:{...figures[0],target:structuredClone(choice.target)}};
}
export function finishCountMarket(s){if(countMarketOptions(s)?.kind!=='done')fail();const next=structuredClone(s);next.count.pending=null;return next;}

// An existing farmer on a field occupied by a new/existing barn identifies
// the scoring trigger after placement, not every barn on the entire board.
export function countBarnScoringFeatures(s,defs=tileDefinitions(s)){
 if(!s.civic)return [];const index=buildFeatures(s.board,defs),result=[];
 const roots=new Set(s.civic.barns.map(b=>index.bySegment.get(segmentKey(b.anchor.x,b.anchor.y,b.anchor.segmentId))));
 for(const root of roots){const f=index.features.get(root);if(!f||f.type!=="field"||!f.segments.some(p=>followersAt(cellAt(s,p)).some(m=>m.type==="field"&&m.segmentId===p.segmentId)))continue;
  const targets=f.segments.filter(p=>target(s,defs,p,"field"));if(targets.length)result.push({role:"field",segments:f.segments,targets});
 }return result.sort((a,b)=>key(a).localeCompare(key(b),"en"));
}

// Classic expansion #6 isolated primitives. No profile admission here.
// Official 2.1 Count, King & Robber pp.3–6.
import {buildFeatures,segmentKey} from "./dsu.js";
import {tileDefinitions} from "./tile-registry.js";
import {coordKey} from "./geometry.js";
import {followerSupplyKey,returnFollowerToSupply} from "./pieces.js";
import {EngineError} from "./errors.js";
const districtRoles={castle:"city",blacksmith:"road",cathedral:"monastery",market:"field"};
const districts=Object.keys(districtRoles),same=(a,b)=>a.x===b.x&&a.y===b.y;
const player=(s,id)=>s.players.find(p=>p.id===id);
const fail=code=>{throw new EngineError(code);};
const key=f=>f.segments.map(p=>segmentKey(p.x,p.y,p.segmentId)).sort().join("|");
function completed(s,defs){
 const i=buildFeatures(s.board,defs);
 return [...i.features.values()].filter(f=>(f.type==="city"||f.type==="road")&&f.openEdges===0&&
   // Nonclaimable cosmetic road stubs in classic Inns are not game roads.
   !(f.type==="road"&&f.segments.every(p=>defs.get(s.board[coordKey(p.x,p.y)].tileId)?.roads.find(r=>r.id===p.segmentId)?.placeable===false)));
}
const footprint=f=>new Set(f.segments.map(p=>coordKey(p.x,p.y))).size;
const specialCity=(s,f,defs)=>f.type==="city"&&f.segments.some(p=>defs.get(s.board[coordKey(p.x,p.y)].tileId)?.countCityCore);
export function initCountState(s,{cityEnabled=false}={}){
 const next=structuredClone(s);
 next.count={cityEnabled,location:"castle",districts:Object.fromEntries(districts.map(d=>[d,[]])),nextUid:1,king:null,robber:null,pending:null};return next;
}
// Record requires completion, irrespective of claim/majority or point bonuses.
// Compare feature identities before/after, not just segments of the placed tile:
// closure via an Abbey has no new city or road segment itself.
export function updateKingRobber(before,after,actorId,defs=tileDefinitions(after)){
 const next=structuredClone(after);if(!player(next,actorId))fail("COUNT_INVALID_ACTOR");
 const old=new Set(completed(before,defs).map(key));
 for(const f of completed(next,defs).filter(f=>!old.has(key(f)))){
  if(specialCity(next,f,defs))continue;
  const marker=f.type==="city"?"king":"robber",size=footprint(f),previous=next.count[marker];
  if(!previous||size>previous.size){
   next.count[marker]={playerId:actorId,size,anchor:{...f.segments[0]}};
   next.lastEvents.push({type:"count_record",marker,playerId:actorId,size,anchor:{...f.segments[0]}});
  }
 }
 return next;
}
export function kingRobberBonus(s,id,defs=tileDefinitions(s)){
 const done=completed(s,defs);
 return {king:s.count.king?.playerId===id?done.filter(f=>f.type==="city").length:0,robber:s.count.robber?.playerId===id?done.filter(f=>f.type==="road").length:0};
}
// District admission is conditional on actual completed-feature scoring, not
// predicted points or the mere placement of a tile. The caller supplies the
// authoritative scoring ledger before any Count admission.
export function countEntryAllowed(s,actorId,ledger){
 if(!s.count.cityEnabled||!player(s,actorId)||!Array.isArray(ledger)||s.count.lastEntryTurn===s.turnNumber)return false;
 return !ledger.some(e=>e.playerId===actorId&&e.points>0)&&ledger.some(e=>e.playerId!==actorId&&e.points>0&&e.completedFeature===true);
}
export function countDistrictOptions(s,id){
 const p=player(s,id);if(!p||!s.count.cityEnabled)return [];
 return districts.flatMap(d=>[...(p.meeplesLeft>0?[{district:d}]:[]),...(p.bigLeft>0?[{district:d,piece:"big"}]:[]),...(p.abbotLeft>0&&d==="cathedral"?[{district:d,piece:"abbot"}]:[]),...(p.wagonLeft>0&&d!=="market"?[{district:d,piece:"wagon"}]:[]),...(p.mayorLeft>0&&d==="castle"?[{district:d,piece:"mayor"}]:[])]);
}
export function placeCountFigure(s,id,choice,ledger,{moveCountTo=null}={}){
 if(!countEntryAllowed(s,id,ledger)||!countDistrictOptions(s,id).some(o=>o.district===choice?.district&&o.piece===choice?.piece)||(moveCountTo!==null&&!districts.includes(moveCountTo)))fail("COUNT_INVALID_DISTRICT_ENTRY");
 const next=structuredClone(s),p=player(next,id);p[followerSupplyKey(choice.piece)]--;
 next.count.districts[choice.district].push({uid:"count-"+next.count.nextUid++,playerId:id,...(choice.piece?{piece:choice.piece}:{})});
 next.count.lastEntryTurn=s.turnNumber;
 if(moveCountTo)next.count.location=moveCountTo;
 return next;
}
export function countReleaseOptions(s,role,id){
 const district=districts.find(d=>districtRoles[d]===(role==="shrine"?"monastery":role));
 return district&&s.count.cityEnabled&&s.count.location!==district?s.count.districts[district].filter(m=>m.playerId===id):[];
}
export function countReleaseOrder(s,activePlayerId){
 const i=s.players.findIndex(p=>p.id===activePlayerId);if(i<0)fail("COUNT_INVALID_ACTOR");
 return Array.from({length:s.players.length},(_,j)=>s.players[(i+j+1)%s.players.length].id);
}
// Prepare a group for the authoritative scoring decision; keep identity and
// supply reserved until the caller scores/returns or installs market farmers.
export function releaseCountFigures(s,id,role,uids){
 if(!Array.isArray(uids)||new Set(uids).size!==uids.length)fail("COUNT_INVALID_RELEASE");
 const available=countReleaseOptions(s,role,id);
 if(uids.some(x=>!available.some(m=>m.uid===x)))fail("COUNT_INVALID_RELEASE");
 const next=structuredClone(s),district=districts.find(d=>districtRoles[d]===(role==="shrine"?"monastery":role));
 const figures=available.filter(m=>uids.includes(m.uid)).map(m=>({...m,type:role}));
 if(district)next.count.districts[district]=next.count.districts[district].filter(m=>!uids.includes(m.uid));
 return {state:next,figures};
}
export function returnCountScored(s,figures){
 const next=structuredClone(s);for(const m of figures)returnFollowerToSupply(player(next,m.playerId),m.piece);return next;
}
// Shrines and monasteries (including Abbeys) cannot be adjacent to >1 opposite
// structure; adjacency here includes diagonals. A Garden is not a monastery.
export function validShrineAdjacency(s,where,tile,defs=tileDefinitions(s)){
 if(!tile?.shrine&&!tile?.monastery)return true;
 const neighbors=Object.values(s.board).filter(c=>!same(c,where)&&Math.abs(c.x-where.x)<=1&&Math.abs(c.y-where.y)<=1);
 const opposite=tile.shrine?"monastery":"shrine";
 const matches=neighbors.filter(c=>defs.get(c.tileId)?.[opposite]);
 if(matches.length>1)return false;
 return matches.every(cell=>Object.values(s.board).filter(c=>!same(c,cell)&&Math.abs(c.x-cell.x)<=1&&Math.abs(c.y-cell.y)<=1&&defs.get(c.tileId)?.[tile.shrine?"shrine":"monastery"]).length===0);
}
export function resolveShrineChallenge(monastery,shrine,{final=false}={}){
 if(final)return {monasteryPoints:monastery.points,shrinePoints:shrine.points,returnBoth:false};
 if(!monastery.complete&&!shrine.complete)return null;
 return {monasteryPoints:monastery.complete?9:0,shrinePoints:shrine.complete?9:0,returnBoth:true};
}

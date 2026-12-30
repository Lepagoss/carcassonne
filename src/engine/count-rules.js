// Classic expansion #6 isolated primitives. No profile admission here.
// Official 2.1 Count, King & Robber pp.3–6.
import {buildFeatures,segmentKey} from "./dsu.js";
import {tileDefinitions} from "./tile-registry.js";
import {coordKey} from "./geometry.js";
import {followerSupplyKey,returnFollowerToSupply,followersAt,removeFollower,matchesFollowerReference} from "./pieces.js";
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
const specialCity=(s,f,defs)=>f.type==="city"&&f.segments.some(p=>defs.get(s.board[coordKey(p.x,p.y)].tileId)?.cities.find(c=>c.id===p.segmentId)?.countCityCore);
export function initCountState(s,{cityEnabled=false}={}){
 const next=structuredClone(s);
 next.count={cityEnabled,location:"castle",districts:Object.fromEntries(districts.map(d=>[d,[]])),nextUid:1,king:null,robber:null,pending:null};return next;
}
// Record requires completion, irrespective of claim/majority or point bonuses.
// Compare feature identities before/after, not just segments of the placed tile:
// closure via an Abbey has no new city or road segment itself.
const castleCity=(s,f)=>f.type==="city"&&s.buildings?.castles.some(c=>key({segments:c.cells})===key(f));
export function kingRobberCandidates(before,after,defs=tileDefinitions(after)){
 const old=new Set(completed(before,defs).map(key));
 return completed(after,defs).filter(f=>!old.has(key(f))&&!specialCity(after,f,defs)).map(f=>({type:f.type,segments:structuredClone(f.segments)}));
}
export function applyKingRobberCandidates(after,actorId,candidates){
 const next=structuredClone(after);if(!player(next,actorId))fail("COUNT_INVALID_ACTOR");
 for(const f of candidates){
  if(castleCity(next,f))continue;
  const marker=f.type==="city"?"king":"robber",size=footprint(f),previous=next.count[marker];
  if(!previous||size>previous.size){
   next.count[marker]={playerId:actorId,size,anchor:{...f.segments[0]}};
   next.lastEvents.push({type:"count_record",marker,playerId:actorId,size,anchor:{...f.segments[0]}});
  }
 }
 return next;
}
export function updateKingRobber(before,after,actorId,defs=tileDefinitions(after)){return applyKingRobberCandidates(after,actorId,kingRobberCandidates(before,after,defs));}
export function kingRobberBonus(s,id,defs=tileDefinitions(s)){
 const done=completed(s,defs).filter(f=>!castleCity(s,f));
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
 return districts.flatMap(d=>[...(p.meeplesLeft>0?[{district:d}]:[]),...(p.ringmasterLeft>0?[{district:d,piece:"ringmaster"}]:[]),...(p.bigLeft>0?[{district:d,piece:"big"}]:[]),...(p.abbotLeft>0&&d==="cathedral"?[{district:d,piece:"abbot"}]:[]),...(p.wagonLeft>0&&d!=="market"?[{district:d,piece:"wagon"}]:[]),...(p.mayorLeft>0&&d==="castle"?[{district:d,piece:"mayor"}]:[])]);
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
 const figures=available.filter(m=>uids.includes(m.uid)).map(m=>({...m,type:role==="shrine"?"monastery":role}));
 if(district)next.count.districts[district]=next.count.districts[district].filter(m=>!uids.includes(m.uid));
 return {state:next,figures};
}
export function returnCountScored(s,figures){
 const next=structuredClone(s);for(const m of figures)returnFollowerToSupply(player(next,m.playerId),m.piece);return next;
}
// Shrines and monasteries (including Abbeys) cannot be adjacent to >1 opposite
// structure; adjacency here includes diagonals. A Garden is not a monastery.
const adjacentCells=(s,p)=>{const a=[];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy){const c=s.board[coordKey(p.x+dx,p.y+dy)];if(c)a.push(c);}return a;};
export function validShrineAdjacency(s,where,tile,defs=tileDefinitions(s)){
 if(!tile?.shrine&&!tile?.monastery)return true;
 const opposite=tile.shrine?"monastery":"shrine";
 const matches=adjacentCells(s,where).filter(c=>defs.get(c.tileId)?.[opposite]);
 if(matches.length>1)return false;
 return matches.every(cell=>adjacentCells(s,cell).filter(c=>!same(c,where)&&defs.get(c.tileId)?.[tile.shrine?"shrine":"monastery"]).length===0);
}
const occupiedMonastic=cell=>followersAt(cell).filter(m=>m.type==="monastery"&&m.segmentId==="monastery");
const monasticComplete=(s,c)=>adjacentCells(s,c).length===8;
// Challenges exist only while both buildings are occupied. Recall, dragon or
// tower removal cancels the challenge; a later lawful occupation may restart it.
export function currentShrineChallenges(s,defs=tileDefinitions(s)){
 const pairs=[];
 for(const shrine of Object.values(s.board))if(defs.get(shrine.tileId)?.shrine&&occupiedMonastic(shrine).length){
  const monastery=adjacentCells(s,shrine).find(c=>defs.get(c.tileId)?.monastery&&occupiedMonastic(c).length);
  if(monastery)pairs.push({shrine:{x:shrine.x,y:shrine.y,complete:monasticComplete(s,shrine)},monastery:{x:monastery.x,y:monastery.y,complete:monasticComplete(s,monastery)}});
 }
 return pairs;
}
// Called once immediately before ordinary completion scoring. The winning
// feature follows the existing score/return/wagon/fairy pipeline; only the
// incomplete loser is recalled without scoring, bonus, or wagon transfer.
export function resolveCompletedShrineChallenges(s,defs=tileDefinitions(s)){
 for(const pair of currentShrineChallenges(s,defs)){
  const {shrine,monastery}=pair;if(!shrine.complete&&!monastery.complete)continue;
  const loser=shrine.complete===monastery.complete?null:shrine.complete?monastery:shrine;
  if(loser){const cell=s.board[coordKey(loser.x,loser.y)];for(const m of occupiedMonastic(cell)){
   const fairy=s.fantasy?.fairy;if(fairy&&same(fairy,cell)&&matchesFollowerReference(m,fairy))s.fantasy.fairy={x:cell.x,y:cell.y};
   removeFollower(cell,m);returnFollowerToSupply(player(s,m.playerId),m.piece);
   s.lastEvents.push({type:"shrine_challenge_lost",playerId:m.playerId,x:cell.x,y:cell.y,points:0,...(m.piece?{piece:m.piece}:{})});
  }}
  s.lastEvents.push({type:"shrine_challenge_resolved",shrine,monastery,result:loser?(shrine.complete?"shrine":"monastery"):"tie"});
 }
}
export function resolveShrineChallenge(monastery,shrine,{final=false}={}){
 if(final)return {monasteryPoints:monastery.points,shrinePoints:shrine.points,returnBoth:false};
 if(!monastery.complete&&!shrine.complete)return null;
 return {monasteryPoints:monastery.complete?9:0,shrinePoints:shrine.complete?9:0,returnBoth:true};
}

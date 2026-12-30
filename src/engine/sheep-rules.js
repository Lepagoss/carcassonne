import {recordMessageAward} from "./message-ledger.js";
// Isolated #9 (C2/C3.1) rule primitives. No official profile or live admission.
// Separate shepherd custody avoids mixing shepherds with ordinary farmer majority.
import {buildFeatures,segmentKey} from './dsu.js';
import {coordKey,getNeighbor,rotateDir} from './geometry.js';
import {tileDefinitions} from './tile-registry.js';
import {seededRandom,shuffle} from './deck.js';
import {followersAt} from './pieces.js';
const classic=s=>s.ruleset.edition==='classic-2.1',player=(s,id)=>s.players.find(p=>p.id===id),fail=()=>{throw new RangeError('INVALID_SHEPHERD_ACTION');};
const at=(s,p)=>s.board[coordKey(p.x,p.y)];
const root=(index,p)=>index.bySegment.get(segmentKey(p.x,p.y,p.segmentId));
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.segmentId===b?.segmentId;
const tokens=[1,1,1,1,2,2,2,2,2,3,3,3,3,3,4,4,0,0]; // wolf = 0
export const FLOCK_INVENTORY=Object.freeze(tokens);
export function initSheepState(s,{seed='sheep'}={}){
 const next=structuredClone(s);next.sheep={bag:shuffle([...tokens],seededRandom('flock:'+seed)),seed:String(seed),returnCycle:0,shepherds:[],coveredHillCards:[],nextId:1};
 for(const p of next.players)p.shepherdLeft=1;return next;
}
// Hidden bag order never appears in observation; given full visible flock tokens
// the remaining inventory is known but its permutation is not.
export function publicSheep(s){
 if(!s.sheep)return null;
 const counts=Object.fromEntries([0,1,2,3,4].map(n=>[n,tokens.filter(v=>v===n).length]));
 for(const h of s.sheep.shepherds)for(const token of h.tokens)counts[token]--;
 return {bagRemaining:s.sheep.bag.length,remainingTokens:counts,coveredHillCount:s.sheep.coveredHillCards.length,shepherds:structuredClone(s.sheep.shepherds)};
}
function returnTokens(next,values){
 if(!values.length)return;
 next.sheep.bag=shuffle([...next.sheep.bag,...values],seededRandom('flock-return:'+next.sheep.seed+':'+next.sheep.returnCycle++));
}
function release(next,shepherd){
 const h=next.sheep.shepherds.find(h=>h.id===shepherd.id);if(!h)fail();
 const p=player(next,h.playerId);if(p.shepherdLeft!==0)fail();p.shepherdLeft=1;
 next.sheep.shepherds=next.sheep.shepherds.filter(x=>x.id!==h.id);
 if(next.fantasy?.fairy?.shepherdId===h.id)next.fantasy.fairy=null;
 return h.tokens;
}
export function shepherdOptions(s,placed,id,defs=tileDefinitions(s)){
 if(!s.sheep||!player(s,id)?.shepherdLeft||at(s,placed)?.setup)return [];
 const cell=at(s,placed),tile=defs.get(cell?.tileId);
 if(!tile||tile.personal||tile.noMeepleOnPlacement||["volcano","hoard"].includes(tile.symbol))return [];
 const index=buildFeatures(s.board,defs),occupied=new Set(s.sheep.shepherds.map(h=>root(index,h)));
 return tile.fields.filter(f=>f.placeable!==false&&!occupied.has(root(index,{...placed,segmentId:f.id}))).map(f=>({x:placed.x,y:placed.y,segmentId:f.id}));
}
export function farmerAllowedByShepherd(s,target,defs=tileDefinitions(s)){
 if(!s.sheep||classic(s))return true;
 const i=buildFeatures(s.board,defs),r=root(i,target);return !s.sheep.shepherds.some(h=>root(i,h)===r);
}
function flockGroup(s,id,defs){
 const h=s.sheep?.shepherds.find(q=>q.id===id);if(!h)fail();const i=buildFeatures(s.board,defs),r=root(i,h);if(!r||i.features.get(r)?.type!=='field')fail();
 return {shepherd:h,group:s.sheep.shepherds.filter(q=>root(i,q)===r),feature:i.features.get(r)};
}
export function growFlock(s,id,defs=tileDefinitions(s)){
 const {group}=flockGroup(s,id,defs);if(!s.sheep.bag.length)fail();
 const next=structuredClone(s),h=next.sheep.shepherds.find(q=>q.id===id),token=next.sheep.bag.pop();
 if(token===0){const back=[token,...group.flatMap(q=>release(next,q))];returnTokens(next,back);next.lastEvents.push({type:'flock_wolf',shepherdId:id,playerIds:group.map(q=>q.playerId)});}
 else {h.tokens.push(token);next.lastEvents.push({type:'flock_grown',playerId:h.playerId,shepherdId:id,token});}
 return next;
}
export function placeShepherd(s,id,target,defs=tileDefinitions(s)){
 if(id!==s.players[s.currentPlayerIndex].id||!shepherdOptions(s,target,id,defs).some(p=>same(p,target)))fail();
 const next=structuredClone(s),p=player(next,id);p.shepherdLeft=0;
 const h={id:'shepherd-'+next.sheep.nextId++,playerId:id,x:target.x,y:target.y,segmentId:target.segmentId,tokens:[],createdTurn:s.turnNumber};
 next.sheep.shepherds.push(h);next.lastEvents.push({type:'shepherd_placed',playerId:id,shepherdId:h.id,...target});return growFlock(next,h.id,defs);
}
export function geeseBonus(s,shepherd,defs=tileDefinitions(s)){
 if(classic(s))return 0;let points=0;
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(defs.get(at(s,{x:shepherd.x+dx,y:shepherd.y+dy})?.tileId)?.geese)points++;
 return points;
}
export function herdFlock(s,id,activeId,defs=tileDefinitions(s)){
 const {group,shepherd}=flockGroup(s,id,defs);
 if(!classic(s)&&(!group.some(h=>h.playerId===activeId)))fail();
 const next=structuredClone(s),points=group.flatMap(h=>h.tokens).reduce((a,b)=>a+b,0),back=[];
 for(const h of group){const geese=h.playerId===activeId?geeseBonus(s,h,defs):0;player(next,h.playerId).score+=points+geese;recordMessageAward(next,h.playerId,points+geese);back.push(...release(next,h));next.lastEvents.push({type:'flock_herded',playerId:h.playerId,shepherdId:h.id,points,geese});}
 returnTokens(next,back);return next;
}
// Dragon or another permitted removal affects only that shepherd's tokens,
// rather than clearing the merged field. Modern fairy ownership is separate.
export function removeShepherd(s,id,defs=tileDefinitions(s)){
 const {shepherd}=flockGroup(s,id,defs),next=structuredClone(s);returnTokens(next,release(next,shepherd));next.lastEvents.push({type:'shepherd_removed',playerId:shepherd.playerId,shepherdId:id});return next;
}
export function fieldEnclosed(s,feature,defs=tileDefinitions(s)){
 if(feature?.type!=='field')return false;
 return feature.segments.every(p=>{
   const cell=at(s,p),f=defs.get(cell.tileId).fields.find(f=>f.id===p.segmentId);
   return f.ports.every(port=>!!at(s,getNeighbor(p.x,p.y,rotateDir(port[0],cell.rotation))));
 });
}
// Called after legal placement on a private state. In classic C2, a grow/herd
// choice precedes the automatic settlement of any newly enclosed field. In 2025
// the active owner's closed field must herd instead of growing, even if it
// was already enclosed before this turn. Do not execute after a prize tile.
export function sheepTurnPlan(before,after,placed,id,defs=tileDefinitions(after)){
 const i=buildFeatures(after.board,defs),old=buildFeatures(before.board,defs),cells=Array.isArray(placed)?placed:[placed];
 const h=after.sheep.shepherds.find(h=>h.playerId===id&&before.sheep.shepherds.some(o=>o.id===h.id)),f=h&&i.features.get(root(i,h)),extended=f?.segments.some(p=>cells.some(c=>c.x===p.x&&c.y===p.y));
 const choice=h&&(extended||!classic(after)&&fieldEnclosed(after,f,defs))?{shepherdId:h.id,options:!classic(after)&&fieldEnclosed(after,f,defs)?['herd']:['grow','herd']}:null;
 const auto=[];if(classic(after)){
  const seen=new Set();
  for(const q of after.sheep.shepherds){const k=root(i,q),f=i.features.get(k);if(seen.has(k)||!fieldEnclosed(after,f,defs))continue;seen.add(k);
   const prior=before.sheep.shepherds.find(h=>h.id===q.id);
   if(!prior||!fieldEnclosed(before,old.features.get(root(old,prior)),defs))auto.push(q.id);
  }
 }
 return {choice,autoHerd:auto};
}
export function hillTieWinners(s,feature,leaders,defs=tileDefinitions(s)){
 if(!classic(s)||leaders.length<2)return [...leaders];
 const hills=new Set();
 for(const p of feature.segments){const cell=at(s,p);if(!defs.get(cell.tileId)?.hill)continue;
  for(const m of followersAt(cell))if(m.segmentId===p.segmentId&&m.type===feature.type&&leaders.includes(m.playerId)&&!(m.piece==='mayor'&&!feature.shields))hills.add(m.playerId);}
 return hills.size?leaders.filter(id=>hills.has(id)):[...leaders];
}
export function vineyardBonus(s,p,role,{complete=false,final=false,recall=false}={},defs=tileDefinitions(s)){
 if(final||classic(s)&&(role!=='monastery'||!complete||recall)||!['monastery','garden'].includes(role)||!complete&&!recall)return 0;
 let count=0;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if((dx||dy)&&defs.get(at(s,{x:p.x+dx,y:p.y+dy})?.tileId)?.vineyard)count++;
 return count*3;
}
// Drawing a hill tile consumes one unrevealed normal land card, not a personal
// Abbey or a separately held award. When no such card remains, the convention
// for the last hill allows placement without an underlying card (C2 clarification).
export function coverHill(s,hillId,defs=tileDefinitions(s)){
 if(!s.sheep||!classic(s)||!defs.get(hillId)?.hill)fail();
 const next=structuredClone(s);if(!next.deck.length){next.lastEvents.push({type:"hill_without_cover",tileId:hillId});return next;}const hidden=next.deck.pop();next.sheep.coveredHillCards.push(hidden);
 next.lastEvents.push({type:'hill_covered',tileId:hillId});return next;
}

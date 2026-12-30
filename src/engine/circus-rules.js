import {recordMessageAward} from "./message-ledger.js";
// #10 primitives. No official profile or live admission until the manifest,
// turn protocol and all cross-expansion interactions have independent review.
import {coordKey} from './geometry.js';
import {shuffle,seededRandom} from './deck.js';
import {followersAt} from './pieces.js';
import {tileDefinitions} from './tile-registry.js';
const classic=s=>s.ruleset.edition==='classic-2.1';
const player=(s,id)=>s.players.find(p=>p.id===id);
const actor=s=>s.players[s.currentPlayerIndex].id;
const at=(s,p)=>s.board[coordKey(p.x,p.y)];
const near=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y;
const fail=()=>{throw new RangeError('INVALID_CIRCUS_ACTION');};
export const PERFORMANCE_INVENTORY=Object.freeze([1,3,3,3,3,4,4,4,4,4,5,5,5,6,6,7]);
export function initCircus(s,{seed}={}){
 if(s.circus)fail();const next=structuredClone(s);
 const random=seed===undefined?Math.random:seededRandom('circus:'+seed);
 next.circus={deck:shuffle([...PERFORMANCE_INVENTORY],random),active:null,revealed:[],acrobats:[],nextUid:1,finalized:false};
 for(const p of next.players){p.ringmasterLeft=1;if(!classic(next))p.meeplesLeft+=2;}
 return next;
}
export function publicCircus(s){
 if(!s.circus)return null;const c=s.circus,counts=Object.fromEntries([1,3,4,5,6,7].map(n=>[n,PERFORMANCE_INVENTORY.filter(v=>v===n).length]));
 for(const r of c.revealed)counts[r.value]--;
 return {remainingTokens:counts,deckRemaining:c.deck.length,nextUid:c.nextUid,lastMoveTurn:c.lastMoveTurn,active:c.active?{x:c.active.x,y:c.active.y}:null,revealed:structuredClone(c.revealed),acrobats:structuredClone(c.acrobats),finalized:c.finalized};
}
// Count pieces, not their strength. C2 special shepherds, pigs/builders/barns
// are not meeples. C3.1 shepherds and watchmen count; barn/castle inhabitants
// and off-board defense posts do not. Classical castle resident counts once
// even if both castle tiles are in range.
export function circusAudience(s,site){
 const out=Object.fromEntries(s.players.map(p=>[p.id,0]));
 for(const cell of Object.values(s.board))if(near(cell,site))for(const m of followersAt(cell))if(!m.barnId){out[m.playerId]++;}
 for(const a of s.circus.acrobats)if(near(a,site))out[a.playerId]++;
 if(classic(s))for(const c of s.buildings?.castles??[]){if(c.figure&&c.cells.some(q=>near(q,site)))out[c.figure.playerId]++;}
 else for(const h of s.sheep?.shepherds??[])if(near(h,site))out[h.playerId]++;
 return out;
}
function reveal(next){
 const c=next.circus,r=c.active;if(!r)return;
 const audience=circusAudience(next,r),points=Object.fromEntries(Object.entries(audience).map(([id,n])=>[id,n*r.value]));
 for(const [id,n] of Object.entries(points)){player(next,id).score+=n;recordMessageAward(next,id,n);}
 c.revealed.push({x:r.x,y:r.y,value:r.value});c.active=null;
 next.lastEvents.push({type:'circus_scored',x:r.x,y:r.y,value:r.value,audience,points});
}
// Only after normal scoring (including removal/transfer of completed figures).
// The next hidden value is never returned in a public event or projection.
export function moveBigTop(s,site,defs=tileDefinitions(s)){
 if(!s.circus||s.circus.finalized||!defs.get(at(s,site)?.tileId)?.circusSite||!s.circus.deck.length||same(s.circus.active,site)||s.circus.revealed.some(r=>same(r,site)))fail();
 const next=structuredClone(s);reveal(next);next.circus.active={x:site.x,y:site.y,value:next.circus.deck.pop()};next.lastEvents.push({type:'big_top_moved',x:site.x,y:site.y});return next;
}
export function finishCircus(s){
 if(!s.circus||s.circus.finalized)fail();const next=structuredClone(s);reveal(next);
 const fairy=next.fantasy?.fairy;if(fairy?.acrobatUid&&next.circus.acrobats.some(a=>a.uid===fairy.acrobatUid)){if(!classic(next)){player(next,fairy.playerId).score+=3;next.lastEvents.push({type:"acrobat_fairy_final",playerId:fairy.playerId,points:3});}next.fantasy.fairy=classic(next)?{x:fairy.x,y:fairy.y}:null;}
 // Performance scores before any final acrobat or ordinary feature return.
 for(const a of next.circus.acrobats){player(next,a.playerId).score+=5;player(next,a.playerId).meeplesLeft++;next.lastEvents.push({type:'acrobat_final',playerId:a.playerId,uid:a.uid,points:5});}
 next.circus.acrobats=[];next.circus.finalized=true;return next;
}
const stack=(s,p)=>s.circus.acrobats.filter(a=>same(a,p));
const bridged=(s,p)=>s.buildings?.bridges?.some(b=>same(b,p));
export function acrobatPlacementOptions(s,placed,id,{portal=false}={},defs=tileDefinitions(s)){
 if(!s.circus||s.circus.finalized||actor(s)!==id||!player(s,id).meeplesLeft)return [];
 if(!portal&&!placed)return [];
 return Object.values(s.board).filter(c=>defs.get(c.tileId)?.acrobatSite&&!same(s.fantasy?.dragon,c)&&!(classic(s)&&bridged(s,c))&&(portal||(Array.isArray(placed)?placed:[placed]).some(p=>near(c,p)))&&stack(s,c).length<3).map(c=>({x:c.x,y:c.y}));
}
export function placeAcrobat(s,id,placed,target,options={},defs=tileDefinitions(s)){
 if(!acrobatPlacementOptions(s,placed,id,options,defs).some(p=>same(p,target)))fail();
 const next=structuredClone(s),c=next.circus;const a={x:target.x,y:target.y,uid:'acrobat-'+c.nextUid++,playerId:id,placedTurn:s.turnNumber};player(next,id).meeplesLeft--;c.acrobats.push(a);next.lastEvents.push({type:'acrobat_placed',...a});return next;
}
export function pyramidScoreOptions(s,id){
 if(!s.circus||s.circus.finalized||actor(s)!==id)return [];
 const sites=[...new Map(s.circus.acrobats.map(a=>[coordKey(a.x,a.y),{x:a.x,y:a.y}])).values()];
 return sites.filter(p=>{const a=stack(s,p);return a.length===3&&a.every(q=>q.placedTurn!==s.turnNumber)&&(classic(s)||a.some(q=>q.playerId===id));});
}
export function scorePyramid(s,id,target){
 if(!pyramidScoreOptions(s,id).some(p=>same(p,target)))fail();
 const next=structuredClone(s),members=stack(next,target);for(const q of members){player(next,q.playerId).score+=5;recordMessageAward(next,q.playerId,5);player(next,q.playerId).meeplesLeft++;}
 next.circus.acrobats=next.circus.acrobats.filter(q=>!same(q,target));next.lastEvents.push({type:'pyramid_scored',x:target.x,y:target.y,players:members.map(p=>p.playerId),pointsPerMeeple:5});
 if(next.fantasy?.fairy?.acrobatUid&&members.some(a=>a.uid===next.fantasy.fairy.acrobatUid)||classic(next)&&next.fantasy?.fairy?.acrobatPyramid&&same(next.fantasy.fairy,target))next.fantasy.fairy=classic(next)?{x:target.x,y:target.y}:null;
 return next;
}
export function removeAcrobat(s,uid,{returnToSupply=true}={}){
 if(!s.circus)fail();const q=s.circus.acrobats.find(a=>a.uid===uid);if(!q)fail();
 const next=structuredClone(s);next.circus.acrobats=next.circus.acrobats.filter(a=>a.uid!==uid);if(returnToSupply)player(next,q.playerId).meeplesLeft++;next.lastEvents.push({type:'acrobat_removed',uid,playerId:q.playerId,x:q.x,y:q.y});
 if(next.fantasy?.fairy?.acrobatUid===uid){const remaining=next.circus.acrobats.find(a=>same(a,q));next.fantasy.fairy=classic(next)?(remaining?{...next.fantasy.fairy,acrobatUid:remaining.uid,playerId:remaining.playerId}:{x:q.x,y:q.y}):null;}
 return next;
}
// Independent local bonus for each ringmaster, even when classical majority
// is lost. No counting performance tokens, Big Top, or individual acrobats.
export function ringmasterBonus(s,p,defs=tileDefinitions(s)){
 if(!s.circus)return 0;let n=0;for(const c of Object.values(s.board))if(near(c,p)){const t=defs.get(c.tileId);if(t?.circusSite)n++;if(t?.acrobatSite)n++;}return 2*n;
}

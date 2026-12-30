import {recordMessageAward} from "./message-ledger.js";
// Abstract board-game mechanics for official 2025 #7. The physical fortress
// graph, land manifest, and turn integration are deliberately separate.
import {followersAt,identityFields,matchesFollowerReference,removeFollower,returnFollowerToSupply} from './pieces.js';
import {cleanupSpecials} from './traders.js';
import {reconcileJoustNominations} from './joust-protocol.js';
import {coordKey} from './geometry.js';
export const SIEGE_POSTS=['knight','traveler','monk'];
const fail=()=>{throw new RangeError('INVALID_SIEGE_DECISION');};
const actor=s=>s.players[s.currentPlayerIndex].id;
const player=(s,id)=>s.players.find(p=>p.id===id);
const valid=(s,post)=>s.siege?.posts?.[post];
const isNormal=m=>!m.piece||m.piece==='normal';
function postRole(m){
 if(!m||!(isNormal(m)||m.piece==='big'||m.piece==='abbot'))return null;
 if(m.type==='city'&&m.piece!=='abbot')return 'knight';
 if(m.type==='road'&&m.piece!=='abbot')return 'traveler';
 if(['monastery','garden'].includes(m.type))return 'monk';
 return null;
}
// Board photos establish asymmetric post sizes: monks have no dark extra
// square, unlike knights and travelers. Rulebook p5 gives the seat flags.
export const siegePostCapacities=seats=>{
 if(![2,3,4,5,6].includes(seats))fail();
 const ordinary=seats<=3?4:6,extra=seats===3||seats>=5?1:0;
 return {knight:ordinary+extra,traveler:ordinary+extra,monk:seats<=3?4:5};
};
export function initSiegeState(state){
 const next=structuredClone(state),capacities=siegePostCapacities(next.players.length);
 for(const p of next.players)p.meeplesLeft+=2;
 next.siege={posts:Object.fromEntries(SIEGE_POSTS.map(p=>[p,{capacity:capacities[p],row:[],farmers:[],catapult:false}])),pending:null,remainingSymbols:[],counterAttack:null,finalized:false};
 return next;
}
export function defensePostOptions(s,id,placed,{portal=false}={}){
 if(!s.siege||s.siege.pending||s.siege.counterAttack||portal||id!==actor(s)||!player(s,id)?.meeplesLeft||placed?.playerId!==id)return [];
 if(placed.type==='field'&&(isNormal(placed)||placed.piece==='big'))return SIEGE_POSTS.map(post=>({post,slot:'farmers'}));
 const post=postRole(placed),p=valid(s,post);
 return p&&p.row.length<p.capacity?[{post,slot:'row'}]:[];
}
export function investDefender(s,id,placed,choice,context={}){
 if(!defensePostOptions(s,id,placed,context).some(o=>o.post===choice?.post&&o.slot===choice?.slot))fail();
 const next=structuredClone(s),p=valid(next,choice.post);
 player(next,id).meeplesLeft--;p[choice.slot].push(id);
 next.lastEvents.push({type:'siege_defender',playerId:id,post:choice.post,slot:choice.slot});
 if(p.row.length===p.capacity)next.siege.counterAttack=choice.post;
 return next;
}
function scorePost(next,post,{deferReturn=false}={}){
 const p=valid(next,post);
 for(const id of [...p.row,...p.farmers]){player(next,id).score+=3;recordMessageAward(next,id,3);next.lastEvents.push({type:'siege_defender_scored',playerId:id,post,points:3});}
 if(!deferReturn)clearPost(next,post);
}
function clearPost(next,post){const p=valid(next,post);for(const id of [...p.row,...p.farmers])player(next,id).meeplesLeft++;p.row=[];p.farmers=[];p.catapult=false;}
export function resolveCounterAttack(s){
 if(!s.siege?.counterAttack||s.siege.pending)fail();
 const next=structuredClone(s),post=next.siege.counterAttack;next.siege.counterAttack=null;scorePost(next,post);return next;
}
export function finalSiegeScoring(s){
 if(!s.siege||s.siege.pending||s.siege.counterAttack||s.siege.remainingSymbols.length||s.siege.finalized)fail();
 const next=structuredClone(s);for(const post of SIEGE_POSTS)scorePost(next,post);next.siege.finalized=true;return next;
}
function victimOptions(s,id,post){
 return Object.values(s.board).flatMap(c=>followersAt(c).filter(m=>m.playerId===id&&postRole(m)===post).map(m=>({x:c.x,y:c.y,playerId:id,segmentId:m.segmentId,piece:m.piece??'normal',...identityFields(m)})));
}
function advanceVictims(next){
 const d=next.siege.pending;
 while(d.uncovered.length){const id=d.uncovered[0],choices=victimOptions(next,id,d.post);
  if(choices.length){d.actorId=id;d.options=choices;return next;}d.uncovered.shift();
 }
 clearPost(next,d.post);next.siege.pending=null;return continueSymbols(next);
}
function advancePost(next,post){
 const p=valid(next,post);if(!p)fail();
 if(!p.catapult){p.catapult=true;next.lastEvents.push({type:'siege_advance',post});return continueSymbols(next);}
 const defended=new Set([...p.row,...p.farmers]),n=next.players.length;
 const uncovered=Array.from({length:n},(_,i)=>next.players[(next.currentPlayerIndex+i)%n].id).filter(id=>!defended.has(id));
 next.lastEvents.push({type:'siege_attack',post});scorePost(next,post,{deferReturn:true});next.siege.pending={kind:'remove',post,uncovered,actorId:null,options:[]};return advanceVictims(next);
}
function continueSymbols(next){
 const symbol=next.siege.remainingSymbols.shift();if(symbol===undefined)return next;
 if(symbol==='?'){next.siege.pending={kind:'choose-post',actorId:actor(next),options:[...SIEGE_POSTS]};return next;}
 return advancePost(next,symbol);
}
export function beginSiegeDraw(s,symbols){
 if(!s.siege||s.siege.pending||s.siege.counterAttack||s.siege.remainingSymbols.length||!Array.isArray(symbols)||symbols.length<1||symbols.length>2||symbols.some(p=>p!=='?'&&!SIEGE_POSTS.includes(p)))fail();
 const next=structuredClone(s);next.siege.remainingSymbols=[...symbols];return continueSymbols(next);
}
export function chooseSiegePost(s,id,post){
 const d=s.siege?.pending;if(d?.kind!=='choose-post'||d.actorId!==id||!d.options.includes(post))fail();
 const next=structuredClone(s);next.siege.pending=null;return advancePost(next,post);
}
export function removeSiegeVictim(s,id,target){
 const d=s.siege?.pending;if(d?.kind!=='remove'||d.actorId!==id||!target||!d.options.some(o=>o.x===target.x&&o.y===target.y&&o.segmentId===target.segmentId&&o.uid===target.uid&&o.piece===target.piece))fail();
 let next=structuredClone(s),cell=next.board[coordKey(target.x,target.y)];
 const m=followersAt(cell).find(m=>matchesFollowerReference(m,{...target,playerId:id,piece:target.piece==='normal'?undefined:target.piece})&&postRole(m)===d.post);if(!m)fail();
 const fairy=next.fantasy?.fairy;if(fairy&&fairy.x===cell.x&&fairy.y===cell.y&&matchesFollowerReference(m,fairy))next.fantasy.fairy=null;
 removeFollower(cell,m);returnFollowerToSupply(player(next,id),m.piece);cleanupSpecials(next);
 next.lastEvents.push({type:'siege_follower_removed',playerId:id,post:d.post,x:cell.x,y:cell.y,segmentId:m.segmentId});
 if(next.joust)next=reconcileJoustNominations(next);next.siege.pending.uncovered.shift();return advanceVictims(next);
}

import {recordMessageAward} from "./message-ledger.js";
import {removeAcrobat} from "./circus-rules.js";
// Expansion #4 mechanics primitives. Integration, physical manifests, actor
// routing and public observation are not enabled until independently verified.
import {coordKey} from "./geometry.js";
import {followersAt,addFollower,removeFollower,identityFields,matchesFollowerReference,followerSupplyKey,returnFollowerToSupply} from "./pieces.js";
import {cleanupSpecials} from "./traders.js";
import {fairyScoreBonus} from "./dragon-rules.js";
import {EngineError} from "./errors.js";
const classic=s=>s.ruleset.edition==="classic-2.1";
const at=(s,p)=>s.board[coordKey(p.x,p.y)];
const player=(s,id)=>s.players.find(p=>p.id===id);
const actor=s=>s.players[s.currentPlayerIndex].id;
const watch=c=>followersAt(c).find(m=>m.type==="tower");
const towers=s=>Object.values(s.board).filter(c=>c.towerFoundation===true);
const pos=c=>({x:c.x,y:c.y});
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y;
const fail=code=>{throw new EngineError(code);};
function giveBack(s,m){
 const p=player(s,m.playerId??m.ownerId);
 returnFollowerToSupply(p,m.piece);
}
function takeFromSupply(s,id,piece){
 const p=player(s,id),key=followerSupplyKey(piece);
 if(!(p[key]>0))fail("NO_MEEPLES_LEFT");
 p[key]--;
}
function detachFairy(s,c,m){
 const f=s.fantasy?.fairy;
 if(same(f,c)&&matchesFollowerReference(m,f))
  s.fantasy.fairy=classic(s)?pos(c):null;
}
function removeBoardFollower(s,c,m,{returnToSupply=false}={}){
 detachFairy(s,c,m);removeFollower(c,m);
 if(returnToSupply)giveBack(s,m);
 cleanupSpecials(s);
}
export function initTowerState(s,{towerDeck=[],experimentalSupply=false}={}){
 const next=structuredClone(s);
 if(classic(next)){
  const allotment={2:10,3:9,4:7,5:6,6:5}[next.players.length];if(!allotment)fail("INVALID_PLAYERS");
  for(const p of next.players)p.towerFloorsLeft=allotment;
  next.tower={unusedFloors:30-allotment*next.players.length,prisoners:[],nextPrisonerId:1,pending:null,lastRansomTurn:null};
 }else{
  next.tower={floorsLeft:20,stolen:null,pending:null,experimentalSupply,emptyFoundationFallbacks:0};
  // Separate private stack; no public serialization until wired.
  next.towerDeck=[...towerDeck];
 }
 return next;
}
// Each placed foundation is authoritative (future caller verifies manifest).
export function registerTowerFoundation(s,where){
 const next=structuredClone(s),c=at(next,where);
 if(!next.tower||!c||c.towerFoundation)fail("INVALID_TOWER_FOUNDATION");
 if(!classic(next)&&next.tower.floorsLeft<1&&!next.tower.experimentalSupply)fail("TOWER_MANDATORY_FLOOR_UNAVAILABLE");
 c.towerFoundation=true;c.towerHeight=classic(next)||next.tower.floorsLeft===0?0:1;
 if(!classic(next)){
  if(c.towerHeight)next.tower.floorsLeft--;
  else{next.tower.emptyFoundationFallbacks++;next.lastEvents.push({type:"tower_foundation_no_floor",...pos(c),provisional:true});}
 }
 return next;
}
export function withinTowerRange(tower,other,height=tower.towerHeight){
 const dx=Math.abs(tower.x-other.x),dy=Math.abs(tower.y-other.y);
 return (dx===0||dy===0)&&dx+dy<=height;
}
export function classicFloorOptions(s){
 if(!classic(s)||s.tower.pending||!(player(s,actor(s)).towerFloorsLeft>0))return [];
 return towers(s).filter(c=>!watch(c)).map(pos);
}
export function classicCaptureOptions(s,where,{newFloor=true}={}){
 const t=at(s,where);
 if(!classic(s)||!t?.towerFoundation||watch(t))return [];
 const height=t.towerHeight+(newFloor?1:0);
 return [...Object.values(s.board).filter(c=>withinTowerRange(t,c,height)).flatMap(c=>followersAt(c)
 .filter(m=>["city","road","field","monastery","garden","tower"].includes(m.type))
 .map(m=>({...pos(c),playerId:m.playerId,type:m.type,segmentId:m.segmentId,...(m.piece?{piece:m.piece}:{}),...identityFields(m)}))),...(s.circus?.acrobats??[]).filter(a=>withinTowerRange(t,a,height)).map(a=>({...pos(a),playerId:a.playerId,type:"acrobat",segmentId:"acrobat",uid:a.uid}))];
}
const exact=(a,b)=>same(a,b)&&matchesFollowerReference(a,b)&&a.type===b.type&&a.piece===b.piece;
function releasePrisoner(s,id){
 const i=s.tower.prisoners.findIndex(x=>x.id===id);if(i<0)fail("INVALID_PRISONER");
 const [prisoner]=s.tower.prisoners.splice(i,1);giveBack(s,prisoner);
 s.lastEvents.push({type:"tower_prisoner_returned",prisonerId:id,ownerId:prisoner.ownerId,captorId:prisoner.captorId});
}
function pairOptions(s,ownerId,captorId){return s.tower.prisoners.filter(p=>p.ownerId===ownerId&&p.captorId===captorId);}
function progressExchange(s){
 const pending=s.tower.pending;if(pending?.kind!=="exchange")return;
 for(let i=pending.returned;i<2;i++){
  const ownerId=pending.owners[i],other=pending.owners[1-i],opts=pairOptions(s,ownerId,other);
  if(!opts.length)fail("INVALID_PRISONER_EXCHANGE");
  if(opts.length>1){pending.actorId=ownerId;pending.options=opts.map(p=>p.id);return;}
  releasePrisoner(s,opts[0].id);pending.returned++;
 }
 s.tower.pending=null;
}
function startExchange(s,a,b){
 if(!pairOptions(s,a,b).length||!pairOptions(s,b,a).length)return;
 s.tower.pending={kind:"exchange",owners:[a,b],returned:0};
 progressExchange(s);
}
export function applyClassicTowerFloor(s,where,capture=null){
 if(!classicFloorOptions(s).some(p=>same(p,where)))fail("INVALID_TOWER_FLOOR");
 if(capture&&!classicCaptureOptions(s,where).some(t=>exact(t,capture)))fail("INVALID_TOWER_CAPTURE");
 const next=structuredClone(s),t=at(next,where),id=actor(next);
 player(next,id).towerFloorsLeft--;t.towerHeight++;
 next.lastEvents.push({type:"tower_floor",...pos(t),height:t.towerHeight,playerId:id});
 if(capture){
  const c=at(next,capture),m=capture.type==="acrobat"?next.circus?.acrobats.find(a=>a.uid===capture.uid&&same(a,capture)&&a.playerId===capture.playerId):followersAt(c).find(m=>matchesFollowerReference(m,capture)&&m.type===capture.type&&m.piece===capture.piece);
  const own=m.playerId===id;if(capture.type==="acrobat")Object.assign(next,removeAcrobat(next,m.uid,{returnToSupply:own}));else removeBoardFollower(next,c,m,{returnToSupply:own});
  if(!own)next.tower.prisoners.push({id:next.tower.nextPrisonerId++,captorId:id,ownerId:m.playerId,piece:m.piece??"normal"});
  next.lastEvents.push({type:"tower_capture",playerId:id,ownerId:m.playerId,...pos(c),segmentId:capture.type==="acrobat"?"acrobat":m.segmentId,...(capture.type==="acrobat"?{acrobatUid:m.uid}:{}),own});
  if(!own)startExchange(next,id,m.playerId);
 }
 return next;
}
export function choosePrisonerExchange(s,id,prisonerId){
 const p=s.tower.pending;
 if(p?.kind!=="exchange"||p.actorId!==id||!p.options.includes(prisonerId))fail("INVALID_PRISONER_EXCHANGE");
 const next=structuredClone(s);releasePrisoner(next,prisonerId);next.tower.pending.returned++;progressExchange(next);return next;
}
export function ransomOptions(s){
 if(!s.tower||!classic(s)||s.tower.pending||s.tower.lastRansomTurn===s.turnNumber-(s.bonusTurn?1:0)||player(s,actor(s)).score<3)return [];
 return s.tower.prisoners.filter(p=>p.ownerId===actor(s)).map(p=>p.id);
}
export function ransomPrisoner(s,prisonerId){
 const id=actor(s),p=player(s,id),prisoner=s.tower.prisoners.find(x=>x.id===prisonerId),turn=s.turnNumber-(s.bonusTurn?1:0);
 if(!classic(s)||s.tower.pending||s.tower.lastRansomTurn===turn||!prisoner||prisoner.ownerId!==id||p.score<3)fail("INVALID_PRISONER_RANSOM");
 const next=structuredClone(s);
 player(next,id).score-=3;player(next,prisoner.captorId).score+=3;releasePrisoner(next,prisonerId);
 next.tower.lastRansomTurn=turn;
 next.lastEvents.push({type:"tower_ransom",playerId:id,captorId:prisoner.captorId,points:3});
 return next;
}
export function towerWatchOptions(s,placed){
 if(s.tower.pending)return [];
 const id=actor(s),p=player(s,id),opts=[];
 for(const c of towers(s).filter(c=>c.towerHeight>0)){
  const occupant=watch(c);
  if(same(s.fantasy?.dragon,c))continue;
  if(classic(s)){
   if(occupant)continue;
   if(p.meeplesLeft>0)opts.push({...pos(c)});
   if(p.bigLeft>0)opts.push({...pos(c),piece:"big"});
   if(p.ringmasterLeft>0)opts.push({...pos(c),piece:"ringmaster"});
  }else if((Array.isArray(placed)?placed:[placed]).some(x=>withinTowerRange(c,x))&&(p.meeplesLeft>0||occupant?.playerId===id))opts.push(pos(c));
 }
 return opts;
}
export function placeTowerWatch(s,placed,where){
 if(!towerWatchOptions(s,placed).some(o=>same(o,where)&&o.piece===where.piece))fail("INVALID_TOWER_WATCHMAN");
 const next=structuredClone(s),c=at(next,where),id=actor(next),occupant=watch(c);
 if(occupant){
  removeBoardFollower(next,c,occupant,{returnToSupply:true});
  if(occupant.playerId!==id){player(next,occupant.playerId).score+=2;recordMessageAward(next,occupant.playerId,2);}
 }
 takeFromSupply(next,id,where.piece);addFollower(c,{playerId:id,type:"tower",segmentId:"tower",...(where.piece?{piece:where.piece}:{})});
 next.lastEvents.push({type:"tower_watchman",playerId:id,...pos(c),replaced:occupant?.playerId??null});return next;
}
function eligibleGrowth(s){return towers(s).filter(c=>c.towerHeight<5&&!watch(c));}
function applyGrowth(s,chosen){
 for(const p of chosen){
  const c=at(s,p);c.towerHeight++;s.tower.floorsLeft--;
  s.lastEvents.push({type:"tower_floor",...pos(c),height:c.towerHeight});
 }
}
function resolveThief(s,tileId,value){
 const guards=towers(s).filter(c=>watch(c));
 if(!guards.length){
  if(s.tower.stolen)s.discardedTiles.push(s.tower.stolen.tileId);
  s.tower.stolen={tileId,value};s.tower.replacement=s.towerDeck.length?"tower-stack":"land-stack";
  s.lastEvents.push({type:"tower_tile_stolen",tileId,value});
 }else{
  const bonus=s.tower.stolen?.value??0;
  for(const c of guards){
   const m=watch(c);player(s,m.playerId).score+=value+bonus;recordMessageAward(s,m.playerId,value+bonus);
   if(s.fantasy)fairyScoreBonus(s,c,m);
   removeBoardFollower(s,c,m,{returnToSupply:true});
   s.lastEvents.push({type:"tower_watch_scored",playerId:m.playerId,...pos(c),points:value+bonus});
  }
  if(s.tower.stolen)s.discardedTiles.push(s.tower.stolen.tileId);
  s.tower.stolen=null;s.tower.replacement=null;
 }
 s.tower.pending=null;
}
export function beginModernThief(s,tileId,value){
 if(classic(s)||s.tower.pending||!Number.isInteger(value)||value<2||value>7)fail("INVALID_THIEF");
 const next=structuredClone(s),eligible=eligibleGrowth(next),n=Math.min(eligible.length,next.tower.floorsLeft);
 if(n<eligible.length&&n>0){
  next.tower.pending={kind:"tower-growth",actorId:actor(next),options:eligible.map(pos),count:n,tileId,value};
  return next;
 }
 applyGrowth(next,eligible.slice(0,n).map(pos));resolveThief(next,tileId,value);return next;
}
export function chooseModernTowerGrowth(s,id,chosen){
 const p=s.tower.pending;
 if(p?.kind!=="tower-growth"||p.actorId!==id||!Array.isArray(chosen)||chosen.length!==p.count||new Set(chosen.map(c=>coordKey(c.x,c.y))).size!==chosen.length||chosen.some(c=>!p.options.some(o=>same(o,c))))fail("INVALID_TOWER_GROWTH");
 const next=structuredClone(s);applyGrowth(next,chosen);resolveThief(next,p.tileId,p.value);return next;
}
export function watchmenFinalBonus(s,id){
 if(classic(s))return 0;
 return towers(s).filter(c=>watch(c)?.playerId===id).length*(5+(s.tower.stolen?.value??0));
}

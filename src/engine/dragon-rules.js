import {recordMessageAward} from "./message-ledger.js";
import {removeAcrobat} from "./circus-rules.js";
import {removeShepherd,farmerAllowedByShepherd} from "./sheep-rules.js";
// Expansion 3 mechanics only. This reducer deliberately is not wired into the
// live or offline profile factory until the physical tile manifests are verified.
import {barnsIn} from "./civic-rules.js";
import { coordKey, getNeighbor } from "./geometry.js";
import { buildFeatures,segmentKey } from "./dsu.js";
import { tileDefinition,tileDefinitions } from "./tile-registry.js";
import { seededRandom,shuffle } from "./deck.js";
import { cleanupSpecials } from "./traders.js";
import { followersAt,specialsAt,removeFollower,removeSpecialPiece,identityFields,matchesFollowerReference,returnFollowerToSupply } from "./pieces.js";
import { EngineError } from "./errors.js";
const dirs=["N","E","S","W"], same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const classic=state=>state.ruleset.edition==="classic-2.1";
const at=(state,pos)=>state.board[coordKey(pos.x,pos.y)];
const playerById=(state,id)=>state.players.find(p=>p.id===id);
export function initDragonState(state){
 const next=structuredClone(state);
 next.fantasy={dragon:null,fairy:null,heldBy:null,hoards:[],pending:null};
 return next;
}
function assignedFairy(next,cell,m){
 const f=next.fantasy.fairy;
 return same(f,cell)&&!!f.playerId&&(m?[m]:followersAt(cell)).some(x=>matchesFollowerReference(x,f));
}
export function removeDragonFollower(next,cell,m=followersAt(cell)[0],eventType="dragon_removed"){
 if(!m||m.barnId)return;
 const player=playerById(next,m.playerId);
 returnFollowerToSupply(player,m.piece);
 if(assignedFairy(next,cell,m))next.fantasy.fairy=classic(next)?{x:cell.x,y:cell.y}:null;
 removeFollower(cell,m);
 next.lastEvents.push({type:eventType,playerId:m.playerId,x:cell.x,y:cell.y,segmentId:m.segmentId,piece:m.piece??"normal"});
}
function removeSpecial(next,cell,special){
 const {type,playerId}=special;playerById(next,playerId)[type+"Left"]=1;
 removeSpecialPiece(cell,special);
 next.lastEvents.push({type:"dragon_removed_special",playerId,specialType:type,x:cell.x,y:cell.y});
}
function consume(next,pos){
 const cell=at(next,pos);
 // In 2025 the fairy preserves exactly its linked follower and its linked
 // specials, and hands the dragon to this player until their next turn.
 const protectedPiece=!classic(next)&&followersAt(cell).find(m=>!m.barnId&&assignedFairy(next,cell,m));
 const protectedAcrobat=!classic(next)&&next.circus?.acrobats.find(a=>same(a,pos)&&a.uid===next.fantasy.fairy?.acrobatUid&&a.playerId===next.fantasy.fairy?.playerId);
 const protectedShepherd=!classic(next)&&next.sheep?.shepherds.find(h=>same(h,pos)&&h.id===next.fantasy.fairy?.shepherdId&&h.playerId===next.fantasy.fairy?.playerId);
 for(const m of followersAt(cell))if(m!==protectedPiece&&!m.barnId)removeDragonFollower(next,cell,m);
 for(const special of specialsAt(cell))if(!protectedPiece||special.playerId!==protectedPiece.playerId||special.segmentId!==protectedPiece.segmentId||(special.followerUid&&special.followerUid!==protectedPiece.uid))
   removeSpecial(next,cell,special);
 for(const h of next.sheep?.shepherds.filter(h=>same(h,pos))??[])if(h.id!==protectedShepherd?.id)Object.assign(next,removeShepherd(next,h.id));
 for(const a of next.circus?.acrobats.filter(a=>same(a,pos))??[])if(a.uid!==protectedAcrobat?.uid)Object.assign(next,removeAcrobat(next,a.uid));
 cleanupSpecials(next);
 const protectedOwner=protectedPiece?.playerId??protectedShepherd?.playerId??protectedAcrobat?.playerId;
 if(protectedOwner){
   next.fantasy.heldBy=protectedOwner;
   next.fantasy.heldOnTurn=next.turnNumber;
   next.fantasy.dragon=null;
   next.lastEvents.push({type:"dragon_repelled",playerId:protectedOwner,x:cell.x,y:cell.y,...(protectedShepherd?{shepherdId:protectedShepherd.id}:{}),...(protectedAcrobat?{acrobatUid:protectedAcrobat.uid}:{})});
   return true;
 }
 return false;
}
function adjacent(state,pos){
 return dirs.filter(dir=>at(state,getNeighbor(pos.x,pos.y,dir)));
}
export function orientationOptions(state,pos=state.fantasy.dragon){
 if(!pos)return [];
 const options=adjacent(state,pos);
 const visible=options.filter(dir=>{
   let next=getNeighbor(pos.x,pos.y,dir);
   while(at(state,next)){
     if(followersAt(at(state,next)).length||state.sheep?.shepherds.some(h=>same(h,next))||state.circus?.acrobats.some(a=>same(a,next)))return true;
     next=getNeighbor(next.x,next.y,dir);
   }
   return false;
 });
 return visible.length?visible:options;
}
function setOrientation(next,kind,remaining){
 const d=next.fantasy.dragon;
 const options=orientationOptions(next,d);
 if(!options.length)throw new EngineError("DRAGON_NO_ORIENTATION");
 next.fantasy.pending={kind,actorId:next.players[next.currentPlayerIndex].id,remaining,options};
}
export function placeVolcanoOrHoard(state,pos){
 const next=structuredClone(state);
 if(!at(next,pos))throw new EngineError("DRAGON_INVALID_TILE");
 if(next.fantasy.pending)throw new EngineError("DRAGON_DECISION_REQUIRED");
 next.fantasy.dragon={x:pos.x,y:pos.y};next.fantasy.heldBy=null;delete next.fantasy.heldOnTurn;
 if(!classic(next)){
   if(!next.fantasy.hoards.some(h=>same(h,pos)))next.fantasy.hoards.push({x:pos.x,y:pos.y});
   setOrientation(next,"orient-hoard",0);
 }
 return next;
}
export function returnHeldDragon(state,actorId,pos){
 if(classic(state)||state.fantasy.heldBy!==actorId||state.players[state.currentPlayerIndex].id!==actorId||
   !state.fantasy.hoards.some(h=>same(h,pos)))throw new EngineError("DRAGON_INVALID_RETURN");
 return placeVolcanoOrHoard(state,pos);
}
function classicOptions(state){
 const d=state.fantasy.dragon,p=state.fantasy.pending;
 if(!d||p?.kind!=="classic-step"||!p.remaining)return [];
 return adjacent(state,d).filter(dir=>{
   const pos=getNeighbor(d.x,d.y,dir);
   const cell=at(state,pos),tile=tileDefinition(state,cell.tileId);
   const outside=!cell.setupGroupId||tile.fields.some(f=>f.placeable!==false)||tile.roads.some(r=>r.placeable!==false)||tile.cities.some(c=>c.placeable!==false);
   return outside&&!p.visited.some(v=>same(v,pos))&&!same(pos,state.fantasy.fairy);
 });
}
export function beginClassicMovement(state){
 const next=structuredClone(state);
 if(!classic(next)||!next.fantasy.dragon||next.fantasy.pending)throw new EngineError("DRAGON_INVALID_PHASE");
 const p=next.players[next.currentPlayerIndex];
 next.fantasy.pending={kind:"classic-step",actorId:p.id,remaining:6,visited:[{...next.fantasy.dragon}]};
 if(!classicOptions(next).length)next.fantasy.pending=null;
 return next;
}
function modernRun(next,remaining){
 const d=next.fantasy.dragon,dir=d.heading;
 if(!dirs.includes(dir))throw new EngineError("DRAGON_NO_ORIENTATION");
 let pos=getNeighbor(d.x,d.y,dir);
 while(at(next,pos)){
   next.fantasy.dragon={...pos,heading:dir};
   if(consume(next,pos)){next.fantasy.pending=null;return;}
   pos=getNeighbor(pos.x,pos.y,dir);
 }
 setOrientation(next,"orient-after-run",remaining-1);
}
export function beginModernMovement(state){
 const next=structuredClone(state);
 if(classic(next)||next.fantasy.pending)throw new EngineError("DRAGON_INVALID_PHASE");
 if(!next.fantasy.dragon)return next; // draw symbol ignored before appearance / while held
 modernRun(next,2);
 return next;
}
export function dragonDecision(state){
 const p=state.fantasy.pending;if(!p)return null;
 return {...structuredClone(p),options:p.kind==="classic-step"?classicOptions(state):[...p.options]};
}
export function applyDragonDecision(state,actorId,dir){
 const decision=dragonDecision(state);
 if(!decision||decision.actorId!==actorId||!decision.options.includes(dir))throw new EngineError("DRAGON_INVALID_DECISION");
 const next=structuredClone(state),p=next.fantasy.pending;
 if(p.kind==="classic-step"){
   const d=next.fantasy.dragon,pos=getNeighbor(d.x,d.y,dir);
   next.fantasy.dragon=pos;p.visited.push(pos);p.remaining--;consume(next,pos);
   p.actorId=next.players[(next.players.findIndex(x=>x.id===actorId)+1)%next.players.length].id;
   if(!p.remaining||!classicOptions(next).length)next.fantasy.pending=null;
 }else{
   next.fantasy.dragon.heading=dir;
   next.fantasy.pending=null;
   if(p.kind==="orient-after-run"&&p.remaining>0)modernRun(next,p.remaining);
 }
 return next;
}
export function assignFairy(state,actorId,pos,{eligible=false}={}){
 // Eligibility comes from authoritative action/score phase (classic skip;
 // modern completed road/city with no points). Never infer it from client input.
 const next=structuredClone(state);
 if(pos?.castleId!==undefined){
  const castle=next.buildings?.castles.find(c=>c.id===pos.castleId);
  if(!classic(next)||!eligible||actorId!==next.players[next.currentPlayerIndex].id||next.fantasy.pending||castle?.figure?.playerId!==actorId||Object.keys(pos).length!==1)throw new EngineError("FAIRY_INVALID_ASSIGNMENT");
  next.fantasy.fairy={castleId:castle.id,playerId:actorId};return next;
 }
 if(pos?.acrobatUid!==undefined){const a=next.circus?.acrobats.find(a=>a.uid===pos.acrobatUid&&a.playerId===actorId&&same(a,pos));if(!a||!eligible||actorId!==next.players[next.currentPlayerIndex].id||next.fantasy.pending||Object.keys(pos).some(k=>!["x","y","acrobatUid"].includes(k)))throw new EngineError("FAIRY_INVALID_ASSIGNMENT");next.fantasy.fairy={x:a.x,y:a.y,playerId:actorId,acrobatUid:a.uid,...(classic(next)?{acrobatPyramid:true}:{})};return next;}
 if(pos?.shepherdId!==undefined){
  const h=next.sheep?.shepherds.find(h=>h.id===pos.shepherdId&&h.playerId===actorId&&same(h,pos));
  if(classic(next)||!h||!eligible||actorId!==next.players[next.currentPlayerIndex].id||next.fantasy.pending||Object.keys(pos).some(k=>!["x","y","shepherdId"].includes(k)))throw new EngineError("FAIRY_INVALID_ASSIGNMENT");
  next.fantasy.fairy={x:h.x,y:h.y,playerId:actorId,shepherdId:h.id};return next;
 }
 const cell=at(next,pos);
 let options=followersAt(cell).filter(m=>!m.barnId&&m.playerId===actorId&&(!pos.segmentId||m.segmentId===pos.segmentId)&&(!pos.uid||m.uid===pos.uid));
 // A legacy untagged figure may share its segment with a newly flown one.
 // A segment-specific option without uid identifies only the untagged figure.
 if(options.length>1&&pos.segmentId&&pos.uid===undefined)options=options.filter(m=>!m.uid);
 if(!eligible||actorId!==next.players[next.currentPlayerIndex].id||options.length!==1||next.fantasy.pending)
   throw new EngineError("FAIRY_INVALID_ASSIGNMENT");
 next.fantasy.fairy={x:pos.x,y:pos.y,playerId:actorId,segmentId:options[0].segmentId,...identityFields(options[0])};
 return next;
}
export function classicFairyStartBonus(state){
 const next=structuredClone(state),f=next.fantasy.fairy;
 if(!classic(next)||next.fantasy.lastFairyStartTurn===next.turnNumber)return next;
 next.fantasy.lastFairyStartTurn=next.turnNumber;
 if(!next.bonusTurn)next.fantasy.fairyStartPaid=false;
 if(!next.fantasy.fairyStartPaid&&f?.acrobatPyramid){const id=next.players[next.currentPlayerIndex].id,n=next.circus?.acrobats.filter(a=>same(a,f)&&a.playerId===id).length??0;if(n){playerById(next,id).score+=n;recordMessageAward(next,id,n);next.fantasy.fairyStartPaid=true;}return next;}
 if(!next.fantasy.fairyStartPaid&&f?.playerId===next.players[next.currentPlayerIndex].id&&(assignedFairy(next,at(next,f))||f.castleId&&next.buildings?.castles.some(c=>c.id===f.castleId&&c.figure?.playerId===f.playerId))){
   playerById(next,f.playerId).score++;recordMessageAward(next,f.playerId,1);next.fantasy.fairyStartPaid=true;
 }

 return next;
}
// Applied by the scoring pipeline before the scored follower is removed.
export function fairyScoreBonus(next,cell,m=followersAt(cell)[0]){
 if(!assignedFairy(next,cell,m))return 0;
 playerById(next,m.playerId).score+=3;recordMessageAward(next,m.playerId,3);
 next.fantasy.fairy=classic(next)?{x:cell.x,y:cell.y}:null;
 return 3;
}
export function princessTargets(state,newCell,citySegmentId){
 if(!classic(state))return [];
 const index=buildFeatures(state.board,tileDefinitions(state));
 const root=index.bySegment.get(segmentKey(newCell.x,newCell.y,citySegmentId));
 if(!root||index.features.get(root)?.type!=="city")return [];
 return Object.values(state.board).filter(cell=>!same(cell,newCell)).flatMap(cell=>followersAt(cell).filter(m=>m.type==="city"&&index.bySegment.get(segmentKey(cell.x,cell.y,m.segmentId))===root).map(m=>({x:cell.x,y:cell.y,playerId:m.playerId,segmentId:m.segmentId,...identityFields(m)})));
}
export function removePrincessTarget(state,newCell,citySegmentId,target){
 if(!princessTargets(state,newCell,citySegmentId).some(p=>same(p,target)&&matchesFollowerReference(p,target)))throw new EngineError("PRINCESS_INVALID_TARGET");
 const next=structuredClone(state);
 const cell=at(next,target),m=followersAt(cell).find(m=>matchesFollowerReference(m,target));
 removeDragonFollower(next,cell,m,"princess_removed");cleanupSpecials(next);
 return next;
}
export function remotePortalOptions(state){
 const player=state.players[state.currentPlayerIndex],index=buildFeatures(state.board,tileDefinitions(state)),options=[];
 const occupied=new Set();
 for(const cell of Object.values(state.board))for(const m of followersAt(cell)){
   occupied.add(index.bySegment.get(segmentKey(cell.x,cell.y,m.segmentId)));
 }
 for(const cell of Object.values(state.board)){
   if(same(state.fantasy.dragon,cell)||(!classic(state)&&state.fantasy.hoards.some(h=>same(h,cell))))continue;
   const tile=tileDefinition(state,cell.tileId);
   if(!tile)continue;
   for(const [role,parts] of [["road",tile.roads],["city",tile.cities],["field",tile.fields]]){
     for(const part of parts){
       const root=index.bySegment.get(segmentKey(cell.x,cell.y,part.id)),feature=index.features.get(root);
       if(!feature||part.placeable===false||(role!=="field"&&feature.openEdges===0)||(state.civic&&role==="field"&&barnsIn(state,index,root).length))continue;
       if(state.civic&&!classic(state)){
         if(role==="city"&&player.mayorLeft>0)options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"mayor"});
         if(role==="field"&&player.scarecrowLeft>0)options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"scarecrow"});
         if(role==="road"&&player.messengerLeft>0&&!occupied.has(root))options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"messenger"});
       }
       if(occupied.has(root)||(role==="field"&&!farmerAllowedByShepherd(state,{x:cell.x,y:cell.y,segmentId:part.id})))continue;
       if(player.meeplesLeft>0)options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id});
       if(player.bigLeft>0)options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"big"});
       if(player.ringmasterLeft>0)options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"ringmaster"});
       if(state.civic&&classic(state)){
         if(player.mayorLeft>0&&role==="city")options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"mayor"});
         if(player.wagonLeft>0&&role!=="field")options.push({x:cell.x,y:cell.y,type:role,segmentId:part.id,piece:"wagon"});
       }
     }
   }
   let count=0;for(let x=cell.x-1;x<=cell.x+1;x++)for(let y=cell.y-1;y<=cell.y+1;y++)if(at(state,{x,y}))count++;
   if(count<9){
     if((tile.monastery||tile.shrine)&&!followersAt(cell).some(m=>m.type==="monastery")){
       if(player.meeplesLeft>0)options.push({x:cell.x,y:cell.y,type:"monastery",segmentId:"monastery"});
       if(player.bigLeft>0)options.push({x:cell.x,y:cell.y,type:"monastery",segmentId:"monastery",piece:"big"});
       if(player.ringmasterLeft>0)options.push({x:cell.x,y:cell.y,type:"monastery",segmentId:"monastery",piece:"ringmaster"});
       if(player.abbotLeft>0)options.push({x:cell.x,y:cell.y,type:"monastery",segmentId:"monastery",piece:"abbot"});
       if(state.civic&&classic(state)&&player.wagonLeft>0)options.push({x:cell.x,y:cell.y,type:"monastery",segmentId:"monastery",piece:"wagon"});
     }
     if(tile.garden&&!followersAt(cell).some(m=>m.type==="garden")&&player.abbotLeft>0)options.push({x:cell.x,y:cell.y,type:"garden",segmentId:"garden",piece:"abbot"});
   }
 }
 return options;
}


// Score just once at final scoring, including a fairy assigned to a farmer.
export function fairyFinalBonus(state,playerId){
 const f=state.fantasy.fairy;
 // Classic towers themselves never score a feature. Modern watchmen do.
 return f?.playerId===playerId&&!(classic(state)&&f.segmentId==="tower")&&(assignedFairy(state,at(state,f))||!classic(state)&&state.circus?.acrobats.some(a=>a.uid===f.acrobatUid&&a.playerId===playerId&&same(a,f))||!classic(state)&&state.sheep?.shepherds.some(h=>h.id===f.shepherdId&&h.playerId===playerId&&same(h,f)))?3:0;
}


// The caller supplies authoritative symbol lookup. Deferred classical dragon
// cards are face-up/public; unlike modern five box-returned cards.
export function drawClassicWithDeferral(deck,deferred,isDragon,dragonOnBoard){
 const remaining=[...deck],aside=[...deferred];
 while(remaining.length){
  const tileId=remaining.pop();
  if(!dragonOnBoard&&isDragon(tileId)){aside.push(tileId);continue;}
  return {tileId,deck:remaining,deferred:aside};
 }
 return {tileId:null,deck:remaining,deferred:aside};
}
export function reinsertDeferred(deck,deferred,seed){
 return {deck:shuffle([...deck,...deferred],seededRandom(seed)),deferred:[]};
}
// Setup only: private information, caller may expose count but not identities.
export function removeModernFive(shuffledDeck){
 if(shuffledDeck.length<5)throw new RangeError("Insufficient normal land tiles");
 return {landDeck:shuffledDeck.slice(0,-5),hiddenRemoved:shuffledDeck.slice(-5)};
}

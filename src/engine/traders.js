import {recordMessageAward} from "./message-ledger.js";
import {castleCoversFeature} from "./buildings-rules.js";
import {prepareBridgeMove} from "./bridge-overlay.js";
import { buildFeatures,segmentKey } from "./dsu.js";
import { tileDefinition,tileDefinitions } from "./tile-registry.js";
import { coordKey,getNeighbor,rotateDir } from "./geometry.js";
import { followersAt,specialsAt,addSpecial,removeSpecialPiece,removeFollower,matchesFollowerReference,returnFollowerToSupply } from "./pieces.js";
import { EngineError } from "./errors.js";
import { validateMove } from "./meeples.js";

export const hasTraders=state=>state.version===2&&state.ruleset?.expansions.includes("traders-builders");
export const isClassic=state=>state.ruleset?.edition==="classic-2.1";
export const goodsTypes=state=>[isClassic(state)?"wine":"chicken","grain","cloth"];
export function initTraders(state){
  state.bonusTurn=false;state.pendingPigChoices=[];state.pendingBonus=false;
  for(const p of state.players){
    p.builderLeft=1;p.pigLeft=1;p.goods=Object.fromEntries(goodsTypes(state).map(x=>[x,0]));
  }
}
function graph(state,board=state.board){return buildFeatures(board,tileDefinitions(state));}
function component(index,cell,segmentId){
 return index.bySegment.get(segmentKey(cell.x,cell.y,segmentId));
}
function ownsMeeple(board,index,root,playerId){
 return !!root&&Object.values(board).some(cell=>followersAt(cell).some(m=>m.playerId===playerId&&component(index,cell,m.segmentId)===root));
}
function available(player,type){return player[type+"Left"]===1;}
function proper(type,role){return type==="builder"?role==="road"||role==="city":type==="pig"&&role==="field";}
export function getValidSpecialSpots(state,move){
 if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return getValidSpecialSpots(prepared.state,prepared.move);}
 if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement||!hasTraders(state)||state.pendingPigChoices?.length||Object.hasOwn(move,"fly")||move.recallAbbot||move.barn||move.acrobat||move.scorePyramid||move.portalAcrobat||["volcano","hoard"].includes(tileDefinition(state,state.currentTileId)?.symbol)||move.towerAction||move.princessRemoval||move.fairyTarget||(isClassic(state)&&move.portalMeeple))return [];
 const meeple=validateMove(state,move)??(!isClassic(state)?move.portalMeeple:null);
 const p=state.players[state.currentPlayerIndex];
 if(!isClassic(state)){
   if(!meeple || (meeple.piece&&meeple.piece!=="big"))return [];
   const barnFarmer=move.building?.kind==="barn"?move.building.farmer:null;
   const returnedPig=barnFarmer&&specialsAt(state.board[coordKey(barnFarmer.x,barnFarmer.y)]).some(v=>v.type==="pig"&&v.playerId===p.id&&v.segmentId===barnFarmer.segmentId&&(!v.followerUid||v.followerUid===barnFarmer.uid));
   return ["builder","pig"].filter(type=>proper(type,meeple.type)&&(available(p,type)||type==="pig"&&returnedPig)).map(type=>({type,segmentId:meeple.segmentId}));
 }
 if(meeple)return [];
 const tile=tileDefinition(state,state.currentTileId);
 const newCell={x:move.x,y:move.y,tileId:state.currentTileId,rotation:move.rotation,meeple:null};
 const board={...state.board,[coordKey(move.x,move.y)]:newCell};
 const index=graph(state,board),spots=[];
 for(const [role,parts] of [["road",tile.roads],["city",tile.cities],["field",tile.fields]]){
   const type=role==="field"?"pig":"builder";
   if(!available(p,type))continue;
   for(const part of parts){
     const root=component(index,newCell,part.id);
     if(part.placeable!==false&&ownsMeeple(state.board,index,root,p.id))spots.push({type,segmentId:part.id});
   }
 }
 return spots;
}
export function validateSpecial(state,move){
 if(move.special==null)return null;
 const {type,segmentId}=move.special;
 if(!getValidSpecialSpots(state,move).some(s=>s.type===type&&s.segmentId===segmentId))throw new EngineError("INVALID_SPECIAL_PIECE");
 return {type,segmentId,playerId:state.players[state.currentPlayerIndex].id};
}
// Called after the land tile is present, BEFORE installing the new special figure.
export function detectBuilderTrigger(state,next,newCell){
 if(!hasTraders(state)||state.bonusTurn)return false;
 const actor=state.players[state.currentPlayerIndex];
 const existing=Object.values(state.board).find(c=>specialsAt(c).some(s=>s.type==="builder"&&s.playerId===actor.id));
 if(!existing)return false;
 const index=graph(next);
 const builder=specialsAt(existing).find(s=>s.type==="builder"&&s.playerId===actor.id);
 const root=component(index,existing,builder.segmentId);
 const added=Array.isArray(newCell)?newCell:[newCell];
 if(!root||!index.features.get(root)?.segments.some(s=>added.some(c=>s.x===c.x&&s.y===c.y)))return false;
 if(!isClassic(state)){
   removeSpecialPiece(next.board[coordKey(existing.x,existing.y)],builder);
   next.pendingBuilder=true;
 }
 next.lastEvents.push({type:"builder_triggered",playerId:actor.id});
 return true;
}
export function placeSpecial(next,cell,special){
 if(!special)return;
 const player=next.players.find(p=>p.id===special.playerId);
 if(!isClassic(next)&&next.civic){const linked=followersAt(cell).find(m=>m.playerId===special.playerId&&m.segmentId===special.segmentId&&(!m.piece||m.piece==="big"));if(!linked?.uid)throw new EngineError("INVALID_SPECIAL_PIECE");special={...special,followerUid:linked.uid};}
 addSpecial(cell,special);player[special.type+"Left"]=0;
 next.lastEvents.push({type:"special_placed",specialType:special.type,playerId:special.playerId,segmentId:special.segmentId,x:cell.x,y:cell.y});
}
export function cleanupSpecials(next){
 if(!hasTraders(next))return;
 const index=graph(next);
 for(const cell of Object.values(next.board))for(const special of specialsAt(cell)){
  const {playerId,segmentId,type}=special;
  const connected=isClassic(next)?ownsMeeple(next.board,index,component(index,cell,segmentId),playerId):
    followersAt(cell).some(m=>m.playerId===playerId&&m.segmentId===segmentId&&(!special.followerUid||m.uid===special.followerUid));
  if(!connected){
   next.players.find(p=>p.id===playerId)[type+"Left"]=1;
   removeSpecialPiece(cell,special);
   next.lastEvents.push({type:"special_returned",playerId,specialType:type,x:cell.x,y:cell.y});
  }
 }
}
export function scoreGoodsAndPigs(next,newCell){
 if(!hasTraders(next))return;
 const index=graph(next), tiles=tileDefinitions(next),actor=next.players[next.currentPlayerIndex];
 const added=Array.isArray(newCell)?newCell:[newCell];
 let shieldCity=false;
 for(const feature of index.features.values()){
   if(feature.type!=="city"||feature.openEdges!==0||!feature.segments.some(s=>{
     if(added.some(c=>s.x===c.x&&s.y===c.y))return true;
     const personal=added.find(c=>tiles.get(c.tileId)?.personal);if(!personal)return false;
     const cell=next.board[coordKey(s.x,s.y)],city=tiles.get(cell.tileId).cities.find(c=>c.id===s.segmentId);
     return city.edges.some(d=>{const p=getNeighbor(s.x,s.y,rotateDir(d,cell.rotation));return p.x===personal.x&&p.y===personal.y;});
   }))continue;
   for(const seg of feature.segments){
     const city=tiles.get(next.board[coordKey(seg.x,seg.y)].tileId).cities.find(c=>c.id===seg.segmentId);
     if((city?.shieldCount>0||city?.shield)&&!castleCoversFeature(next,feature))shieldCity=true;
     if(city?.goods){
       actor.goods[city.goods]++;
       next.lastEvents.push({type:"goods_collected",playerId:actor.id,goods:city.goods,x:seg.x,y:seg.y,segmentId:seg.segmentId});
     }
   }
 }
 if(isClassic(next)||!shieldCity)return;
 // Every active pig scores once. Choices are resolved by the respective owners
 // clockwise; no next tile is drawn until the final decision is submitted.
 for(let offset=0;offset<next.players.length;offset++){
   const player=next.players[(next.currentPlayerIndex+offset)%next.players.length];
   const cell=Object.values(next.board).find(c=>specialsAt(c).some(s=>s.type==="pig"&&s.playerId===player.id));
   if(!cell)continue;
   const pig=specialsAt(cell).find(s=>s.type==="pig"&&s.playerId===player.id);
   const field=index.features.get(component(index,cell,pig.segmentId));
   let points=0;
   for(const city of field.cities)if(index.features.get(city)?.openEdges===0)points+=3;
   next.pendingPigChoices.push({actorId:player.id,x:cell.x,y:cell.y,segmentId:pig.segmentId,points,...(pig.followerUid?{followerUid:pig.followerUid}:{})});
   // The pig stays reserved until its owner resolves the required choice.
 }
 scorePendingPig(next);
}
function scorePendingPig(next){
 const pending=next.pendingPigChoices[0];
 if(!pending)return;
 next.players.find(p=>p.id===pending.actorId).score+=pending.points;recordMessageAward(next,pending.actorId,pending.points);
 next.lastEvents.push({type:"pig_scored",playerId:pending.actorId,points:pending.points,x:pending.x,y:pending.y});
}
export function resolvePigChoice(next,actorId,returnFarmer){
 const pending=next.pendingPigChoices?.[0];
 if(!pending||pending.actorId!==actorId||typeof returnFarmer!=="boolean")throw new EngineError("INVALID_PIG_CHOICE");
 const cell=next.board[coordKey(pending.x,pending.y)],player=next.players.find(p=>p.id===actorId);
 const pig=specialsAt(cell).find(s=>s.type==="pig"&&s.playerId===actorId&&s.segmentId===pending.segmentId);
 const farmer=followersAt(cell).find(m=>m.playerId===actorId&&m.type==="field"&&m.segmentId===pending.segmentId&&(!pending.followerUid||m.uid===pending.followerUid));
 if(!pig||!farmer)throw new EngineError("INVALID_PIG_STATE");
 removeSpecialPiece(cell,pig);player.pigLeft=1;
 if(returnFarmer){
   returnFollowerToSupply(player,farmer.piece);
   if(matchesFollowerReference(farmer,next.fantasy?.fairy)&&next.fantasy.fairy.x===cell.x&&next.fantasy.fairy.y===cell.y)
      next.fantasy.fairy=null;
   removeFollower(cell,farmer);
 }
 next.pendingPigChoices.shift();
 next.lastEvents.push({type:"pig_returned",playerId:actorId,returnedFarmer:returnFarmer,x:pending.x,y:pending.y});
 scorePendingPig(next);
}
export function classicPigBonus(state,feature,playerId,index){
 if(!hasTraders(state)||!isClassic(state)||feature.type!=="field")return 0;
 const hasPig=feature.segments.some(seg=>{
   return specialsAt(state.board[coordKey(seg.x,seg.y)]).some(s=>s.type==="pig"&&s.playerId===playerId&&s.segmentId===seg.segmentId);
 });
 const cities=[...feature.cities].filter(id=>index.features.get(id)?.openEdges===0).length;
 return (hasPig?cities:0)+classicPigstyBonus(state,feature,index);
}
export function classicPigstyBonus(state,feature,index){
 if(!hasTraders(state)||!isClassic(state)||feature.type!=="field")return 0;
 const hasPigsty=feature.segments.some(seg=>tileDefinition(state,state.board[coordKey(seg.x,seg.y)].tileId)?.fields.find(f=>f.id===seg.segmentId)?.pigsty);
 return hasPigsty?[...feature.cities].filter(id=>index.features.get(id)?.openEdges===0).length:0;
}
export function goodsBonus(state,player){
 if(!hasTraders(state))return 0;
 return goodsTypes(state).reduce((sum,type)=>{
  const max=Math.max(...state.players.map(p=>p.goods[type]));
  return sum+(max>0&&player.goods[type]===max?10:0);
 },0);
}

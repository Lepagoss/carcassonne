import {recordMessageAward} from "./message-ledger.js";
import {ringmasterBonus} from "./circus-rules.js";
import {hillTieWinners} from "./sheep-rules.js";
import {classicCastleFarmBonus} from "./buildings-rules.js";
import {validShrineAdjacency} from "./count-rules.js";
// Expansion #5 primitives, not yet integrated into authoritative profiles.
// The civic rule families differ substantially; personal cards are not random.
import {ABBEY_TILE,TOWN_HALL_TILE} from "../../data/tiles-civic.js";
export {ABBEY_TILE,TOWN_HALL_TILE};
import {coordKey,getNeighbor,rotatePort} from "./geometry.js";
import {buildFeatures,segmentKey} from "./dsu.js";
import {tileDefinition,tileDefinitions} from "./tile-registry.js";
import {followersAt,addFollower,removeFollower,matchesFollowerReference} from "./pieces.js";
import {classicPigBonus,cleanupSpecials} from "./traders.js";
import {fairyScoreBonus} from "./dragon-rules.js";
import {EngineError} from "./errors.js";
const dirs=["N","E","S","W"],same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const at=(s,p)=>s.board[coordKey(p.x,p.y)];
const player=(s,id)=>s.players.find(p=>p.id===id);
const actor=s=>s.players[s.currentPlayerIndex].id;
const classic=s=>s.ruleset.edition==="classic-2.1";
const fail=code=>{throw new EngineError(code);};
const pos=c=>({x:c.x,y:c.y});
const whole=(s,c)=>dirs.every(d=>at(s,getNeighbor(c.x,c.y,d)));
const uid=s=>"civic-"+s.civic.nextUid++;
const supplyKey=piece=>piece?piece+"Left":"meeplesLeft";
const owns=(a,b)=>a?.playerId===b?.playerId&&a?.segmentId===b?.segmentId&&(a.uid||b.uid?a.uid===b.uid:a.piece===b.piece);
const target=(c,m)=>({...pos(c),playerId:m.playerId,type:m.type,segmentId:m.segmentId,...(m.piece?{piece:m.piece}:{}),...(m.uid?{uid:m.uid}:{})});
// For future engine integration: a hall completes the surrounding edge but
// does not add a monastery/garden point. Its presence still closes four sides.
export const countsForMonastery=tile=>!!tile&&!tile.townHall;
export function initCivicState(state,{experimentalFinalAbbeys=false}={}){
 const s=structuredClone(state);s.civic={nextUid:1,barns:[],pending:null,transfers:[],experimentalFinalAbbeys};
 for(const p of s.players){
  p.mayorLeft=1;
  if(classic(s)){p.wagonLeft=1;p.barnLeft=1;p.abbeyLeft=1;}
  else{p.messengerLeft=1;p.scarecrowLeft=1;p.townHallLeft=1;}
 }
 return s;
}
export function personalTileOptions(s,id=actor(s)){
 const p=player(s,id),key=classic(s)?"abbeyLeft":"townHallLeft";if(!p?.[key])return [];
 const candidates=new Map();
 for(const c of Object.values(s.board))for(const d of dirs){
  const n=getNeighbor(c.x,c.y,d);
  if(!at(s,n)&&(!classic(s)||whole(s,n))&&(!classic(s)||validShrineAdjacency(s,n,ABBEY_TILE)))candidates.set(coordKey(n.x,n.y),n);
 }
 return [...candidates.values()].sort((a,b)=>a.y-b.y||a.x-b.x);
}
function removePiece(s,cell,m,{giveBack=true}={}){
 const fairy=s.fantasy?.fairy;
 if(same(fairy,cell)&&matchesFollowerReference(m,fairy))s.fantasy.fairy=classic(s)?pos(cell):null;
 removeFollower(cell,m);
 if(giveBack)player(s,m.playerId)[supplyKey(m.piece)]++;
 cleanupSpecials(s);
}
export function placePersonalTile(s,where){
 if(!personalTileOptions(s).some(p=>same(p,where)))fail("INVALID_PERSONAL_TILE");
 const next=structuredClone(s),id=actor(next),isClassic=classic(next);
 const card=isClassic?ABBEY_TILE:TOWN_HALL_TILE;
 player(next,id)[isClassic?"abbeyLeft":"townHallLeft"]=0;
 next.board[coordKey(where.x,where.y)]={...pos(where),rotation:0,tileId:card.id,meeple:null};
 // The modern hall calls the four adjacent mayors to a meeting, no influence.
 if(!isClassic)for(const d of dirs){
  const cell=at(next,getNeighbor(where.x,where.y,d));
  for(const m of followersAt(cell))if(m.piece==="mayor"){removePiece(next,cell,m);next.lastEvents.push({type:"mayor_crisis_return",playerId:m.playerId,x:cell.x,y:cell.y});}
 }
 next.lastEvents.push({type:"personal_tile_placed",playerId:id,...pos(where),tileId:card.id});return next;
}
export function civicStrength(s,feature,m){
 if(m.piece==="big")return 2;
 if(m.piece==="mayor")return classic(s)?feature.shields??0:0;
 if(m.piece==="scarecrow")return m.lying?1:0;
 return 1;
}
export function civicMajority(s,feature,followers){
 const counts=new Map();
 for(const m of followers)counts.set(m.playerId,(counts.get(m.playerId)??0)+civicStrength(s,feature,m));
 if(!counts.size)return [];
 const max=Math.max(...counts.values());
 // Classical zero-shield mayors and a field containing only standing
 // scarecrows never score. Modern mayor-only cities score (rulebook p.3).
 if(max===0&&(classic(s)||feature.type==="field"))return [];
 return s.players.filter(p=>counts.get(p.id)===max).map(p=>p.id);
}
function graph(s,defs=tileDefinitions(s)){return buildFeatures(s.board,defs);}
function component(index,c,part){return index.bySegment.get(segmentKey(c.x,c.y,part));}
function componentOccupants(s,index,root){
 return Object.values(s.board).flatMap(cell=>followersAt(cell).filter(m=>component(index,cell,m.segmentId)===root).map(m=>({cell,m})));
}
function monasteryComplete(s,cell,defs){
 let n=0;for(let x=cell.x-1;x<=cell.x+1;x++)for(let y=cell.y-1;y<=cell.y+1;y++)if(countsForMonastery(defs.get(s.board[coordKey(x,y)]?.tileId)))n++;
 return n===9;
}
export function civicPlacementOptions(s,where,{defs=tileDefinitions(s)}={}){
 const cell=at(s,where),tile=defs.get(cell?.tileId),p=player(s,actor(s)),i=graph(s,defs),out=[];
 if(!tile||tile.townHall)return out;
 for(const [role,parts] of [["city",tile.cities],["road",tile.roads],["field",tile.fields]]){
  for(const part of parts.filter(p=>p.placeable!==false)){
   const occupied=componentOccupants(s,i,component(i,cell,part.id)).length>0;
   const spot={...pos(cell),type:role,segmentId:part.id};
   if(role==="city"&&p.mayorLeft&&(!classic(s)||!occupied))out.push({...spot,piece:"mayor"});
   if(classic(s)&&role!=="field"&&p.wagonLeft&&!occupied)out.push({...spot,piece:"wagon"});
   if(!classic(s)&&role==="road"&&p.messengerLeft&&!occupied)out.push({...spot,piece:"messenger"});
   if(!classic(s)&&role==="field"&&p.scarecrowLeft)out.push({...spot,piece:"scarecrow"});
  }
 }
 if(classic(s)&&p.wagonLeft&&(tile.monastery||tile.shrine)&&!followersAt(cell).some(x=>x.type==="monastery"))
  out.push({...pos(cell),type:"monastery",segmentId:"monastery",piece:"wagon"});
 return out;
}
export function placeCivicFollower(s,where,choice,opts={}){
 if(!civicPlacementOptions(s,where,opts).some(p=>same(p,choice)&&p.type===choice.type&&p.segmentId===choice.segmentId&&p.piece===choice.piece))fail("INVALID_CIVIC_FOLLOWER");
 const next=structuredClone(s),id=actor(next),p=player(next,id),cell=at(next,choice);p[supplyKey(choice.piece)]--;
 addFollower(cell,{playerId:id,type:choice.type,segmentId:choice.segmentId,piece:choice.piece,uid:uid(next),...(choice.piece==="scarecrow"?{lying:false}:{})},{allowOccupied:!classic(next)});
 return next;
}
// Barn coordinates represent a grid vertex, not the center of a tile.
const corners=[
 {dx:-1,dy:-1,ports:["E1","S0"]},{dx:0,dy:-1,ports:["S1","W0"]},
 {dx:-1,dy:0,ports:["N1","E0"]},{dx:0,dy:0,ports:["W1","N0"]},
];
function barnRoot(s,vertex,defs,index){
 const anchors=[];
 for(const detail of corners){
  const c=at(s,{x:vertex.x+detail.dx,y:vertex.y+detail.dy}),tile=defs.get(c?.tileId);
  if(!tile||c.setupGroupId)return null;
  const f=tile.fields.find(f=>detail.ports.every(p=>f.ports.some(a=>rotatePort(a,c.rotation)===p)));
  if(!f)return null;anchors.push({...pos(c),segmentId:f.id});
 }
 const roots=new Set(anchors.map(a=>component(index,a,a.segmentId)));
 return roots.size===1&&roots.has(undefined)===false?{root:[...roots][0],anchor:anchors[0]}:null;
}
export function barnsIn(s,index,root){return s.civic.barns.filter(b=>component(index,b.anchor,b.anchor.segmentId)===root);}
export function barnOptions(s,placed,defs=tileDefinitions(s)){
 if(!classic(s)||!player(s,actor(s)).barnLeft)return [];
 const index=graph(s,defs),result=[];
 for(let dx=0;dx<=1;dx++)for(let dy=0;dy<=1;dy++){
  const p={x:placed.x+dx,y:placed.y+dy},a=barnRoot(s,p,defs,index);
  if(a&&!barnsIn(s,index,a.root).length)result.push({...p,anchor:a.anchor});
 }
 return result;
}
function scoreBarnFarm(s,index,root,rate){
 const feature=index.features.get(root),occupants=componentOccupants(s,index,root).filter(x=>x.m.type==="field");
 if(!occupants.length)return;
 const complete=[...feature.cities].filter(id=>index.features.get(id)?.openEdges===0).length;
 const majority=civicMajority(s,feature,occupants.map(x=>x.m));const leaders=s.sheep?hillTieWinners(s,feature,majority):majority;
 for(const id of leaders){const points=complete*rate+classicCastleFarmBonus(s,index,feature)+classicPigBonus(s,feature,id,index);player(s,id).score+=points;recordMessageAward(s,id,points);}
 for(const {cell,m} of occupants){if(s.fantasy)fairyScoreBonus(s,cell,m);if(s.circus&&m.piece==="ringmaster"){const n=ringmasterBonus(s,cell);player(s,m.playerId).score+=n;recordMessageAward(s,m.playerId,n);s.lastEvents.push({type:"ringmaster_scored",playerId:m.playerId,x:cell.x,y:cell.y,points:n});}removePiece(s,cell,m);}
 s.lastEvents.push({type:"barn_farm_scored",rate,completeCities:complete,playerIds:leaders});
}
export function placeBarn(s,placed,vertex,defs=tileDefinitions(s),{score=true}={}){
 const pick=barnOptions(s,placed,defs).find(p=>same(p,vertex));if(!pick)fail("INVALID_BARN_PLACEMENT");
 const next=structuredClone(s),id=actor(next);player(next,id).barnLeft=0;
 next.civic.barns.push({...pos(pick),playerId:id,anchor:pick.anchor});const index=graph(next,defs);
 if(score)scoreBarnFarm(next,index,component(index,pick.anchor,pick.anchor.segmentId),3);
 else next.civic.newBarn={x:pick.x,y:pick.y};
 next.lastEvents.push({type:"barn_placed",playerId:id,x:pick.x,y:pick.y});
 return next;
}
export function scoreBarnConnections(s,defs=tileDefinitions(s)){
 const next=structuredClone(s),i=graph(next,defs);
 const newest=next.civic.newBarn&&next.civic.barns.find(b=>same(b,next.civic.newBarn));
 const newRoot=newest&&component(i,newest.anchor,newest.anchor.segmentId);
 for(const root of new Set(next.civic.barns.map(b=>component(i,b.anchor,b.anchor.segmentId))))scoreBarnFarm(next,i,root,root===newRoot?3:1);
 delete next.civic.newBarn;
 return next;
}
export function barnFinalBonus(s,id,defs=tileDefinitions(s)){
 const i=graph(s,defs);let n=0;
 for(const b of s.civic.barns.filter(b=>b.playerId===id)){
  const feature=i.features.get(component(i,b.anchor,b.anchor.segmentId));
  n+=4*[...feature.cities].filter(root=>i.features.get(root)?.openEdges===0).length+classicCastleFarmBonus(s,i,feature);
 }
 return n;
}
// Any relocation is a meeple placement: never the occupied dragon tile,
// and 2025 rulebook p3 forbids moving a figure onto any dragon hoard.
const safeDestination=(s,where)=>!same(s.fantasy?.dragon,where)&&(classic(s)||!s.fantasy?.hoards?.some(h=>same(h,where)));
export function wagonDestinations(s,origin,defs=tileDefinitions(s),castleFief=null){
 const i=graph(s,defs),out=[];
 for(const cell of Object.values(s.board).filter(c=>(castleFief?castleFief.some(q=>same(q,c)):Math.abs(c.x-origin.x)<=1&&Math.abs(c.y-origin.y)<=1)&&safeDestination(s,c))){
  const t=defs.get(cell.tileId);if(!t||t.townHall)continue;
  for(const [role,parts] of [["city",t.cities],["road",t.roads]])for(const p of parts.filter(p=>p.placeable!==false)){
   const root=component(i,cell,p.id),feature=i.features.get(root);
   if(feature.openEdges>0&&!componentOccupants(s,i,root).length)out.push({...pos(cell),type:role,segmentId:p.id});
  }
  if((t.monastery||t.shrine)&&!monasteryComplete(s,cell,defs)&&!followersAt(cell).some(m=>m.type==="monastery"))out.push({...pos(cell),type:"monastery",segmentId:"monastery"});
 }
 return out;
}
// Exact endpoint links must be transcribed per tile. Edge matching alone does
// not say which road ends at which junction/city. Do not guess missing links.
export function messengerDestinations(s,completedRoadSegments,defs=tileDefinitions(s)){
 const i=graph(s,defs),roots=new Set();
 for(const seg of completedRoadSegments){
  const c=at(s,seg),road=defs.get(c?.tileId)?.roads.find(r=>r.id===seg.segmentId);
  if(!road)fail("CIVIC_ENDPOINT_METADATA_REQUIRED");
  if(!Array.isArray(road.ends))fail("CIVIC_ENDPOINT_METADATA_REQUIRED");
  // Remaining lake stubs end at the same landscape feature. Paired
  // stubs continue through the ferry, so are not junction endpoints.
  const tile=defs.get(c.tileId);
  const ends=tile.ferryLake&&c.ferryPair&&!c.ferryPair.includes(road.id)?
    tile.roads.filter(r=>r.id!==road.id&&!c.ferryPair.includes(r.id)).map(r=>({type:"road",segmentId:r.id})):road.ends;
  for(const end of ends){
   const root=component(i,c,end.segmentId),f=i.features.get(root);
   if(f&&f.type===end.type&&f.openEdges>0)roots.add(root);
  }
 }
 return [...roots].flatMap(root=>{const f=i.features.get(root);return f.segments.filter(seg=>safeDestination(s,seg)).map(seg=>({...seg,type:f.type}));});
}
export function modernEnclosureDecisions(s,defs=tileDefinitions(s)){
 if(classic(s))return [];
 const index=graph(s,defs),out=[];
 for(const cell of Object.values(s.board).filter(c=>whole(s,c)))for(const m of followersAt(cell)){
  const p=player(s,m.playerId);if(m.piece==="mayor"){
   const root=component(index,cell,m.segmentId);
   out.push({kind:"mayor",actorId:m.playerId,source:target(cell,m),options:p.meeplesLeft>0?componentOccupants(s,index,root).filter(x=>x.m.playerId!==m.playerId&&!x.m.piece&&x.m.type==="city").map(x=>target(x.cell,x.m)):[]});
  }else if(m.piece==="scarecrow"&&!m.lying)out.push({kind:"scarecrow",actorId:m.playerId,source:target(cell,m),options:[...(p.meeplesLeft>0?["replace"]:[]),"lie","return"]});
 }
 const distance=id=>(s.players.findIndex(p=>p.id===id)-s.currentPlayerIndex+s.players.length)%s.players.length;
 return out.sort((a,b)=>distance(a.actorId)-distance(b.actorId)||a.source.y-b.source.y||a.source.x-b.source.x);
}
export function activateModernCivic(s,actorId,choice,defs=tileDefinitions(s),source){
 const decisions=modernEnclosureDecisions(s,defs);
 const decision=source?decisions.find(d=>d.actorId===decisions[0]?.actorId&&same(d.source,source)&&owns(d.source,source)):decisions[0];
 if(!decision||decision.actorId!==actorId)fail("INVALID_CIVIC_ACTIVATION");
 const next=structuredClone(s),cell=at(next,decision.source),m=followersAt(cell).find(x=>owns(x,decision.source)),p=player(next,actorId);
 if(decision.kind==="mayor"){
  if(choice!==null&&!decision.options.some(o=>same(o,choice)&&owns(o,choice)))fail("INVALID_MAYOR_REPLACEMENT");
  if(choice){
   const dest=at(next,choice),opponent=followersAt(dest).find(x=>owns(x,choice));removePiece(next,dest,opponent);
   p.meeplesLeft--;addFollower(dest,{playerId:actorId,type:"city",segmentId:choice.segmentId,uid:uid(next)},{allowOccupied:true});
  }
  removePiece(next,cell,m);
  next.lastEvents.push({type:"mayor_activated",playerId:actorId,source:decision.source,choice});
 }else{
  if(!decision.options.includes(choice))fail("INVALID_SCARECROW_CHOICE");
  if(choice==="lie")m.lying=true;
  else{
   removePiece(next,cell,m);
   if(choice==="replace"){p.meeplesLeft--;addFollower(cell,{playerId:actorId,type:"field",segmentId:m.segmentId,uid:uid(next)},{allowOccupied:true});}
  }
  next.lastEvents.push({type:"scarecrow_activated",playerId:actorId,source:decision.source,choice});
 }
 return next;
}
// A completed wagon/messenger has been removed from the board but not yet
// returned to its supply. Its exact destination set is derived by the engine.
export function beginCivicTransfer(s,piece,options){
 const next=structuredClone(s);if(next.civic.pending)fail("CIVIC_DECISION_REQUIRED");
 next.civic.pending={kind:"transfer",actorId:piece.playerId,piece:structuredClone(piece),options:structuredClone(options)};return next;
}
export function finishCivicTransfer(s,id,choice){
 const pending=s.civic.pending;if(pending?.kind!=="transfer"||pending.actorId!==id||
  (choice!==null&&!pending.options.some(o=>same(o,choice)&&o.type===choice.type&&o.segmentId===choice.segmentId)))fail("INVALID_CIVIC_TRANSFER");
 const next=structuredClone(s),m=next.civic.pending.piece;
 if(choice){addFollower(at(next,choice),{playerId:id,type:choice.type,segmentId:choice.segmentId,piece:m.piece,uid:m.uid??uid(next)},{allowOccupied:!classic(next)});}
 else player(next,id)[supplyKey(m.piece)]++;
 next.civic.pending=null;return next;
}

// Resolve each scored movable follower in clockwise order. Recompute options
// after earlier transfers to avoid stale unoccupied destinations.
export function advanceCivicTransfers(s){
 if(!s.civic||s.civic.pending)return s;
 const next=structuredClone(s),distance=id=>(next.players.findIndex(p=>p.id===id)-next.currentPlayerIndex+next.players.length)%next.players.length;
 next.civic.transfers.sort((a,b)=>distance(a.piece.playerId)-distance(b.piece.playerId));
 while(next.civic.transfers.length){
  const {piece,origin,segments,castleFief}=next.civic.transfers.shift();
  const options=piece.piece==="wagon"?wagonDestinations(next,origin,tileDefinitions(next),castleFief):messengerDestinations(next,segments);
  if(options.length)return beginCivicTransfer(next,piece,options);
  player(next,piece.playerId)[supplyKey(piece.piece)]++;
 }
 return next;
}

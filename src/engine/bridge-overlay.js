import {DOUBLE_LAKE_A,DOUBLE_LAKE_B,lakeFootprint} from "../../data/tiles-dragon-river.js";
import {footprintCells,canPlaceFootprint} from "./multi-tile-placement.js";
// Bridge-only stage: pure abstract aliases and atomic pre-placement transform.
// No user-facing #8 profile is admitted until the other buildings are integrated.
import {coordKey,getNeighbor,getRotatedEdges,oppositeDir,rotateDir} from './geometry.js';
const dirs=['N','E','S','W'],fail=()=>{throw new RangeError('INVALID_BUILDING_ACTION');};
const at=(s,p)=>s.board[coordKey(p.x,p.y)],actor=s=>s.players[s.currentPlayerIndex].id,player=(s,id)=>s.players.find(p=>p.id===id);
const classic=s=>s.ruleset.edition==='classic-2.1';
const canBuild=(s,kind,id=actor(s))=>!!s.buildings&&(classic(s)?(player(s,id)?.[kind+'sLeft']??0)>0:id===actor(s)&&s.buildings.lastBuildTurn!==s.turnNumber&&(s.buildings[kind+'sLeft']??0)>0);
const endDirs=axis=>axis==='NS'?['N','S']:axis==='EW'?['E','W']:null;
// Overlay road is separate from original fields and roads. Local (unrotated)
// axis is part of an alias; physical inventory remains the underlying card.
export function bridgeVariant(tile,axis){
 const ends=endDirs(axis);if(!tile||!ends||tile.bridgeAxis||tile.aliasOf||tile.deckGroup==='setup'||tile.personal||ends.some(d=>tile.edges[d]!=='F'))fail();
 const edges={...tile.edges,...Object.fromEntries(ends.map(d=>[d,'R']))};
 return {...tile,id:tile.id+'~bridge-'+axis,aliasOf:tile.aliasOf??tile.id,count:0,isStart:false,deckGroup:'overlay',bridgeAxis:axis,edges,
   roads:[...tile.roads,{id:'bridge',edges:ends,ends:[],bridge:true}]};
}
export function bridgeVariantsFor(tiles){return tiles.flatMap(t=>['NS','EW'].filter(a=>!t.bridgeAxis&&!t.aliasOf&&t.deckGroup!=='setup'&&!t.personal&&endDirs(a).every(d=>t.edges[d]==='F')).map(a=>bridgeVariant(t,a)));}
const adjacent=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
export function bridgePlacementOptions(s,placement,defs,tileId=s.currentTileId){
 if(!canBuild(s,'bridge')||!placement||!Number.isSafeInteger(placement.x)||!Number.isSafeInteger(placement.y)||!Number.isInteger(placement.rotation)||placement.rotation<0||placement.rotation>3||at(s,placement))return [];
 const initial=defs.get(tileId);if(!initial||initial.deckGroup==='setup'||initial.personal)return [];
 const board={...s.board,[coordKey(placement.x,placement.y)]:{...placement,tileId:initial.id}};
 const nearby=dirs.map(d=>getNeighbor(placement.x,placement.y,d)).map(p=>at(s,p)).filter(Boolean);
 if(!nearby.length)return [];
 const placed=board[coordKey(placement.x,placement.y)],candidates=classic(s)?[placed,...nearby]:[placed];
 const result=[];
 for(const cell of candidates){if(classic(s)&&s.circus?.acrobats.some(a=>a.x===cell.x&&a.y===cell.y))continue;const original=defs.get(cell.tileId);if(!original||original.bridgeAxis||original.aliasOf||original.deckGroup==='setup'||original.personal)continue;
  for(const axis of ['NS','EW']){
   if(!endDirs(axis).every(d=>original.edges[d]==='F'))continue;
   const overlay=bridgeVariant(original,axis),world=endDirs(axis).map(d=>rotateDir(d,cell.rotation));
   // In modern edition a bridge is mandatory precisely when joining an open
   // road at an otherwise field edge, and bridges cannot meet end to end.
   let continued=false,bridgeTouch=false,valid=true;
   for(const d of world){const n=getNeighbor(cell.x,cell.y,d),nb=board[coordKey(n.x,n.y)];if(!nb)continue;const nd=defs.get(nb.tileId),edges=getRotatedEdges(nd,nb.rotation);if(edges[oppositeDir(d)]==='R')continued=true;
    if(nd.bridgeAxis&&endDirs(nd.bridgeAxis).map(e=>rotateDir(e,nb.rotation)).includes(oppositeDir(d)))bridgeTouch=true;
   }
   if(!classic(s)&&(!continued||bridgeTouch))continue;
   const affected=[board[coordKey(placement.x,placement.y)],cell];
   for(const c of affected){const dfn=c.x===cell.x&&c.y===cell.y?overlay:defs.get(c.tileId),edges=getRotatedEdges(dfn,c.rotation);
    for(const dir of dirs){const n=getNeighbor(c.x,c.y,dir),nb=board[coordKey(n.x,n.y)];if(!nb)continue;const d2=nb.x===cell.x&&nb.y===cell.y?overlay:defs.get(nb.tileId),e2=getRotatedEdges(d2,nb.rotation);if(edges[dir]!==e2[oppositeDir(dir)]&&edges[dir]!=='*'&&e2[oppositeDir(dir)]!=='*')valid=false;}
   }
   if(valid)result.push({x:cell.x,y:cell.y,axis,variantId:overlay.id});
  }
 }
 return result;
}
export function bridgeRoadPoints(feature,board,defs,complete,modern,inn=false){
 const regular=new Set(),bridges=new Set();
 for(const p of feature.segments){const cell=board[coordKey(p.x,p.y)],t=defs.get(cell.tileId),part=t.roads.find(r=>r.id===p.segmentId),k=coordKey(p.x,p.y);if(part?.bridge)bridges.add(k);else regular.add(k);}
 return modern?regular.size*(complete&&inn?2:1)+bridges.size*(complete?3:1):new Set([...regular,...bridges]).size;
}

// Bridge-only sandbox or bounded full #8 offline experiment: River, Abbot,
// Inns and Traders only. No live profile or training admission.
export const bridgeActionsEnabled=s=>s.version===2&&(s.buildings?.experimentalBridgeOnly===true||s.buildings?.experimentalBuildings===true)&&(classic(s)?['standard','river-i','river-ii','river-i-ii','count-city']:['standard','river-i']).includes(s.ruleset.start)&&s.ruleset.expansions.every(x=>['river','abbot','inns-cathedrals','traders-builders','castles-bridges','bridges-castles-bazaars','princess-dragon','dragon-fairy','tower','towers-thieves','abbey-mayor','messengers-mayors','count-king-robber','jousts-crests','sieges-defenders','hills-sheep','sheep-shepherds','under-big-top','circus-artists','flying-machines'].includes(x));
// Only the hoard half of the double lake has two opposite field edges
// (local E/W). It is part of the one atomic physical card, not an already
// present neighboring tile. The temporary staged alias cannot be redirected.
export function doubleLakeBridgeFootprint(s,move,defs){
 if(typeof move.flip!=="boolean")return null;
 const footprint=lakeFootprint(move.flip),cells=footprintCells(footprint,move),[a,b]=cells,staged=s.buildings?.pendingDoubleBridge;
 if(!move.bridge&&!staged)return footprint;
 const choice=staged??move.bridge;
 if(!choice||choice.x!==b.x||choice.y!==b.y||choice.axis!=="EW")return null;
 const variantId=DOUBLE_LAKE_B+"~bridge-EW";
 if(staged){
  if(move.bridge||staged.placement.x!==move.x||staged.placement.y!==move.y||staged.placement.rotation!==move.rotation||staged.placement.flip!==move.flip||staged.variantId!==variantId)return null;
 }else{
  if(!bridgeActionsEnabled(s)||!canBuild(s,"bridge")||Object.keys(choice).some(k=>!["x","y","axis"].includes(k))||s.board[coordKey(a.x,a.y)])return null;
  const withA={...s,board:{...s.board,[coordKey(a.x,a.y)]:a}};
  if(!bridgePlacementOptions(withA,b,defs,DOUBLE_LAKE_B).some(o=>o.x===b.x&&o.y===b.y&&o.axis==="EW"))return null;
 }
 const overlaid=footprint.map((p,i)=>i===1?{...p,tileId:variantId}:p);
 return canPlaceFootprint(s.board,defs,overlaid,move)?overlaid:null;
}
export function prepareBridgeMove(s,move,defs){
 if(!bridgeActionsEnabled(s)||!move||!Object.hasOwn(move,'bridge')||move.tileId!==undefined&&move.tileId!==s.currentTileId)fail();
 const b=move.bridge;if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['x','y','axis'].includes(k)))fail();
 if(s.currentTileId===DOUBLE_LAKE_A&&s.river?.double){
  if(!doubleLakeBridgeFootprint(s,move,defs))fail();
  const next=structuredClone(s),id=actor(next),record={x:b.x,y:b.y,axis:b.axis,baseTileId:DOUBLE_LAKE_B,variantId:DOUBLE_LAKE_B+"~bridge-EW",playerId:id,turnNumber:s.turnNumber};
  next.buildings.bridgesLeft--;next.buildings.lastBuildTurn=s.turnNumber;next.buildings.bridges.push(record);
  next.buildings.pendingDoubleBridge={...record,placement:{x:move.x,y:move.y,rotation:move.rotation,flip:move.flip}};
  const {bridge,...clean}=move;return {state:next,move:clean,record};
 }
 const pick=bridgePlacementOptions(s,move,defs).find(o=>o.x===b.x&&o.y===b.y&&o.axis===b.axis);
 if(!pick||!defs.has(pick.variantId))fail();
 const next=structuredClone(s),id=actor(next),onNew=b.x===move.x&&b.y===move.y;
 const originalId=onNew?s.currentTileId:at(s,b).tileId;
 if(classic(next))player(next,id).bridgesLeft--;else{next.buildings.bridgesLeft--;next.buildings.lastBuildTurn=s.turnNumber;}
 const record={x:b.x,y:b.y,axis:b.axis,baseTileId:originalId,variantId:pick.variantId,playerId:id,turnNumber:s.turnNumber};
 next.buildings.bridges.push(record);
 const {bridge,...clean}=move;
 if(onNew){next.currentTileId=pick.variantId;if(clean.tileId!==undefined)clean.tileId=pick.variantId;}
 else at(next,b).tileId=pick.variantId;
 return {state:next,move:clean,record};
}

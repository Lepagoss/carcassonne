import {DOUBLE_LAKE_A,lakeFootprint} from "../../data/tiles-dragon-river.js";
import {footprintCells} from "./multi-tile-placement.js";
import {putDoubleLake} from "./double-river.js";
// Atomic modern #8 Step 1 and Step 2 contract, limited to verified sandbox
// modules. Never exposes hidden deck; client selects from these visible options.
import {coordKey} from './geometry.js';
import {tileDefinitions} from './tile-registry.js';
import {validatePlacement} from './placements.js';
import {castleOptions,modernBarnOptions} from './buildings-rules.js';
const fail=()=>{throw new RangeError('INVALID_BUILDING_ACTION');};
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y;
const samePiece=(a,b)=>same(a,b)&&a.segmentId===b.segmentId&&(a.uid??null)===(b.uid??null);
const ref=(p,keys)=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>keys.includes(k));
export const modernBuildingsEnabled=s=>s.version===2&&s.buildings?.experimentalBuildings===true&&s.ruleset.edition==='modern-2025'&&['standard','river-i'].includes(s.ruleset.start)&&s.ruleset.expansions.every(x=>['river','castles-bridges','abbot','inns-cathedrals','traders-builders','dragon-fairy','towers-thieves','messengers-mayors','jousts-crests','sieges-defenders','hills-sheep','sheep-shepherds','under-big-top','circus-artists','flying-machines','messages-mini'].includes(x));
// Bridge alternatives already appear on getValidPlacements. This entry point
// returns the other Step 1 choices, and pre-existing maidens for Step 3.
export function getOfficialBuildingOptions(state,move){
 if(!modernBuildingsEnabled(state)||!move||state.phase!=='playing'||state.joust?.prizeActive)return {castles:[],barns:[],redeemMaidens:[]};
 validatePlacement(state,move);
 const playerId=state.players[state.currentPlayerIndex].id,redeemMaidens=state.buildings.castles.filter(c=>c.figure?.playerId===playerId&&c.createdTurn!==state.turnNumber).map(c=>c.id);
 if(move.bridge)return {castles:[],barns:[],redeemMaidens};
 const double=state.currentTileId===DOUBLE_LAKE_A,parts=double?footprintCells(lakeFootprint(move.flip),move):[move];
 const draft={...state,board:double?putDoubleLake(state,move):{...state.board,[coordKey(move.x,move.y)]:{x:move.x,y:move.y,rotation:move.rotation,tileId:state.currentTileId,meeple:null}}};
 const castles=[],barns=[];
 for(const p of parts){
  for(const c of castleOptions(draft,p))if(!castles.some(a=>a.cells.every(q=>c.cells.some(r=>same(q,r)&&q.segmentId===r.segmentId))))castles.push({...c,builtFrom:{x:p.x,y:p.y}});
  for(const b of modernBarnOptions(draft,p))if(!barns.some(a=>same(a,b)))barns.push({...b,builtFrom:{x:p.x,y:p.y}});
 }
 return structuredClone({castles,barns,redeemMaidens});
}
export function validateModernBuildingChoice(state,move){
 if(!move||(!Object.hasOwn(move,'building')&&!Object.hasOwn(move,'maiden')))return null;
 const {building,maiden}=move;
 if(!modernBuildingsEnabled(state))fail();
 if(building==null&&maiden==null)return null;
 const options=getOfficialBuildingOptions(state,move);let selected=null,blockedSegment=null;
 if(building!=null){
  if(!ref(building,['kind','target','vertex','farmer'])||move.bridge)fail();
  if(building.kind==='castle'){
   if(!ref(building.target,['x','y','segmentId'])||building.vertex!==undefined||building.farmer!==undefined)fail();
   selected=options.castles.find(c=>c.cells.some(p=>same(p,building.target)&&p.segmentId===building.target.segmentId));
   if(!selected)fail();
   blockedSegment=selected.cells.find(p=>same(p,move))?.segmentId??null;
   if(move.meeple?.type==='city'&&move.meeple.segmentId===blockedSegment)fail();
  }else if(building.kind==='barn'){
   if(!ref(building.vertex,['x','y'])||!ref(building.farmer,['x','y','segmentId','uid'])||building.target!==undefined)fail();
   selected=options.barns.find(b=>same(b,building.vertex)&&b.farmers.some(f=>samePiece(f,building.farmer)));if(!selected)fail();
  }else fail();
 }
 if(maiden!=null){
  if(move.meeple||move.special||move.recallAbbot||move.portalMeeple||move.towerAction||move.siegeDefense)fail();
  if(maiden==='place'){if(building?.kind!=='castle'||selected?.figure||state.players[state.currentPlayerIndex].meeplesLeft<=0)fail();}
  else if(!ref(maiden,['redeemCastleId'])||typeof maiden.redeemCastleId!=='string'||!options.redeemMaidens.includes(maiden.redeemCastleId))fail();
 }
 return {building,maiden,blockedSegment,buildingPlaced:selected?.builtFrom};
}

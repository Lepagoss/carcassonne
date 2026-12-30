import {MODERN_CIRCUS} from "../../data/tiles-circus.js";
import {MODERN_SHEEP} from "../../data/tiles-sheep.js";
import {MODERN_BUILDINGS} from "../../data/tiles-buildings.js";
import {bridgeActionsEnabled,doubleLakeBridgeFootprint} from "./bridge-overlay.js";
import {MODERN_SIEGE_TILES} from "../../data/tiles-siege.js";
import {MODERN_JOUSTS_LAND} from "../../data/tiles-jousts.js";
// Two-tip river rules from the 2025 Dragon & Fairy pp. 1–2, base river rules.
import {MODERN_RIVER} from "../../data/tiles-river.js";
import {MODERN_INNS} from "../../data/tiles-inns.js";
import {MODERN_CIVIC} from "../../data/tiles-civic.js";
import {MODERN_TOWERS_THIEVES} from "../../data/tiles-tower.js";
import {MODERN_TRADERS} from "../../data/tiles-traders.js";
import {DOUBLE_LAKE_A,DOUBLE_LAKE_FLIP,sourceFootprint,lakeFootprint} from "../../data/tiles-dragon-river.js";
import {getNeighbor,getRotatedEdges,oppositeDir,coordKey} from "./geometry.js";
import {tileDefinition,tileDefinitions} from "./tile-registry.js";
import {shuffle,seededRandom} from "./deck.js";
import {canPlaceFootprint,footprintCells,putFootprint} from "./multi-tile-placement.js";
const dirs=["N","E","S","W"];
export function createDoubleRiver(state,{seed,inns,traders,tower,civic,jousts,siege,buildings,sheep,circus}){
 const random=seed===undefined?Math.random:seededRandom("double-river:"+seed);
 // The ordinary lake is shuffled into the other cards, not fixed at the end.
 const middle=MODERN_RIVER.slice(1).map(t=>t.id);
 if(inns)middle.push(...MODERN_INNS.filter(t=>t.expansion==="river").map(t=>t.id));
 if(traders)middle.push(...MODERN_TRADERS.filter(t=>t.expansion==="river").map(t=>t.id));
 if(tower)middle.push(...MODERN_TOWERS_THIEVES.filter(t=>t.expansion==="river").map(t=>t.id));
 if(jousts)middle.push(...MODERN_JOUSTS_LAND.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(civic)middle.push(...MODERN_CIVIC.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(siege)middle.push(...MODERN_SIEGE_TILES.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(buildings)middle.push(...MODERN_BUILDINGS.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(circus)middle.push(...MODERN_CIRCUS.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(sheep)middle.push(...MODERN_SHEEP.filter(t=>t.deckGroup==="river").map(t=>t.id));
 // Replace the source attached to the north fortress port with the double
 // physical source. The other source exit is a separate outward river tip.
 const tips=siege?[{x:3,y:2,direction:"S",axis:"S",lastBend:null},{x:4,y:-1,direction:"N",axis:"N",lastBend:null}]:[{x:0,y:0,direction:"S",axis:"S",lastBend:null},{x:1,y:0,direction:"N",axis:"N",lastBend:null}];
 return {board:putFootprint(siege?state.board:{},tileDefinitions(state),sourceFootprint,siege?{x:3,y:-1,rotation:0}:{x:0,y:0,rotation:0},{setup:!siege,cardKey:"double-source"}),
  river:{double:true,tips,tip:tips[0],lastBend:null,...(siege?{siegeFirst:true}:{}),deck:[DOUBLE_LAKE_A,...shuffle(middle,random)]}};
}
function bendAllowed(tip,direction){
 if(direction===oppositeDir(tip.axis))return false;
 const delta=(dirs.indexOf(direction)-dirs.indexOf(tip.direction)+4)%4;
 if(delta===2)return false;
 const bend=delta===0?null:delta===1?"right":"left";
 return bend&&bend===tip.lastBend?false:bend;
}
function matchingTip(state,move){
 return state.river.tips.find(t=>{const p=getNeighbor(t.x,t.y,t.direction);return p.x===move.x&&p.y===move.y;});
}
function updated(tips,old,next){
 const result=tips.flatMap(t=>t===old?(next?[next]:[]):[t]);
 return {tips:result,tip:result[0]??null,lastBend:result[0]?.lastBend??null};
}
export function doubleRiverStep(state,tileId,move){
 const tip=matchingTip(state,move);if(!tip)return null;
 const {x,y,rotation}=move,entry=oppositeDir(tip.direction);
 if(tileId===DOUBLE_LAKE_A){
   if((state.river.tips.length!==1&&!state.river.normalLakeDiscarded)||typeof move.flip!=="boolean")return null;
   const definitions=tileDefinitions(state),footprint=doubleLakeBridgeFootprint(state,move,definitions);
   if(!footprint||!canPlaceFootprint(state.board,definitions,footprint,move))return null;
   const part=tileDefinition(state,move.flip?DOUBLE_LAKE_FLIP:DOUBLE_LAKE_A);
   const edges=getRotatedEdges(part,rotation);
   if(edges[entry]!=="W")return null;
   const exit=dirs.find(d=>d!==entry&&edges[d]==="W");
   if(!exit||bendAllowed(tip,exit)===false)return null;
   const cells=footprintCells(footprint,move),lake=cells[1],target=getNeighbor(x,y,exit);
   if(lake.x!==target.x||lake.y!==target.y)return null;
   return updated(state.river.tips,tip,null);
 }
 if(move.flip!==undefined)return null;
 const tile=tileDefinition(state,tileId);
 if(!tile||tile.expansion!=="river")return null;
 const edges=getRotatedEdges(tile,rotation);
 if(edges[entry]!=="W")return null;
 const exits=dirs.filter(d=>d!==entry&&edges[d]==="W");
 if((tile.aliasOf??tile.id)==="MR12")return exits.length===0?updated(state.river.tips,tip,null):null;
 if(exits.length!==1)return null;
 const direction=exits[0],bend=bendAllowed(tip,direction);
 if(state.river.siegeFirst&&!state.joust?.requiredBend&&tip.x===3&&tip.y===2&&bend&&direction!=="E")return null;
 if(bend===false)return null;
 const target=getNeighbor(x,y,direction);
 if(state.board[coordKey(target.x,target.y)])return null;
 // Do not allow the branches to meet and leave neither legal end.
 for(const other of state.river.tips)if(other!==tip){
   const o=getNeighbor(other.x,other.y,other.direction);
   if(o.x===target.x&&o.y===target.y)return null;
   if(o.x===x&&o.y===y)return null;
 }
 return updated(state.river.tips,tip,{x,y,direction,axis:tip.axis,lastBend:bend});
}
export function getDoubleLakePlacements(state){
 if(!state.river?.double||(state.river.tips.length!==1&&!state.river.normalLakeDiscarded))return [];
 const choices=[];
 for(const t of state.river.tips)for(const flip of [false,true])for(const rotation of [0,1,2,3]){
  const p=getNeighbor(t.x,t.y,t.direction),m={...p,rotation,flip};
  if(doubleRiverStep(state,DOUBLE_LAKE_A,m))choices.push(m);
  if(bridgeActionsEnabled(state)&&!state.buildings.pendingDoubleBridge){
   const b=footprintCells(lakeFootprint(flip),m)[1],option={...m,bridge:{x:b.x,y:b.y,axis:"EW"}};
   if(doubleRiverStep(state,DOUBLE_LAKE_A,option))choices.push(option);
  }
 }
 return choices;
}
export function putDoubleLake(state,move){
 const defs=tileDefinitions(state),footprint=doubleLakeBridgeFootprint(state,move,defs);if(!footprint)throw new RangeError("Invalid double lake bridge");
 return putFootprint(state.board,defs,footprint,move,{cardKey:"double-lake"});
}

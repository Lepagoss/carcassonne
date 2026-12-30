import {MODERN_BUILDINGS} from "../../data/tiles-buildings.js";
import {MODERN_SIEGE_TILES} from "../../data/tiles-siege.js";
import {MODERN_JOUSTS_LAND} from "../../data/tiles-jousts.js";
import {classicRiverIIStep} from "./classic-river-ii.js";
import {tileDefinitions} from "./tile-registry.js";
import { doubleRiverStep } from "./double-river.js";
import {MODERN_CIVIC} from "../../data/tiles-civic.js";
import {MODERN_TOWERS_THIEVES} from "../../data/tiles-tower.js";
import { MODERN_TRADERS } from "../../data/tiles-traders.js";
import { MODERN_INNS } from "../../data/tiles-inns.js";
import { CLASSIC_RIVER, MODERN_RIVER } from "../../data/tiles-river.js";
import { getNeighbor, getRotatedEdges, oppositeDir } from "./geometry.js";
import { tileDefinition } from "./tile-registry.js";
import { shuffle, seededRandom } from "./deck.js";
const dirs=["N","E","S","W"];
export function createRiver(edition,{seed,inns=false,traders=false,tower=false,civic=false,jousts=false,siege=false,buildings=false}={}){
 const tiles=edition==="classic-2.1"?CLASSIC_RIVER:MODERN_RIVER;
 const random=seed===undefined?Math.random:seededRandom("river:"+seed);
 const middle=tiles.slice(1,-1).map(t=>t.id);
 if(edition==="modern-2025"&&inns)middle.push(...MODERN_INNS.filter(t=>t.expansion==="river").map(t=>t.id));
 if(edition==="modern-2025"&&traders)middle.push(...MODERN_TRADERS.filter(t=>t.expansion==="river").map(t=>t.id));
 if(edition==="modern-2025"&&tower)middle.push(...MODERN_TOWERS_THIEVES.filter(t=>t.expansion==="river").map(t=>t.id));
 if(edition==="modern-2025"&&jousts)middle.push(...MODERN_JOUSTS_LAND.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(edition==="modern-2025"&&civic)middle.push(...MODERN_CIVIC.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(edition==="modern-2025"&&siege)middle.push(...MODERN_SIEGE_TILES.filter(t=>t.deckGroup==="river").map(t=>t.id));
 if(edition==="modern-2025"&&buildings)middle.push(...MODERN_BUILDINGS.filter(t=>t.deckGroup==="river").map(t=>t.id));
 return {tip:{x:0,y:0,direction:"S"},lastBend:null,deck:[tiles.at(-1).id,...shuffle(middle,random)]};
}
export function riverStep(state,tileId,move){
 if(state.river?.classicII)return classicRiverIIStep(state,tileId,move,tileDefinitions(state));
 const {x,y,rotation}=move;
 const required=state.joust?.requiredBend;if(required&&(required.x!==x||required.y!==y||required.rotation!==rotation))return null;
 if(state.river?.double)return doubleRiverStep(state,tileId,move);
 const river=state.river;
 if(!river?.tip)return null;
 const {tip,lastBend}=river;
 const modern=state.ruleset.edition==="modern-2025";
 const target=getNeighbor(tip.x,tip.y,tip.direction);
 if(target.x!==x||target.y!==y)return null;
 const tile=tileDefinition(state,tileId);
 if(!tile||tile.expansion!=="river")return null;
 const edges=getRotatedEdges(tile,rotation),entry=oppositeDir(tip.direction);
 if(edges[entry]!=="W")return null;
 const exits=dirs.filter(dir=>dir!==entry&&edges[dir]==="W");
 const physicalId=tile.aliasOf??tile.id;
 if(physicalId==="CR12"||physicalId==="MR12")return exits.length===0?{tip:null,lastBend}:null;
 if(exits.length!==1)return null;
 const direction=exits[0];
 const delta=(dirs.indexOf(direction)-dirs.indexOf(tip.direction)+4)%4;
 if(delta===2)return null;
 const bend=delta===0?null:delta===1?"right":"left";
 // 3.1 p.9 forbids adjacent same-direction bends and any bend back against source flow.
 if(river.siegeFirst&&bend&&direction!=="E")return null;
 if(bend && (bend===lastBend || (modern && direction==="N")))return null;
 const future=getNeighbor(x,y,direction);
 if(state.board[future.x+","+future.y])return null;
 return {tip:{x,y,direction},lastBend:modern?bend:bend??lastBend,...(river.siegeFirst?{siegeFirst:false}:{})};
}

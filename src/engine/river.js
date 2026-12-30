import { CLASSIC_RIVER, MODERN_RIVER } from "../../data/tiles-river.js";
import { getNeighbor, getRotatedEdges, oppositeDir } from "./geometry.js";
import { tileDefinition } from "./tile-registry.js";
import { shuffle, seededRandom } from "./deck.js";
const dirs=["N","E","S","W"];
export function createRiver(edition,{seed}={}){
 const tiles=edition==="classic-2.1"?CLASSIC_RIVER:MODERN_RIVER;
 const random=seed===undefined?Math.random:seededRandom("river:"+seed);
 return {tip:{x:0,y:0,direction:"S"},lastBend:null,deck:[tiles.at(-1).id,...shuffle(tiles.slice(1,-1).map(t=>t.id),random)]};
}
export function riverStep(state,tileId,{x,y,rotation}){
 const river=state.river;
 if(!river?.tip)return null;
 const {tip,lastBend}=river;
 const target=getNeighbor(tip.x,tip.y,tip.direction);
 if(target.x!==x||target.y!==y)return null;
 const tile=tileDefinition(state,tileId);
 if(!tile||tile.expansion!=="river")return null;
 const edges=getRotatedEdges(tile,rotation),entry=oppositeDir(tip.direction);
 if(edges[entry]!=="W")return null;
 const exits=dirs.filter(dir=>dir!==entry&&edges[dir]==="W");
 if(tileId==="CR12"||tileId==="MR12")return exits.length===0?{tip:null,lastBend}:null;
 if(exits.length!==1)return null;
 const direction=exits[0];
 const delta=(dirs.indexOf(direction)-dirs.indexOf(tip.direction)+4)%4;
 if(delta===2)return null;
 const bend=delta===0?null:delta===1?"right":"left";
 if(bend && bend===lastBend)return null;
 const future=getNeighbor(x,y,direction);
 if(state.board[future.x+","+future.y])return null;
 return {tip:{x,y,direction},lastBend:bend??lastBend};
}

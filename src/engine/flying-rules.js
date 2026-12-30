// Offline Mini #1 rule primitives. The future authoritative turn stage must
// lock the follower choice before rolling and must not expose future rolls.
import {coordKey} from "./geometry.js";
import {buildFeatures,segmentKey} from "./dsu.js";
import {tileDefinitions} from "./tile-registry.js";
const compass=["N","NE","E","SE","S","SW","W","NW"];
const offsets=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
export function rotatedFlightDirection(direction,rotation){
 const i=compass.indexOf(direction);
 if(i<0||!Number.isInteger(rotation)||rotation<0||rotation>3)throw new RangeError("Invalid flight orientation");
 return compass[(i+2*rotation)%8];
}
export function flightTarget(origin,direction,rotation,distance){
 if(!Number.isSafeInteger(origin?.x)||!Number.isSafeInteger(origin?.y)||!Number.isInteger(distance)||distance<1||distance>3)throw new RangeError("Invalid flight target");
 const [dx,dy]=offsets[compass.indexOf(rotatedFlightDirection(direction,rotation))];
 return {x:origin.x+dx*distance,y:origin.y+dy*distance};
}
// Two faces of each value. Caller supplies an authoritative replayable random source.
export function rollFlightDistance(random){
 if(typeof random!=="function")throw new TypeError("Authoritative random function required");
 const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw new RangeError("Invalid random sample");
 return Math.floor(r*3)+1;
}
export function flightLandingOptions(board,origin,distance,definitions=tileDefinitions(),blocked=[]){
 const from=board[coordKey(origin.x,origin.y)],def=from&&definitions.get(from.tileId);
 if(!def?.flightDirection)throw new RangeError("No flying machine on origin tile");
 const target=flightTarget(origin,def.flightDirection,from.rotation,distance);
 if(blocked.some(p=>p&&p.x===target.x&&p.y===target.y))return {target,spots:[]};
 const cell=board[coordKey(target.x,target.y)];
 if(!cell)return {target,spots:[]};
 const tile=definitions.get(cell.tileId);if(!tile)throw new RangeError("Unknown landing tile");
 const graph=buildFeatures(board,definitions),spots=[];
 for(const [type,parts] of [["city",tile.cities],["road",tile.roads]]){
  for(const part of parts){
   const f=graph.features.get(graph.bySegment.get(segmentKey(cell.x,cell.y,part.id)));
   if(part.placeable!==false&&f?.openEdges>0)spots.push({type,segmentId:part.id,...target});
  }
 }
 if(tile.monastery||tile.shrine){
  let count=0;for(let x=cell.x-1;x<=cell.x+1;x++)for(let y=cell.y-1;y<=cell.y+1;y++)if(board[coordKey(x,y)])count++;
  if(count<9)spots.push({type:"monastery",segmentId:"monastery",...target});
 }
 // Occupied incomplete features remain legal, unlike normal placement.
 // Fields, gardens and special sites are excluded. Mixed packs (shrine,
 // dragon, siege, castle, etc.) need independent interaction review.
 return {target,spots};
}

// Provisional extension of existing Dragon remote-placement gate.
export function blockedFlightLandings(state){return state.fantasy?[state.fantasy.dragon,...(state.ruleset.edition==="modern-2025"?state.fantasy.hoards:[])].filter(Boolean):[];}

import {coordKey,getNeighbor,rotateDir,oppositeDir} from "./geometry.js";

// Pair is expressed in persistent road segment IDs, never world orientation.
export function ferryPairs(definition){
 if(!definition?.ferryLake)return [];
 const roads=definition.roads.filter(r=>r.edges.length===1).map(r=>r.id);
 return roads.flatMap((a,i)=>roads.slice(i+1).map(b=>[a,b]));
}
export function normalizeFerryPair(definition,pair){
 if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1])throw new RangeError("Ferry must connect exactly two distinct road stubs");
 const legal=ferryPairs(definition).find(p=>p.includes(pair[0])&&p.includes(pair[1]));
 if(!legal)throw new RangeError("Unknown ferry road pair");
 return legal;
}
export function withFerry(board,x,y,pair,definitions){
 const key=coordKey(x,y),cell=board[key];
 if(!cell)throw new RangeError("No land tile at ferry position");
 return {...board,[key]:{...cell,ferryPair:normalizeFerryPair(definitions.get(cell.tileId),pair)}};
}
// For each outward road arm of the new tile, follow the path until the
// first already-connected ferry. This ignores previously scored ownership;
// topology can split and rejoin after moving a ferry.
export function nearestExtendedFerries(board,newCell,definitions){
 const key=coordKey(newCell.x,newCell.y),def=definitions.get(newCell.tileId);
 const found=new Map();
 if(!def)return [];
 for(const road of def.roads)for(const edge of road.edges){
  let cell=newCell,dir=rotateDir(edge,newCell.rotation),seen=new Set([key]);
  while(true){
   const next=getNeighbor(cell.x,cell.y,dir),nk=coordKey(next.x,next.y);
   if(seen.has(nk))break;
   seen.add(nk);cell=board[nk];if(!cell)break;
   const td=definitions.get(cell.tileId),entry=oppositeDir(dir);
   if(!td)break;
   const stub=td.roads.find(r=>r.edges.some(e=>rotateDir(e,cell.rotation)===entry));
   if(!stub)break;
   if(td.ferryLake){
    if(cell.ferryPair?.includes(stub.id))found.set(nk,{x:cell.x,y:cell.y,pair:[...cell.ferryPair]});
    break;
   }
   const exits=stub.edges.map(e=>rotateDir(e,cell.rotation)).filter(e=>e!==entry);
   // All currently verified ordinary road geometries are paths; reject an
   // unreviewed branching road rather than guess which ferry is nearest.
   if(exits.length!==1)break;
   dir=exits[0];
  }
 }
 return [...found.values()];
}

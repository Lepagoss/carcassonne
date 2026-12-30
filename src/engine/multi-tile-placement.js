// Reusable atomic footprint primitive for double River cards and multi-cell
// starting boards. Abstract cells are counted as land tiles for scoring.
// This utility does not enable any unverified multi-card setup by itself.
import {coordKey,getNeighbor,getRotatedEdges,oppositeDir} from "./geometry.js";
const dirs=["N","E","S","W"];
function rotateXY(x,y,rotation){
 for(let i=0;i<rotation;i++)[x,y]=[-y,x];
 return {x,y};
}
export function footprintCells(footprint,{x,y,rotation}){
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isInteger(rotation)||rotation<0||rotation>3||
   !Array.isArray(footprint)||!footprint.length)throw new RangeError("Invalid footprint placement");
 const cells=footprint.map(part=>{
   if(!Number.isSafeInteger(part.x)||!Number.isSafeInteger(part.y)||typeof part.tileId!=="string"||
     !Number.isInteger(part.rotation??0)||(part.rotation??0)<0||(part.rotation??0)>3)throw new RangeError("Invalid footprint cell");
   const p=rotateXY(part.x,part.y,rotation);
   return {x:x+p.x,y:y+p.y,rotation:(rotation+(part.rotation??0))%4,tileId:part.tileId,meeple:null};
 });
 if(new Set(cells.map(c=>coordKey(c.x,c.y))).size!==cells.length)throw new RangeError("Overlapping footprint cells");
 return cells;
}
export function canPlaceFootprint(board,definitions,footprint,placement,{setup=false}={}){
 const cells=footprintCells(footprint,placement);
 const parts=Object.fromEntries(cells.map(c=>[coordKey(c.x,c.y),c]));
 // A real physical card cannot be a set of disconnected cells.
 const visited=new Set(),queue=[cells[0]];
 for(let i=0;i<queue.length;i++){
   const part=queue[i],key=coordKey(part.x,part.y);if(visited.has(key))continue;visited.add(key);
   for(const dir of dirs){
    const p=getNeighbor(part.x,part.y,dir),neighbor=parts[coordKey(p.x,p.y)];
    if(neighbor&&!visited.has(coordKey(p.x,p.y)))queue.push(neighbor);
   }
 }
 if(visited.size!==cells.length)return false;
 let external=0;
 for(const cell of cells){
   const key=coordKey(cell.x,cell.y);
   if(board[key]||!definitions.has(cell.tileId))return false;
   const edges=getRotatedEdges(definitions.get(cell.tileId),cell.rotation);
   for(const dir of dirs){
     const n=getNeighbor(cell.x,cell.y,dir),nk=coordKey(n.x,n.y),other=parts[nk]??board[nk];
     if(!other)continue;
     if(!definitions.has(other.tileId))return false;
     const otherEdges=getRotatedEdges(definitions.get(other.tileId),other.rotation);
     if(edges[dir]!==otherEdges[oppositeDir(dir)])return false;
     if(board[nk])external++;
   }
 }
 return setup?Object.keys(board).length===0:external>0;
}
export function putFootprint(board,definitions,footprint,placement,{setup=false,cardKey}={}){
 if(typeof cardKey!=="string"||!cardKey||Object.values(board).some(c=>c.cardKey===cardKey))throw new RangeError("Invalid or duplicate card instance");
 if(!canPlaceFootprint(board,definitions,footprint,placement,{setup}))throw new RangeError("Illegal atomic footprint");
 return {...board,...Object.fromEntries(footprintCells(footprint,placement).map(c=>[coordKey(c.x,c.y),{...c,cardKey}]))};
}

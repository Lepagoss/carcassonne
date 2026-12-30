import assert from "node:assert/strict";
import {CLASSIC_FERRIES,MODERN_FERRIES} from "../data/tiles-ferries.js";
import {BASE_TILES} from "../data/tiles-base.js";
import {ferryPairs,withFerry,nearestExtendedFerries} from "../src/engine/ferry-rules.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
const defs=new Map([...BASE_TILES,...CLASSIC_FERRIES,...MODERN_FERRIES].map(d=>[d.id,d]));
const owner=(ix,x,y,id)=>ix.bySegment.get(segmentKey(x,y,id));
let count=0;
for(const d of [...CLASSIC_FERRIES,...MODERN_FERRIES]){
 assert.equal(d.count,1);assert.equal(d.roads.length,d.id.endsWith("H")?4:3);
 for(let rotation=0;rotation<4;rotation++){
  const board={"0,0":{tileId:d.id,x:0,y:0,rotation}};
  for(const p of ferryPairs(d)){
   const a=buildFeatures(withFerry(board,0,0,p,defs),defs);
   assert.equal(owner(a,0,0,p[0]),owner(a,0,0,p[1]));
   assert.equal(a.features.get(owner(a,0,0,p[0])).openEdges,2);
   for(const r of d.roads.filter(r=>!p.includes(r.id)))assert.notEqual(owner(a,0,0,r.id),owner(a,0,0,p[0]));
   const q=ferryPairs(d).find(q=>q.some(x=>!p.includes(x)));
   const b=buildFeatures(withFerry(board,0,0,q,defs),defs);
   assert.notEqual(owner(b,0,0,p[0]),owner(b,0,0,p[1]));
   count++;
  }
  assert.throws(()=>withFerry(board,0,0,["r1","r1"],defs));
 }
}
const board={"0,0":{tileId:"U",x:0,y:0,rotation:0},"0,-1":{tileId:"CFERH",x:0,y:-1,rotation:0,ferryPair:["r1","r3"]},"0,-2":{tileId:"CFERH",x:0,y:-2,rotation:0,ferryPair:["r1","r3"]},"0,1":{tileId:"CFERH",x:0,y:1,rotation:0,ferryPair:["r1","r3"]}};
assert.deepEqual(nearestExtendedFerries(board,board["0,0"],defs).map(o=>[o.x,o.y]),[[0,-1],[0,1]]);
const split=withFerry(board,0,-1,["r1","r2"],defs);
assert.deepEqual(nearestExtendedFerries(split,split["0,0"],defs).map(o=>[o.x,o.y]),[[0,1]]);
console.log({faces:16,rotatedPairs:count,nearestAndSplit:true});

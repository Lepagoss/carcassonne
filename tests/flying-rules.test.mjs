import assert from "node:assert/strict";
import {CLASSIC_FLYING,MODERN_FLYING} from "../data/tiles-flying.js";
import {BASE_TILES} from "../data/tiles-base.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
import {rotatedFlightDirection,flightTarget,rollFlightDistance,flightLandingOptions} from "../src/engine/flying-rules.js";
const defs=new Map([...BASE_TILES,...CLASSIC_FLYING,...MODERN_FLYING].map(t=>[t.id,t]));
for(const pack of [CLASSIC_FLYING,MODERN_FLYING]){
 assert.equal(pack.length,8);assert.equal(pack.reduce((s,t)=>s+t.count,0),8);
 assert.equal(pack.filter(t=>t.garden).length,1);assert.equal(pack.filter(t=>t.monastery).length,0);
 assert.deepEqual(pack.map(t=>t.flightDirection),["W","W","W","NW","NW","W","W","NW"]);
 for(const t of pack){
  assert.deepEqual(t.roads.flatMap(r=>r.edges).sort(),Object.keys(t.edges).filter(d=>t.edges[d]==="R").sort());
  assert.deepEqual(t.fields.flatMap(f=>f.ports).sort(),["E0","E1","N0","N1","S0","S1","W0","W1"]);
  for(let rotation=0;rotation<4;rotation++){
   const g=buildFeatures({"0,0":{x:0,y:0,tileId:t.id,rotation}},defs);
   assert.equal(new Set(t.fields.map(f=>g.bySegment.get(segmentKey(0,0,f.id)))).size,t.fields.length);
   for(const p of [...t.roads,...t.fields])assert.ok(g.features.has(g.bySegment.get(segmentKey(0,0,p.id))));
   for(let d=1;d<=3;d++){const p=flightTarget({x:0,y:0},t.flightDirection,rotation,d);assert.equal(Math.max(Math.abs(p.x),Math.abs(p.y)),d);}
  }
 }
}
assert.deepEqual([0,1,2,3].map(r=>rotatedFlightDirection("NW",r)),["NW","NE","SE","SW"]);
assert.deepEqual([0,1,2,3].map(r=>flightTarget({x:2,y:4},"W",r,2)),[{x:0,y:4},{x:2,y:2},{x:4,y:4},{x:2,y:6}]);
assert.deepEqual(Array.from({length:6},(_,i)=>rollFlightDistance(()=>(i+.5)/6)),[1,1,2,2,3,3]);
assert.throws(()=>rollFlightDistance(()=>1),RangeError);
assert.throws(()=>flightTarget({x:0,y:0},"W",0,4),RangeError);
const at=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const origin=at(0,0,"CFLYG");
const board={"0,0":origin,"-2,0":at(-2,0,"B",0,{type:"monastery",segmentId:"monastery",playerId:"opponent"})};
assert.deepEqual(flightLandingOptions(board,origin,1,defs),{target:{x:-1,y:0},spots:[]});
assert.deepEqual(flightLandingOptions(board,origin,2,defs).spots,[{type:"monastery",segmentId:"monastery",x:-2,y:0}]);
assert.deepEqual(flightLandingOptions(board,origin,3,defs).spots,[]);
board["-2,0"]=at(-2,0,"U",0,{type:"road",segmentId:"r1",playerId:"opponent"});
assert.deepEqual(flightLandingOptions(board,origin,2,defs).spots,[{type:"road",segmentId:"r1",x:-2,y:0}]);
// Two caps with road endings close the road; no landing on the complete road.
board["-2,-1"]=at(-2,-1,"A");board["-2,1"]=at(-2,1,"A",2);
assert.deepEqual(flightLandingOptions(board,origin,2,defs).spots,[]);
board["-2,0"]=at(-2,0,"MFLYH");assert.deepEqual(flightLandingOptions(board,origin,2,defs).spots,[]);
board["-2,0"]=at(-2,0,"B");
for(let x=-3;x<=-1;x++)for(let y=-1;y<=1;y++)if(x!==-2||y!==0)board[x+","+y]=at(x,y,"B");
assert.deepEqual(flightLandingOptions(board,origin,2,defs).spots,[]);
console.log("Flying Machines: 16 physical faces, 64 rotations, 192 directional targets; occupied incomplete landing, completed exclusion, empty target, garden exclusion, fair die mapping.");

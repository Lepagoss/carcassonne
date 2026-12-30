import assert from "node:assert/strict";
import {createOfficialBaseGame,getFeatureInfo,getValidMeepleSpots,getValidPlacements} from "../src/engine/index.js";
import {CLASSIC_INNS,MODERN_INNS} from "../data/tiles-inns.js";
import {scoreCompleted} from "../src/engine/scoring.js";
const c=(tileId,x,y,rotation=0,meeple=null)=>({tileId,x,y,rotation,meeple});
const game=edition=>createOfficialBaseGame({edition,expansions:["inns-cathedrals"],seed:15});
const fan=MODERN_INNS.find(t=>t.id==="MIV");
assert.deepEqual(fan.fields.map(f=>f.touchesCities),[["c1"],["c1"],["c1"],["c1"]]);
// Official Big Box 3.1 p22 EV: each of the three radial roads ends in city.
// The intervening southern farms meet the city wall between road endpoints.
for(const field of ["f3","f4"]){
 const state=game("modern-2025");
 state.board={"0,0":c("MIV",0,0,0,{playerId:"p1",type:"field",segmentId:field}),"0,-1":c("E",0,-1,2)};
 assert.equal(getFeatureInfo(state,{x:0,y:0,segmentId:"c1"}).complete,true);
 assert.equal(getFeatureInfo(state,{x:0,y:0,segmentId:field}).points,3);
}
// Classic 2.1 rulebook p2: inner stubs partition fields but cannot be claimed.
// 2025 #1 rulebook p4: each completed inner road is claimable for one point.
for(const [edition,id,manifest,placeable] of [
 ["classic-2.1","CII",CLASSIC_INNS,false],["modern-2025","MII",MODERN_INNS,true],
]){
 const state=game(edition),tile=manifest.find(t=>t.id===id);
 state.board={"0,0":c("E",0,0)};state.currentTileId=id;
 const options=getValidMeepleSpots(state,getValidPlacements(state)[0]);
 assert.equal(tile.fields.length,4);
 for(const segmentId of ["r3","r4"]){
  const road=tile.roads.find(r=>r.id===segmentId);
  assert.deepEqual(road.edges,[]);
  assert.equal(road.placeable!==false,placeable);
  assert.equal(options.some(o=>o.segmentId===segmentId),placeable);
  if(placeable){
   const scored=game(edition);scored.board={"0,0":c(id,0,0,0,{playerId:"p1",type:"road",segmentId})};scored.players[0].meeplesLeft=6;
   scoreCompleted(scored);assert.equal(scored.players[0].score,1);assert.equal(scored.players[0].meeplesLeft,7);
  }
 }
}
console.log("MIV south farms meet completed city; CII/MII inner-road legality and modern scoring independently checked.");

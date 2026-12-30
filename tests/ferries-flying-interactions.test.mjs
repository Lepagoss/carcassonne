import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFerryDecision,getOfficialFerryOptions,applyOfficialFlightLanding} from "../src/engine/game.js";
import {seededRandom} from "../src/engine/deck.js";
import {rollFlightDistance} from "../src/engine/flying-rules.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {followersAt} from "../src/engine/pieces.js";
for(const edition of ["classic-2.1","modern-2025"]){
 const prefix=edition==="classic-2.1"?"C":"M";
 let seed=0;while(rollFlightDistance(seededRandom("flight:"+seed+":0"))!==1)seed++;
 const s=createOfficialBaseGame({edition,expansions:["ferries","flying-machines"],experimentalFerries:true,experimentalFlying:true,seed,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
 s.board={"0,0":{tileId:prefix+"FERH",x:0,y:0,rotation:0,meeple:{playerId:"b",type:"road",segmentId:"r3"},ferryPair:["r2","r3"]}};
 s.ferries.supply=7;s.players[1].meeplesLeft--;s.currentTileId=prefix+"FLYA";
 let n=applyMove(s,{tileId:s.currentTileId,x:1,y:0,rotation:0,fly:"normal"});
 assert.equal(n.flying.pending.distance,1);assert.equal(getOfficialFerryOptions(n),null);
 const spot=n.flying.pending.spots.find(o=>o.segmentId==="r2");assert.ok(spot);
 n=applyOfficialFlightLanding(n,"a",spot);
 assert.equal(getOfficialFerryOptions(n).kind,"reposition");assert.equal(n.flying.pending,null);
 let g=buildFeatures(n.board,tileDefinitions(n));assert.equal(g.bySegment.get(segmentKey(0,0,"r2")),g.bySegment.get(segmentKey(0,0,"r3")));
 n=applyOfficialFerryDecision(n,"a",{moves:[{x:0,y:0,pair:["r2","r4"]}]});
 g=buildFeatures(n.board,tileDefinitions(n));assert.notEqual(g.bySegment.get(segmentKey(0,0,"r2")),g.bySegment.get(segmentKey(0,0,"r3")));
 assert.equal(followersAt(n.board["0,0"]).length,2);assert.equal(n.ferries.supply,7);assert.equal(n.currentPlayerIndex,1);
}
console.log("Both editions: occupied ferry-road landing resolves before optional ferry split; exact followers retained.");

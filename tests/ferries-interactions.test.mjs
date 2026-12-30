import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFerryDecision,getOfficialFerryOptions} from "../src/engine/game.js";
import {previewMove} from "../src/engine/preview.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {getValidMeepleSpots} from "../src/engine/meeples.js";
for(const edition of ["classic-2.1","modern-2025"]){
 const prefix=edition==="classic-2.1"?"CFER":"MFER";
 const state=createOfficialBaseGame({edition,expansions:["ferries"],experimentalFerries:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
 state.board={"-1,0":{tileId:"A",x:-1,y:0,rotation:3,meeple:{playerId:"b",type:"road",segmentId:"r1"}},"1,0":{tileId:"A",x:1,y:0,rotation:1,meeple:{playerId:"a",type:"road",segmentId:"r1"}}};
 state.players.forEach(p=>p.meeplesLeft--);state.currentTileId=prefix+"D";
 const placement={tileId:state.currentTileId,x:0,y:0,rotation:0,meeple:null};
 // The unjoined S stub is free but E and W are not.
 const spots=getValidMeepleSpots(state,placement);assert.ok(spots.some(s=>s.segmentId==="r2"));assert.ok(!spots.some(s=>s.segmentId==="r1"||s.segmentId==="r3"));
 const preview=previewMove(state,placement);assert.equal(preview.ferries.pending.kind,"place");
 let next=applyMove(state,placement);
 assert.deepEqual(getValidPlacements(next,prefix+"A"),[]);
 assert.equal(getOfficialFerryOptions(next).kind,"place");assert.equal(next.players[0].score,0);assert.equal(next.players[1].score,0);
 assert.throws(()=>applyOfficialFerryDecision(next,"b",{pair:["r1","r3"]}));
 next=applyOfficialFerryDecision(next,"a",{pair:["r1","r3"]});
 assert.deepEqual(next.players.map(p=>p.score),[3,3]);
 assert.deepEqual(next.players.map(p=>p.meeplesLeft),[7,7]);
 assert.ok(next.lastEvents.some(e=>e.type==="ferry_placed"));
 assert.equal(next.ferries.supply,7);assert.equal(next.ferries.pending,null);
}
console.log("Both editions: mandatory ferry after skipped follower; joins two occupied road stubs and pays each owner exactly once.");

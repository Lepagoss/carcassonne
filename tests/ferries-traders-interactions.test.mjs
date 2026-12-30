import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFerryDecision,getOfficialFerryOptions} from "../src/engine/game.js";
for(const edition of ["classic-2.1","modern-2025"]){
 const prefix=edition==="classic-2.1"?"CFER":"MFER";
 const make=()=>{const s=createOfficialBaseGame({edition,expansions:["ferries","traders-builders"],experimentalFerries:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
 s.board={"0,0":{tileId:prefix+"H",x:0,y:0,rotation:0,meeple:null,ferryPair:["r2","r3"]},"-1,0":{tileId:"A",x:-1,y:0,rotation:3,meeple:{playerId:"a",type:"road",segmentId:"r1"},special:{type:"builder",playerId:"a",segmentId:"r1"}}};
 s.players[0].meeplesLeft--;s.players[0].builderLeft=0;s.ferries.supply=7;s.currentTileId="U";return s;};
 let s=make(),next=applyMove(s,{tileId:"U",x:0,y:1,rotation:0,meeple:null});
 assert.equal(getOfficialFerryOptions(next).kind,"reposition");
 assert.ok(!next.lastEvents.some(e=>e.type==="builder_triggered"));
 next=applyOfficialFerryDecision(next,"a",{moves:[{x:0,y:0,pair:["r3","r4"]}]});
 assert.equal(next.currentPlayerIndex,1);assert.ok(!next.bonusTurn);assert.equal(next.players[0].builderLeft,0);
 // Same placement extends the builder's road BEFORE relocation in this case.
 s=make();s.board["0,0"].ferryPair=["r3","r4"];
 next=applyMove(s,{tileId:"U",x:0,y:1,rotation:0,meeple:null});
 assert.ok(next.lastEvents.some(e=>e.type==="builder_triggered"));
 next=applyOfficialFerryDecision(next,"a",{moves:[]});
 assert.equal(next.currentPlayerIndex,0);assert.equal(next.bonusTurn,true);
}
console.log("Both editions: reposition alone never triggers builder; true extension still does.");

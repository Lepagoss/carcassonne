import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFerryDecision,getOfficialFerryOptions,getOfficialMessageOptions,applyOfficialMessageDecision} from "../src/engine/game.js";
for(const edition of ["classic-2.1","modern-2025"]){
 const prefix=edition==="classic-2.1"?"CFER":"MFER";
 const state=createOfficialBaseGame({edition,expansions:["ferries","messages-mini"],experimentalFerries:true,experimentalMessages:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
 state.board={"-1,0":{tileId:"A",x:-1,y:0,rotation:3,meeple:{playerId:"b",type:"road",segmentId:"r1"}},"1,0":{tileId:"A",x:1,y:0,rotation:1,meeple:{playerId:"a",type:"road",segmentId:"r1"}}};
 state.players.forEach(p=>p.meeplesLeft--);state.players[0].score=2;state.messages.markers.a.main=2;state.currentTileId=prefix+"D";
 let next=applyMove(state,{tileId:state.currentTileId,x:0,y:0,rotation:0,meeple:null});
 assert.ok(getOfficialFerryOptions(next));assert.equal(getOfficialMessageOptions(next),null);
 next=applyOfficialFerryDecision(next,"a",{pair:["r1","r3"]});
 assert.deepEqual(next.players.map(p=>p.score),[5,3]);
 assert.equal(next.ferries.pending,null);
 let sawMessage=false,allocations=0;
 while(getOfficialMessageOptions(next)){
  const q=getOfficialMessageOptions(next);
  if(q.kind==="allocate"){allocations++;next=applyOfficialMessageDecision(next,q.actorId,{kind:"allocate",marker:"main"});}
  else{sawMessage=true;next=applyOfficialMessageDecision(next,q.actorId,{kind:"fallback"});}
 }
 assert.equal(allocations,edition==="classic-2.1"?3:2);assert.ok(sawMessage);assert.deepEqual(next.players.map(p=>p.score),[7,3]);assert.equal(next.ferries.supply,7);
}
console.log("Both editions: ferry score allocated exactly once; earned message resolves only after positioning.");

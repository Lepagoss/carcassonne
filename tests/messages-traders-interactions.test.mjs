import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision,applyPigChoice} from "../src/engine/game.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
const setup=(edition,id)=>createOfficialBaseGame({edition,expansions:["messages-mini","traders-builders"],experimentalMessages:true,seed:"msg-trader",shuffleFn:items=>[...items.filter((t,i)=>i!==items.indexOf(id)),id]});
for(const edition of ["classic-2.1","modern-2025"]){
 let s=setup(edition,"U"),a=s.players[0];
 s.board={"0,0":{x:0,y:0,tileId:"A",rotation:3,meeple:{type:"road",segmentId:"r1",playerId:a.id},special:{type:"builder",segmentId:"r1",playerId:a.id}},"2,0":{x:2,y:0,tileId:"A",rotation:1,meeple:null}};
 a.meeplesLeft--;a.builderLeft--;a.score=2;s.messages.markers[a.id].main=2;s.messages.deck=[4,1,2,3,5,6,7,8];
 s=applyMove(s,{x:1,y:0,rotation:1,meeple:null});
 assert.equal(s.players[0].score,5);assert.equal(s.pendingBonus,true);
 s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});
 assert.equal(s.messages.pending.card,4);
 s=applyOfficialMessageDecision(s,a.id,{kind:"extra-turn"});
 assert.equal(s.currentPlayerIndex,0);assert.equal(s.bonusTurn,true);assert.equal(s.messages.queuedExtra,1);
 for(let i=0;i<2;i++){
  const move={...getValidPlacements(s)[0],meeple:null};
  s=applyMove(s,move);
  while(s.messages.pending)s=applyOfficialMessageDecision(s,s.messages.pending.actorId,s.messages.pending.kind==="allocate"?{kind:"allocate",marker:"main"}:{kind:"fallback"});
  assert.equal(s.currentPlayerIndex,i===0?0:1);assert.equal(s.messages.queuedExtra,0);
 }
}
console.log("Messages + Builder: completed road yields extra message turn in addition to builder turn in both editions.");
{
 let s=setup("modern-2025","E"),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"F",rotation:0,meeple:{type:"city",segmentId:"c1",playerId:a.id},extraMeeples:[{type:"field",segmentId:"f1",playerId:a.id},{type:"field",segmentId:"f2",playerId:b.id}],special:{type:"pig",segmentId:"f1",playerId:a.id},extraSpecials:[{type:"pig",segmentId:"f2",playerId:b.id}]},"-1,0":{x:-1,y:0,tileId:"E",rotation:1,meeple:null}};
 a.meeplesLeft-=2;b.meeplesLeft--;a.pigLeft--;b.pigLeft--;a.score=4;s.messages.markers[a.id].main=4;
 s.messages.deck=[4,1,2,3,5,6,7,8];
 s=applyMove(s,{x:1,y:0,rotation:3,meeple:null});
 assert.equal(s.players[0].score,15);assert.equal(s.pendingPigChoices.length,2);
 assert.deepEqual(s.messages.awards,[{playerId:a.id,points:8},{playerId:a.id,points:3}]);
 s=applyPigChoice(s,a.id,false);assert.equal(s.players[1].score,3);
 s=applyPigChoice(s,b.id,true);
 assert.equal(s.messages.pending.points,11);
 assert.equal(s.messages.pending.actorId,a.id);
 s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});
 assert.equal(s.messages.pending.actorId,b.id);assert.equal(s.messages.pending.points,3);
 s=applyOfficialMessageDecision(s,b.id,{kind:"allocate",marker:"courier"});
 assert.equal(s.messages.pending.card,4);
 s=applyOfficialMessageDecision(s,a.id,{kind:"extra-turn"});
 assert.equal(s.currentPlayerIndex,0);assert.deepEqual(s.messages.markers[a.id],{main:15,courier:0});assert.deepEqual(s.messages.markers[b.id],{main:0,courier:3});
 assert.equal(s.players[0].pigLeft,1);assert.equal(s.players[1].pigLeft,1);
}
console.log("Messages + modern pigs: two staged pig returns preserve previous feature award, aggregate once per player, and reveal one message.");

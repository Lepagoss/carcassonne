import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision} from "../src/engine/game.js";
import {beginModernThief,placeTowerWatch} from "../src/engine/tower-rules.js";
const setup=()=>createOfficialBaseGame({edition:"modern-2025",expansions:["messages-mini","towers-thieves"],experimentalMessages:true,experimentalTowerSupply:true,seed:"msg-tower"});
{
 let s=setup(),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"A",rotation:3,towerFoundation:true,towerHeight:1,meeple:{type:"road",segmentId:"r1",playerId:a.id},extraMeeples:[{type:"tower",segmentId:"tower",playerId:a.id}]},"2,0":{x:2,y:0,tileId:"A",rotation:1,towerFoundation:true,towerHeight:1,meeple:{type:"tower",segmentId:"tower",playerId:b.id}}};
 a.meeplesLeft-=2;b.meeplesLeft--;s.tower.floorsLeft=18;a.score=3;s.messages.markers[a.id].main=3;s.messages.deck=[4,1,2,3,5,6,7,8];
 s=beginModernThief(s,"thief-fixture",4);
 assert.equal(s.players[0].score,7);assert.equal(s.players[1].score,4);
 assert.deepEqual(s.messages.awards,[{playerId:a.id,points:4},{playerId:b.id,points:4}]);
 s.currentTileId="U";s=applyMove(s,{x:1,y:0,rotation:1,meeple:null});
 assert.equal(s.messages.pending.actorId,a.id);assert.equal(s.messages.pending.points,7);
 s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});
 assert.equal(s.messages.pending.actorId,b.id);assert.equal(s.messages.pending.points,4);
 s=applyOfficialMessageDecision(s,b.id,{kind:"allocate",marker:"courier"});
 assert.equal(s.messages.pending.card,4);
 s=applyOfficialMessageDecision(s,a.id,{kind:"extra-turn"});
 assert.equal(s.currentPlayerIndex,0);assert.equal(s.players[0].meeplesLeft,7);assert.equal(s.players[1].meeplesLeft,7);
}
{
 let s=setup(),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"A",rotation:0,towerFoundation:true,towerHeight:1,meeple:{type:"tower",segmentId:"tower",playerId:b.id}}};
 b.meeplesLeft--;s.tower.floorsLeft=19;
 s=placeTowerWatch(s,{x:1,y:0},{x:0,y:0});
 assert.deepEqual(s.messages.awards,[{playerId:b.id,points:2}]);assert.equal(s.players[1].score,2);
}
console.log("Messages + modern Towers: draw-phase watchman awards and displacement bonus preserved, followed by ordinary scoring and single allocation.");
{
 // Modern minority alternative expressly permits returning any one meeple,
 // including a watchman (not part of the ordinary feature graph).
 let s=setup(),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"U",rotation:1,towerFoundation:true,towerHeight:1,meeple:{type:"road",segmentId:"r1",playerId:a.id},extraMeeples:[{type:"tower",segmentId:"tower",playerId:a.id}]},"1,0":{x:1,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:b.id},extraMeeples:[{type:"road",segmentId:"r1",playerId:b.id,uid:"other"}]}};
 const {messageActionOptions,beginMessageScoring,allocateMessageScore,resolveMessageAction}=await import("../src/engine/message-mini.js");
 const option=messageActionOptions(s,a.id,8).find(q=>q.kind==="return-only"&&q.target.segmentId==="tower");
 assert.ok(option);assert.equal(option.points,0);
 a.meeplesLeft-=2;b.meeplesLeft-=2;a.score=5;s.messages.deck=[8,1,2,3,4,5,6,7];
 s=beginMessageScoring(s,[{playerId:a.id,points:5}]);
 s=allocateMessageScore(s,a.id,"main");assert.equal(s.messages.pending.card,8);
 s=resolveMessageAction(s,a.id,option);
 assert.equal(s.players[0].meeplesLeft,6);assert.equal(s.board["0,0"].extraMeeples,undefined);assert.equal(s.board["0,0"].towerHeight,1);
}

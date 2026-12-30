import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision} from "../src/engine/game.js";
import {scoreModernBarn} from "../src/engine/buildings-rules.js";
import {messageActionOptions,beginMessageScoring,allocateMessageScore,resolveMessageAction} from "../src/engine/message-mini.js";
const setup=()=>createOfficialBaseGame({edition:"modern-2025",expansions:["messages-mini","castles-bridges"],experimentalMessages:true,experimentalBuildings:true,seed:1});
{
 let s=setup(),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"E",rotation:0,meeple:{type:"city",segmentId:"c1",playerId:b.id}}};
 s.buildings.castles=[{id:"castle-fixture",cells:[{x:5,y:5,segmentId:"c1"},{x:6,y:5,segmentId:"c1"}],figure:{playerId:a.id,type:"city",segmentId:"maiden"},createdTurn:0}];a.meeplesLeft--;b.meeplesLeft--;a.score=3;s.messages.markers[a.id].main=3;s.messages.deck=[4,1,2,3,5,6,7,8];s.currentTileId="B";
 s=applyMove(s,{x:0,y:1,rotation:0,maiden:{redeemCastleId:"castle-fixture"}});
 assert.equal(s.players[0].score,5);assert.equal(s.players[0].meeplesLeft,7);assert.equal(s.messages.pending.points,2);
 s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});assert.equal(s.messages.pending.card,4);
}
{
 let s=setup(),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:a.id}},"1,0":{x:1,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:b.id},extraMeeples:[{type:"road",segmentId:"r1",playerId:b.id,uid:"other"}]}};
 s.buildings.castles=[{id:"castle-fixture",cells:[{x:5,y:5,segmentId:"c1"},{x:6,y:5,segmentId:"c1"}],figure:{playerId:a.id,type:"city",segmentId:"maiden"},createdTurn:0}];
 a.meeplesLeft-=2;b.meeplesLeft-=2;a.score=5;s.messages.deck=[8,1,2,3,4,5,6,7];
 const option=messageActionOptions(s,a.id,8).find(q=>q.target?.castleId==="castle-fixture");assert.equal(option.kind,"return-only");
 s=beginMessageScoring(s,[{playerId:a.id,points:5}]);s=allocateMessageScore(s,a.id,"main");s=resolveMessageAction(s,a.id,option);
 assert.equal(s.players[0].score,5);assert.equal(s.players[0].meeplesLeft,6);assert.equal(s.buildings.castles[0].figure,null);
}
{
 let s=setup(),a=s.players[0];
 s.board={"0,0":{x:0,y:0,tileId:"B",rotation:0,meeple:{type:"field",segmentId:"f1",playerId:a.id,barnId:"barn-fixture"}}};
 a.meeplesLeft--;s.buildings.barns=[{id:"barn-fixture",x:0,y:0,anchor:{x:0,y:0,segmentId:"f1"},farmer:{x:0,y:0,segmentId:"f1",playerId:a.id},playerId:a.id,scored:false,createdTurn:s.turnNumber}];
 s=scoreModernBarn(s,"barn-fixture");assert.equal(s.players[0].score,1);assert.deepEqual(s.messages.awards,[{playerId:a.id,points:1}]);
}
console.log("Messages + modern Buildings: maiden redemption and barn score enter ledger; minority return of maiden has no automatic score.");

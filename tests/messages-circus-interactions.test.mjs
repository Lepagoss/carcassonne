import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision} from "../src/engine/game.js";
import {messageActionOptions,beginMessageScoring,allocateMessageScore,resolveMessageAction} from "../src/engine/message-mini.js";
const setup=e=>createOfficialBaseGame({edition:e,expansions:["messages-mini",e==="classic-2.1"?"under-big-top":"circus-artists"],experimentalMessages:true,experimentalCircus:true,seed:1});
for(const e of ["classic-2.1","modern-2025"]){
 let s=setup(e),a=s.players[0];const tile=e==="classic-2.1"?"CCIRJ":"MCIRJ";
 s.board={"0,0":{x:0,y:0,tileId:tile,rotation:0,meeple:{type:"field",segmentId:"f1",playerId:a.id}}};a.meeplesLeft--;s.circus.deck.splice(s.circus.deck.indexOf(5),1);s.circus.active={x:0,y:0,value:5};
 s.messages.deck=[4,1,2,3,5,6,7,8];s.currentTileId=tile;s=applyMove(s,{x:1,y:0,rotation:0,meeple:null});
 assert.equal(s.players[0].score,5);assert.equal(s.messages.pending.points,5);assert.equal(s.circus.revealed.length,1);const hidden=s.circus.active.value;
 s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});assert.equal(s.messages.pending.card,4);
 s=applyOfficialMessageDecision(s,a.id,{kind:"extra-turn"});assert.equal(s.currentPlayerIndex,0);assert.equal(s.circus.revealed.length,1);assert.equal(s.circus.active.value,hidden);
}
{
 let s=setup("modern-2025"),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:a.id}},"1,0":{x:1,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:b.id},extraMeeples:[{type:"road",segmentId:"r1",playerId:b.id,uid:"other"}]},"0,1":{x:0,y:1,tileId:"MCIRA",rotation:0,meeple:{type:"field",segmentId:"f1",playerId:a.id,piece:"ringmaster"}}};
 a.meeplesLeft-=2;b.meeplesLeft-=2;a.ringmasterLeft=0;s.score=5;a.score=5;s.circus.acrobats=[{uid:"acrobat-a",x:0,y:1,playerId:a.id,placedTurn:0}];s.messages.deck=[8,1,2,3,4,5,6,7];
 assert.equal(messageActionOptions(s,a.id,7).find(q=>q.kind==="score-count").points,0);
 const option=messageActionOptions(s,a.id,8).find(q=>q.target?.acrobatUid==="acrobat-a");assert.equal(option.kind,"return-only");
 s=beginMessageScoring(s,[{playerId:a.id,points:5}]);s=allocateMessageScore(s,a.id,"main");s=resolveMessageAction(s,a.id,option);
 assert.equal(s.players[0].score,5);assert.equal(s.circus.acrobats.length,0);assert.equal(s.players[0].meeplesLeft,8);
}
console.log("Messages + Circus: Big Top show is allocated before message continuation; exact acrobat return with no score; modern ringmistress not farmer during play.");

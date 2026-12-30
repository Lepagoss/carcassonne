import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/game.js";
import {messageActionOptions,beginMessageScoring,allocateMessageScore,resolveMessageAction} from "../src/engine/message-mini.js";
import {scoreBarnConnections} from "../src/engine/civic-rules.js";
{
 let s=createOfficialBaseGame({edition:"modern-2025",expansions:["messages-mini","messengers-mayors"],experimentalMessages:true,experimentalModernCivic:true,seed:1}),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"B",rotation:0,meeple:{type:"field",segmentId:"f1",playerId:a.id,piece:"scarecrow",lying:false}}};
 a.scarecrowLeft=0;
 assert.equal(messageActionOptions(s,a.id,7).find(q=>q.kind==="score-count").points,0);
 s.board["0,0"].meeple.lying=true;
 assert.equal(messageActionOptions(s,a.id,7).find(q=>q.kind==="score-count").points,2);
}
{
 let s=createOfficialBaseGame({edition:"classic-2.1",expansions:["messages-mini","traders-builders","princess-dragon"],experimentalMessages:true,seed:2}),a=s.players[0];
 s.board={"0,0":{x:0,y:0,tileId:"E",rotation:0,meeple:{type:"field",segmentId:"f1",playerId:a.id},special:{type:"pig",segmentId:"f1",playerId:a.id}},"0,-1":{x:0,y:-1,tileId:"E",rotation:2,meeple:null}};
 a.meeplesLeft--;a.pigLeft=0;s.fantasy.fairy={x:0,y:0,segmentId:"f1",playerId:a.id};a.score=5;s.messages.deck=[8,1,2,3,4,5,6,7];
 const option=messageActionOptions(s,a.id,8).find(q=>q.kind==="score-return");assert.equal(option.points,7);
 s=beginMessageScoring(s,[{playerId:a.id,points:5}]);s=allocateMessageScore(s,a.id,"main");s=resolveMessageAction(s,a.id,option);
 assert.equal(s.players[0].score,12);assert.equal(s.players[0].pigLeft,1);assert.equal(s.players[0].meeplesLeft,7);assert.equal(s.fantasy.fairy.playerId,undefined);
}
console.log("Messages: standing scarecrow is not counted as farmer; score-return includes exact figure's final pig and fairy bonuses.");
{
 const {applyMove,getOfficialCivicOptions,applyOfficialMessageDecision}=await import("../src/engine/game.js");
 let s=createOfficialBaseGame({edition:"classic-2.1",expansions:["messages-mini","abbey-mayor"],experimentalMessages:true,experimentalClassicAbbeyEnd:true,seed:3}),[a,b]=s.players;
 const c=(x,y,tileId="B",rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
 s.board={"0,0":c(0,0,"E",0,{type:"field",segmentId:"f1",playerId:b.id}),"0,-1":c(0,-1,"E",2),"1,0":c(1,0),"0,1":c(0,1)};
 b.meeplesLeft--;s.currentTileId="B";s.civic.pending=null;s.deck=["B","B"];const pick={x:1,y:1,rotation:0};const options=getOfficialCivicOptions(s,pick);
 assert.ok(options.barns.length);
 s=applyMove(s,{...pick,barn:options.barns[0]});
 assert.equal(s.players[1].score,3);assert.equal(s.players[1].meeplesLeft,7);
 assert.deepEqual(s.messages.pending,{kind:"allocate",actorId:b.id,points:3,markers:["main","courier"]});
 s=applyOfficialMessageDecision(s,b.id,{kind:"allocate",marker:"courier"});
 assert.equal(s.messages.markers[b.id].courier,3);
}

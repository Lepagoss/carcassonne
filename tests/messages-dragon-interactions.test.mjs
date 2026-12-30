import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision,applyModernFairyChoice} from "../src/engine/game.js";
import {classicFairyStartBonus} from "../src/engine/dragon-rules.js";
const setup=edition=>createOfficialBaseGame({edition,expansions:["messages-mini",edition==="classic-2.1"?"princess-dragon":"dragon-fairy"],experimentalMessages:true,seed:"msg-dragon",shuffleFn:items=>[...items.filter((t,i)=>i!==items.indexOf("U")),"U"]});
{
 let s=setup("classic-2.1"),a=s.players[0];
 s.board={"0,0":{x:0,y:0,tileId:"A",rotation:3,meeple:{type:"road",segmentId:"r1",playerId:a.id}},"2,0":{x:2,y:0,tileId:"A",rotation:1,meeple:null}};
 a.meeplesLeft--;a.score=4;s.messages.markers[a.id].main=4;s.messages.deck=[4,1,2,3,5,6,7,8];s.fantasy.fairy={x:0,y:0,segmentId:"r1",playerId:a.id};delete s.fantasy.lastFairyStartTurn;
 s=classicFairyStartBonus(s);
 assert.equal(s.players[0].score,5);
 s=applyMove(s,{x:1,y:0,rotation:1,meeple:null});
 assert.equal(s.players[0].score,11);
 assert.deepEqual(s.messages.stage.queue.map(a=>a.points),[1,3,3]);
 for(let i=0;i<3;i++)s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:i===0?"main":"courier"});
 assert.equal(s.messages.pending.card,4);
 s=applyOfficialMessageDecision(s,a.id,{kind:"extra-turn"});
 assert.equal(s.currentPlayerIndex,0);assert.equal(s.fantasy.fairy.playerId,undefined);
}
{
 let s=setup("modern-2025"),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"A",rotation:3,meeple:{type:"road",segmentId:"r1",playerId:b.id},extraMeeples:[{type:"monastery",segmentId:"m1",playerId:a.id}]},"2,0":{x:2,y:0,tileId:"A",rotation:1,meeple:null}};
 a.meeplesLeft--;b.meeplesLeft--;s.currentTileId="U";
 s=applyMove(s,{x:1,y:0,rotation:1,meeple:null});
 assert.equal(s.messages.pending.actorId,b.id);assert.equal(s.messages.pending.points,3);
 s=applyOfficialMessageDecision(s,b.id,{kind:"allocate",marker:"main"});
 assert.equal(s.pendingFairy.actorId,a.id);
 s=applyModernFairyChoice(s,a.id,s.pendingFairy.options[0]);
 assert.equal(s.fantasy.fairy.playerId,a.id);assert.equal(s.currentPlayerIndex,1);
}
console.log("Messages + Dragon/Fairy: classic start and scoring awards survive separately; modern fairy choice resumes after marker allocation.");

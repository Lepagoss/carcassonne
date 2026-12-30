import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision} from "../src/engine/game.js";
import {beginSiegeDraw,removeSiegeVictim} from "../src/engine/siege-rules.js";
import {messageActionOptions} from "../src/engine/message-mini.js";
let s=createOfficialBaseGame({edition:"modern-2025",expansions:["messages-mini","sieges-defenders"],experimentalMessages:true,experimentalSiege:true,seed:1}),[a,b]=s.players;
s.board["10,0"]={x:10,y:0,tileId:"E",rotation:0,meeple:{type:"city",segmentId:"c1",playerId:b.id}};
a.meeplesLeft--;b.meeplesLeft--;s.siege.posts.knight.row.push(a.id);s.siege.posts.knight.catapult=true;a.score=2;s.messages.markers[a.id].main=2;s.messages.deck=[4,1,2,3,5,6,7,8];
s=beginSiegeDraw(s,["knight"]);
assert.equal(s.players[0].score,5);assert.equal(s.siege.pending.actorId,b.id);assert.equal(s.messages.pending,null);
s=removeSiegeVictim(s,b.id,s.siege.pending.options[0]);
assert.equal(s.siege.pending,null);assert.deepEqual(s.messages.awards,[{playerId:a.id,points:3}]);assert.equal(s.players[0].meeplesLeft,9);assert.equal(s.players[1].meeplesLeft,9);
s.currentTileId="B";s=applyMove(s,{x:10,y:1,rotation:0,meeple:null});
assert.equal(s.messages.pending.actorId,a.id);assert.equal(s.messages.pending.points,3);
s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});
assert.equal(s.messages.pending.card,4);
s=applyOfficialMessageDecision(s,a.id,{kind:"extra-turn"});assert.equal(s.currentPlayerIndex,0);
// Defenders are additional reserve pieces on a separate defence-post board,
// not knights/travelers/farmers in the scoring play area.
s.siege.posts.knight.row.push(a.id);s.players[0].meeplesLeft--;
assert.equal(messageActionOptions(s,a.id,6).find(q=>q.kind==="score-count").points,0);
console.log("Messages + Siege: attack awards survive victim interruption and allocate before extra turn; defence-post figures do not count as land knights.");

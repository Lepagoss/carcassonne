import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialMessageDecision,getOfficialMessageOptions} from "../src/engine/game.js";
import {publicObservation} from "../src/engine/official-observation.js";
import {previewMove} from "../src/engine/preview.js";
for(const edition of ["classic-2.1","modern-2025"]){
 let s=createOfficialBaseGame({edition,expansions:["messages-mini"],experimentalMessages:true,seed:1,shuffleFn:items=>[...items.filter(x=>x!=="E"),...items.filter(x=>x==="E")]});
 assert.equal(s.currentTileId,"E");
 const [a,b]=s.players;
 s.board["0,0"].meeple={type:"city",segmentId:"c1",playerId:a.id};a.meeplesLeft--;a.score=1;s.messages.markers[a.id].main=1;
 s.messages.deck=[4,1,2,3,5,6,7,8];
 const move={x:0,y:-1,rotation:2,meeple:null};
 const alt=structuredClone(s);alt.messages.deck.reverse();assert.deepEqual(previewMove(s,move),previewMove(alt,move));
 let next=applyMove(s,move);assert.equal(next.players[0].score,5);assert.equal(next.players[0].meeplesLeft,7);
 assert.deepEqual(getOfficialMessageOptions(next),{kind:"allocate",actorId:a.id,points:4,markers:["main","courier"]});
 assert.equal(publicObservation(next).decisionActorId,a.id);assert.ok(!("deck" in publicObservation(next).messages));
 assert.throws(()=>applyOfficialMessageDecision(next,b.id,{kind:"allocate",marker:"main"}));
 next=applyOfficialMessageDecision(next,a.id,{kind:"allocate",marker:"main"});
 assert.equal(next.messages.pending.card,4);
 next=applyOfficialMessageDecision(next,a.id,{kind:"extra-turn"});
 assert.equal(next.currentPlayerIndex,0);assert.equal(next.turnNumber,2);assert.equal(next.messages.pending,null);assert.ok(next.currentTileId);
 assert.equal(next.messages.deck.at(-1),4);assert.equal(next.messages.markers[a.id].main,5);
}
console.log("Mini Messages: authoritative city completion → marker choice → card reveal → actual extra turn in both editions, private preview invariant.");

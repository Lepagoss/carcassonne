import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFlightLanding,getOfficialMessageOptions,applyOfficialMessageDecision} from "../src/engine/game.js";
import {rollFlightDistance} from "../src/engine/flying-rules.js";
import {seededRandom} from "../src/engine/deck.js";
import {followersAt} from "../src/engine/pieces.js";
const seed=Array.from({length:100},(_,i)=>"fixture-"+i).find(x=>rollFlightDistance(seededRandom("flight:"+x+":0"))===1);
for(const edition of ["classic-2.1","modern-2025"]){
 const id=edition==="classic-2.1"?"CFLYB":"MFLYB";
 let s=createOfficialBaseGame({edition,expansions:["messages-mini","flying-machines"],experimentalFlying:true,experimentalMessages:true,seed,shuffleFn:items=>[...items.filter(t=>t!==id),id]});
 assert.equal(s.currentTileId,id);const a=s.players[0];
 s.board={"0,0":{x:0,y:0,tileId:"A",rotation:3,meeple:{type:"road",segmentId:"r1",playerId:a.id}},"2,0":{x:2,y:0,tileId:"A",rotation:1,meeple:null}};
 a.meeplesLeft--;a.score=2;s.messages.markers[a.id].main=2;s.messages.deck=[8,1,2,3,4,5,6,7];
 s=applyMove(s,{x:1,y:0,rotation:0,fly:"normal"});
 assert.ok(s.flying.pending);assert.equal(getOfficialMessageOptions(s),null);
 const land=s.flying.pending.spots.find(o=>o.type==="monastery");assert.ok(land);
 s=applyOfficialFlightLanding(s,a.id,land);assert.equal(s.players[0].score,5);
 assert.equal(getOfficialMessageOptions(s).points,3);
 s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});
 assert.equal(s.messages.pending.card,8);const target=s.messages.pending.options.find(q=>q.kind==="score-return"&&q.target.uid.startsWith("flight-"));assert.ok(target);
 s=applyOfficialMessageDecision(s,a.id,target);
 if(s.messages.pending?.kind==="allocate")s=applyOfficialMessageDecision(s,a.id,{kind:"allocate",marker:"main"});
 assert.equal(s.players[0].meeplesLeft,7);assert.equal(followersAt(s.board["0,0"]).length,0);
 assert.equal(s.currentPlayerIndex,1);
}
console.log("Messages + Flying: flight resolves before ordinary completed road score, card 8 returns the exact flown monk UID and advances once.");

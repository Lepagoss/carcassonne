import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/game.js";
import {messageCards} from "../data/message-mini-cards.js";
import {initMessageMini,publicMessageMini,beginMessageScoring,allocateMessageScore,resolveMessageAction,messageActionOptions,finalizeMessageMini} from "../src/engine/message-mini.js";
import {followersAt} from "../src/engine/pieces.js";
const fresh=edition=>initMessageMini(createOfficialBaseGame({edition,expansions:["inns-cathedrals"],players:[{id:"a",name:"A"},{id:"b",name:"B"}],seed:1}),{seed:2});
for(const e of ["classic-2.1","modern-2025"]){assert.equal(messageCards(e).length,8);assert.equal(new Set(messageCards(e).map(c=>c.id)).size,8);}
assert.equal(messageCards("classic-2.1")[0].action,"smallest-road");assert.equal(messageCards("modern-2025")[0].action,"smallest-city");
const at=(x,y,tileId,meeple=null)=>({x,y,tileId,rotation:0,meeple});
function road(s){
 s.board={};for(let x=0;x<5;x++)s.board[x+",0"]=at(x,0,"D",x===0?{type:"road",segmentId:"r1",playerId:"a"}:x===2?{type:"road",segmentId:"r1",playerId:"b",piece:"big"}:null);
 s.players[0].meeplesLeft--;s.players[1].bigLeft--;return s;
}
let s=road(fresh("classic-2.1"));s.messages.deck=[1,4,2,3,5,6,7,8];s.players[0].score=5;
s=beginMessageScoring(s,[{playerId:"a",points:5}]);assert.equal(s.messages.pending.kind,"allocate");
assert.ok(!("deck" in publicMessageMini(s)));assert.equal(publicMessageMini(s).cardCount,8);
assert.throws(()=>allocateMessageScore(s,"b","main"));
s=allocateMessageScore(s,"a","main");assert.equal(s.messages.pending.card,1);
const option=s.messages.pending.options.find(q=>q.kind==="score-feature");assert.equal(option.points,5);
s=resolveMessageAction(s,"a",option);assert.equal(s.players[0].score,10);assert.equal(s.messages.pending.kind,"allocate");
s=allocateMessageScore(s,"a","main");assert.equal(s.messages.pending.card,4); // classic chain
s=resolveMessageAction(s,"a",{kind:"extra-turn"});assert.equal(s.messages.turnExtra,true);assert.equal(s.messages.pending,null);
assert.equal(s.messages.deck.length,8);assert.ok(followersAt(s.board["0,0"]).length);
s=road(fresh("modern-2025"));s.messages.deck=[2,4,1,3,5,6,7,8];s.players[0].score=5;
s=beginMessageScoring(s,[{playerId:"a",points:2},{playerId:"a",points:3}]);assert.equal(s.messages.pending.points,5);
s=allocateMessageScore(s,"a","courier");assert.equal(s.messages.pending.card,2);
const modernOption=s.messages.pending.options.find(q=>q.kind==="score-feature");assert.equal(modernOption.points,5);
s=resolveMessageAction(s,"a",modernOption);assert.equal(s.players[0].score,10);assert.equal(s.messages.markers.a.courier,10);assert.equal(s.messages.pending,null);assert.equal(s.messages.deck[0],4);
for(const e of ["classic-2.1","modern-2025"]){
 let t=fresh(e);t.messages.markers.b.main=5;t.players[1].score=5;t.players[0].score=5;
 t=beginMessageScoring(t,[{playerId:"a",points:5}]);t=allocateMessageScore(t,"a","main");
 assert.equal(t.messages.pending?.kind,e==="classic-2.1"?undefined:"message"); // classic occupancy restriction differs
}
s=road(fresh("classic-2.1"));let opts=messageActionOptions(s,"a",8);assert.ok(opts.some(o=>o.kind==="score-return"&&o.points===5));
s=road(fresh("modern-2025"));opts=messageActionOptions(s,"a",8);assert.ok(!opts.some(o=>o.kind==="score-return"));assert.ok(opts.some(o=>o.kind==="return-only"));
s.players[0].score=5;s.messages.deck=[8,1,2,3,4,5,6,7];s=allocateMessageScore(beginMessageScoring(s,[{playerId:"a",points:5}]),"a","main");
s=resolveMessageAction(s,"a",s.messages.pending.options.find(q=>q.kind==="return-only"));assert.equal(s.players[0].score,5);assert.equal(s.players[0].meeplesLeft,7);assert.equal(followersAt(s.board["0,0"]).length,0);
s.players[0].score+=8;finalizeMessageMini(s);assert.deepEqual(s.messages.markers.a,{main:13,courier:0});assert.equal(s.messages.finalized,true);
console.log("Mini Messages: both physical decks, classic split/occupancy/chain, modern aggregate/single marker/no chain, minority return and private draw redaction PASS");

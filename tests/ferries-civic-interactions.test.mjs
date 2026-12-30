import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialCivicFollower,applyOfficialFerryDecision,getOfficialFerryOptions,getOfficialCivicOptions} from "../src/engine/game.js";
import {messengerDestinations} from "../src/engine/civic-rules.js";
const s=createOfficialBaseGame({edition:"modern-2025",expansions:["ferries","messengers-mayors"],experimentalFerries:true,experimentalModernCivic:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
// Two unpaired ends terminate at the same lake (north and west); a
// messenger may continue along the other incomplete unpaired road, not
// jump from a through-route to a disconnected stub.
s.board={"0,0":{tileId:"MFERH",x:0,y:0,rotation:0,meeple:null,ferryPair:["r2","r3"]},"0,-1":{tileId:"A",x:0,y:-1,rotation:0,meeple:null}};
const dest=messengerDestinations(s,[{x:0,y:-1,segmentId:"r1"},{x:0,y:0,segmentId:"r1"}]);
assert.ok(dest.some(d=>d.x===0&&d.y===0&&d.segmentId==="r4"));
assert.ok(!dest.some(d=>d.segmentId==="r2"||d.segmentId==="r3"));
assert.deepEqual(messengerDestinations(s,[{x:0,y:0,segmentId:"r2"}]),[]);
// Actual civic follower stage must finish before mandatory ferry placement.
s.board={"-1,0":{tileId:"A",x:-1,y:0,rotation:3,meeple:null},"1,0":{tileId:"A",x:1,y:0,rotation:1,meeple:null}};
s.civic.pending=null;s.civic.selectedPersonal=false;s.currentTileId="MFERD";let n=applyMove(s,{tileId:"MFERD",x:0,y:0,rotation:0,meeple:null});
assert.equal(n.civic.pending.kind,"follower");assert.equal(getOfficialFerryOptions(n),null);
const options=getOfficialCivicOptions(n);const m=options.meeples.find(o=>o.piece==="messenger"&&o.segmentId==="r1");assert.ok(m);
n=applyOfficialCivicFollower(n,"a",{meeple:m});assert.ok(getOfficialFerryOptions(n));assert.equal(n.players[0].score,0);
n=applyOfficialFerryDecision(n,"a",{pair:["r1","r3"]});
assert.equal(n.players[0].score,3);
assert.equal(n.players[0].messengerLeft,1);
assert.equal(n.ferries.supply,7);assert.equal(n.ferries.pending,null);
console.log("Modern messenger uses only actual remaining lake ends; follower stage precedes ferry positioning and scoring.");

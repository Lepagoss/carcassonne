import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialSheepFollower,getOfficialSheepOptions,applyOfficialFlightLanding,getOfficialFlightOptions} from "../src/engine/game.js";
import {rollFlightDistance} from "../src/engine/flying-rules.js";
import {seededRandom} from "../src/engine/deck.js";
const seed=Array.from({length:100},(_,i)=>"fixture-"+i).find(x=>rollFlightDistance(seededRandom("flight:"+x+":0"))===1);
for(const edition of ["classic-2.1","modern-2025"]){
 const id=edition==="classic-2.1"?"CFLYB":"MFLYB";
 let s=createOfficialBaseGame({edition,expansions:["flying-machines",edition==="classic-2.1"?"hills-sheep":"sheep-shepherds"],experimentalFlying:true,experimentalSheep:true,seed,shuffleFn:items=>[...items.filter(t=>t!==id),id]});
 assert.equal(s.currentTileId,id);const actor=s.players[0].id;
 s=applyMove(s,{x:1,y:0,rotation:0});let o=getOfficialSheepOptions(s);
 assert.deepEqual(o.flying,["normal"]);assert.ok(o.shepherds.length);
 assert.deepEqual(getOfficialFlightOptions(s),o.flying);
 assert.throws(()=>applyOfficialSheepFollower(s,actor,{fly:"normal",shepherd:o.shepherds[0]}));
 let next=applyOfficialSheepFollower(s,actor,{fly:"normal"});assert.ok(next.flying.pending);
 assert.equal(getOfficialSheepOptions(next),null);
 next=applyOfficialFlightLanding(next,actor,next.flying.pending.spots.find(o=>o.type==="road"));
 assert.equal(next.players[0].meeplesLeft,6);assert.equal(next.players[0].shepherdLeft,1);
}
console.log("Flying + Sheep: actual staged alternatives, flight and shepherd mutually exclusive; no other flock query while landing pending.");

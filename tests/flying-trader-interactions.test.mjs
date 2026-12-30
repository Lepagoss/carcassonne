import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFlightLanding,getOfficialFlightOptions} from "../src/engine/game.js";
import {seededRandom} from "../src/engine/deck.js";
import {rollFlightDistance} from "../src/engine/flying-rules.js";
import {followersAt} from "../src/engine/pieces.js";
import {getValidSpecialSpots} from "../src/engine/traders.js";
const seed=Array.from({length:100},(_,i)=>"fixture-"+i).find(x=>rollFlightDistance(seededRandom("flight:"+x+":0"))===1);
for(const edition of ["classic-2.1","modern-2025"]){
 for(const takeExtraTurn of edition==="classic-2.1"?[true,false]:[undefined]){
  const id=edition==="classic-2.1"?"CFLYB":"MFLYB";
  let s=createOfficialBaseGame({edition,expansions:["flying-machines","traders-builders"],experimentalFlying:true,seed,shuffleFn:items=>[...items.filter(t=>t!==id),id]});
  assert.equal(s.currentTileId,id);
  const p=s.players[0];s.board["0,0"].meeple={type:"road",segmentId:"r1",playerId:p.id};s.board["0,0"].special={type:"builder",segmentId:"r1",playerId:p.id};p.meeplesLeft--;p.builderLeft--;
  const move={x:1,y:0,rotation:0,fly:"normal",...(takeExtraTurn===undefined?{}:{takeExtraTurn})};
  assert.deepEqual(getOfficialFlightOptions(s,{x:1,y:0,rotation:0}),["normal"]);
  assert.deepEqual(getValidSpecialSpots(s,move),[]);
  let next=applyMove(s,move);
  assert.ok(next.flying.pending);
  assert.equal(next.pendingBonus,takeExtraTurn!==false);
  const target=next.flying.pending.spots.find(s=>s.type==="road");
  assert.ok(target);
  next=applyOfficialFlightLanding(next,p.id,target);
  assert.equal(followersAt(next.board["0,0"]).filter(m=>m.segmentId==="r1"&&m.playerId===p.id).length,2);
  assert.equal(next.bonusTurn,takeExtraTurn!==false);
  assert.equal(next.currentPlayerIndex,takeExtraTurn===false?1:0);
 }
}
console.log("Flying + Traders: occupied own road, builder on extended road, real flight staging, mandatory/optional bonus and explicit decline.");

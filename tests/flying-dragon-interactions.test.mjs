import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFlightLanding} from "../src/engine/game.js";
import {seededRandom} from "../src/engine/deck.js";
import {rollFlightDistance,blockedFlightLandings} from "../src/engine/flying-rules.js";
import {assignFairy,fairyScoreBonus} from "../src/engine/dragon-rules.js";
import {followersAt} from "../src/engine/pieces.js";
const seed=Array.from({length:100},(_,i)=>"fixture-"+i).find(x=>rollFlightDistance(seededRandom("flight:"+x+":0"))===1);
for(const edition of ["classic-2.1","modern-2025"]){
 const id=edition==="classic-2.1"?"CFLYB":"MFLYB",module=edition==="classic-2.1"?"princess-dragon":"dragon-fairy";
 const fresh=()=>createOfficialBaseGame({edition,expansions:["flying-machines",module],experimentalFlying:true,seed,shuffleFn:items=>{const rest=items.filter(t=>t!==id);return edition==="classic-2.1"?[...rest,id]:[...rest.slice(0,-5),id,...rest.slice(-5)];}});
 const tryFlight=s=>applyMove(s,{x:1,y:0,rotation:0,fly:"normal"});
 let s=fresh();
 // Modern draw must retain flying card (shuffle places it on draw end).
 assert.equal(s.currentTileId,id);
 s.fantasy.dragon={x:0,y:0};assert.ok(blockedFlightLandings(s).some(p=>p.x===0&&p.y===0));
 const failed=tryFlight(s);
 assert.equal(failed.flying.pending,null);assert.equal(failed.players[0].meeplesLeft,7);
 assert.ok(failed.lastEvents.some(e=>e.type==="flight_failed"));
 s=fresh();s.fantasy.dragon=null;
 if(edition==="modern-2025"){
  s.fantasy.hoards=[{x:0,y:0}];assert.equal(tryFlight(s).flying.pending,null);
  s=fresh();s.fantasy.dragon=null;
 }
 s.board["0,0"].meeple={type:"road",segmentId:"r1",playerId:s.players[0].id};s.players[0].meeplesLeft--;
 let next=tryFlight(s);const place=next.flying.pending.spots.find(o=>o.type==="road");
 next=applyOfficialFlightLanding(next,s.players[0].id,place);
 const followers=followersAt(next.board["0,0"]);assert.equal(followers.length,2);
 assert.ok(followers.some(m=>m.uid?.startsWith("flight-")));
 assert.equal(next.players[0].meeplesLeft,5);
 const actor=s.players[0].id;next.currentPlayerIndex=0;
 const legacy=assignFairy(next,actor,{x:0,y:0,segmentId:"r1"},{eligible:true});
 assert.equal(legacy.fantasy.fairy.uid,undefined);
 const flown=followers.find(m=>m.uid?.startsWith("flight-"));
 const tagged=assignFairy(next,actor,{x:0,y:0,segmentId:"r1",uid:flown.uid},{eligible:true});
 assert.equal(tagged.fantasy.fairy.uid,flown.uid);
 assert.equal(fairyScoreBonus(tagged,tagged.board["0,0"],followers.find(m=>!m.uid)),0);
 assert.equal(fairyScoreBonus(tagged,tagged.board["0,0"],flown),3);

}
console.log("Flying + Dragon: provisional no-landing on dragon and modern hoard, occupied road landing preserves distinct follower identity.");

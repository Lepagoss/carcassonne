import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFlightLanding,getOfficialFlightOptions} from "../src/engine/game.js";
import {seededRandom} from "../src/engine/deck.js";
import {rollFlightDistance} from "../src/engine/flying-rules.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
const seed=Array.from({length:100},(_,i)=>"fixture-"+i).find(x=>rollFlightDistance(seededRandom("flight:"+x+":0"))===1);
for(const edition of ["classic-2.1","modern-2025"]){
 const id=edition==="classic-2.1"?"CFLYG":"MFLYG",module=edition==="classic-2.1"?"bridges-castles-bazaars":"castles-bridges";
 let s=createOfficialBaseGame({edition,expansions:["flying-machines",module],experimentalFlying:true,experimentalBuildings:true,seed,shuffleFn:items=>[...items.filter(t=>t!==id),id]});
 assert.equal(s.currentTileId,id);
 const pick=getValidPlacements(s).find(p=>p.x===1&&p.y===0&&p.rotation===0&&p.bridge?.x===1&&p.bridge?.y===0&&p.bridge?.axis==="EW");assert.ok(pick);
 assert.deepEqual(getOfficialFlightOptions(s,pick),["normal"]);
 assert.throws(()=>applyMove(s,{...pick,fly:"normal",maiden:"place"}));
 const actor=s.players[0].id;let next=applyMove(s,{...pick,fly:"normal"});
 assert.equal(next.buildings.bridges.length,1);const t=tileDefinitions(next).get(next.board["1,0"].tileId);
 assert.equal(t.aliasOf,id);assert.equal(t.flightDirection,"W");
 const landing=next.flying.pending?.spots.find(q=>q.type==="road");assert.ok(landing);
 next=applyOfficialFlightLanding(next,actor,landing);assert.equal(next.players[0].meeplesLeft,6);
}
console.log("Flying + Buildings: an actual bridge alias preserves the arrow and physical card, then flight lands on the connected road in both editions; maiden/flight exclusive.");

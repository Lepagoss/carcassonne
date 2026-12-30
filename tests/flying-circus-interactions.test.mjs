import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFlightLanding,getOfficialFlightOptions} from "../src/engine/game.js";
import {rollFlightDistance} from "../src/engine/flying-rules.js";
import {seededRandom} from "../src/engine/deck.js";
import {followersAt} from "../src/engine/pieces.js";
const seed=Array.from({length:100},(_,i)=>"fixture-"+i).find(x=>rollFlightDistance(seededRandom("flight:"+x+":0"))===1);
for(const edition of ["classic-2.1","modern-2025"]){
 const id=edition==="classic-2.1"?"CFLYB":"MFLYB";
 let s=createOfficialBaseGame({edition,expansions:["flying-machines",edition==="classic-2.1"?"under-big-top":"circus-artists"],experimentalFlying:true,experimentalCircus:true,seed,shuffleFn:items=>[...items.filter(t=>t!==id),id]});
 assert.equal(s.currentTileId,id);const actor=s.players[0].id;
 const move={x:1,y:0,rotation:0};const options=getOfficialFlightOptions(s,move);
 assert.deepEqual(options,edition==="classic-2.1"?["normal","ringmaster"]:["normal"]);
 assert.throws(()=>applyMove(s,{...move,fly:"normal",acrobat:{x:1,y:0}}));
 if(edition==="modern-2025"){assert.throws(()=>applyMove(s,{...move,fly:"ringmaster"}));continue;}
 s=applyMove(s,{...move,fly:"ringmaster"});assert.equal(s.players[0].ringmasterLeft,0);assert.equal(s.players[0].meeplesLeft,7);
 s=applyOfficialFlightLanding(s,actor,s.flying.pending.spots.find(o=>o.type==="road"));
 assert.equal(followersAt(s.board["0,0"])[0].piece,"ringmaster");
 assert.equal(s.players[0].ringmasterLeft,0);assert.equal(s.players[0].meeplesLeft,7);
}
console.log("Flying + Circus: classical special figure treated as normal under printed general rule; modern ringmistress limited to the just-placed tile; acrobat alternative excluded.");

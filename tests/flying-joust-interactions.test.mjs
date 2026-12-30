import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove} from "../src/engine/game.js";
import {tournamentSetup} from "../src/engine/joust-rules.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
const options={edition:"modern-2025",expansions:["jousts-crests","inns-cathedrals","traders-builders","dragon-fairy","flying-machines"],
 experimentalJousts:true,experimentalFlying:true,seed:1,players:[{name:"A"},{name:"B"},{name:"C"}]};
const s=createOfficialBaseGame(options);
const extra=[...tileDefinitions(s).values()].filter(t=>["inns-cathedrals","traders-builders","dragon-fairy","flying-machines"].includes(t.expansion)&&t.deckGroup!=="tower"&&!t.personal).reduce((n,t)=>n+t.count,0);
const before=tournamentSetup(3,extra-8),after=tournamentSetup(3,extra);assert.notEqual(before.threshold,after.threshold);
assert.equal(s.joust.stacks.length,after.stacks);assert.equal(s.joust.crownRole,after.crownRole);
const mock=structuredClone(s);mock.joust.prizeActive={playerId:mock.players[mock.currentPlayerIndex].id,final:false};assert.throws(()=>applyMove(mock,{x:1,y:0,rotation:0,fly:"normal"}));
console.log("Flying + Joust: all eight mini land cards affect actual tournament stack/crown threshold; no flight action on prize placements.");

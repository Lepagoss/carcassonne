import assert from "node:assert/strict";
import * as p from "../src/engine/official-profile.js";
import {rulesetKey} from "../src/engine/ruleset-config.js";
const early=[p.enumerateCircusProfiles,p.enumerateCircusTraderProfiles,p.enumerateCircusDragonProfiles,p.enumerateCircusTowerProfiles,p.enumerateCircusCivicProfiles].flatMap(fn=>fn());
const buildings=p.enumerateCircusBuildingProfiles();
const count=p.enumerateCircusBuildingCountProfiles();
const draft=rows=>rows.filter(r=>r.edition==="classic-2.1").map(r=>({...r,classicBazaarMode:"draft"}));
const noSheep=[...early,...p.enumerateCircusCountProfiles(),...p.enumerateCircusJoustProfiles(),...p.enumerateCircusSiegeProfiles(),...buildings,...draft(buildings),...count,...draft(count),...p.enumerateCircusBuildingJoustProfiles(),...p.enumerateCircusBuildingSiegeProfiles()];
const sheepCount=p.enumerateCircusSheepBuildingCountProfiles();
const sheep=[...p.enumerateCircusSheepProfiles(),...p.enumerateCircusSheepCountProfiles(),...p.enumerateCircusSheepJoustProfiles(),...p.enumerateCircusSheepSiegeProfiles(),...p.enumerateCircusSheepBuildingProfiles(),...p.enumerateCircusSheepBuildingDraftProfiles(),...sheepCount,...draft(sheepCount),...p.enumerateCircusSheepBuildingJoustProfiles(),...p.enumerateCircusSheepBuildingSiegeProfiles()];
assert.equal(noSheep.length,24768);
assert.equal(sheep.length,24768);
const keys=new Set();
for(const row of [...noSheep,...sheep]){
 const key=rulesetKey(row);
 assert.ok(!keys.has(key),"Duplicate normalized profile "+key);
 keys.add(key);
}
assert.equal(keys.size,49536);
console.log(JSON.stringify({withoutSheep:noSheep.length,withSheep:sheep.length,distinctNormalizedKeys:keys.size,trainingEligible:0}));

import assert from "node:assert/strict";
import * as p from "../src/engine/official-profile.js";
import {rulesetKey} from "../src/engine/ruleset-config.js";
const early=[p.enumerateFlyingProfiles,p.enumerateFlyingTraderProfiles,p.enumerateFlyingDragonProfiles,p.enumerateFlyingTowerProfiles,p.enumerateFlyingCivicProfiles,p.enumerateFlyingCountProfiles,p.enumerateFlyingJoustProfiles,p.enumerateFlyingSiegeProfiles,p.enumerateFlyingBuildingProfiles,p.enumerateFlyingBuildingDraftProfiles,p.enumerateFlyingSheepProfiles,p.enumerateFlyingCircusProfiles].flatMap(fn=>fn());
const keys=new Set();
for(const row of early){const key=rulesetKey(row);assert.ok(!keys.has(key),key);keys.add(key);}
let extra=0;
for(const [group,expected] of Object.entries(p.FLYING_COMPLEX_GROUPS)){
 const rows=p.enumerateFlyingComplexProfiles(group);assert.equal(rows.length,expected,group);extra+=rows.length;
 for(const row of rows){const key=rulesetKey(row);assert.ok(!keys.has(key),key);keys.add(key);}
}
assert.equal(keys.size,99072);console.log(JSON.stringify({early:early.length,additional:extra,distinctNormalizedKeys:keys.size,trainingEligible:0}));

import assert from 'node:assert/strict';
import {enumerateBuildingsCountProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {rulesetKey} from '../src/engine/ruleset-config.js';
const variants=enumerateBuildingsCountProfiles();assert.equal(variants.length,6336);
const keys=new Set();
for(const p of variants)for(const mode of ["auction","draft"]){
 const row={...p,classicBazaarMode:mode};assert.equal(offlineProfile(row).trainingEligible,false);keys.add(rulesetKey(row));
}
assert.equal(keys.size,12672);
const ids=new Set(await Promise.all([0,575,576,1727,1728,4028,4032,5183,6335].flatMap(i=>["auction","draft"].map(classicBazaarMode=>profileDigest({...variants[i],classicBazaarMode})))));assert.equal(ids.size,18);
console.log("12,672 distinct #8/classic #6 candidate keys, neither Bazaar variant training-eligible; 18 representative manifest digests.");

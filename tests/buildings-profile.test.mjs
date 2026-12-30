import assert from 'node:assert/strict';
import {enumerateBuildingsProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
const profiles=enumerateBuildingsProfiles();assert.equal(profiles.length,144);
const keys=new Set();
for(const p of profiles){const spec=offlineProfile(p);assert.equal(spec.trainingEligible,false);assert.equal(spec.tileManifest.some(t=>t.deckGroup==='overlay'),true);keys.add(await profileDigest(p));}
assert.equal(keys.size,144);assert.equal(profiles.filter(p=>p.expansions.includes('river')).length,72);
console.log('144 profile identities, all explicitly training-ineligible; 72 with River.');

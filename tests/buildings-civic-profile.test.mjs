import assert from 'node:assert/strict';
import {enumerateBuildingsCivicProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
const p=enumerateBuildingsCivicProfiles();assert.equal(p.length,576);
const keys=new Set();
for(const x of p){const profile=offlineProfile(x);assert.equal(profile.trainingEligible,false);keys.add(await profileDigest(x));}
assert.equal(keys.size,576);console.log('576 unique #8 + #5 identities, full prior subset matrix, all training-ineligible.');

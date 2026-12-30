import assert from 'node:assert/strict';
import {enumerateBuildingsBazaarDraftProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
const p=enumerateBuildingsBazaarDraftProfiles();assert.equal(p.length,576);const digests=new Set();
for(const x of p){const profile=offlineProfile(x);assert.equal(profile.profile.classicBazaarMode,'draft');assert.equal(profile.trainingEligible,false);digests.add(await profileDigest(x));}
assert.equal(digests.size,576);console.log('576 no-bidding Bazaar profile identities, all training-ineligible.');

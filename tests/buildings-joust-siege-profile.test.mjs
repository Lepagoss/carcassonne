import assert from 'node:assert/strict';
import {enumerateBuildingsJoustProfiles,enumerateBuildingsSiegeProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {rulesetKey} from '../src/engine/ruleset-config.js';
const p=[...enumerateBuildingsJoustProfiles(),...enumerateBuildingsSiegeProfiles()];assert.equal(p.length,1440);
const k=new Set();for(const q of p){assert.equal(offlineProfile(q).trainingEligible,false);k.add(rulesetKey(q));}
assert.equal(k.size,1440);
assert.equal(new Set(await Promise.all([0,575,576,1007,1008,1439].map(i=>profileDigest(p[i])))).size,6);
assert.throws(()=>offlineProfile({edition:'modern-2025',playerCount:2,expansions:['castles-bridges','jousts-crests','sieges-defenders'],experimentalBuildings:true,experimentalJousts:true,experimentalSiege:true}));
console.log('1,440 distinct #8 modern tournament and siege identities; incompatible double starting boards remain gated; all training-ineligible.');

import assert from "node:assert/strict";
import {enumerateOfflineProfiles,enumerateDoubleRiverCandidates,enumerateModernTowerCandidates,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
const profiles=enumerateOfflineProfiles();
assert.equal(profiles.length,396);
const hashes=new Set();
for(const s of profiles){
 const profile=offlineProfile(s);
 assert.equal(profile.trainingEligible,false);
 const expected=72+(s.expansions.includes("tower")?18:0)+(s.expansions.includes("dragon-fairy")?26:0)+(s.expansions.includes("princess-dragon")?30:0)+(s.expansions.includes("river")?12:0)+(s.expansions.includes("inns-cathedrals")?
   s.edition==="classic-2.1"?18:s.expansions.includes("river")?24:23:0)+(s.expansions.includes("traders-builders")?s.edition==="classic-2.1"?24:s.expansions.includes("river")?24:23:0);
 assert.equal(profile.tileManifest.reduce((sum,t)=>sum+t.count,0),expected);
 const hash=await profileDigest(s);assert.match(hash,/^[0-9a-f]{64}$/);assert.ok(!hashes.has(hash));hashes.add(hash);
 assert.equal(await profileDigest({...s,expansions:[...s.expansions].reverse()}),hash);
}
assert.throws(()=>offlineProfile({edition:"modern-2025",expansions:["dragon-fairy","river"],playerCount:2}));
console.log("396 distinct experimental profile digests; training remains fail-closed.");

const provisional=enumerateDoubleRiverCandidates();assert.equal(provisional.length,36);
for(const cfg of provisional){
 const spec=offlineProfile(cfg);assert.equal(spec.trainingEligible,false);assert.match(spec.reason,/Provisional/);
 assert.equal(spec.tileManifest.reduce((n,t)=>n+t.count,0),72+26+15+(cfg.expansions.includes("inns-cathedrals")?24:0)+(cfg.expansions.includes("traders-builders")?24:0));
 const digest=await profileDigest(cfg);assert.ok(!hashes.has(digest));hashes.add(digest);
}
assert.equal(hashes.size,432);console.log("36 opt-in double River candidate digests; 432 including provisional profiles.");

const towerCandidates=enumerateModernTowerCandidates();assert.equal(towerCandidates.length,144);
assert.throws(()=>offlineProfile({edition:"modern-2025",expansions:["towers-thieves"],playerCount:2}));
for(const cfg of towerCandidates){
 const spec=offlineProfile(cfg);assert.equal(spec.trainingEligible,false);assert.match(spec.reason,/Provisional/);
 const r=cfg.expansions.includes("river"),d=cfg.expansions.includes("dragon-fairy");
 const expected=72+(r?(d?15:12):0)+(d?26:0)+(r?18:17)+(cfg.expansions.includes("inns-cathedrals")?(r?24:23):0)+(cfg.expansions.includes("traders-builders")?(r?24:23):0);
 assert.equal(spec.tileManifest.reduce((n,t)=>n+t.count,0),expected);
 const digest=await profileDigest(cfg);assert.ok(!hashes.has(digest));hashes.add(digest);
}
assert.equal(hashes.size,576);console.log("144 opt-in modern Tower candidates; 576 total profiles including distinct provisional combinations.");

import {enumerateClassicAbbeyCandidates} from "../src/engine/official-profile.js";
const civicCandidates=enumerateClassicAbbeyCandidates();assert.equal(civicCandidates.length,288);
assert.throws(()=>offlineProfile({edition:"classic-2.1",expansions:["abbey-mayor"],playerCount:2}));
for(const cfg of civicCandidates){
 const spec=offlineProfile(cfg);assert.equal(spec.trainingEligible,false);assert.match(spec.reason,/Provisional/);
 const expected=72+12+(cfg.expansions.includes("river")?12:0)+(cfg.expansions.includes("inns-cathedrals")?18:0)+(cfg.expansions.includes("traders-builders")?24:0)+(cfg.expansions.includes("princess-dragon")?30:0)+(cfg.expansions.includes("tower")?18:0);
 assert.equal(spec.tileManifest.reduce((n,t)=>n+t.count,0),expected);
 assert.equal(spec.tileManifest.find(t=>t.id==="CIV-ABBEY").personal,true);
 const digest=await profileDigest(cfg);assert.ok(!hashes.has(digest));hashes.add(digest);
}
assert.equal(hashes.size,864);
console.log("288 provisional classic Abbey candidates, 864 distinct including all previous profiles.");

import {enumerateModernCivicCandidates} from "../src/engine/official-profile.js";
const modernCivic=enumerateModernCivicCandidates();assert.equal(modernCivic.length,288);
assert.throws(()=>offlineProfile({edition:"modern-2025",expansions:["messengers-mayors"],playerCount:2}));
for(const cfg of modernCivic){
 const spec=offlineProfile(cfg);assert.equal(spec.trainingEligible,false);assert.match(spec.reason,/Provisional/);
 const r=cfg.expansions.includes("river"),d=cfg.expansions.includes("dragon-fairy");
 const expected=72+(r?12:11)+(r?(d?15:12):0)+(d?26:0)+(cfg.expansions.includes("towers-thieves")?(r?18:17):0)+(cfg.expansions.includes("inns-cathedrals")?(r?24:23):0)+(cfg.expansions.includes("traders-builders")?(r?24:23):0);
 assert.equal(spec.tileManifest.reduce((n,t)=>n+t.count,0),expected);
 assert.equal(spec.tileManifest.find(t=>t.id==="CIV-TOWN-HALL").personal,true);
 const digest=await profileDigest(cfg);assert.ok(!hashes.has(digest));hashes.add(digest);
}
assert.equal(hashes.size,1152);console.log("288 provisional modern civic candidates; 1152 total profiles including prior candidates.");

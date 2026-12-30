import assert from "node:assert/strict";
import {enumerateOfflineProfiles,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
const profiles=enumerateOfflineProfiles();
assert.equal(profiles.length,252);
const hashes=new Set();
for(const s of profiles){
 const profile=offlineProfile(s);
 assert.equal(profile.trainingEligible,false);
 const expected=72+(s.expansions.includes("dragon-fairy")?26:0)+(s.expansions.includes("princess-dragon")?30:0)+(s.expansions.includes("river")?12:0)+(s.expansions.includes("inns-cathedrals")?
   s.edition==="classic-2.1"?18:s.expansions.includes("river")?24:23:0)+(s.expansions.includes("traders-builders")?s.edition==="classic-2.1"?24:s.expansions.includes("river")?24:23:0);
 assert.equal(profile.tileManifest.reduce((sum,t)=>sum+t.count,0),expected);
 const hash=await profileDigest(s);assert.match(hash,/^[0-9a-f]{64}$/);assert.ok(!hashes.has(hash));hashes.add(hash);
 assert.equal(await profileDigest({...s,expansions:[...s.expansions].reverse()}),hash);
}
assert.throws(()=>offlineProfile({edition:"modern-2025",expansions:["dragon-fairy","river"],playerCount:2}));
console.log("252 distinct experimental profile digests; training remains fail-closed.");

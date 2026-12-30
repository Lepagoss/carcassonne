import assert from "node:assert/strict";
import {enumerateMessageComplexProfiles,FLYING_COMPLEX_GROUPS} from "../src/engine/official-profile.js";
import {normalizeRuleset} from "../src/engine/ruleset-config.js";
const seen=new Set(),sizes={};
for(const g of Object.keys(FLYING_COMPLEX_GROUPS)){
 const rows=enumerateMessageComplexProfiles(g);sizes[g]=rows.length;
 for(const p of rows){
  const key=JSON.stringify(normalizeRuleset(p));assert.ok(!seen.has(key),g+" repeated normalized identity");
  assert.ok(!p.expansions.includes("tower"));
  if(p.expansions.includes("bridges-castles-bazaars"))assert.equal(p.classicBazaarMode,"draft");
  seen.add(key);
 }
}
assert.equal(seen.size,71424);
console.log(JSON.stringify({distinct:seen.size,sizes}));

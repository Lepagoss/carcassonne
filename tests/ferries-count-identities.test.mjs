import assert from "node:assert/strict";
import {enumerateFerryCountProfiles} from "../src/engine/official-profile.js";
import {normalizeRuleset} from "../src/engine/ruleset-config.js";
const a=enumerateFerryCountProfiles(),s=new Set();
for(const p of a){const key=JSON.stringify(normalizeRuleset(p));assert.ok(!s.has(key));s.add(key);assert.ok(!(p.expansions.includes("messages-mini")&&p.expansions.includes("tower")));}
assert.equal(s.size,19008);console.log("19008 distinct Ferry+Count rule identities; unresolved Tower/Message gate retained.");

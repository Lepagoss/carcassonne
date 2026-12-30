import assert from "node:assert/strict";
import { expansionCatalog, normalizeRuleset, rulesetKey, initialCurriculum } from "../src/engine/ruleset-config.js";
const c="classic-2.1",m="modern-2025";
assert.equal(expansionCatalog(c).length,12);
assert.equal(expansionCatalog(m).length,13);
assert.ok([c,m].every(edition=>expansionCatalog(edition).some(x=>x.id==="flying-machines"&&x.status==="planned")));
assert.ok(!expansionCatalog(c).some(x=>x.id==="sieges-defenders"));
assert.ok(!expansionCatalog(m).some(x=>x.id==="count-king-robber"));
assert.throws(()=>normalizeRuleset({edition:c,playerCount:2,expansions:["dragon-fairy"]}));
assert.throws(()=>normalizeRuleset({edition:"mixed",playerCount:2}));
assert.throws(()=>normalizeRuleset({edition:c,playerCount:6,expansions:["river"]}));
assert.equal(normalizeRuleset({edition:c,playerCount:6,expansions:["inns-cathedrals"]}).playerCount,6);
assert.throws(()=>normalizeRuleset({edition:c,playerCount:2,expansions:["river","river"]}));
assert.throws(()=>normalizeRuleset({edition:c,playerCount:2,expansions:["river","count-king-robber"],classicStart:"river-ii"}));
assert.equal(normalizeRuleset({edition:c,playerCount:2,expansions:["count-king-robber"],classicStart:"river-ii"}).start,"river-ii");
assert.equal(normalizeRuleset({edition:c,playerCount:2,expansions:["river","count-king-robber"],classicStart:"river-i-ii"}).start,"river-i-ii");
assert.throws(()=>normalizeRuleset({edition:c,playerCount:2,expansions:["count-king-robber"],classicStart:"river-i-ii"}));
assert.throws(()=>normalizeRuleset({edition:c,playerCount:2,expansions:["river","count-king-robber"],classicStart:"count-city"}));
assert.throws(()=>normalizeRuleset({edition:m,playerCount:2,classicStart:"count-city"}));
const a={edition:c,playerCount:3,expansions:["river","abbot"]}, b={...a,expansions:["abbot","river"]};
assert.equal(rulesetKey(a),rulesetKey(b));
assert.notEqual(rulesetKey(a),rulesetKey({...a,edition:m}));
for(const edition of [c,m]){
 const variants=initialCurriculum(edition);
 assert.equal(variants.length,64);
 assert.equal(initialCurriculum(edition,{sixthPlayer:true}).length,72);
 assert.ok(variants.every(x=>x.playable===false&&x.status==="planned"));
 assert.equal(new Set(variants.map(x=>x.edition+":"+x.playerCount+":"+x.expansions.join("+"))).size,64);
}
console.log("Ruleset draft selection: PASS (separate editions and 128 first-stage plans; no live enablement).");


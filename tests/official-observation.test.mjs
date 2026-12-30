import assert from "node:assert/strict";
import {createOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getValidPlacements,getValidMeepleSpots,previewMove} from "../src/engine/index.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";
import {initDragonState,removeModernFive} from "../src/engine/dragon-rules.js";
const session=createOfficialSession({edition:"modern-2025",expansions:["abbot","inns-cathedrals","traders-builders"],seed:23});
const a=initDragonState(session.state),b=structuredClone(a);
const apart=removeModernFive(a.deck),bpart=removeModernFive([...b.deck].reverse());
a.deck=apart.landDeck;a.hiddenRemoved=apart.hiddenRemoved;
b.deck=bpart.landDeck;b.hiddenRemoved=bpart.hiddenRemoved;
assert.notDeepEqual(a.hiddenRemoved,b.hiddenRemoved);
a.futurePrivate="a";b.futurePrivate="b";
a.fantasy.futureHiddenId="secret-a";b.fantasy.futureHiddenId="secret-b";
// Pure synthetic fixture: no actual modern Dragon profile admitted yet.
const av=publicOfficialState({...session,state:a}),bv=publicOfficialState({...session,state:b});
assert.deepEqual(av,bv);
assert.equal(JSON.stringify(av),JSON.stringify(bv));
assert.equal(av.hiddenRemovalCount,5);
assert.ok(!("hiddenRemoved" in av)&&!("deck" in av)&&!("futurePrivate" in av)&&!("futureHiddenId" in av.fantasy));
const positions=getValidPlacements(av);
assert.deepEqual(positions,getValidPlacements(bv));
for(const p of positions){
 assert.deepEqual(getValidMeepleSpots(av,p),getValidMeepleSpots(bv,p));
 for(const m of [null,...getValidMeepleSpots(av,p)])assert.deepEqual(previewMove(av,{...p,meeple:m}),previewMove(bv,{...p,meeple:m}));
}
function policyFixture(view,seed){
 // Test a deterministic bounded decision over independently sampled worlds.
 const choices=getValidPlacements(view);
 const world=sampleOfficialLand(view,seed);
 return {move:choices[world.deck[0].charCodeAt(0)%choices.length],world};
}
for(let seed=0;seed<12;seed++){
 const x=policyFixture(av,seed),y=policyFixture(bv,seed);
 assert.deepEqual(x,y);
 assert.equal(x.world.deck.length,a.deck.length);
 assert.equal(x.world.hiddenRemoved.length,5);
 assert.deepEqual([...x.world.deck,...x.world.hiddenRemoved].sort(),session.state.deck.slice().sort());
}
console.log("Public observation and sampled policy fixture invariant across different hidden removals (synthetic modern state).");

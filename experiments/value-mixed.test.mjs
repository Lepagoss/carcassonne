import assert from "node:assert/strict";
import { createGame, applyMove, getValidPlacements } from "../src/engine/index.js";
import { choose, rng, features, publicCopy, play } from "./value-mixed.mjs";
const s=createGame({seed:"hidden",players:[{name:"A"},{name:"B"},{name:"C"},{name:"D"},{name:"E"}]});
const perm={...s,deck:s.deck.slice().reverse()};
assert.deepEqual(features(s),features(perm));
assert.deepEqual(publicCopy(s).deck,publicCopy(perm).deck);
for(const kind of ["random","builder","farmer","attacker"]){
 const a=choose(s,rng(40),kind);
 assert.deepEqual(a,choose(perm,rng(40),kind));
 assert.ok(getValidPlacements(s).some(p=>p.x===a.x&&p.y===a.y&&p.rotation===a.rotation));
 assert.doesNotThrow(()=>applyMove(s,a));
}
for(let n=2;n<=5;n++){
 const a=play(8,n,Array(n).fill("random"));
 assert.equal(a.y.length,n);assert.ok(Math.abs(a.y.reduce((x,y)=>x+y,0)-1)<1e-10);
 assert.deepEqual(a,play(8,n,Array(n).fill("random")));
}
console.log("mixed value features/legal moves/hidden-order invariance: PASS");

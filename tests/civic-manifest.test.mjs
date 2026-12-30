import assert from "node:assert/strict";
import {CLASSIC_CIVIC,MODERN_CIVIC,CIVIC_PERSONAL_COUNTS} from "../data/tiles-civic.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {inspectFeatures} from "../src/engine/scoring.js";
import {civicStrength} from "../src/engine/civic-rules.js";
assert.equal(CLASSIC_CIVIC.length,12);
assert.equal(MODERN_CIVIC.length,12);
assert.equal(MODERN_CIVIC.filter(t=>t.deckGroup==="river").length,1);
assert.ok(CLASSIC_CIVIC.every(t=>t.deckGroup==="land"));
assert.deepEqual(Object.values(CIVIC_PERSONAL_COUNTS).map(x=>x.physicalCount),[6,6]);
for(const t of [...CLASSIC_CIVIC,...MODERN_CIVIC]){
 const cs=[],rs=[],fs=[];
 for(const [d,kind] of Object.entries(t.edges)){assert.ok(["C","R","F","W"].includes(kind));if(kind==="C")cs.push(d);else{if(kind==="R")rs.push(d);fs.push(d+"0",d+"1");}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),cs.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),rs.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),fs.sort(),t.id);
 const map=new Map([[t.id,t]]);
 for(const f of t.fields)for(const id of f.touchesCities)assert.ok(t.cities.some(c=>c.id===id),t.id);
 for(const r of t.roads){assert.ok(Array.isArray(r.ends),t.id);for(const e of r.ends)assert.ok((e.type==="road"?t.roads:t.cities).some(p=>p.id===e.segmentId),t.id);}
 for(let rotation=0;rotation<4;rotation++){let index=buildFeatures({"0,0":{x:0,y:0,tileId:t.id,rotation,meeple:null}},map);for(const x of [...t.roads,...t.cities,...t.fields])assert.ok(index.features.has(index.bySegment.get(segmentKey(0,0,x.id))),t.id);}
}
for(const t of [CLASSIC_CIVIC[1],MODERN_CIVIC[1]]){assert.equal(t.cities.length,2);assert.equal(t.fields.length,2);assert.ok(t.fields.every(f=>!f.ports.length&&f.touchesCities.length===2));}
assert.deepEqual(CLASSIC_CIVIC.find(t=>t.id==="CABL").fields.map(f=>f.ports),[["N0"],["N1"],["S0","S1"]]);
assert.equal(CLASSIC_CIVIC.find(t=>t.id==="CABM").roads.length,1);
assert.deepEqual(MODERN_CIVIC.find(t=>t.id==="MMML").fields.map(f=>f.ports),[["N0","N1"],["S0"],["S1"]]);
// Inject a fixture only into this test process; public profile factory does not admit civic yet.
for(const [edition,t] of [["classic-2.1",CLASSIC_CIVIC[2]],["modern-2025",MODERN_CIVIC[2]]]){
 const state={version:2,ruleset:{edition,expansions:[]},players:[{id:"p1"}],board:{"0,0":{x:0,y:0,tileId:t.id,rotation:0,meeple:null}}};
 const defs=tileDefinitions(state);defs.set(t.id,t);
 try{const city=[...inspectFeatures(state)].find(f=>f.type==="city");assert.equal(city.shields,2);assert.equal(city.points,3);assert.equal(civicStrength(state,city,{piece:"mayor"}),edition==="classic-2.1"?2:0);}
 finally{defs.delete(t.id);}
}
console.log("Civic inventories: 12 classic and 11+1 modern land cards, six personal copies per edition, explicit road ends, both shield counts, topology and rotations passed.");

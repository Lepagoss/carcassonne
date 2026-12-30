import assert from "node:assert/strict";
import {CLASSIC_TOWER,MODERN_TOWERS_THIEVES} from "../data/tiles-tower.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
assert.equal(CLASSIC_TOWER.length,17);
assert.equal(CLASSIC_TOWER.reduce((n,t)=>n+t.count,0),18);
assert.ok(CLASSIC_TOWER.every(t=>t.towerFoundation));
assert.equal(MODERN_TOWERS_THIEVES.length,18);
assert.equal(MODERN_TOWERS_THIEVES.filter(t=>t.deckGroup==="tower").length,5);
assert.equal(MODERN_TOWERS_THIEVES.filter(t=>t.deckGroup==="river").length,1);
assert.deepEqual(MODERN_TOWERS_THIEVES.filter(t=>t.deckGroup==="land").map(t=>t.thiefValue).sort(),[2,2,3,3,3,4,4,4,5,5,6,7]);
for(const t of [...CLASSIC_TOWER,...MODERN_TOWERS_THIEVES]){
 const cs=[],rs=[],fs=[];
 for(const [d,kind] of Object.entries(t.edges)){assert.ok(["C","R","F","W"].includes(kind));if(kind==="C")cs.push(d);else{if(kind==="R")rs.push(d);fs.push(d+"0",d+"1");}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),cs.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),rs.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),fs.sort(),t.id);
 const map=new Map([[t.id,t]]);
 for(let rotation=0;rotation<4;rotation++){let index=buildFeatures({"0,0":{x:0,y:0,tileId:t.id,rotation,meeple:null}},map);for(const x of [...t.roads,...t.cities,...t.fields])assert.ok(index.features.has(index.bySegment.get(segmentKey(0,0,x.id))));}
}
for(const t of [CLASSIC_TOWER[0],MODERN_TOWERS_THIEVES[0]]){assert.equal(t.cities.length,1);assert.equal(t.roads.length,1);assert.equal(t.fields.length,4);}
assert.equal(MODERN_TOWERS_THIEVES.at(-1).fields.length,1);
console.log("Tower inventories: classic 17/18 tiles, modern 12 thieves + 1 river + 5 separate towers; printed values and all rotations pass.");

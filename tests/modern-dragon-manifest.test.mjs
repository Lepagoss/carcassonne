import assert from "node:assert/strict";
import {MODERN_DRAGON_FAIRY as tiles} from "../data/tiles-dragon-fairy.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
const map=new Map(tiles.map(t=>[t.id,t]));assert.equal(map.size,26);
const counts={hoard:0,dragon:0,portal:0,plain:0};
for(const t of tiles){
 assert.equal(t.count,1);counts[t.symbol??"plain"]++;
 const c=[],r=[],f=[];
 for(const [d,kind] of Object.entries(t.edges)){assert.ok(["C","R","F"].includes(kind));if(kind==="C")c.push(d);else{if(kind==="R")r.push(d);f.push(d+"0",d+"1");}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),c.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),r.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),f.sort(),t.id);
 for(const x of t.fields)for(const id of x.touchesCities)assert.ok(t.cities.some(m=>m.id===id));
 for(let rotation=0;rotation<4;rotation++){
  const index=buildFeatures({"0,0":{x:0,y:0,tileId:t.id,rotation,meeple:null}},map);
  for(const x of [...t.roads,...t.cities,...t.fields])assert.ok(index.features.has(index.bySegment.get(segmentKey(0,0,x.id))));
 }
}
assert.deepEqual(counts,{hoard:6,dragon:10,portal:6,plain:4});
assert.equal(tiles.filter(t=>t.garden).length,1);assert.equal(tiles.filter(t=>t.monastery).length,2);
assert.equal(tiles.flatMap(t=>t.cities).filter(c=>c.shield).length,2);
assert.equal(map.get("MDFF").fields[0].ports.length,0);
assert.equal(map.get("MDFP").roads.length,1);assert.equal(map.get("MDFP").fields.length,2);
assert.equal(map.get("MDFV").roads.length,2);assert.equal(map.get("MDFV").fields.length,3);
console.log("Modern Dragon manifest: 26 normal cards, 6 hoards/10 dragon/6 portal/4 plain, all rotations validated.");

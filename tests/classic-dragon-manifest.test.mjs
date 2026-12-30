import assert from "node:assert/strict";
import {CLASSIC_PRINCESS_DRAGON as tiles} from "../data/tiles-princess-dragon.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
const map=new Map(tiles.map(t=>[t.id,t]));
assert.equal(map.size,29);
assert.equal(tiles.reduce((n,t)=>n+t.count,0),30);
const symbolCounts={princess:0,dragon:0,portal:0,volcano:0};
for(const t of tiles){
 symbolCounts[t.symbol]+=t.count;
 const cities=[],roads=[],ports=[];
 for(const [d,kind] of Object.entries(t.edges)){
  assert.ok(["C","R","F"].includes(kind));
  if(kind==="C")cities.push(d);
  else {if(kind==="R")roads.push(d);ports.push(d+"0",d+"1");}
 }
 assert.deepEqual(t.cities.flatMap(c=>c.edges).sort(),cities.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(r=>r.edges).sort(),roads.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(f=>f.ports).sort(),ports.sort(),t.id);
 const ids=[...t.cities,...t.roads,...t.fields].map(p=>p.id);
 assert.equal(ids.length,new Set(ids).size,t.id);
 for(const f of t.fields)for(const id of f.touchesCities)assert.ok(t.cities.some(c=>c.id===id),t.id);
 if(t.symbol==="princess")assert.ok(t.cities.some(c=>c.id===t.princessSegmentId),t.id);
 assert.equal(t.isStart,undefined);
}
assert.deepEqual(symbolCounts,{princess:6,dragon:12,portal:6,volcano:6});
assert.equal(tiles.filter(t=>t.garden).length,2);
assert.equal(tiles.filter(t=>t.monastery).length,2);
assert.equal(tiles.flatMap(t=>t.cities).filter(c=>c.shield).length,1);
assert.deepEqual(map.get("CPDF").fields[0].ports,[]);
assert.deepEqual(map.get("CPDF").fields[0].touchesCities,["c1","c2"]);
assert.equal(map.get("CPDQ").roads.length,1);
assert.equal(map.get("CPDQ").fields.length,2);
assert.equal(map.get("CPDW").roads.length,2);
assert.equal(map.get("CPDW").fields.length,3);
for(const tile of tiles)for(let rotation=0;rotation<4;rotation++){
 const index=buildFeatures({"0,0":{x:0,y:0,tileId:tile.id,rotation,meeple:null}},map);
 for(const part of [...tile.roads,...tile.cities,...tile.fields]){
   const root=index.bySegment.get(segmentKey(0,0,part.id));
   assert.ok(root&&index.features.has(root),tile.id+" "+part.id);
 }
}
console.log("Classic dragon manifest: 29 types, 30 tiles, 6 princess/12 dragon/6 portal/6 volcano; all rotations and segment invariants.");

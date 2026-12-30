import assert from 'node:assert/strict';
import {CLASSIC_CIRCUS as classic,MODERN_CIRCUS as modern} from '../data/tiles-circus.js';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
const sum=(list,fn=()=>true)=>list.filter(fn).reduce((n,t)=>n+t.count,0);
for(const list of [classic,modern]){assert.equal(list.length,16);assert.equal(sum(list),20);assert.equal(sum(list,t=>t.acrobatSite),8);assert.equal(sum(list,t=>t.circusSite),12);assert.equal(sum(list,t=>t.garden),2);}
assert.equal(sum(classic,t=>t.deckGroup==='river'),0);assert.equal(sum(modern,t=>t.deckGroup==='river'),1);assert.equal(sum(modern,t=>t.circusSite&&t.deckGroup==='land'),11);
const defs=new Map([...classic,...modern].map(t=>[t.id,t]));assert.equal(defs.size,32);
for(const t of defs.values()){
 const c=[],r=[],f=[];for(const [d,kind] of Object.entries(t.edges)){if(kind==='C')c.push(d);else {if(kind==='R')r.push(d);f.push(d+'0',d+'1');}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),c.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),r.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),f.sort(),t.id);
 for(const x of t.fields)for(const id of x.touchesCities)assert.ok(t.cities.some(m=>m.id===id),t.id);
 for(const road of t.roads){assert.equal(road.edges.length,1,t.id);for(const end of road.ends)assert.ok(t.roads.some(p=>p.id===end.segmentId&&p.id!==road.id),t.id);}
 for(let rotation=0;rotation<4;rotation++){
  const g=buildFeatures({'0,0':{x:0,y:0,tileId:t.id,rotation,meeple:null}},defs);
  for(const p of [...t.roads,...t.cities,...t.fields])assert.ok(g.features.has(g.bySegment.get(segmentKey(0,0,p.id))));
  assert.equal(new Set(t.roads.map(p=>g.bySegment.get(segmentKey(0,0,p.id)))).size,t.roads.length);
 }
}
assert.equal(defs.get('CCIRO').fields.filter(f=>!f.ports.length).length,1);assert.equal(defs.get('MCIRO').fields.filter(f=>!f.ports.length).length,0);
assert.equal(defs.get('MCIRL').circusSite,true);assert.equal(defs.get('MCIRL').acrobatSite,undefined);
console.log('40 physical #10 cards, 32 faces, 128 rotations, all ports/road ends/counts; independent geometry review still required.');

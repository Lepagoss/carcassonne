import assert from 'node:assert/strict';
import {CLASSIC_BUILDINGS as classic,MODERN_BUILDINGS as modern} from '../data/tiles-buildings.js';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
import {bridgeVariantsFor} from '../src/engine/buildings-rules.js';
const sum=(list,fn=()=>true)=>list.filter(fn).reduce((n,t)=>n+t.count,0);
assert.equal(sum(classic),12);assert.equal(classic.length,11);assert.equal(sum(classic,t=>t.bazaar),8);
assert.equal(sum(classic,t=>t.garden),2);assert.equal(sum(classic,t=>t.roads.some(r=>r.inn)),2);
assert.equal(sum(modern),16);assert.equal(modern.length,16);assert.equal(sum(modern,t=>t.deckGroup==='river'),1);assert.equal(sum(modern,t=>t.garden),1);assert.equal(sum(modern,t=>t.bazaar),0);
const defs=new Map([...classic,...modern].map(t=>[t.id,t]));assert.equal(defs.size,27);
for(const t of defs.values()){
 const c=[],r=[],f=[];for(const [d,kind] of Object.entries(t.edges)){assert.ok(['C','F','R','W'].includes(kind));if(kind==='C')c.push(d);else{if(kind==='R')r.push(d);f.push(d+'0',d+'1');}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),c.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),r.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),f.sort(),t.id);
 for(const x of t.fields)for(const id of x.touchesCities)assert.ok(t.cities.some(m=>m.id===id),t.id);
 for(const road of t.roads)for(const end of road.ends)assert.ok((end.type==='city'?t.cities:t.roads).some(p=>p.id===end.segmentId),t.id);
 for(let rotation=0;rotation<4;rotation++){const g=buildFeatures({'0,0':{x:0,y:0,tileId:t.id,rotation,meeple:null}},defs);for(const p of [...t.roads,...t.cities,...t.fields])assert.ok(g.features.has(g.bySegment.get(segmentKey(0,0,p.id))));}
}
for(const id of ['MBC','MBD','MBE','MBF','MBI']){const t=defs.get(id);assert.equal(t.roads.length,2);assert.notEqual(t.roads[0].id,t.roads[1].id);}
for(const id of ['MBC','MBD','MBE','MBF','MBP'])assert.equal(defs.get(id).fields.length,3);
assert.deepEqual(defs.get('MBP').fields.map(f=>f.touchesCities),[['c1'],['c1'],['c2']]);
assert.equal(defs.get('CBH').cities.length,3);assert.equal(defs.get('CBD').count,2);assert.equal(defs.get('CBG').monastery,true);
for(const b of bridgeVariantsFor([...defs.values()])){const original=defs.get(b.aliasOf);assert.equal(b.count,0);assert.deepEqual(b.fields,original.fields);assert.equal(b.roads.length,original.roads.length+1);}
console.log('28 physical cards, 27 faces, 108 rotations; exact copies, special roads, inns, gardens, and optional River checked; independent topology review pending.');

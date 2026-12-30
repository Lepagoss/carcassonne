import assert from 'node:assert/strict';
import {CLASSIC_SHEEP as classic,MODERN_SHEEP as modern} from '../data/tiles-sheep.js';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
import {bridgeVariantsFor} from '../src/engine/bridge-overlay.js';
const sum=(list,fn=()=>true)=>list.filter(fn).reduce((n,t)=>n+t.count,0);
assert.equal(sum(classic),18);assert.equal(classic.length,16);assert.equal(sum(classic,t=>t.hill),8);assert.equal(sum(classic,t=>t.vineyard),8);assert.equal(sum(classic,t=>t.garden),1);
assert.equal(sum(modern),19);assert.equal(modern.length,19);assert.equal(sum(modern,t=>t.geese),10);assert.equal(sum(modern,t=>t.vineyard),8);assert.equal(sum(modern,t=>t.deckGroup==='river'),1);assert.equal(sum(modern,t=>t.hill),0);assert.equal(sum(modern,t=>t.garden),0);
const defs=new Map([...classic,...modern].map(t=>[t.id,t]));assert.equal(defs.size,35);
for(const t of defs.values()){
 const c=[],r=[],f=[];for(const [d,kind] of Object.entries(t.edges)){assert.ok(['C','F','R','W'].includes(kind));if(kind==='C')c.push(...[0,1,2,3].map(q=>d+q));else {if(kind==='R')r.push(d);f.push(d+'0',d+'1');}}
 const cityPorts=t.cities.flatMap(x=>x.cityPorts??x.edges.flatMap(d=>[0,1,2,3].map(q=>d+q)));
 assert.deepEqual(cityPorts.sort(),c.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),r.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),f.sort(),t.id);
 for(const x of t.cities)if(x.cityPorts)assert.deepEqual([...new Set(x.cityPorts.map(p=>p[0]))].sort(),x.edges.slice().sort(),t.id);
 for(const x of t.fields)for(const id of x.touchesCities)assert.ok(t.cities.some(m=>m.id===id),t.id);
 for(const road of t.roads)for(const end of road.ends)assert.ok((end.type==='city'?t.cities:t.roads).some(p=>p.id===end.segmentId),t.id);
 for(let rotation=0;rotation<4;rotation++){
  const g=buildFeatures({'0,0':{x:0,y:0,tileId:t.id,rotation,meeple:null}},defs);
  for(const p of [...t.roads,...t.cities,...t.fields])assert.ok(g.features.has(g.bySegment.get(segmentKey(0,0,p.id))));
 }
}
for(const a of bridgeVariantsFor([...defs.values()])){const b=defs.get(a.aliasOf);assert.equal(a.count,0);assert.deepEqual(a.cities,b.cities);assert.deepEqual(a.fields,b.fields);assert.equal(a.roads.length,b.roads.length+1);}
const pair=(a,b)=>buildFeatures({'0,0':{x:0,y:0,tileId:a,rotation:0},'1,0':{x:1,y:0,tileId:b,rotation:2}},defs);
const cities=i=>[...i.features.values()].filter(f=>f.type==='city'),fields=i=>[...i.features.values()].filter(f=>f.type==='field');
assert.equal(cities(pair('CSHL','CSHL')).length,1);assert.equal(cities(pair('MSHL-geese','MSHL-vineyard')).length,2);
assert.equal(cities(pair('CSHK','CSHK')).length,2);assert.equal(fields(pair('CSHK','CSHK')).length,2);
console.log('37 physical #9 cards, 35 distinct faces, 140 rotations, counts and split seams tested; independent topology and gameplay gate.');

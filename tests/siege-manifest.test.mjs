import assert from 'node:assert/strict';
import {MODERN_SIEGE_TILES as tiles} from '../data/tiles-siege.js';
import {siegeFortressCells,SIEGE_FORTRESS_DEFINITIONS,FORTRESS_SOURCE,FORTRESS_LAKE} from '../data/siege-setup-graph.js';
import {MODERN_RIVER} from '../data/tiles-river.js';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
import {oppositeDir,getNeighbor,getRotatedEdges} from '../src/engine/geometry.js';
const defs=new Map([...tiles,...SIEGE_FORTRESS_DEFINITIONS,...MODERN_RIVER].map(t=>[t.id,t]));assert.equal(tiles.length,18);assert.equal(tiles.filter(t=>t.deckGroup==='river').length,1);
for(const t of tiles){const c=[],r=[],f=[];assert.equal(t.count,1);for(const [d,kind] of Object.entries(t.edges)){assert.ok(['C','F','R','W'].includes(kind));if(kind==='C')c.push(d);else{if(kind==='R')r.push(d);f.push(d+'0',d+'1');}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),c.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),r.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),f.sort(),t.id);
 for(const x of t.fields)for(const id of x.touchesCities)assert.ok(t.cities.some(m=>m.id===id));
 for(const road of t.roads)for(const end of road.ends)assert.ok((end.type==='city'?t.cities:t.roads).some(p=>p.id===end.segmentId));
 for(let rotation=0;rotation<4;rotation++){const g=buildFeatures({'0,0':{x:0,y:0,tileId:t.id,rotation,meeple:null}},defs);for(const p of [...t.roads,...t.cities,...t.fields])assert.ok(g.features.has(g.bySegment.get(segmentKey(0,0,p.id))));}
}
const b=siegeFortressCells();assert.equal(Object.keys(b).length,12);const graph=buildFeatures(b,defs);const cities=[...graph.features.values()].filter(f=>f.type==='city'),fields=[...graph.features.values()].filter(f=>f.type==='field'),roads=[...graph.features.values()].filter(f=>f.type==='road');
assert.equal(cities.length,4);assert.equal(fields.length,6);assert.equal(roads.length,4);assert.equal(cities.filter(f=>!f.openEdges).length,1);const complete=graph.bySegment.get(segmentKey(0,0,'fortress'));assert.ok(fields.every(f=>f.cities.has(complete)));assert.equal(graph.features.get(complete).segments.length,12);
for(const p of [FORTRESS_SOURCE,FORTRESS_LAKE])b[p.x+','+p.y]=p;
for(const cell of Object.values(b))for(const d of ['N','E','S','W']){const other=getNeighbor(cell.x,cell.y,d),there=b[other.x+','+other.y];if(there)assert.equal(getRotatedEdges(defs.get(cell.tileId),cell.rotation)[d],getRotatedEdges(defs.get(there.tileId),there.rotation)[oppositeDir(d)]);}
assert.equal(defs.get('MSD-P14').roads[0].edges.length,4);assert.equal(defs.get('MSD-P18').cities.length,1);assert.equal(defs.get('MSD-P16').fields.length,2);
console.log('18 Siege cards with 4 rotations, 12 fortress cells, six farming sectors and one completed central city; internal junctions provisional.');

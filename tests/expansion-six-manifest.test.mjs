import assert from 'node:assert/strict';
import {CLASSIC_KING_ROBBER,CLASSIC_CULTISTS,CLASSIC_RIVER_II} from '../data/tiles-count.js';
import {MODERN_JOUSTS_LAND,MODERN_JOUSTS_PRIZES} from '../data/tiles-jousts.js';
import {CLASSIC_COUNT_FOOTPRINT,MODERN_JOUSTS_FOOTPRINT} from '../data/expansion-six-footprints.js';
const dirs=['N','E','S','W'];
const sets=[CLASSIC_KING_ROBBER,CLASSIC_CULTISTS,CLASSIC_RIVER_II,MODERN_JOUSTS_LAND,MODERN_JOUSTS_PRIZES];
assert.deepEqual(sets.map(a=>a.reduce((n,t)=>n+t.count,0)),[5,5,12,9,12]);
const tiles=sets.flat();assert.equal(new Set(tiles.map(t=>t.id)).size,tiles.length);
for(const t of tiles){
 assert.ok(t.count>0 && Number.isInteger(t.count),t.id);
 const ids=[...t.fields,...t.roads,...t.cities].map(s=>s.id);assert.equal(new Set(ids).size,ids.length,t.id);
 const ports=t.fields.flatMap(f=>f.ports);
 assert.equal(new Set(ports).size,ports.length,t.id+' duplicate field port');
 const expected=dirs.flatMap(d=>t.edges[d]==='C'?[]:[d+'0',d+'1']);
 assert.deepEqual([...ports].sort(),expected.sort(),t.id+' field ports');
 for(const d of dirs){
  assert.ok(['C','F','W','R'].includes(t.edges[d]));
  assert.equal(t.cities.filter(c=>c.edges.includes(d)).length,t.edges[d]==='C'?1:0,t.id+' city '+d);
  assert.equal(t.roads.filter(r=>r.edges.includes(d)).length,t.edges[d]==='R'?1:0,t.id+' road '+d);
 }
 for(const field of t.fields)for(const city of field.touchesCities)assert.ok(t.cities.some(c=>c.id===city),t.id);
 for(const road of t.roads)for(const e of road.ends??[])assert.ok(t.cities.some(c=>c.id===e.segmentId) && e.type==='city',t.id);
 // Four right-angle rotations preserve port indices & canonical edges.
 const rotate=s=>dirs[(dirs.indexOf(s[0])+1)%4]+s.slice(1);
 for(const p of ports)assert.equal(rotate(rotate(rotate(rotate(p)))),p);
}
assert.ok(CLASSIC_CULTISTS.every(t=>t.shrine&&!t.monastery));
assert.deepEqual(CLASSIC_RIVER_II.filter(t=>t.riverRole).map(t=>t.riverRole),['source','fork','lake','volcanic-lake']);
assert.equal(CLASSIC_RIVER_II.filter(t=>t.roads.some(r=>r.inn)).length,1);
assert.equal(CLASSIC_RIVER_II.filter(t=>t.fields.some(f=>f.pigsty)).length,1);
assert.equal(CLASSIC_RIVER_II.find(t=>t.riverRole==='fork').edges.E,'W');
assert.ok(CLASSIC_RIVER_II.find(t=>t.riverRole==='volcanic-lake').noMeepleOnPlacement);
assert.equal(MODERN_JOUSTS_PRIZES.filter(t=>t.count===2)[0].id,'MJCJ');
for(const p of MODERN_JOUSTS_PRIZES){assert.ok(p.noMeepleOnPlacement);assert.equal(p.deckGroup,'prize');assert.ok(p.cities.find(c=>c.id===p.statueSegmentId)?.shield,p.id);}
assert.equal(MODERN_JOUSTS_PRIZES.find(t=>t.id==='MJCM').statueSegmentId,'c2');
assert.deepEqual(MODERN_JOUSTS_LAND.find(t=>t.id==='MJCT').fields.map(f=>f.ports),[['N0','N1','E0','W1'],['E1','S0'],['S1','W0']]);
for(const [w,h,exterior] of [[4,3,CLASSIC_COUNT_FOOTPRINT.exterior],[3,2,MODERN_JOUSTS_FOOTPRINT.sides.plain],[3,2,MODERN_JOUSTS_FOOTPRINT.sides.river]]){
 assert.equal(exterior.N.length,w);assert.equal(exterior.S.length,w);assert.equal(exterior.E.length,h);assert.equal(exterior.W.length,h);assert.ok(Object.values(exterior).every(e=>/^[CFRW]+$/.test(e)));
}
assert.equal(CLASSIC_COUNT_FOOTPRINT.topologyStatus,'exterior-preview-only');assert.equal(MODERN_JOUSTS_FOOTPRINT.topologyStatus,'exterior-preview-only');
console.log('Expansion 6 draft inventories: 43 physical 1x1 tiles, topology invariants, prize segment, River II roles and setup exterior dimensions checked. No profile enabled.');

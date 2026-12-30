import assert from 'node:assert/strict';
import {CLASSIC_BAZAAR_PHOTO_TOPOLOGY,CLASSIC_C2_CATALOG,MODERN_BUILDING_OBSERVATIONS,BUILDINGS_INVENTORY_TOTALS} from '../data/tiles-buildings-audit.js';
for(const list of [CLASSIC_BAZAAR_PHOTO_TOPOLOGY,CLASSIC_C2_CATALOG]){
 assert.equal(list.reduce((n,t)=>n+t.count,0),12);assert.equal(list.filter(t=>t.bazaar).reduce((n,t)=>n+t.count,0),8);assert.equal(list.filter(t=>t.inn).reduce((n,t)=>n+t.count,0),2);
}
assert.equal(MODERN_BUILDING_OBSERVATIONS.filter(t=>t.river).length,1);assert.ok(MODERN_BUILDING_OBSERVATIONS.length<BUILDINGS_INVENTORY_TOTALS.modern.land);for(const t of MODERN_BUILDING_OBSERVATIONS)assert.match(t.edges,/^[CFRW]{4}$/);
console.log('Buildings inventory review: 12 classic card counts; partial 2025 observations explicitly not a complete manifest.');

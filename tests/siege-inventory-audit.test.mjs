import assert from 'node:assert/strict';
import {SIEGE_PHOTO_INVENTORY,SIEGE_FORTRESS_AUDIT} from '../data/tiles-siege-audit.js';
import {siegePostCapacities} from '../src/engine/siege-rules.js';
assert.equal(SIEGE_PHOTO_INVENTORY.length,18);
assert.equal(new Set(SIEGE_PHOTO_INVENTORY.map(p=>p.id)).size,18);
assert.equal(SIEGE_PHOTO_INVENTORY.filter(p=>p.river).length,1);
for(const t of SIEGE_PHOTO_INVENTORY){assert.match(t.edges,/^[CFRW]{4}$/);assert.ok(t.symbols.length>=1&&t.symbols.length<=2);assert.ok(t.symbols.every(x=>['knight','monk','traveler','?'].includes(x)));}
assert.equal(SIEGE_FORTRESS_AUDIT.width*SIEGE_FORTRESS_AUDIT.height,12);assert.equal(SIEGE_FORTRESS_AUDIT.geometryVerified,false);
for(const n of [2,3,4,5,6])assert.deepEqual(SIEGE_FORTRESS_AUDIT.postSlots[n],siegePostCapacities(n));
assert.ok(SIEGE_PHOTO_INVENTORY.some(p=>!p.ordered));
console.log('18 observed siege cards and both fortress sides, unverified geometry remains explicitly gated.');

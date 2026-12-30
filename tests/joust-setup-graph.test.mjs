import assert from 'node:assert/strict';
import {JOUST_SETUP_DEFINITIONS,joustSetupCells,joustRiverEnds} from '../data/joust-setup-graph.js';
import {MODERN_JOUSTS_FOOTPRINT} from '../data/expansion-six-footprints.js';
import {BASE_TILES} from '../data/tiles-base.js';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
import {getRotatedEdges,oppositeDir} from '../src/engine/geometry.js';
const defs=new Map([...BASE_TILES,...JOUST_SETUP_DEFINITIONS].map(t=>[t.id,t]));
for(const river of [false,true])for(const rotation of [0,1,2,3]){
 const p={x:4,y:7,rotation,river},b=joustSetupCells(p);assert.equal(Object.keys(b).length,6);const g=buildFeatures(b,defs);
 const fs=[...g.features.values()].filter(f=>f.type==='field'),cs=[...g.features.values()].filter(f=>f.type==='city'),rs=[...g.features.values()].filter(f=>f.type==='road');assert.equal(fs.length,river?5:3);assert.equal(cs.length,3);assert.equal(rs.length,3);assert.ok(cs.every(c=>c.openEdges>=1));assert.ok(rs.every(r=>r.openEdges===1));
 if(river){const ends=joustRiverEnds(p);assert.equal(ends[1].direction,oppositeDir(ends[0].direction));for(const e of ends)assert.equal(getRotatedEdges(defs.get(b[e.x+','+e.y].tileId),rotation)[e.direction],'W');}
 assert.ok(Object.values(b).every(c=>defs.get(c.tileId).noMeepleOnPlacement));
}
const b=joustSetupCells();const edge=(x,y,d)=>defs.get(b[x+','+y].tileId).edges[d];assert.equal([0,1,2].map(x=>edge(x,0,'N')).join(''),MODERN_JOUSTS_FOOTPRINT.sides.plain.N);assert.equal([0,1,2].map(x=>edge(x,1,'S')).join(''),MODERN_JOUSTS_FOOTPRINT.sides.plain.S);
b['-1,0']={x:-1,y:0,tileId:'E',rotation:1,meeple:null};const g=buildFeatures(b,defs);assert.equal(g.features.get(g.bySegment.get(segmentKey(-1,0,'c1'))).openEdges,0);assert.equal(g.features.get(g.bySegment.get(segmentKey(0,0,'northwest'))).cities.size,1);
console.log('Tournament board: both sides, four rotations, 6 cells, exterior caps, independent roads and provisional 3/5 farm sectors.');

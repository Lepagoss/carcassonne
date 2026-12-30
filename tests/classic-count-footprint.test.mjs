import {initCountState,updateKingRobber,kingRobberBonus} from "../src/engine/count-rules.js";
import assert from 'node:assert/strict';
import {CLASSIC_COUNT_DEFINITIONS,classicCountBoard} from '../data/count-city-graph.js';
import {CLASSIC_COUNT_FOOTPRINT} from '../data/expansion-six-footprints.js';
import {BASE_TILES} from '../data/tiles-base.js';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
const defs=new Map([...BASE_TILES,...CLASSIC_COUNT_DEFINITIONS].map(t=>[t.id,t]));
for(const flags of [false,true]){
 const board=classicCountBoard({x:4,y:5,flags});assert.equal(Object.keys(board).length,12);assert.ok(Object.values(board).every(c=>c.setupFlags===flags));
 const edge=(x,y,d)=>defs.get(board[x+','+y].tileId).edges[d];
 assert.equal([4,5,6,7].map(x=>edge(x,5,'N')).join(''),CLASSIC_COUNT_FOOTPRINT.exterior.N);
 assert.equal([4,5,6,7].map(x=>edge(x,7,'S')).join(''),CLASSIC_COUNT_FOOTPRINT.exterior.S);
 assert.equal([5,6,7].map(y=>edge(4,y,'W')).join(''),CLASSIC_COUNT_FOOTPRINT.exterior.W);
 assert.equal([5,6,7].map(y=>edge(7,y,'E')).join(''),CLASSIC_COUNT_FOOTPRINT.exterior.E);
 let graph=buildFeatures(board,defs);
 const {features,bySegment}=graph;const root=bySegment.get(segmentKey(4,5,'core'));
 assert.equal(features.get(root).openEdges,0);assert.equal(features.get(root).segments.length,12);
 const cities=[...features.values()].filter(f=>f.type==='city');assert.equal(cities.length,3);assert.equal(cities.filter(c=>c.openEdges===1).length,2);
 const fields=[...features.values()].filter(f=>f.type==='field');assert.equal(fields.length,3);assert.ok(fields.every(f=>f.cities.has(root)));
 const roads=[...features.values()].filter(f=>f.type==='road');assert.equal(roads.length,3);assert.ok(roads.every(r=>r.openEdges===1));
 // A real cap on the bottom-left city stub creates a second completed city,
 // which is then adjacent to the west farm sector, independently of the core.
 const before=initCountState({board:structuredClone(board),players:[{id:"p1"}],lastEvents:[]},{cityEnabled:true});
 board['4,8']={x:4,y:8,rotation:0,tileId:'E',meeple:null};graph=buildFeatures(board,defs);
 const stub=graph.features.get(graph.bySegment.get(segmentKey(4,8,'c1')));assert.equal(stub.openEdges,0);assert.equal(stub.segments.length,2);
 const after=updateKingRobber(before,{...structuredClone(before),board},"p1",defs);assert.equal(after.count.king.size,2);assert.equal(kingRobberBonus(after,"p1",defs).king,2);
 const west=graph.features.get(graph.bySegment.get(segmentKey(4,7,'west')));assert.equal(west.cities.size,2);
 // No cross-group / cross-type joins can be injected by a normal land cell.
 board['4,8'].setupLinks=[{fromSegmentId:'c1',x:4,y:5,segmentId:'core'}];assert.throws(()=>buildFeatures(board,defs),RangeError);
}
console.log('Count setup draft: 12 synthetic cells, perimeter, one closed core, two independent external city caps, three roads and three sectors; invalid joins rejected.');

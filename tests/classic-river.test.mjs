import assert from "node:assert/strict";
import { createOfficialBaseGame, createGame, applyMove, getValidPlacements, getValidMeepleSpots, getRemainingTiles } from "../src/engine/index.js";
import { CLASSIC_RIVER, MODERN_RIVER } from "../data/tiles-river.js";
import { buildFeatures,segmentKey } from "../src/engine/dsu.js";
import { tileDefinitions } from "../src/engine/tile-registry.js";
import { riverStep } from "../src/engine/river.js";
const cfg={edition:"classic-2.1",expansions:["river"]};
const dirs=["N","E","S","W"];
assert.equal(CLASSIC_RIVER.length,12); assert.equal(MODERN_RIVER.length,12);
for(const tile of [...CLASSIC_RIVER,...MODERN_RIVER]){
 const ports=tile.fields.flatMap(f=>f.ports);
 assert.equal(ports.length,new Set(ports).size);
 for(const dir of dirs){
  assert.equal(ports.filter(p=>p.startsWith(dir)).length,tile.edges[dir]==="C"?0:2,tile.id+dir);
  for(const kind of ["roads","cities"])assert.equal(tile[kind].filter(p=>p.edges.includes(dir)).length,tile.edges[dir]===(kind==="roads"?"R":"C")?1:0);
 }
 for(const field of tile.fields)for(const id of field.touchesCities)assert.ok(tile.cities.some(c=>c.id===id));
}
let a=createOfficialBaseGame({...cfg,seed:42});
assert.equal(a.board["0,0"].tileId,"CR1");
assert.equal(a.river.deck[0],"CR12");
assert.equal(a.deck.length,71);
assert.throws(()=>getValidPlacements(createGame({seed:0}),"CR1"),{code:"INVALID_TILE"});
assert.equal(riverStep(a,"CR7",{x:1,y:0,rotation:0}),null);
let example={...a,river:{tip:{x:0,y:0,direction:"S"},lastBend:"right",deck:[]}};
assert.equal(riverStep(example,"CR7",{x:0,y:1,rotation:0}),null);
assert.notEqual(riverStep(example,"CR7",{x:0,y:1,rotation:1}),null);
const board={"0,0":{tileId:"CR4",x:0,y:0,rotation:0,meeple:null},"1,0":{tileId:"CR4",x:1,y:0,rotation:0,meeple:null}};
const index=buildFeatures(board,tileDefinitions(a));
assert.equal(index.bySegment.get(segmentKey(0,0,"f1")),index.bySegment.get(segmentKey(1,0,"f1")));
assert.notEqual(index.bySegment.get(segmentKey(0,0,"f1")),index.bySegment.get(segmentKey(1,0,"f2")));
// Modern 3.1: same turn after a separating straight is allowed when it is
// not directed against the original south-going source; classic remains stricter.
const modern=createOfficialBaseGame({...cfg,edition:"modern-2025",seed:42});
const modernExample={...modern,river:{tip:{x:0,y:0,direction:"S"},lastBend:"right",deck:[]}};
assert.equal(riverStep(modernExample,"MR7",{x:0,y:1,rotation:0}),null);
const straight=riverStep(modernExample,"MR6",{x:0,y:1,rotation:0});
assert.equal(straight.lastBend,null);
assert.notEqual(riverStep({...modern,river:{...modernExample.river,...straight}},"MR7",{x:0,y:2,rotation:0}),null);
// West-going path must not head north, irrespective of past bend state.
assert.equal(riverStep({...modern,river:{tip:{x:0,y:0,direction:"W"},lastBend:null,deck:[]}},"MR7",{x:-1,y:0,rotation:1}),null);
const sourceIndex=buildFeatures({"0,0":{tileId:"MR1",x:0,y:0,rotation:0,meeple:null}},tileDefinitions(modern));
assert.equal(sourceIndex.features.size,4);
assert.equal([...sourceIndex.features.values()].filter(f=>f.type==="road")[0].openEdges,2);
assert.equal([...sourceIndex.features.values()].filter(f=>f.type==="field").length,3);
let games=0,discards=0;
for(const edition of ["classic-2.1","modern-2025"])for(let n=2;n<=5;n++)for(let seed=0;seed<24;seed++){
 const prefix=edition==="classic-2.1"?"CR":"MR";
 let state=createOfficialBaseGame({...cfg,edition,seed,players:Array.from({length:n},(_,i)=>({name:"P"+i}))});
 let moves=0;
 while(state.phase==="playing"){
  const choices=getValidPlacements(state);
  assert.ok(choices.length);
  assert.ok(Object.values(getRemainingTiles(state)).every(x=>x>=0));
  const place=choices[(seed*13+moves*17)%choices.length];
  if(moves<11){assert.ok(state.currentTileId.startsWith(prefix));assert.equal(new Set(choices.map(c=>c.x+","+c.y)).size,1);}
  else assert.ok(!state.currentTileId.startsWith(prefix));
  if(moves===10)assert.equal(state.currentTileId,prefix+"12");
  const spots=getValidMeepleSpots(state,place);
  assert.ok(spots.every(s=>s.type!=="river"));
  const meeple=spots.length && (seed+moves)%3!==0?spots[(seed+moves)%spots.length]:null;
  state=applyMove(state,{...place,meeple});
  assert.equal(state.currentPlayerIndex,(moves+1)%n);moves++;
  assert.ok(moves<=82);
 }
 assert.equal(numberRiverTiles(state),12);
 assert.equal(Object.keys(state.board).length+state.discardedTiles.length,83);
 assert.equal(state.river.tip,null);assert.ok(state.winnerIds.length);
 games++;discards+=state.discardedTiles.length;
}
function numberRiverTiles(state){return Object.values(state.board).filter(t=>/^[CM]R/.test(t.tileId)).length;}
console.log("Both River drafts:",games,"complete games,",discards,"discarded regular tiles.");

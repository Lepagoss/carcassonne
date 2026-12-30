import assert from "node:assert/strict";
import { createOfficialBaseGame, createGame, applyMove, getValidPlacements, getValidMeepleSpots } from "../src/engine/index.js";
import { drawOfficialPlayableTile, drawPlayableTile } from "../src/engine/deck.js";
import { BASE_TILES } from "../data/tiles-base.js";
const fieldBoard={"0,0":{x:0,y:0,tileId:"B",rotation:0,meeple:null}};
const blocked={board:fieldBoard,phase:"playing",deck:["B","C"],currentTileId:null};
const prior=structuredClone(blocked);
assert.deepEqual(drawOfficialPlayableTile(blocked),{deck:[],currentTileId:"B",events:[{type:"tile_discarded",tileId:"C"}]});
assert.deepEqual(blocked,prior);
assert.deepEqual(drawOfficialPlayableTile({...blocked,deck:["C"]}),{deck:[],currentTileId:null,events:[{type:"tile_discarded",tileId:"C"}]});
assert.deepEqual(drawPlayableTile(blocked).deck,["C"]);
assert.equal(createGame({seed:0}).version,1);
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["traders-builders"]}),/not implemented/);
const expected=Object.fromEntries(BASE_TILES.map(t=>[t.id,t.count]));
function inventory(state) {
 const counts=Object.fromEntries(BASE_TILES.map(t=>[t.id,0]));
 for(const tileId of [...state.deck,...state.discardedTiles,...Object.values(state.board).map(t=>t.tileId),...(state.currentTileId?[state.currentTileId]:[])]) counts[tileId]++;
 return counts;
}
function play(edition,n,seed){
 let state=createOfficialBaseGame({edition,players:Array.from({length:n},(_,i)=>({name:"P"+i})),seed});
 assert.equal(state.version,2);assert.equal(state.ruleset.edition,edition);
 let moves=0;
 while(state.phase==="playing"){
  assert.deepEqual(inventory(state),expected);
  const choices=getValidPlacements(state);
  const place=choices[(seed*13+moves*17)%choices.length];
  const spots=getValidMeepleSpots(state,place);
  const meeple=spots.length && (seed+moves)%3!==0?spots[(seed+moves)%spots.length]:null;
  const before=JSON.stringify(state);
  state=applyMove(state,{...place,meeple});
  assert.equal(state.currentPlayerIndex,(moves+1)%n);
  assert.notEqual(before,JSON.stringify(state));
  moves++;assert.ok(moves<=71);
 }
 assert.deepEqual(inventory(state),expected);
 assert.equal(state.deck.length,0); assert.equal(moves+state.discardedTiles.length,71);
 assert.ok(state.winnerIds.length);
 return {moves,discarded:state.discardedTiles.length,scores:state.players.map(p=>p.score)};
}
let games=0,discards=0;
for(const edition of ["classic-2.1","modern-2025"])for(let n=2;n<=5;n++)for(let seed=0;seed<12;seed++){const result=play(edition,n,seed);games++;discards+=result.discarded;}
const a=play("classic-2.1",2,123),b=play("classic-2.1",2,123);assert.deepEqual(a,b);
let last=createOfficialBaseGame({edition:"classic-2.1",seed:0});
last={...last,board:fieldBoard,currentTileId:"B",deck:["C"]};
last=applyMove(last,{x:1,y:0,rotation:0});
assert.equal(last.phase,"finished");assert.deepEqual(last.discardedTiles,["C"]);assert.equal(last.lastEvents.at(-2).type,"tile_discarded");
console.log("Official base: "+games+" complete games; "+discards+" discarded tiles in random games; forced discard/terminal cases passed.");

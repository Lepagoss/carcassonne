import assert from "node:assert/strict";
import {createOfficialBaseGame,getValidPlacements,getValidMeepleSpots,applyMove,applyOfficialDragonDecision,dragonDecision,previewMove} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {getDoubleLakePlacements,putDoubleLake} from "../src/engine/double-river.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
import {DOUBLE_SOURCE_A,DOUBLE_SOURCE_B,DOUBLE_LAKE_A,DOUBLE_LAKE_B,DOUBLE_LAKE_FLIP,MODERN_DRAGON_RIVER} from "../data/tiles-dragon-river.js";
import {seededRandom} from "../src/engine/deck.js";
const options={edition:"modern-2025",expansions:["river","dragon-fairy","abbot"],experimentalDoubleRiver:true,seed:1};
const state=createOfficialBaseGame(options);
assert.equal(Object.keys(state.board).length,2);assert.equal(state.river.tips.length,2);
assert.equal(state.board["0,0"].tileId,DOUBLE_SOURCE_A);assert.equal(state.board["1,0"].tileId,DOUBLE_SOURCE_B);
const idx=buildFeatures(state.board,tileDefinitions(state));
assert.equal(idx.bySegment.get(segmentKey(0,0,"f1")),idx.bySegment.get(segmentKey(1,0,"f1")));
assert.equal(idx.bySegment.get(segmentKey(0,0,"f2")),idx.bySegment.get(segmentKey(1,0,"f2")));
assert.notEqual(idx.bySegment.get(segmentKey(0,0,"f1")),idx.bySegment.get(segmentKey(0,0,"f2")));
assert.equal(MODERN_DRAGON_RIVER.reduce((n,t)=>n+t.count,0),4);
assert.ok(!tileDefinitions(state).has("MR1"));
const fixture=structuredClone(state);fixture.river.tips=fixture.river.tips.slice(0,1);fixture.river.tip=fixture.river.tips[0];fixture.currentTileId=DOUBLE_LAKE_A;fixture.river.deck=[];
const placements=getDoubleLakePlacements(fixture);assert.ok(placements.some(m=>m.flip));assert.ok(placements.some(m=>!m.flip));
for(const move of placements){
 const board=putDoubleLake(fixture,move),cells=Object.values(board).filter(t=>t.cardKey==="double-lake");
 assert.equal(cells.length,2);assert.equal(cells[0].tileId,move.flip?DOUBLE_LAKE_FLIP:DOUBLE_LAKE_A);assert.equal(cells[1].tileId,DOUBLE_LAKE_B);
 assert.ok(getValidMeepleSpots(fixture,move).some(m=>m.type==="garden"&&m.piece==="abbot"));
 const m={...move,meeple:{type:"garden",piece:"abbot",segmentId:"garden"}},before=structuredClone(fixture);
 const preview=previewMove(fixture,m);assert.equal(preview.fantasy.pending.kind,"orient-hoard");
 const after=applyMove(fixture,m);
 assert.deepEqual(fixture,before);assert.equal(after.fantasy.pending.kind,"orient-hoard");
 assert.equal(after.board[move.x+","+move.y].meeple.type,"garden");
 const h=Object.values(after.board).find(c=>c.tileId===DOUBLE_LAKE_B);
 assert.equal(h.meeple,null);assert.equal(after.fantasy.dragon.x,h.x);assert.equal(after.fantasy.dragon.y,h.y);
}
// Source/shape fixture: the bend does not fill the missing square, but the
// second cell does. The abbot must score normally instead of being recalled.
const recallFixture=structuredClone(fixture),player=recallFixture.players[recallFixture.currentPlayerIndex];
const chosen=placements[0],projected=putDoubleLake(recallFixture,chosen),extra=Object.values(projected).find(c=>c.tileId===DOUBLE_LAKE_B);
recallFixture.board={};const cx=extra.x,cy=extra.y+(extra.y===chosen.y?1:0);
for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++)if((x!==extra.x||y!==extra.y)&&(x!==chosen.x||y!==chosen.y))recallFixture.board[x+","+y]={x,y,tileId:"B",rotation:0,meeple:null};
const abb=recallFixture.board[cx+","+cy]??Object.values(recallFixture.board)[0];abb.meeple={playerId:player.id,type:"monastery",segmentId:"monastery",piece:"abbot"};
// Re-center at the actual abbot so the footprint fills the remaining cells.
for(let x=abb.x-1;x<=abb.x+1;x++)for(let y=abb.y-1;y<=abb.y+1;y++)if((x!==extra.x||y!==extra.y)&&(x!==chosen.x||y!==chosen.y)&&!recallFixture.board[x+","+y])recallFixture.board[x+","+y]={x,y,tileId:"B",rotation:0,meeple:null};
player.abbotLeft=0;
assert.equal(canRecallAbbot(recallFixture,chosen),false);
let count=0,flips=0,unflipped=0,open=0,discards=0;
for(let mask=0;mask<8;mask++)for(let seed=0;seed<70;seed++){
 const rand=seededRandom(seed),mods=["river","dragon-fairy",...["abbot","inns-cathedrals","traders-builders"].filter((_,i)=>mask&(1<<i))];
 let s=createOfficialBaseGame({edition:"modern-2025",expansions:mods,seed,experimentalDoubleRiver:true});
 while(s.river.tip||s.fantasy.pending){
  if(s.fantasy.pending){const d=dragonDecision(s);s=applyOfficialDragonDecision(s,d.actorId,d.options[0]);continue;}
  const choices=getValidPlacements(s),m=choices[Math.floor(rand()*choices.length)];assert.ok(m);
  if(m.flip===true)flips++;else if(m.flip===false)unflipped++;
  s=applyMove(s,{...m,meeple:null});
 }
 if(s.river.openEndsAtExhaustion?.length){
  // Rule ambiguity is intentionally surfaced, not silently counted as an
  // officially valid closed river. Reproducible: seed 19, masks 0 and 1.
  assert.equal(seed,19);assert.ok(mask===0||mask===1);
  assert.ok(s.discardedTiles.includes(DOUBLE_LAKE_A));assert.ok(s.discardedTiles.includes(DOUBLE_LAKE_B));open++;
 }
 discards+=s.discardedTiles.length;count++;
}
assert.equal(count,560);assert.equal(open,2);
console.log({riverSetups:count,flips,unflipped,open,discardedVirtualCells:discards});

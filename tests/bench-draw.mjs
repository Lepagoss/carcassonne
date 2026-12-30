import {createGame,getValidPlacements,applyMove} from "../src/engine/index.js";
import {drawPlayableTile} from "../src/engine/deck.js";
import assert from "node:assert/strict";
const positions = [];
let state = createGame({seed: 51});
while (state.phase === "playing") {
  positions.push(state);
  state = applyMove(state,getValidPlacements(state)[0]);
}
for (const s of positions) {
  const expected = [...s.deck].reverse().find(id => getValidPlacements(s,id).length) ?? null;
  assert.equal(drawPlayableTile(s).currentTileId, expected);
}
const samples = [];
for(let trial=0;trial<7;trial++){
  const start = performance.now();
  for(let i=0;i<30;i++) for(const s of positions) drawPlayableTile(s);
  samples.push(performance.now()-start);
}
console.log("Median ms for",30*positions.length,"draws:",samples.sort((a,b)=>a-b)[3].toFixed(2));

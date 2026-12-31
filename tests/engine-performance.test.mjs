import assert from 'node:assert/strict';
import { createGame, getValidPlacements, getValidMeepleSpots, applyMove } from '../src/engine/index.js';
import { getNeighbor, coordKey, getRotatedEdges, oppositeDir } from '../src/engine/geometry.js';
import { tileDefinitions } from '../src/engine/tile-registry.js';

const directions = ['N', 'E', 'S', 'W'];
const rotations = [0, 1, 2, 3];
function baseline(state, tileId = state.currentTileId) {
  if (state.fantasy?.pending || state.pendingFairy || state.pendingPigChoices?.length || state.phase === 'finished' || tileId === null) return [];
  const definitions = tileDefinitions(state);
  const tile = definitions.get(tileId);
  assert.ok(tile, `known tile ${tileId}`);
  const edges = rotations.map(rotation => getRotatedEdges(tile, rotation));
  const cache = new WeakMap();
  const edgesFor = id => {
    const adjacent = definitions.get(id);
    if (!cache.has(adjacent)) cache.set(adjacent, rotations.map(rotation => getRotatedEdges(adjacent, rotation)));
    return cache.get(adjacent);
  };
  const cells = new Map();
  for (const cellTile of Object.values(state.board)) for (const dir of directions) {
    const cell = getNeighbor(cellTile.x, cellTile.y, dir), key = coordKey(cell.x, cell.y);
    if (!state.board[key]) cells.set(key, cell);
  }
  const placements = [];
  for (const {x, y} of cells.values()) {
    const required = {};
    for (const dir of directions) {
      const cell = getNeighbor(x, y, dir), neighbor = state.board[coordKey(cell.x, cell.y)];
      if (neighbor) required[dir] = edgesFor(neighbor.tileId)[neighbor.rotation][oppositeDir(dir)];
    }
    for (const rotation of rotations) if (directions.every(dir => !required[dir] || required[dir] === edges[rotation][dir])) placements.push({x,y,rotation});
  }
  return placements.sort((a,b) => a.y-b.y || a.x-b.x || a.rotation-b.rotation);
}
let compared = 0;
for (const seed of [17, 29, 43, 71, 101, 149, 211, 307]) {
  let state = createGame({seed});
  while (state.phase === 'playing') {
    assert.deepEqual(getValidPlacements(state), baseline(state), `seed ${seed}, turn ${state.turnNumber}`);
    compared++;
    const options = getValidPlacements(state);
    const move = options[(seed * 101 + state.turnNumber * 37) % options.length];
    const spots = getValidMeepleSpots(state, move);
    const meeple = spots[(seed + state.turnNumber * 13) % (spots.length + 1)] ?? null;
    state = applyMove(state, {...move, meeple});
  }
  assert.equal(state.phase, 'finished');
  assert.equal(state.currentTileId, null);
}
console.log(`OK: ${compared} exact legal-placement snapshots across 8 deterministic full games`);

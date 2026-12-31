import { createGame, getValidPlacements, getValidMeepleSpots, applyMove } from '../src/engine/index.js';
import { performance } from 'node:perf_hooks';

const seeds = [17, 29, 43, 71, 101, 149, 211, 307];
const games = seeds.map(seed => {
  let state = createGame({ seed });
  const states = [];
  while (state.phase === 'playing') {
    states.push(state);
    const placements = getValidPlacements(state);
    const placement = placements[(seed * 101 + state.turnNumber * 37) % placements.length];
    const spots = getValidMeepleSpots(state, placement);
    const meeple = spots[(seed + state.turnNumber * 13) % (spots.length + 1)] ?? null;
    state = applyMove(state, { ...placement, meeple });
  }
  return { seed, states };
});
const rounds = Number(process.env.BENCH_ROUNDS ?? 7);
for (let warm = 0; warm < 2; warm++) for (const {states} of games) for (const state of states) getValidPlacements(state);
const samples=[];
for(let round=0;round<rounds;round++) for(const {seed,states} of [...games].sort((a,b)=>((round%2)?b.seed-a.seed:a.seed-b.seed))) {
  const start=performance.now(); let candidates=0;
  for(const state of states) candidates+=getValidPlacements(state).length;
  samples.push({seed,round,ms:performance.now()-start,moves:states.length,candidates});
}
console.log(JSON.stringify({node:process.version,rounds,samples},null,2));

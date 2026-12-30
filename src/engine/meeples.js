// @ts-check
import { tileDefinitions, tileDefinition } from "./tile-registry.js";
import { buildFeatures, segmentKey } from "./dsu.js";
import { coordKey } from "./geometry.js";
import { EngineError } from "./errors.js";
import { validatePlacement } from "./placements.js";

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
function candidates(state, move) {
  const { x, y, rotation } = move;
  const tile = tileDefinition(state,state.currentTileId);
  if (!tile) throw new EngineError("INVALID_TILE");
  const board = { ...state.board, [coordKey(x, y)]: { x, y, rotation, tileId: tile.id } };
  const { bySegment } = buildFeatures(board,tileDefinitions(state));
  const taken = new Set();
  for (const cell of Object.values(state.board)) {
    if (cell.meeple) taken.add(bySegment.get(segmentKey(cell.x, cell.y, cell.meeple.segmentId)));
  }
  /** @type {import("./types.js").Spot[]} */
  const spots = [];
  /** @param {import("./types.js").FeatureType} type @param {{id:string}[]} parts */
  function add(type, parts) {
    for (const segmentId of parts.map(p => p.id).sort()) spots.push({ type, segmentId });
  }
  add("city", tile.cities);
  add("road", tile.roads);
  if (tile.monastery) add("monastery", [{ id: "monastery" }]);
  add("field", tile.fields);
  const free = spots.filter(s => s.type === "monastery" ||
    !taken.has(bySegment.get(segmentKey(x, y, s.segmentId))));
  return { spots, free };
}

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
export function getValidMeepleSpots(state, move) {
  validatePlacement(state, move);
  if (!state.players[state.currentPlayerIndex].meeplesLeft) return [];
  return candidates(state, move).free;
}

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
export function validateMove(state, move) {
  validatePlacement(state, move);
  const choice = move.meeple;
  if (choice == null) return null;
  if (!state.players[state.currentPlayerIndex].meeplesLeft) throw new EngineError("NO_MEEPLES_LEFT");
  const { spots, free } = candidates(state, move);
  const spot = spots.find(s => s.type === choice.type && s.segmentId === choice.segmentId);
  if (!spot) throw new EngineError("INVALID_MEEPLE_SEGMENT");
  if (!free.includes(spot)) throw new EngineError("FEATURE_OCCUPIED");
  return spot;
}

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
export function getMeepleRestrictions(state, move) {
  validatePlacement(state, move);
  const { spots, free } = candidates(state, move);
  const empty = state.players[state.currentPlayerIndex].meeplesLeft === 0;
  return spots.filter(spot => empty || !free.includes(spot)).map(spot => ({
    ...spot, code: empty ? "NO_MEEPLES_LEFT" : "FEATURE_OCCUPIED",
  }));
}

// @ts-check

import { tileDefinitions } from "./tile-registry.js";
import { DOUBLE_LAKE_A } from "../../data/tiles-dragon-river.js";
import { getDoubleLakePlacements } from "./double-river.js";
import { riverStep } from "./river.js";
import { EngineError, ERROR_CODES } from "./errors.js";
import { coordKey, getNeighbor, getRotatedEdges, oppositeDir } from "./geometry.js";

const directions = /** @type {const} */ (["N", "E", "S", "W"]);
const rotations = /** @type {const} */ ([0, 1, 2, 3]);
const edgeCache = new WeakMap();

/** @typedef {typeof directions[number]} Direction */
/** @typedef {{x: number, y: number, rotation: 0|1|2|3,flip?:boolean}} Placement */
/** @typedef {Record<string, Placement & {tileId: string}>} Board */
/** @typedef {{board: Board, phase: "playing"|"finished", currentTileId: string|null}} State */

/** @param {string|null} id */
function edgesFor(id, definitions) {
  const tile = id && definitions.get(id);
  if (!tile) throw new EngineError(ERROR_CODES.INVALID_TILE);
  if (!edgeCache.has(tile)) edgeCache.set(tile, rotations.map(rotation => getRotatedEdges(tile, rotation)));
  return edgeCache.get(tile);
}

/** @param {Board} board @param {number} x @param {number} y */
function constraints(board, x, y, definitions) {
  /** @type {Partial<Record<Direction, string>>} */
  const required = {};
  for (const dir of directions) {
    const cell = getNeighbor(x, y, dir);
    const tile = board[coordKey(cell.x, cell.y)];
    if (tile) required[dir] = edgesFor(tile.tileId, definitions)[tile.rotation][oppositeDir(dir)];
  }
  return required;
}

/** @param {State} state @param {string|null} [tileId] @returns {Placement[]} */
export function getValidPlacements(state, tileId = state.currentTileId) {
  if (state.fantasy?.pending||state.pendingFairy||state.pendingPigChoices?.length||state.phase === "finished" || tileId === null) return [];
  if(tileId===DOUBLE_LAKE_A&&state.river?.double)return getDoubleLakePlacements(state);
  const definitions = tileDefinitions(state);
  const edges = edgesFor(tileId, definitions);
  const cells = new Map();
  const board = state.board;
  for (const tile of Object.values(board)) {
    const x = tile.x, y = tile.y;
    for (const dir of directions) {
      const cell = getNeighbor(x, y, dir);
      const key = coordKey(cell.x, cell.y);
      if (!board[key]) cells.set(key, cell);
    }
  }

  const placements = [];
  for (const { x, y } of cells.values()) {
    const north = board[coordKey(x, y - 1)];
    const east = board[coordKey(x + 1, y)];
    const south = board[coordKey(x, y + 1)];
    const west = board[coordKey(x - 1, y)];
    const required = [
      north ? edgesFor(north.tileId, definitions)[north.rotation].S : null,
      east ? edgesFor(east.tileId, definitions)[east.rotation].W : null,
      south ? edgesFor(south.tileId, definitions)[south.rotation].N : null,
      west ? edgesFor(west.tileId, definitions)[west.rotation].E : null,
    ];
    for (const rotation of rotations) {
      const candidate = edges[rotation];
      if ((!required[0] || required[0] === candidate.N) &&
          (!required[1] || required[1] === candidate.E) &&
          (!required[2] || required[2] === candidate.S) &&
          (!required[3] || required[3] === candidate.W) &&
          (!state.river?.tip || riverStep(state,tileId,{x,y,rotation}))) {
        placements.push({ x, y, rotation });
      }
    }
  }
  return placements.sort((a, b) => a.y - b.y || a.x - b.x || a.rotation - b.rotation);
}

/** @param {State} state @param {Placement & {tileId?: string}} placement */
export function validatePlacement(state, placement) {
  if(state.fantasy?.pending||state.pendingFairy||state.pendingPigChoices?.length)throw new EngineError("DECISION_REQUIRED");
  if (state.phase !== "playing") throw new EngineError(ERROR_CODES.GAME_FINISHED);
  if (placement == null) throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  const { x, y, rotation, tileId = state.currentTileId } = placement;
  if (tileId !== state.currentTileId) throw new EngineError(ERROR_CODES.INVALID_TILE);
  if(tileId===DOUBLE_LAKE_A&&state.river?.double){
    if(!getDoubleLakePlacements(state).some(m=>m.x===x&&m.y===y&&m.rotation===rotation&&m.flip===placement.flip))throw new EngineError(ERROR_CODES.EDGE_MISMATCH);
    return;
  }
  if(placement.flip!==undefined)throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  const definitions = tileDefinitions(state);
  const edges = edgesFor(tileId, definitions);
  if (!rotations.includes(rotation)) throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
    throw new EngineError(ERROR_CODES.NO_ADJACENT_TILE);
  }
  if (state.board[coordKey(x, y)]) throw new EngineError(ERROR_CODES.CELL_OCCUPIED);
  const required = constraints(state.board, x, y, definitions);
  const adjacent = directions.filter(dir => required[dir] !== undefined);
  if (!adjacent.length) throw new EngineError(ERROR_CODES.NO_ADJACENT_TILE);
  const mismatches = adjacent.filter(dir => required[dir] !== edges[rotation][dir]);
  if (state.river?.tip && !riverStep(state,tileId,{x,y,rotation})) throw new EngineError(ERROR_CODES.EDGE_MISMATCH);
  if (mismatches.length) {
    throw new EngineError(ERROR_CODES.EDGE_MISMATCH, { directions: mismatches });
  }
}

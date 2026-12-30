// @ts-check

import { BASE_TILES } from "../../data/tiles-base.js";
import { EngineError, ERROR_CODES } from "./errors.js";
import { coordKey, getNeighbor, getRotatedEdges, oppositeDir } from "./geometry.js";

const directions = /** @type {const} */ (["N", "E", "S", "W"]);
const rotations = /** @type {const} */ ([0, 1, 2, 3]);
const edgesById = new Map(BASE_TILES.map(tile => [
  tile.id, rotations.map(rotation => getRotatedEdges(tile, rotation)),
]));

/** @typedef {typeof directions[number]} Direction */
/** @typedef {{x: number, y: number, rotation: 0|1|2|3}} Placement */
/** @typedef {Record<string, Placement & {tileId: string}>} Board */
/** @typedef {{board: Board, phase: "playing"|"finished", currentTileId: string|null}} State */

/** @param {string|null} id */
function edgesFor(id) {
  const edges = id && edgesById.get(id);
  if (!edges) throw new EngineError(ERROR_CODES.INVALID_TILE);
  return edges;
}

/** @param {Board} board @param {number} x @param {number} y */
function constraints(board, x, y) {
  /** @type {Partial<Record<Direction, string>>} */
  const required = {};
  for (const dir of directions) {
    const cell = getNeighbor(x, y, dir);
    const tile = board[coordKey(cell.x, cell.y)];
    if (tile) required[dir] = edgesFor(tile.tileId)[tile.rotation][oppositeDir(dir)];
  }
  return required;
}

/** @param {State} state @param {string|null} [tileId] @returns {Placement[]} */
export function getValidPlacements(state, tileId = state.currentTileId) {
  if (state.phase === "finished" || tileId === null) return [];
  return search(state.board, tileId, false);
}

/** @param {State} state @param {string} tileId */
export function hasPlacement(state, tileId) {
  return state.phase !== "finished" && search(state.board, tileId, true).length > 0;
}

/** @param {Board} board @param {string} tileId @param {boolean} firstOnly @returns {Placement[]} */
function search(board, tileId, firstOnly) {
  const edges = edgesFor(tileId);
  const cells = new Set();
  const placements = [];
  for (const tile of Object.values(board)) {
    for (const side of directions) {
      const { x, y } = getNeighbor(tile.x, tile.y, side);
      const key = coordKey(x, y);
      if (board[key] || cells.has(key)) continue;
      cells.add(key);
      const required = constraints(board, x, y);
      for (const rotation of rotations) {
        if (directions.every(dir => !required[dir] || required[dir] === edges[rotation][dir])) {
          placements.push({ x, y, rotation });
          if (firstOnly) return placements;
        }
      }
    }
  }
  return placements.sort((a, b) => a.y - b.y || a.x - b.x || a.rotation - b.rotation);
}

/** @param {State} state @param {Placement & {tileId?: string}} placement */
export function validatePlacement(state, placement) {
  if (state.phase !== "playing") throw new EngineError(ERROR_CODES.GAME_FINISHED);
  if (placement == null) throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  const { x, y, rotation, tileId = state.currentTileId } = placement;
  if (tileId !== state.currentTileId) throw new EngineError(ERROR_CODES.INVALID_TILE);
  const edges = edgesFor(tileId);
  if (!rotations.includes(rotation)) throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
    throw new EngineError(ERROR_CODES.NO_ADJACENT_TILE);
  }
  if (state.board[coordKey(x, y)]) throw new EngineError(ERROR_CODES.CELL_OCCUPIED);
  const required = constraints(state.board, x, y);
  const adjacent = directions.filter(dir => required[dir] !== undefined);
  if (!adjacent.length) throw new EngineError(ERROR_CODES.NO_ADJACENT_TILE);
  const mismatches = adjacent.filter(dir => required[dir] !== edges[rotation][dir]);
  if (mismatches.length) {
    throw new EngineError(ERROR_CODES.EDGE_MISMATCH, { directions: mismatches });
  }
}

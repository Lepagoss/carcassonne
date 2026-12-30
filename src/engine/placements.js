import {bridgeActionsEnabled,bridgePlacementOptions,prepareBridgeMove} from "./bridge-overlay.js";
import {validShrineAdjacency} from "./count-rules.js";
// @ts-check

import {personalTileOptions} from "./civic-rules.js";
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
  if (state.ferries?.pending||state.buildings?.pending||state.bazaar?.pending||state.siege?.pending||state.joust?.riverPending||state.joust?.pending||state.count?.pending||state.tower?.pending||state.pendingRansom||state.fantasy?.pending||state.pendingFairy||state.pendingPigChoices?.length||state.civic?.pending||state.phase === "finished" || tileId === null) return [];
  if(tileId===DOUBLE_LAKE_A&&state.river?.double)return getDoubleLakePlacements(state);
  const definitions = tileDefinitions(state);
  if(definitions.get(tileId)?.personal)return state.civic?.selectedPersonal&&tileId===state.currentTileId?personalTileOptions(state).map(p=>({...p,rotation:0})):[];
  const edges = edgesFor(tileId, definitions);
  const cells = new Map();
  for (const tile of Object.values(state.board)) {
    for (const dir of directions) {
      const cell = getNeighbor(tile.x, tile.y, dir);
      const key = coordKey(cell.x, cell.y);
      if (!state.board[key]) cells.set(key, cell);
    }
  }

  const placements = [];
  const bridges=bridgeActionsEnabled(state);
  for (const { x, y } of cells.values()) {
    const required = constraints(state.board, x, y, definitions);
    if(!validShrineAdjacency(state,{x,y},definitions.get(tileId),definitions))continue;
    for (const rotation of rotations) {
      if (directions.every(dir => !required[dir] || required[dir]==="*" || required[dir] === edges[rotation][dir]) &&
          (!state.river?.tip || riverStep(state,tileId,{x,y,rotation}))) {
        placements.push({ x, y, rotation });
      }
      if(bridges&&(!state.river?.tip||riverStep(state,tileId,{x,y,rotation})))for(const opt of bridgePlacementOptions(state,{x,y,rotation},definitions,tileId)){
        placements.push({x,y,rotation,bridge:{x:opt.x,y:opt.y,axis:opt.axis}});
      }
    }
  }
  return placements.sort((a, b) => a.y - b.y || a.x - b.x || a.rotation - b.rotation);
}

/** @param {State} state @param {Placement & {tileId?: string}} placement */
export function validatePlacement(state, placement) {
  if(state.ferries?.pending||state.messages?.pending||state.flying?.pending||state.buildings?.pending||state.bazaar?.pending||state.siege?.pending||state.joust?.riverPending||state.joust?.pending||state.count?.pending||state.tower?.pending||state.pendingRansom||state.fantasy?.pending||state.pendingFairy||state.pendingPigChoices?.length||state.civic?.pending)throw new EngineError("DECISION_REQUIRED");
  if (state.phase !== "playing") throw new EngineError(ERROR_CODES.GAME_FINISHED);
  if (placement == null) throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  if(Object.hasOwn(placement,"bridge")){
    const prepared=prepareBridgeMove(state,placement,tileDefinitions(state));
    return validatePlacement(prepared.state,prepared.move);
  }
  const { x, y, rotation, tileId = state.currentTileId } = placement;
  if (tileId !== state.currentTileId) throw new EngineError(ERROR_CODES.INVALID_TILE);
  if(tileId===DOUBLE_LAKE_A&&state.river?.double){
    if(!getDoubleLakePlacements(state).some(m=>m.x===x&&m.y===y&&m.rotation===rotation&&m.flip===placement.flip&&!m.bridge))throw new EngineError(ERROR_CODES.EDGE_MISMATCH);
    return;
  }
  if(placement.flip!==undefined)throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  const definitions = tileDefinitions(state);
  if(definitions.get(tileId)?.personal){
    if(!state.civic?.selectedPersonal||rotation!==0||placement.flip!==undefined||!personalTileOptions(state).some(p=>p.x===x&&p.y===y))throw new EngineError("INVALID_PERSONAL_TILE");
    return;
  }
  const edges = edgesFor(tileId, definitions);
  if (!rotations.includes(rotation)) throw new EngineError(ERROR_CODES.INVALID_ROTATION);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
    throw new EngineError(ERROR_CODES.NO_ADJACENT_TILE);
  }
  if (state.board[coordKey(x, y)]) throw new EngineError(ERROR_CODES.CELL_OCCUPIED);
  const required = constraints(state.board, x, y, definitions);
  const adjacent = directions.filter(dir => required[dir] !== undefined);
  if (!adjacent.length) throw new EngineError(ERROR_CODES.NO_ADJACENT_TILE);
  if(!validShrineAdjacency(state,{x,y},definitions.get(tileId),definitions))throw new EngineError("SHRINE_INVALID_ADJACENCY");
  const mismatches = adjacent.filter(dir => required[dir]!=="*" && required[dir] !== edges[rotation][dir]);
  if (state.river?.tip && !riverStep(state,tileId,{x,y,rotation})) throw new EngineError(ERROR_CODES.EDGE_MISMATCH);
  if (mismatches.length) {
    throw new EngineError(ERROR_CODES.EDGE_MISMATCH, { directions: mismatches });
  }
}

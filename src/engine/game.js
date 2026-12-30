// @ts-check
import { BASE_TILES } from "../../data/tiles-base.js";
import { createDeck, drawPlayableTile, drawOfficialPlayableTile } from "./deck.js";
import { EngineError } from "./errors.js";
import { coordKey } from "./geometry.js";
import { validateMove } from "./meeples.js";
import { scoreCompleted, finishGame } from "./scoring.js";
import { normalizeRuleset } from "./ruleset-config.js";
import { createClassicRiver, riverStep } from "./river.js";
import { getValidPlacements } from "./placements.js";

/** @typedef {import("./types.js").GameState} State */
/** @typedef {{name:string, id?:string, color?:string}} PlayerInput */
const palette = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea"];

/** @param {PlayerInput[]} inputs */
function createPlayers(inputs) {
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > 5) {
    throw new EngineError("INVALID_PLAYERS");
  }
  const ids = new Set();
  const colors = new Set();
  return Array.from(inputs, (input, i) => {
    const { name, id = "p" + (i + 1), color = palette[i] } = input ?? {};
    if (![name, id, color].every(s => typeof s === "string" && s.trim()) ||
        ids.has(id.trim()) || colors.has(color.trim().toLowerCase())) {
      throw new EngineError("INVALID_PLAYERS");
    }
    ids.add(id.trim());
    colors.add(color.trim().toLowerCase());
    return { name: name.trim(), id: id.trim(), color: color.trim(), score: 0, meeplesLeft: 7 };
  });
}

/** @param {State} draft */
function drawNext(draft) {
  if (draft.river?.tip) {
    const next = draft.river.deck.pop();
    if (!next || !getValidPlacements(draft,next).length) throw new EngineError("RIVER_BLOCKED");
    draft.currentTileId=next;
    return;
  }
  const { deck, currentTileId, events } = draft.version === 2 ? drawOfficialPlayableTile(draft) : drawPlayableTile(draft);
  if (draft.version === 2) {
    for (const event of events) if (event.type === "tile_discarded") draft.discardedTiles.push(event.tileId);
  }
  draft.deck = deck;
  draft.currentTileId = currentTileId;
  draft.lastEvents.push(...events);
  if (currentTileId === null) finishGame(draft);
}

/**
 * @param {{players?:PlayerInput[],seed?:string|number,shuffleFn?:(items:string[])=>string[]}} [options]
 * @returns {State}
 */
export function createGame(options = {}) {
  return createBaseState(options);
}

/**
 * Experimental official engine, offline (base and classic River I). Reject unsupported rules
 * rather than silently pretending to implement an expansion.
 * @param {{edition:string, players?:PlayerInput[], expansions?:string[], seed?:string|number, shuffleFn?:(items:string[])=>string[]}} options
 */
export function createOfficialBaseGame({edition, players = [{ name: "Игрок 1" }, { name: "Игрок 2" }], expansions = [], ...options}) {
  const ruleset = normalizeRuleset({edition, playerCount:players.length, expansions});
  if (ruleset.expansions.some(id=>id!=="river") || (ruleset.expansions.includes("river")&&edition!=="classic-2.1")) throw new RangeError("Expansion rules not implemented in the official base engine");
  return createBaseState({players, ...options}, ruleset);
}

/** @param {{players?:PlayerInput[],seed?:string|number,shuffleFn?:(items:string[])=>string[]}} options
 * @param {ReturnType<typeof normalizeRuleset>} [ruleset] */
function createBaseState({ players = [{ name: "Игрок 1" }, { name: "Игрок 2" }], ...options } = {}, ruleset) {
  const start = BASE_TILES.find(t => t.isStart);
  if (!start) throw new EngineError("INVALID_TILE");
  /** @type {State} */
  const state = {
    version: ruleset ? 2 : 1, phase: "playing", turnNumber: 1, currentPlayerIndex: 0,
    players: createPlayers(players),
    board: { "0,0": { x: 0, y: 0, rotation: 0, tileId: start.id, meeple: null } },
    deck: createDeck(options), currentTileId: null,
    finalBreakdown: null, winnerIds: [], lastMove: null, lastEvents: [],
  };
  if (ruleset) {
    state.ruleset = { edition:ruleset.edition, expansions:[...ruleset.expansions], start:ruleset.start, unplaceableTile:"discard" };
    state.discardedTiles = [];
    if (ruleset.start==="river-i") {
      state.river=createClassicRiver(options);
      state.board["0,0"].tileId="CR1";
    }
  }
  drawNext(state);
  return state;
}

/** @param {State} state @param {import("./types.js").Move} move */
export function applyMove(state, move) {
  const meeple = validateMove(state, move);
  const tileId = state.currentTileId;
  if (!tileId) throw new EngineError("INVALID_TILE");
  const next = structuredClone(state);
  if(state.river?.tip)Object.assign(next.river,riverStep(state,tileId,move));
  const player = next.players[next.currentPlayerIndex];
  const playerId = player.id;
  const { x, y, rotation } = move;
  const placement = { tileId, x, y, rotation };
  next.board[coordKey(x, y)] = { ...placement, meeple: meeple && { ...meeple, playerId } };
  next.lastMove = { ...placement, playerId, meeple };
  next.lastEvents = [{ type: "tile_placed", playerId, ...placement }];
  if (meeple) {
    player.meeplesLeft--;
    next.lastEvents.push({ type: "meeple_placed", playerId, x, y,
      featureType: meeple.type, segmentId: meeple.segmentId });
  }
  scoreCompleted(next);
  next.turnNumber++;
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  drawNext(next);
  return next;
}

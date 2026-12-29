// @ts-check
import { BASE_TILES } from "../../data/tiles-base.js";
import { createDeck, drawPlayableTile } from "./deck.js";
import { EngineError } from "./errors.js";
import { coordKey } from "./geometry.js";
import { validateMove } from "./meeples.js";
import { scoreCompleted, finishGame } from "./scoring.js";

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
  const { deck, currentTileId, events } = drawPlayableTile(draft);
  draft.deck = deck;
  draft.currentTileId = currentTileId;
  draft.lastEvents.push(...events);
  if (currentTileId === null) finishGame(draft);
}

/**
 * @param {{players?:PlayerInput[],seed?:string|number,shuffleFn?:(items:string[])=>string[]}} [options]
 * @returns {State}
 */
export function createGame({ players = [{ name: "Игрок 1" }, { name: "Игрок 2" }], ...options } = {}) {
  const start = BASE_TILES.find(t => t.isStart);
  if (!start) throw new EngineError("INVALID_TILE");
  /** @type {State} */
  const state = {
    version: 1, phase: "playing", turnNumber: 1, currentPlayerIndex: 0,
    players: createPlayers(players),
    board: { "0,0": { x: 0, y: 0, rotation: 0, tileId: start.id, meeple: null } },
    deck: createDeck(options), currentTileId: null,
    finalBreakdown: null, winnerIds: [], lastMove: null, lastEvents: [],
  };
  drawNext(state);
  return state;
}

/** @param {State} state @param {import("./types.js").Move} move */
export function applyMove(state, move) {
  const meeple = validateMove(state, move);
  const tileId = state.currentTileId;
  if (!tileId) throw new EngineError("INVALID_TILE");
  const next = structuredClone(state);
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

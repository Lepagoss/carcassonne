// @ts-check
import { BASE_TILES } from "../../data/tiles-base.js";
import { createDeck, createLandDeck, drawPlayableTile, drawOfficialPlayableTile } from "./deck.js";
import { EngineError } from "./errors.js";
import { coordKey } from "./geometry.js";
import { validateMove } from "./meeples.js";
import { scoreCompleted, finishGame } from "./scoring.js";
import { normalizeRuleset } from "./ruleset-config.js";
import { createRiver, riverStep } from "./river.js";
import { getValidPlacements } from "./placements.js";
import { tileDefinitions } from "./tile-registry.js";

/** @typedef {import("./types.js").GameState} State */
/** @typedef {{name:string, id?:string, color?:string}} PlayerInput */
const palette = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea", "#db2777"];

/** @param {PlayerInput[]} inputs */
function createPlayers(inputs,allowSix=false) {
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > (allowSix?6:5)) {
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
    for (const event of events) if (event.type === "tile_discarded") (draft.discardedTiles??=[]).push(event.tileId);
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
 * Experimental official engine, offline (base, both River I drafts, Abbot and Inns/Cathedrals). Reject unsupported rules
 * rather than silently pretending to implement an expansion.
 * @param {{edition:string, players?:PlayerInput[], expansions?:string[], seed?:string|number, shuffleFn?:(items:string[])=>string[]}} options
 */
export function createOfficialBaseGame({edition, players = [{ name: "Игрок 1" }, { name: "Игрок 2" }], expansions = [], ...options}) {
  const ruleset = normalizeRuleset({edition, playerCount:players.length, expansions});
  if (ruleset.expansions.some(id=>!["river","abbot","inns-cathedrals"].includes(id))) throw new RangeError("Expansion rules not implemented in the official base engine");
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
    players: createPlayers(players,ruleset?.expansions.includes("inns-cathedrals")),
    board: { "0,0": { x: 0, y: 0, rotation: 0, tileId: start.id, meeple: null } },
    deck: ruleset?[]:createDeck(options), currentTileId: null,
    finalBreakdown: null, winnerIds: [], lastMove: null, lastEvents: [],
  };
  if (ruleset) {
    state.ruleset = { edition:ruleset.edition, expansions:[...ruleset.expansions], start:ruleset.start, unplaceableTile:"discard" };
    state.discardedTiles = [];
    state.deck=createLandDeck([...tileDefinitions(state).values()].filter(t=>t.expansion!=="river"),options);
    if(ruleset.expansions.includes("inns-cathedrals"))for(const p of state.players)p.bigLeft=1;
    if(ruleset.expansions.includes("abbot"))for(const p of state.players)p.abbotLeft=1;
    if (ruleset.start==="river-i") {
      state.river=createRiver(ruleset.edition,{...options,inns:ruleset.expansions.includes("inns-cathedrals")});
      state.board["0,0"].tileId=ruleset.edition==="classic-2.1"?"CR1":"MR1";
    }
  }
  drawNext(state);
  return state;
}

/** @param {State} state @param {import("./types.js").Move} move */
export function applyMove(state, move) { return resolveMove(state,move,true); }

// An abbot about to complete its feature must be scored normally in 3.1.
export function canRecallAbbot(state,move){
  const player=state.players[state.currentPlayerIndex];
  if(!state.ruleset?.expansions.includes("abbot")||player.abbotLeft!==0||move.meeple)return false;
  const cell=Object.values(state.board).find(c=>c.meeple?.piece==="abbot"&&c.meeple.playerId===player.id);
  if(!cell)return false;
  if(state.ruleset.edition==="classic-2.1")return true;
  let points=0;
  for(let i=cell.x-1;i<=cell.x+1;i++)for(let j=cell.y-1;j<=cell.y+1;j++)
    if(state.board[coordKey(i,j)]||(move.x===i&&move.y===j))points++;
  return points<9;
}

// Speculative move: no future draw, no final-scoring claim based on hidden cards.
export function previewOfficialPlacement(state,move){
  if(state.version!==2)throw new RangeError("Official preview expects v2");
  return resolveMove(state,move,false);
}

function resolveMove(state, move, advance) {
  const meeple = validateMove(state, move);
  const playerBefore=state.players[state.currentPlayerIndex];
  const recall=move.recallAbbot===true;
  const recalled=recall?Object.values(state.board).find(c=>c.meeple?.piece==="abbot"&&c.meeple.playerId===playerBefore.id):null;
  if(move.recallAbbot!==undefined&&typeof move.recallAbbot!=="boolean")throw new EngineError("INVALID_ABBOT_RECALL");
  if(recall&&!canRecallAbbot(state,move))throw new EngineError("INVALID_ABBOT_RECALL");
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
  if (recall) {
    let points=0;
    for(let i=recalled.x-1;i<=recalled.x+1;i++)for(let j=recalled.y-1;j<=recalled.y+1;j++)if(next.board[coordKey(i,j)])points++;
    next.board[coordKey(recalled.x,recalled.y)].meeple=null;
    player.abbotLeft=1; player.score+=points;
    next.lastMove.recallAbbot=true;
    next.lastEvents.push({type:"abbot_recalled",playerId,x:recalled.x,y:recalled.y,points,featureType:recalled.meeple.type});
  }
  if (meeple) {
    if(meeple.piece==="abbot")player.abbotLeft--; else if(meeple.piece==="big")player.bigLeft--; else player.meeplesLeft--;
    next.lastEvents.push({ type: "meeple_placed", playerId, x, y,
      featureType: meeple.type, segmentId: meeple.segmentId, ...(meeple.piece?{piece:meeple.piece}:{}) });
  }
  scoreCompleted(next);
  next.turnNumber++;
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  if(advance)drawNext(next);
  else next.currentTileId=null;
  return next;
}

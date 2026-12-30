// @ts-check

import { BASE_TILES } from "../../data/tiles-base.js";
import { getValidPlacements } from "./placements.js";

/** @param {string|number} seed */
export function seededRandom(seed) {
  let state = 2166136261;
  const text = String(seed);
  for (let i = 0; i < text.length; i++) {
    state = Math.imul(state ^ text.charCodeAt(i), 16777619);
  }
  // Mulberry32
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The starting copy stays on the board. The last element is drawn first.
 * @param {{seed?: string|number, shuffleFn?: (items: string[]) => string[]}} [options]
 * @returns {string[]}
 */
export function createDeck(options = {}) { return createLandDeck(BASE_TILES,options); }

export function createLandDeck(tiles,{ seed, shuffleFn } = {}) {
  const deck = tiles.filter(tile=>tile.deckGroup!=="overlay").flatMap(tile =>
    Array(tile.count - (tile.isStart ? 1 : 0)).fill(tile.id)
  );
  if (shuffleFn) {
    const shuffled = shuffleFn([...deck]);
    if (!Array.isArray(shuffled) || shuffled.length !== deck.length ||
        shuffled.some(id => typeof id !== "string") ||
        JSON.stringify([...shuffled].sort()) !== JSON.stringify(deck.sort())) {
      throw new TypeError("shuffleFn must return a permutation of the deck");
    }
    return [...shuffled];
  }
  return shuffle(deck, seed === undefined ? Math.random : seededRandom(seed));
}

/** @param {string[]} deck @param {() => number} random */
export function shuffle(deck, random) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Hold blocked copies aside during this draw to guarantee termination.
 * A null result means no playable tile remains, even if the deck is nonempty.
 * @param {Parameters<typeof getValidPlacements>[0] & {deck: readonly string[]}} state
 * @returns {{deck: string[], currentTileId: string|null, events: Array<{type:"tile_returned_to_deck", tileId:string}>}}
 */
export function drawPlayableTile(state) {
  const deck = [...state.deck];
  /** @type {string[]} */
  const skipped = [];
  /** @type {Array<{type:"tile_returned_to_deck", tileId:string}>} */
  const events = [];
  while (deck.length) {
    const tileId = /** @type {string} */ (deck.pop());
    if (!getValidPlacements(state, tileId).length) {
      skipped.push(tileId);
      events.push({ type: "tile_returned_to_deck", tileId });
      continue;
    }
    if (skipped.length) {
      deck.push(...skipped);
      // The serialized draw order makes replay deterministic after a reload.
      shuffle(deck, seededRandom(state.deck.join(",")));
    }
    return { deck, currentTileId: tileId, events };
  }
  return { deck: skipped.reverse(), currentTileId: null, events };
}

/**
 * Official rules in both editions: remove an unplaceable tile from the game,
 * then draw again without advancing the player. Does not mutate state.
 * @param {Parameters<typeof getValidPlacements>[0] & {deck: readonly string[]}} state
 * @returns {{deck: string[], currentTileId: string|null, events: Array<{type:"tile_discarded", tileId:string}>}}
 */
export function drawOfficialPlayableTile(state) {
  const deck = [...state.deck];
  /** @type {Array<{type:"tile_discarded", tileId:string}>} */
  const events = [];
  while (deck.length) {
    const tileId = /** @type {string} */ (deck.pop());
    if (getValidPlacements(state, tileId).length) return { deck, currentTileId: tileId, events };
    events.push({ type: "tile_discarded", tileId });
  }
  return { deck, currentTileId: null, events };
}

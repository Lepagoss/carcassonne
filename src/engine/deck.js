// @ts-check

import { BASE_TILES } from "../../data/tiles-base.js";
import { getValidPlacements } from "./placements.js";

/** @param {string|number} seed */
function seededRandom(seed) {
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
export function createDeck({ seed, shuffleFn } = {}) {
  const deck = BASE_TILES.flatMap(tile =>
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
  const random = seed === undefined ? Math.random : seededRandom(seed);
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
 * @returns {{deck: string[], currentTileId: string|null}}
 */
export function drawPlayableTile(state) {
  const deck = [...state.deck];
  const blocked = new Set();
  for (let i = deck.length - 1; i >= 0; i--) {
    const id = deck[i];
    if (blocked.has(id)) continue;
    if (!getValidPlacements(state, id).length) {
      blocked.add(id);
      continue;
    }
    const returned = deck.splice(i);
    returned.shift();
    if (returned.length) {
      // Derive insertion positions from serialized state for deterministic replay.
      const random = seededRandom(state.deck.join(","));
      for (const tile of returned) {
        deck.splice(Math.floor(random() * (deck.length + 1)), 0, tile);
      }
    }
    return { deck, currentTileId: id };
  }
  return { deck, currentTileId: null };
}

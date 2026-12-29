import assert from "node:assert/strict";
import { buildFeatures, segmentKey } from "../src/engine/dsu.js";
import { EngineError, ERROR_CODES } from "../src/engine/errors.js";
import { getValidPlacements, validatePlacement } from "../src/engine/placements.js";
import { createDeck, drawPlayableTile } from "../src/engine/deck.js";
import { BASE_TILES } from "../data/tiles-base.js";
import {
  coordKey, parseCoordKey, rotateDir, rotatePort, oppositeDir, oppositePort,
  getNeighbor, getRotatedEdges,
} from "../src/engine/geometry.js";

assert.equal(coordKey(-3, 2), "-3,2");
assert.deepEqual(parseCoordKey("-3,2"), { x: -3, y: 2 });
for (const key of ["", "2", "1,2,3", "0.5,1", "NaN,0"]) {
  assert.throws(() => parseCoordKey(key), RangeError);
}

const dirs = ["N", "E", "S", "W"];
assert.deepEqual(dirs.map(d => getNeighbor(-1, 2, d)), [
  { x: -1, y: 1 }, { x: 0, y: 2 }, { x: -1, y: 3 }, { x: -2, y: 2 },
]);
assert.deepEqual(dirs.map(oppositeDir), ["S", "W", "N", "E"]);
assert.deepEqual(dirs.map(d => rotateDir(d, 1)), ["E", "S", "W", "N"]);
for (const rotation of [-1, 0.5, 4, NaN]) {
  assert.throws(() => rotateDir("N", rotation), RangeError);
}

const ports = ["N0", "N1", "E0", "E1", "S0", "S1", "W0", "W1"];
assert.deepEqual(ports.map(oppositePort), ["S1", "S0", "W1", "W0", "N1", "N0", "E1", "E0"]);
for (const r of [0, 1, 2, 3]) {
  assert.deepEqual(ports.map(p => rotatePort(p, r)), ports.slice(2*r).concat(ports.slice(0, 2*r)));
  for (const tile of BASE_TILES) {
    const original = Object.freeze({ ...tile.edges });
    const rotated = getRotatedEdges({ edges: original }, r);
    const values = dirs.map(d => original[d]);
    assert.deepEqual(dirs.map(d => rotated[d]), values.slice(-r).concat(values.slice(0, -r)));
    assert.notEqual(rotated, original);
  }
}
console.log("OK: geometry, 8 ports, 24 tiles x 4 rotations");

assert.ok(Object.isFrozen(ERROR_CODES));
const codes = [
  "GAME_FINISHED", "INVALID_PLAYERS", "INVALID_TILE", "INVALID_ROTATION",
  "CELL_OCCUPIED", "NO_ADJACENT_TILE", "EDGE_MISMATCH", "NO_MEEPLES_LEFT",
  "INVALID_MEEPLE_SEGMENT", "FEATURE_OCCUPIED",
];
for (const code of codes) {
  const error = new EngineError(ERROR_CODES[code]);
  assert.ok(error instanceof Error);
  assert.equal(error.name, "EngineError");
  assert.equal(error.code, code);
  assert.equal(error.details, undefined);
}
const mismatch = new EngineError(ERROR_CODES.EDGE_MISMATCH, { directions: ["N", "E"] });
assert.deepEqual(mismatch.details, { directions: ["N", "E"] });
console.log("OK: engine errors");

const start = {
  phase: "playing", currentTileId: "D",
  board: { "0,0": { tileId: "D", x: 0, y: 0, rotation: 0 } },
};
const before = structuredClone(start);
assert.deepEqual(getValidPlacements(start), [
  { x: 0, y: -1, rotation: 2 },
  { x: -1, y: 0, rotation: 0 }, { x: -1, y: 0, rotation: 2 },
  { x: 1, y: 0, rotation: 0 }, { x: 1, y: 0, rotation: 2 },
  { x: 0, y: 1, rotation: 2 },
]);
assert.deepEqual(getValidPlacements(start, "B"), [0, 1, 2, 3].map(rotation => ({ x: 0, y: 1, rotation })));
assert.deepEqual(getValidPlacements(start, null), []);
const finished = { ...start, phase: "finished" };
assert.deepEqual(getValidPlacements(finished, "D"), []);
assert.throws(() => getValidPlacements(start, "?"), { code: "INVALID_TILE" });
const move = { x: 1, y: 0, rotation: 0 };
assert.throws(() => validatePlacement(finished, move), { code: "GAME_FINISHED" });
for (const [changes, code] of [
  [{ tileId: "A" }, "INVALID_TILE"], [{ rotation: 4 }, "INVALID_ROTATION"],
  [{ x: 0 }, "CELL_OCCUPIED"], [{ y: 1 }, "NO_ADJACENT_TILE"],
  [{ x: "1" }, "NO_ADJACENT_TILE"], [{ rotation: 1 }, "EDGE_MISMATCH"],
]) {
  assert.throws(() => validatePlacement(start, { ...move, ...changes }), { name: "EngineError", code });
}

const corner = {
  ...start, currentTileId: "B",
  board: {
    ...start.board,
    "1,0": { tileId: "D", x: 1, y: 0, rotation: 2 },
    "0,1": { tileId: "D", x: 0, y: 1, rotation: 2 },
  },
};
assert.throws(() => validatePlacement(corner, { x: 1, y: 1, rotation: 0 }),
  { code: "EDGE_MISMATCH", details: { directions: ["N", "W"] } });
assert.ok(!getValidPlacements(corner, "C").some(p => p.x === 1 && p.y === 1));
assert.deepEqual(getValidPlacements(corner, "D").filter(p => p.x === 1 && p.y === 1),
  [{ x: 1, y: 1, rotation: 0 }]);
for (const { id } of BASE_TILES) {
  const state = { ...corner, currentTileId: id };
  for (const placement of getValidPlacements(state)) validatePlacement(state, placement);
}
assert.deepEqual(start, before);
console.log("OK: placements");

const seeded = createDeck({ seed: "repeat" });
assert.equal(seeded.length, 71);
assert.deepEqual(createDeck({ seed: "repeat" }), seeded);
assert.deepEqual(createDeck({ seed: 0 }), createDeck({ seed: 0 }));
assert.notDeepEqual(createDeck({ seed: 1 }), createDeck({ seed: 0 }));
for (const tile of BASE_TILES) {
  assert.equal(seeded.filter(id => id === tile.id).length, tile.count - Number(tile.id === "D"));
}
const ordered = createDeck({ seed: 42, shuffleFn: items => items });
assert.deepEqual(ordered, [...seeded].sort());
assert.throws(() => createDeck({ shuffleFn: items => items.slice(1) }), TypeError);
assert.throws(() => createDeck({ shuffleFn: items => items.fill("D") }), TypeError);
const first = drawPlayableTile({ ...start, currentTileId: null, deck: seeded });
assert.equal(first.currentTileId, seeded.at(-1));
assert.deepEqual(first.deck, seeded.slice(0, -1));
assert.equal(first.deck.length, 70);
assert.deepEqual(first.events, []);

// Closing the only exposed city leaves no city edge for C.
const closed = {
  ...start, currentTileId: null,
  board: { ...start.board, "0,-1": { x: 0, y: -1, tileId: "D", rotation: 2 } },
  deck: Object.freeze(["A", "B", "C"]),
};
const draw = drawPlayableTile(closed);
assert.equal(draw.currentTileId, "B");
assert.deepEqual([...draw.deck].sort(), ["A", "C"]);
assert.deepEqual(drawPlayableTile(JSON.parse(JSON.stringify(closed))), draw);
assert.equal(drawPlayableTile({ ...start, deck: ["C"] }).currentTileId, "C");
const returnedEvent = tileId => ({ type: "tile_returned_to_deck", tileId });
assert.deepEqual(draw.events, [returnedEvent("C")]);
for (const deck of [[], ["C"], ["C", "C"]]) {
  assert.deepEqual(drawPlayableTile({ ...closed, deck }), {
    deck, currentTileId: null, events: deck.map(returnedEvent),
  });
}
// Only city edges are exposed. A and B cannot be placed.
const cityOnly = {
  board: { "0,0": { tileId: "C", x: 0, y: 0, rotation: 0 } },
  currentTileId: null,
  deck: Object.freeze(["D", "E", "F", "G", "H", "I", "A", "A", "B"]),
};
const retry = drawPlayableTile(cityOnly);
assert.equal(retry.currentTileId, "I");
assert.deepEqual(retry.events, ["B", "A", "A"].map(returnedEvent));
assert.deepEqual([...retry.deck].sort(), ["A", "A", "B", "D", "E", "F", "G", "H"]);
assert.notDeepEqual(retry.deck.filter(id => id > "B"), cityOnly.deck.slice(0, 5));
assert.deepEqual(drawPlayableTile(JSON.parse(JSON.stringify(cityOnly))), retry);
assert.deepEqual(drawPlayableTile({ ...cityOnly, deck: ["A", "B"] }), {
  deck: ["A", "B"], currentTileId: null, events: ["B", "A"].map(returnedEvent),
});
console.log("OK: deck and bounded redraws");

function indexFor(...tiles) {
  const board = Object.fromEntries(tiles.map(([tileId, x, y, rotation = 0]) =>
    [coordKey(x, y), { tileId, x, y, rotation }]));
  const snapshot = structuredClone(board);
  const { features, bySegment } = buildFeatures(board);
  assert.deepEqual(board, snapshot);
  return (x, y, id) => {
    const feature = features.get(bySegment.get(segmentKey(x, y, id)));
    assert.ok(feature);
    return feature;
  };
}

for (const id of ["H", "I"]) {
  const at = indexFor([id, 0, 0]);
  assert.notEqual(at(0, 0, "c1"), at(0, 0, "c2"));
}
for (const id of ["L", "W", "X"]) {
  const at = indexFor([id, 0, 0, 1]);
  const roads = BASE_TILES.find(tile => tile.id === id).roads;
  assert.equal(new Set(roads.map(r => at(0, 0, r.id))).size, roads.length);
}
const gates = indexFor(["S", 0, 0], ["T", 0, 1, 2]);
assert.equal(gates(0, 0, "f1"), gates(0, 1, "f2"));
assert.notEqual(gates(0, 0, "f1"), gates(0, 1, "f1"));
assert.equal(gates(0, 0, "r1").openEdges, 0);
assert.equal(gates(0, 0, "c1").openEdges, 3);

const abbey = indexFor(["A", 0, 0], ["U", 0, 1]);
assert.equal(abbey(0, 1, "f1"), abbey(0, 1, "f2"));
assert.equal(abbey(0, 0, "r1").openEdges, 1);
const loop = indexFor(["V", 0, 0, 3], ["V", 1, 0], ["V", 1, 1, 1], ["V", 0, 1, 2]);
assert.equal(loop(0, 0, "r1").segments.length, 4);
assert.equal(loop(0, 0, "r1").openEdges, 0);
assert.notEqual(loop(0, 0, "f1"), loop(0, 0, "f2"));

const town = indexFor(["E", -1, 0, 1], ["E", 0, 0, 3], ["B", -1, 1], ["B", 0, 1]);
assert.equal(town(-1, 0, "c1").openEdges, 0);
assert.equal(town(-1, 0, "c1").segments.length, 2);
assert.equal(town(-1, 0, "f1"), town(0, 0, "f1"));
assert.equal(town(-1, 0, "f1").cities.size, 1);
console.log("OK: feature connectivity");

import { getValidMeepleSpots, validateMove } from "../src/engine/meeples.js";
const roadSpot = { type: "road", segmentId: "r1" };
const east = { x: 1, y: 0, rotation: 1 };
const preview = { ...start, currentTileId: "A", currentPlayerIndex: 0,
  players: [{ meeplesLeft: 7 }],
  board: { "0,0": { ...start.board["0,0"], meeple: { ...roadSpot, playerId: "p2" } } } };
const originalPreview = structuredClone(preview);
assert.deepEqual(getValidMeepleSpots(preview, east), [
  { type: "monastery", segmentId: "monastery" }, { type: "field", segmentId: "f1" },
]);
assert.throws(() => validateMove(preview, { ...east, meeple: roadSpot }), { code: "FEATURE_OCCUPIED" });
assert.deepEqual(getValidMeepleSpots({ ...preview, players: [{ meeplesLeft: 0 }] }, east), []);
assert.deepEqual(preview, originalPreview);
console.log("OK: meeple preview");

import { scoreCompleted, getScores, finishGame } from "../src/engine/scoring.js";
function scoringBoard(rows) {
  return { phase: "playing", lastEvents: [],
    players: ["p1", "p2"].map(id => ({ id, score: 0, meeplesLeft: 6 })),
    board: Object.fromEntries(rows.map(([tileId, x, y, rotation, playerId, type, segmentId]) =>
      [coordKey(x, y), { tileId, x, y, rotation, meeple: playerId ? { playerId, type, segmentId } : null }])) };
}
const merged = scoringBoard([["E", -1, 0, 1, "p1", "city", "c1"], ["F", 0, 0, 0],
  ["E", 1, 0, 3, "p2", "city", "c1"]]);
scoreCompleted(merged);
assert.deepEqual(merged.players.map(p => [p.score, p.meeplesLeft]), [[8, 7], [8, 7]]);
assert.equal(merged.lastEvents[0].returnedMeeples.length, 2);
assert.equal(merged.lastEvents[0].segments.length, 3);
const farm = scoringBoard([["E", -1, 0, 1], ["E", 0, 0, 3],
  ["B", -1, 1, 0, "p1", "field", "f1"], ["B", 0, 1, 0, "p2", "monastery", "monastery"]]);
assert.equal(getScores(farm).byPlayer.p1.pending.fields, 3);
finishGame(farm);
assert.equal(farm.finalBreakdown.p2.monasteries, 4);
assert.deepEqual(farm.winnerIds, ["p2"]);
assert.equal(getScores(farm).byPlayer.p1.pending.fields, 0);
assert.equal(farm.board["0,1"].meeple.playerId, "p2");
console.log("OK: majority, shields, farms and final scores");

import * as engine from "../src/engine/index.js";
import { createGame, applyMove } from "../src/engine/game.js";
for (const players of [[], [{ name: "A" }], [{ name: "A" }, { name: " " }],
  [{ name: "A", id: "p2" }, { name: "B" }], [{ name: "A" }, { name: "B", color: "#2563EB" }],
  Array(6).fill({ name: "A" })]) {
  assert.throws(() => createGame({ players }), { name: "EngineError", code: "INVALID_PLAYERS" });
}
const initial = createGame({ seed: "game" });
assert.equal(initial.deck.length, 70);
assert.deepEqual(initial, createGame({ seed: "game" }));
const lastCity = { ...initial, deck: [], currentTileId: "E" };
const cityMove = { x: 0, y: -1, rotation: 2, meeple: { type: "city", segmentId: "c1" } };
const snapshotCity = structuredClone(lastCity);
const finalCity = applyMove(lastCity, cityMove);
for (const action of [engine.applyMove, engine.getValidMeepleSpots]) {
  for (const missing of [null, undefined]) {
    assert.throws(() => action(lastCity, missing), { name: "EngineError", code: "INVALID_ROTATION" });
    assert.throws(() => action(finalCity, missing), { name: "EngineError", code: "GAME_FINISHED" });
  }
}
assert.deepEqual(lastCity, snapshotCity);
assert.deepEqual(finalCity.lastEvents.map(e => e.type),
  ["tile_placed", "meeple_placed", "feature_scored", "game_finished"]);
assert.equal(finalCity.finalBreakdown.p1.completed, 4);
assert.equal(finalCity.players[0].meeplesLeft, 7);
assert.equal(finalCity.board["0,-1"].meeple, null);
assert.throws(() => applyMove(finalCity, cityMove), { code: "GAME_FINISHED" });
assert.throws(() => applyMove(lastCity, { ...cityMove, meeple: roadSpot }), { code: "INVALID_MEEPLE_SEGMENT" });
assert.throws(() => applyMove({ ...lastCity, players: [{ meeplesLeft: 0 }] }, cityMove),
  { code: "NO_MEEPLES_LEFT" });
const blockedEnd = applyMove({ ...lastCity, deck: ["C"] }, { ...cityMove, meeple: null });
assert.deepEqual(blockedEnd.deck, ["C"]);
assert.deepEqual(blockedEnd.winnerIds, ["p1", "p2"]);
assert.equal(blockedEnd.lastEvents.at(-2).type, "tile_returned_to_deck");
console.log("OK: atomic turns, player validation, blocked end and ties");

const monastery = scoringBoard([["B", 0, 0, 0, "p1", "monastery", "monastery"]]);
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    if (x || y) monastery.board[coordKey(x, y)] = { tileId: "B", x, y, rotation: 0, meeple: null };
  }
}
scoreCompleted(monastery);
assert.equal(monastery.players[0].score, 9);
assert.equal(monastery.board["0,0"].meeple, null);
const majority = scoringBoard([["A", 0, 0, 0, "p2", "road", "r1"],
  ["U", 0, 1, 0, "p1", "road", "r1"], ["U", 0, 2, 0, "p1", "road", "r1"], ["A", 0, 3, 2]]);
majority.players[0].meeplesLeft = 5;
scoreCompleted(majority);
assert.deepEqual(majority.players.map(p => [p.score, p.meeplesLeft]), [[4, 7], [0, 7]]);
assert.equal(majority.lastEvents[0].returnedMeeples.length, 3);

const inventory = BASE_TILES.flatMap(t => Array(t.count).fill(t.id)).sort();
let movesPlayed = 0;
for (let seed = 0; seed < 30; seed++) {
  const players = Array.from({ length: 2 + seed % 4 }, (_, i) => ({ name: "Player " + i }));
  let game = engine.createGame({ seed, players });
  while (game.phase === "playing") {
    const saved = JSON.stringify(game);
    const placements = engine.getValidPlacements(game);
    assert.ok(placements.length && game.turnNumber <= 71);
    const pick = seed * 101 + game.turnNumber * 37;
    const placement = placements[pick % placements.length];
    const spots = engine.getValidMeepleSpots(game, placement);
    const move = { ...placement, meeple: spots[pick % (spots.length + 1)] ?? null };
    const next = engine.applyMove(game, move);
    assert.equal(JSON.stringify(game), saved);
    assert.deepEqual(next, JSON.parse(JSON.stringify(next)));
    if (game.turnNumber % 10 === 1) assert.deepEqual(engine.applyMove(JSON.parse(saved), move), next);
    assert.equal(next.turnNumber, game.turnNumber + 1);
    assert.equal(next.currentPlayerIndex, game.turnNumber % players.length);
    game = next;
    movesPlayed++;
    const cells = Object.values(game.board);
    assert.deepEqual([...cells.map(c => c.tileId), ...game.deck,
      ...(game.currentTileId ? [game.currentTileId] : [])].sort(), inventory);
    for (const p of game.players) {
      assert.equal(p.meeplesLeft + cells.filter(c => c.meeple?.playerId === p.id).length, 7);
      assert.ok(p.meeplesLeft >= 0);
    }
  }
  assert.equal(game.currentTileId, null);
  assert.deepEqual(engine.getValidPlacements(game), []);
  const report = engine.getScores(game);
  assert.ok(report.isFinal);
  assert.ok(game.winnerIds.length);
  for (const p of game.players) {
    assert.equal(report.byPlayer[p.id].total, p.score);
    assert.equal(Object.values(game.finalBreakdown[p.id]).reduce((a, b) => a + b), p.score);
  }
}
console.log("OK: 30 games, 2-5 players,", movesPlayed, "moves");

const target = (x, y, segmentId) => ({ x, y, segmentId });
const farmInfo = engine.getFieldInfo(farm, target(-1, 1, "f1"));
assert.equal(farmInfo.cities.length, 1);
assert.equal(farmInfo.cities[0].segments.length, 2);
assert.equal(farmInfo.cities[0].complete, true);
assert.equal(farmInfo.points, 3);
assert.deepEqual(farmInfo.leaderIds, ["p1"]);
const abbeyInfo = engine.getFeatureInfo(farm, target(0, 1, "monastery"));
assert.equal(abbeyInfo.missing.length, 5);
assert.equal(abbeyInfo.points, 4);
assert.deepEqual(engine.getFeatureInfo(monastery, target(0, 0, "monastery")).missing, []);
const shared = scoringBoard([["E", -1, 0, 1, "p1", "city", "c1"], ["F", 0, 0, 0],
  ["E", 1, 0, 3, "p2", "city", "c1"]]);
const cityInfo = engine.getFeatureInfo(shared, target(0, 0, "c1"));
assert.deepEqual(cityInfo.leaderIds, ["p1", "p2"]);
assert.equal(cityInfo.shields, 1);
assert.equal(cityInfo.points, 8);
assert.equal(cityInfo.openEdges, 0);
assert.throws(() => engine.getFieldInfo(shared, target(0, 0, "c1")), { code: "INVALID_MEEPLE_SEGMENT" });
assert.throws(() => engine.getFeatureInfo(initial, null), { code: "INVALID_MEEPLE_SEGMENT" });
const forecast = engine.previewMove(lastCity, cityMove);
assert.deepEqual(forecast.scoreDelta, { p1: 4, p2: 0 });
assert.deepEqual(forecast.events, finalCity.lastEvents);
assert.deepEqual(forecast.finalBreakdown, finalCity.finalBreakdown);
assert.deepEqual(forecast.winnerIds, ["p1"]);
assert.deepEqual(forecast.scores, engine.getScores(finalCity));
assert.equal(forecast.board["0,-1"].meeple, null);
assert.equal(engine.getFeatureInfo({ ...lastCity, board: forecast.board }, target(0, 0, "c1")).points, 4);
forecast.board["0,0"].rotation = 1;
assert.deepEqual(lastCity, snapshotCity);
assert.throws(() => engine.previewMove(finalCity, cityMove), { code: "GAME_FINISHED" });
const ongoing = engine.previewMove({ ...lastCity, deck: ["B", "C"] }, cityMove);
assert.equal(ongoing.scores.isFinal, false);
assert.equal(ongoing.events.some(e => e.type === "tile_returned_to_deck"), false);
assert.equal("currentTileId" in ongoing, false);
console.log("OK: feature control, fields and move previews");

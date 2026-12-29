import assert from "node:assert/strict";
import * as e from "../src/engine/index.js";

const start = e.createSession({ seed: "5" });
const saved = e.saveGame(start);
const game = e.openGame(start);
const city = { type: "move", id: "first", revision: 0, move: {
  x: 0, y: -1, rotation: 2, meeple: { type: "city", segmentId: "c1" },
} };
assert.equal(start.state.currentTileId, "E");
assert.throws(() => game.submit("p2", { ...city, playerId: "p1" }), { code: "NOT_YOUR_TURN" });
assert.throws(() => game.submit("p1", null), { code: "INVALID_COMMAND" });
assert.throws(() => game.submit("p1", { ...city, move: { ...city.move, rotation: 8 } }),
  { code: "INVALID_ROTATION" });
assert.equal(game.save(), saved);
const race = await Promise.allSettled(["first", "second"].map(async id =>
  game.submit("p1", { ...city, id })));
assert.equal(race[0].value.duplicate, false);
assert.equal(race[1].reason.code, "STALE_REVISION");
assert.equal(game.submit("p1", city).duplicate, true);
assert.throws(() => game.submit("p1", { ...city, move: { ...city.move, meeple: null } }),
  { code: "COMMAND_CONFLICT" });
const snapshot = game.snapshot();
assert.equal(snapshot.revision, 1);
assert.equal(snapshot.players[0].score, 4);
assert.equal(snapshot.players[0].meeplesLeft, 7);
assert.equal(game.stats("p1").byType.cities, 4);
assert.equal(game.stats("p1").returned, 1);
snapshot.players[0].score = 999;
game.history()[0].move.x = 999;
assert.equal(game.snapshot().players[0].score, 4);
assert.equal(game.history()[0].move.x, 0);
assert.deepEqual(e.replayGame(game.save(), 0), start);
assert.equal(e.openGame(e.replayGame(game.save())).submit("p1", city).duplicate, true);
const damaged = JSON.parse(game.save());
damaged.commands.push(damaged.commands[0]);
assert.throws(() => e.replayGame(JSON.stringify(damaged)), { code: "INVALID_SAVE" });
assert.throws(() => e.replayGame(game.save(), 2), { code: "INVALID_REVISION" });
assert.equal(e.saveGame(start), saved);
let occupied = 0, empty = 0;
for (let n = 2; n <= 5; n++) {
  let s = e.createSession({ seed: n, players: Array.from({ length: n }, (_, i) => ({ name: "P" + i })) });
  while (s.state.phase === "playing") {
    const view = e.getPublicState(s);
    for (const key of ["deck", "initialDeck", "seed", "rngState", "history"]) assert.ok(!(key in view));
    assert.equal(Object.values(view.remaining).reduce((a,b) => a+b), s.state.deck.length);
    assert.ok(view.lastEvents.every(ev => ev.type !== "tile_returned_to_deck"));
    const actor = view.players[view.currentPlayerIndex];
    const moves = e.getValidPlacements(view);
    const move = moves[(s.revision * 13 + n) % moves.length];
    const free = e.getValidMeepleSpots(view, move);
    for (const { code, ...meeple } of e.getMeepleRestrictions(view, move)) {
      if (code === "NO_MEEPLES_LEFT") empty++;
      if (code === "FEATURE_OCCUPIED") occupied++;
      assert.throws(() => e.applyMove(s.state, { ...move, meeple }), { code });
    }
    const features = e.getPlayerFeatures(view, actor.id);
    assert.equal(features.reduce((sum, f) => sum + f.meeples, 0), 7 - actor.meeplesLeft);
    const command = { type: "move", id: String(s.revision), revision: s.revision,
      move: { ...move, meeple: free.at(-1) ?? null } };
    s = e.submitCommand(s, actor.id, command);
    if (s.revision === 17) s = e.replayGame(e.saveGame(s));
  }
  assert.deepEqual(e.replayGame(e.saveGame(s)), s);
  assert.equal(s.history.length, s.revision);
  for (const p of s.state.players) {
    const stats = e.getPlayerStats(s, p.id);
    assert.equal(Object.values(stats.byType).reduce((a,b) => a+b), p.score);
    assert.equal(stats.placed - stats.returned, 7 - p.meeplesLeft);
  }
}
assert.ok(occupied && empty);
console.log("OK: session, command race, privacy, replay, analytics and restrictions");

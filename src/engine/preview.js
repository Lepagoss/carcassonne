import {currentShrineChallenges} from "./count-rules.js";
// @ts-check
import {civicStrength} from "./civic-rules.js";
import { buildFeatures } from "./dsu.js";
import { tileDefinitions } from "./tile-registry.js";
import { EngineError } from "./errors.js";
import { applyMove, previewOfficialPlacement } from "./game.js";
import { getScores, inspectFeatures } from "./scoring.js";

/** @typedef {import("./types.js").GameState} State */
/** @typedef {{x:number,y:number,segmentId:string}} Target */

/** @param {State} state @param {Target} target */
export function getFeatureInfo(state, target) {
  const index = buildFeatures(state.board,tileDefinitions(state));
  for (const feature of inspectFeatures(state, undefined, index)) {
    const { type, segments, complete, points, followers, playerIds } = feature;
    if (!segments.some(s => s.x === target?.x && s.y === target.y &&
        s.segmentId === target.segmentId)) continue;
    const common = {
      type, segments, complete, points, followers, leaderIds: playerIds,
      tileCount: new Set(segments.map(s => [s.x, s.y].join(","))).size,
      counts: Object.fromEntries(state.players.map(p =>
        [p.id, followers.filter(m => m.playerId === p.id).reduce((n,m)=>n+(state.civic?civicStrength(state,feature,m):m.piece==="big"?2:1),0)])),
    };
    if (feature.type === "monastery" || feature.type==="garden") return { ...common, missing: feature.missing };
    if (feature.type === "field") {
      const cities = Array.from(feature.cities, id => {
        const city = index.features.get(id);
        if (!city) throw new EngineError("INVALID_TILE");
        return { segments: city.segments, complete: city.openEdges === 0 };
      });
      return { ...common, cities };
    }
    return { ...common, openEdges: feature.openEdges, shields: feature.shields };
  }
  throw new EngineError("INVALID_MEEPLE_SEGMENT");
}

/** @param {State} state @param {Target} target */
export function getFieldInfo(state, target) {
  const info = getFeatureInfo(state, target);
  if (!("cities" in info)) throw new EngineError("INVALID_MEEPLE_SEGMENT");
  return info;
}

/** @param {State} state @param {import("./types.js").Move} move */
export function previewMove(state, move) {
  const next = state.version===2?previewOfficialPlacement(state,move):applyMove(state, move);
  return {
    board: next.board,
    scores: getScores(next),
    scoreDelta: Object.fromEntries(next.players.map((p, i) =>
      [p.id, p.score - state.players[i].score])),
    events: next.lastEvents.filter(e => e.type !== "tile_returned_to_deck" && e.type!=="tile_discarded"),
    winnerIds: next.winnerIds,
    finalBreakdown: next.finalBreakdown,
    ...(state.ferries?{ferries:next.ferries}:{}),
    ...(state.buildings?{buildings:next.buildings}:{}),
    ...(state.civic?{civic:next.civic}:{}),
    ...(["cultists","king-robber-cultists"].includes(state.ruleset?.classicSixMode)?{shrineChallenges:currentShrineChallenges(next)}:{}),
    ...(state.count?{count:next.count}:{}),
    ...(state.tower?{tower:next.tower,pendingRansom:next.pendingRansom}:{}),
    ...(state.fantasy?{fantasy:next.fantasy,pendingFairy:next.pendingFairy}:{}),
    ...(state.ruleset?.expansions.includes("traders-builders")?{pendingPigChoices:next.pendingPigChoices,bonusTurn:next.bonusTurn,pendingBonus:next.pendingBonus}:{})
  };
}

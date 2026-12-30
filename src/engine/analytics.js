import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from "../../data/tiles-dragon-river.js";
import { tileDefinitions } from "./tile-registry.js";
import { inspectFeatures, getScores } from "./scoring.js";

export function getRemainingTiles(state) {
  const counts = Object.fromEntries([...tileDefinitions(state).values()].filter(t=>t.deckGroup!=="overlay").map(t => [t.id, t.count]));
  if(state.civic)for(const t of tileDefinitions(state).values())if(t.personal)counts[t.id]=state.players.length;
  if(state.river||state.ruleset?.start==="count-city"||state.joust||state.siege)counts.D--;
  for(const id of state.discardedTiles??[])counts[id]--;
  if(state.tower?.stolen)counts[state.tower.stolen.tileId]--;
  for(const card of state.bazaar?.cards??[])counts[card.tileId]--;
  for(const award of state.bazaar?.awards??[])if(!award.status||award.status==="reserved")counts[award.tileId]--;
  for (const tile of Object.values(state.board)) if(!tile.setup||tileDefinitions(state).get(tile.tileId)?.deckGroup!=="setup")counts[tileDefinitions(state).get(tile.tileId)?.aliasOf??tile.tileId]--;
  if (state.currentTileId) {counts[tileDefinitions(state).get(state.currentTileId)?.aliasOf??state.currentTileId]--;if(state.currentTileId===DOUBLE_LAKE_A)counts[DOUBLE_LAKE_B]--;}
  return counts;
}

function playerFor(state, id) {
  const player = state.players.find(p => p.id === id);
  if (!player) throw new RangeError("Unknown player");
  return player;
}

export function getPlayerFeatures(state, id) {
  playerFor(state, id);
  const result = [];
  for (const f of inspectFeatures(state)) {
    const own = f.followers.filter(m => m.playerId === id).length;
    if (!own) continue;
    result.push({
      type: f.type, segments: f.segments, points: f.points, meeples: own,
      leaderIds: f.playerIds, controls: f.playerIds.includes(id),
    });
  }
  return result;
}

const category = { field: "fields", city: "cities", road: "roads", monastery: "monasteries" };

export function getPlayerStats(session, id) {
  const { state, history } = session;
  const player = playerFor(state, id);
  const byType = { roads: 0, cities: 0, monasteries: 0, fields: 0 };
  let turns = 0, placed = 0, returned = 0;
  for (const entry of history) {
    if (entry.playerId === id) {
      turns++;
      if (entry.move.meeple) placed++;
    }
    for (const event of entry.events) {
      if (event.type !== "feature_scored") continue;
      if (event.playerIds.includes(id)) byType[category[event.featureType]] += event.points;
      returned += event.returnedMeeples.filter(m => m.playerId === id).length;
    }
  }
  if (state.finalBreakdown) {
    for (const key of Object.keys(byType)) byType[key] += state.finalBreakdown[id][key];
  }
  return { turns, placed, returned, meeplesLeft: player.meeplesLeft, byType,
    ...getScores(state).byPlayer[id] };
}

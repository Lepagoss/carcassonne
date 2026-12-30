import { BASE_TILES } from "../../data/tiles-base.js";
import { CLASSIC_RIVER } from "../../data/tiles-river.js";
const base = new Map(BASE_TILES.map(tile=>[tile.id,tile]));
const classicRiver = new Map([...base,...CLASSIC_RIVER.map(tile=>[tile.id,tile])]);
export function tileDefinitions(state) {
  return state?.version===2 && state.ruleset?.edition==="classic-2.1" &&
    state.ruleset?.expansions.includes("river") ? classicRiver : base;
}
export function tileDefinition(state,id){return tileDefinitions(state).get(id);}

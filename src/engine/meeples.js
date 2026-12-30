import {validateModernBuildingChoice} from "./building-stage.js";
import {prepareBridgeMove} from "./bridge-overlay.js";
import { DOUBLE_LAKE_A,DOUBLE_LAKE_FLIP } from "../../data/tiles-dragon-river.js";
import { putDoubleLake } from "./double-river.js";
import {civicPlacementOptions,barnsIn} from "./civic-rules.js";
import { followersAt,followerSupplyKey } from "./pieces.js";
// @ts-check
import { tileDefinitions, tileDefinition } from "./tile-registry.js";
import { buildFeatures, segmentKey } from "./dsu.js";
import { coordKey } from "./geometry.js";
import { EngineError } from "./errors.js";
import { validatePlacement } from "./placements.js";

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
function candidates(state, move) {
  const { x, y, rotation } = move;
  const card=state.currentTileId, tile = tileDefinition(state,card===DOUBLE_LAKE_A&&move.flip?DOUBLE_LAKE_FLIP:card);
  if (!tile) throw new EngineError("INVALID_TILE");
  const board = card===DOUBLE_LAKE_A?putDoubleLake(state,move):{ ...state.board, [coordKey(x, y)]: { x, y, rotation, tileId: tile.id } };
  const index=buildFeatures(board,tileDefinitions(state)),{bySegment}=index;
  const taken = new Set();
  const shepherdRoots=new Set(state.ruleset?.edition==="modern-2025"?(state.sheep?.shepherds??[]).map(h=>bySegment.get(segmentKey(h.x,h.y,h.segmentId))):[]);
  for (const cell of Object.values(state.board)) {
    for(const m of followersAt(cell))taken.add(bySegment.get(segmentKey(cell.x,cell.y,m.segmentId)));
  }
  /** @type {import("./types.js").Spot[]} */
  const spots = [];
  /** @param {import("./types.js").FeatureType} type @param {{id:string}[]} parts */
  function add(type, parts) {
    for (const segmentId of parts.filter(p=>p.placeable!==false).map(p => p.id).sort()) spots.push({ type, segmentId });
  }
  add("city", tile.cities);
  add("road", tile.roads);
  if (tile.monastery||tile.shrine) add("monastery", [{ id: "monastery" }]);
  add("field", tile.fields);
  if(state.circus)spots.push(...spots.map(s=>({...s,piece:"ringmaster"})));
  if(state.ruleset?.expansions.includes("inns-cathedrals"))spots.push(...spots.filter(s=>!s.piece).map(s=>({...s,piece:"big"})));
  if(state.ruleset?.expansions.includes("abbot")){
    if(tile.monastery||tile.shrine) spots.push({type:"monastery",segmentId:"monastery",piece:"abbot"});
    if(tile.garden) spots.push({type:"garden",segmentId:"garden",piece:"abbot"});
  }
  const free = tile.noMeepleOnPlacement||["volcano","hoard"].includes(tile.symbol)?[]:spots.filter(s => s.type === "monastery" || s.type==="garden" ||
    !taken.has(bySegment.get(segmentKey(x, y, s.segmentId)))&&!(s.type==="field"&&shepherdRoots.has(bySegment.get(segmentKey(x,y,s.segmentId))))&&!(state.civic&&s.type==="field"&&barnsIn(state,index,bySegment.get(segmentKey(x,y,s.segmentId))).length));
  if(state.civic&&!tile.noMeepleOnPlacement&&!["volcano","hoard"].includes(tile.symbol)){
    const special=civicPlacementOptions({...state,board},{x,y}).map(({x,y,...rest})=>rest);
    spots.push(...special);free.push(...special);
  }
  return { spots, free };
}

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
export function getValidMeepleSpots(state, move) {
  if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return getValidMeepleSpots(prepared.state,prepared.move);}
  validatePlacement(state, move);
  const action=validateModernBuildingChoice(state,move);
  if(action?.maiden!=null)return [];
  const p=state.players[state.currentPlayerIndex];
  return candidates(state, move).free.filter(s=>p[followerSupplyKey(s.piece)]>0&&!(s.type==="city"&&s.segmentId===action?.blockedSegment));
}

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
export function validateMove(state, move) {
  if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return validateMove(prepared.state,prepared.move);}
  validatePlacement(state, move);
  validateModernBuildingChoice(state,move);
  const choice = move.meeple;
  if (choice == null) return null;
  if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement||["volcano","hoard"].includes(tileDefinition(state,state.currentTileId)?.symbol))throw new EngineError("FORBIDDEN_VOLCANO");
  const p=state.players[state.currentPlayerIndex];
  if(!(p[followerSupplyKey(choice.piece)]>0))throw new EngineError("NO_MEEPLES_LEFT");
  const { spots, free } = candidates(state, move);
  const spot = spots.find(s => s.type === choice.type && s.segmentId === choice.segmentId && s.piece===choice.piece);
  if (!spot) throw new EngineError("INVALID_MEEPLE_SEGMENT");
  if (!free.includes(spot)) throw new EngineError("FEATURE_OCCUPIED");
  return spot;
}

/** @param {import("./types.js").GameState} state @param {import("./types.js").Move} move */
export function getMeepleRestrictions(state, move) {
  if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return getMeepleRestrictions(prepared.state,prepared.move);}
  validatePlacement(state, move);
  const { spots, free } = candidates(state, move);
  const action=validateModernBuildingChoice(state,move);
  const p=state.players[state.currentPlayerIndex];
  const excluded=spot=>action?.maiden!=null||spot.type==="city"&&spot.segmentId===action?.blockedSegment;
  const empty = spot=>!(p[followerSupplyKey(spot.piece)]>0);
  return spots.filter(spot => excluded(spot)||empty(spot) || !free.includes(spot)).map(spot => ({
    ...spot, code: excluded(spot)?"BUILDING_ALREADY_CHOSEN":(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement||["volcano","hoard"].includes(tileDefinition(state,state.currentTileId)?.symbol))?"FORBIDDEN_VOLCANO":empty(spot) ? "NO_MEEPLES_LEFT" : "FEATURE_OCCUPIED",
  }));
}

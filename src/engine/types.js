export {};
/**
 * @typedef {"city" | "road" | "field" | "monastery"} FeatureType
 *
 * @typedef {{
 *   playerId: string,
 *   type: FeatureType,
 *   segmentId: string,
 * }} PlacedMeeple
 *
 * @typedef {{
 *   x: number,
 *   y: number,
 *   tileId: string,
 *   rotation: 0 | 1 | 2 | 3,
 *   meeple: PlacedMeeple | null,
 * }} PlacedTile
 *
 * @typedef {{
 *   id: string,
 *   name: string,
 *   color: string,
 *   score: number,
 *   meeplesLeft: number // старт: 7
 * }} PlayerState
 *
 * @typedef {{
 *   completed: number,
 *   roads: number,
 *   cities: number,
 *   monasteries: number,
 *   fields: number,
 * }} FinalScoreBreakdown
 *
 * @typedef {(
 *   | { type: "tile_returned_to_deck", tileId: string }
 *   | { type: "tile_discarded", tileId: string }
 *   | { type: "tile_placed", playerId: string, tileId: string, x: number, y: number, rotation: 0|1|2|3 }
 *   | { type: "meeple_placed", playerId: string, x: number, y: number, featureType: FeatureType, segmentId: string }
 *   | {
 *       type: "feature_scored",
 *       featureType: FeatureType,
 *       points: number,
 *       playerIds: string[],
 *       segments: Array<{ x: number, y: number, segmentId: string }>,
 *       returnedMeeples: Array<{ x: number, y: number, playerId: string, featureType: FeatureType, segmentId: string }>,
 *     }
 *   | { type: "game_finished" }
 * )} GameEvent
 *
 * @typedef {{
 *   version: 1 | 2,
 *   ruleset?: {edition:string,expansions:string[],start:string,unplaceableTile:string},
 *   discardedTiles?: string[],
 *   river?: {tip:{x:number,y:number,direction:"N"|"E"|"S"|"W"}|null,lastBend:"left"|"right"|null,deck:string[]},
 *   phase: "playing" | "finished",
 *   turnNumber: number,
 *   players: PlayerState[],
 *   currentPlayerIndex: number,
 *   board: Record<string, PlacedTile>,
 *   deck: string[],
 *   currentTileId: string | null,
 *   rngState?: number | null,
 *   finalBreakdown: Record<string, FinalScoreBreakdown> | null,
 *   winnerIds: string[],
 *   lastMove: {
 *     playerId: string,
 *     tileId: string,
 *     x: number,
 *     y: number,
 *     rotation: 0 | 1 | 2 | 3,
 *     meeple: { type: FeatureType, segmentId: string } | null,
 *   } | null,
 *   lastEvents: GameEvent[],
 * }} GameState
 */
/** @typedef {{type: FeatureType, segmentId: string}} Spot */
/** @typedef {import("./placements.js").Placement & {tileId?:string, meeple?:Spot|null}} Move */

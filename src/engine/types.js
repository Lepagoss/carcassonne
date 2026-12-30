export {};
/**
 * @typedef {"abbot"|"big"|"mayor"|"wagon"|"messenger"|"scarecrow"} PieceKind
 * @typedef {"city" | "road" | "field" | "monastery" | "garden" | "tower"} FeatureType
 *
 * @typedef {{
 *   playerId: string,
 *   piece?: PieceKind,
 *   type: FeatureType,
 *   segmentId: string,
 *   uid?:string,
 *   lying?:boolean,
 * }} PlacedMeeple
 *
 * @typedef {{
 *   x: number,
 *   y: number,
 *   tileId: string,
 *   rotation: 0 | 1 | 2 | 3,
 *   meeple: PlacedMeeple | null,
 *   cardKey?:string,
 *   towerFoundation?:boolean,
 *   towerHeight?:number,
 *   extraMeeples?: PlacedMeeple[],
 *   extraSpecials?: Array<{type:"builder"|"pig",segmentId:string,playerId:string,followerUid?:string}>,
 *   special?:{type:"builder"|"pig",segmentId:string,playerId:string,followerUid?:string},
 * }} PlacedTile
 *
 * @typedef {{
 *   id: string,
 *   name: string,
 *   color: string,
 *   score: number,
 *   abbotLeft?: number,
 *   bigLeft?: number,
 *   builderLeft?: number,
 *   pigLeft?: number,
 *   towerFloorsLeft?: number,
 *   mayorLeft?:number,wagonLeft?:number,barnLeft?:number,abbeyLeft?:number,
 *   messengerLeft?:number,scarecrowLeft?:number,townHallLeft?:number,
 *   goods?: Record<string,number>,
 *   meeplesLeft: number // старт: 7
 * }} PlayerState
 *
 * @typedef {{
 *   completed: number,
 *   roads: number,
 *   cities: number,
 *   monasteries: number,
 *   gardens?: number,
 *   goods?: number,
 *   fairy?: number,
 *   towers?: number,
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
 *   | { type: "abbot_recalled", playerId:string, x:number,y:number,points:number,featureType:FeatureType }
 *   | { type:"builder_triggered",playerId:string }
 *   | { type:"special_placed",specialType:string,playerId:string,segmentId:string,x:number,y:number }
 *   | { type:"special_returned",playerId:string,specialType:string,x:number,y:number }
 *   | { type:"goods_collected",playerId:string,goods:string,x:number,y:number,segmentId:string }
 *   | { type:"pig_scored",playerId:string,points:number,x:number,y:number }
 *   | { type:"pig_returned",playerId:string,returnedFarmer:boolean,x:number,y:number }
 *   | { type: "game_finished" }
 * )} GameEvent
 *
 * @typedef {{
 *   version: 1 | 2,
 *   ruleset?: {edition:string,expansions:string[],start:string,unplaceableTile:string},
 *   discardedTiles?: string[],
 *   deferredDragonTiles?: string[],
 *   hiddenRemoved?: string[],
 *   tower?: object,
 *   civic?: {nextUid:number,barns:object[],transfers:object[],pending:object|null,selectedPersonal?:boolean,finalRoundRemaining?:number,stagedMove?:object,resume?:string,experimentalFinalAbbeys?:boolean},
 *   towerDeck?: string[],
 *   pendingRansom?: {actorId:string,options:number[]},
 *   pendingFairy?: {actorId:string,options:Array<{x:number,y:number,segmentId:string,uid?:string}>},
 *   fantasy?: {dragon:{x:number,y:number,heading?:string}|null,fairy:{x:number,y:number,playerId?:string,segmentId?:string,uid?:string}|null,heldBy:string|null,hoards:Array<{x:number,y:number}>,pending:object|null,lastFairyStartTurn?:number,fairyStartPaid?:boolean,resume?:string|null,fairyEligible?:boolean},
 *   bonusTurn?:boolean, pendingBonus?:boolean, pendingBuilder?:boolean,
 *   pendingPigChoices?:Array<{actorId:string,x:number,y:number,segmentId:string,points:number,followerUid?:string}>,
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
 *     meeple: { type: FeatureType, segmentId: string,piece?: PieceKind } | null,
 *     recallAbbot?: boolean,
 *     barn?: {x:number,y:number},
 *     special?:{type:"builder"|"pig",segmentId:string,playerId:string,followerUid?:string}, takeExtraTurn?:boolean,
 *   } | null,
 *   lastEvents: GameEvent[],
 * }} GameState
 */
/** @typedef {{type: FeatureType, segmentId: string,piece?: PieceKind}} Spot */
/** @typedef {import("./placements.js").Placement & {tileId?:string, flip?:boolean, meeple?:Spot|null,recallAbbot?:boolean,special?:{type:"builder"|"pig",segmentId:string},takeExtraTurn?:boolean,towerAction?:{kind:"floor"|"watch",x:number,y:number,piece?:"big",capture?:{x:number,y:number,playerId:string,segmentId:string,type:FeatureType,piece?:PieceKind}},princessRemoval?:{x:number,y:number,playerId:string,segmentId:string},portalMeeple?:{x:number,y:number,type:FeatureType,segmentId:string,piece?:PieceKind},fairyTarget?:{x:number,y:number,segmentId:string,uid?:string},barn?:{x:number,y:number}}} Move */

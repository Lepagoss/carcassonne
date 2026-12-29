// @ts-check

export const ERROR_CODES = Object.freeze({
  GAME_FINISHED: "GAME_FINISHED",
  INVALID_PLAYERS: "INVALID_PLAYERS",
  INVALID_TILE: "INVALID_TILE",
  INVALID_ROTATION: "INVALID_ROTATION",
  CELL_OCCUPIED: "CELL_OCCUPIED",
  NO_ADJACENT_TILE: "NO_ADJACENT_TILE",
  EDGE_MISMATCH: "EDGE_MISMATCH",
  NO_MEEPLES_LEFT: "NO_MEEPLES_LEFT",
  INVALID_MEEPLE_SEGMENT: "INVALID_MEEPLE_SEGMENT",
  FEATURE_OCCUPIED: "FEATURE_OCCUPIED",
});

export class EngineError extends Error {
  /**
   * @param {keyof typeof ERROR_CODES} code
   * @param {Record<string, unknown>} [details]
   */
  constructor(code, details) {
    super(code);
    this.name = "EngineError";
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

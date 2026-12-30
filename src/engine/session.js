import { createGame, applyMove } from "./game.js";
import { getRemainingTiles, getPlayerStats } from "./analytics.js";

export class CommandError extends Error {
  constructor(code) {
    super(code);
    this.name = "CommandError";
    this.code = code;
  }
}

export function createSession(options) {
  const state = createGame(options);
  return { state, revision: 0, history: [], initialDeck: [...state.deck, state.currentTileId] };
}

function normalize(command) {
  const { id, revision, move } = command ?? {};
  if (command?.type !== "move" || typeof id !== "string" || !id.trim() || id.length > 128 ||
      !Number.isSafeInteger(revision) || revision < 0 || !move || typeof move !== "object") {
    throw new CommandError("INVALID_COMMAND");
  }
  const { x, y, rotation, meeple, tileId } = move;
  return { type: "move", id, revision, move: {
    x, y, rotation, ...(tileId === undefined ? {} : { tileId }),
    meeple: meeple == null ? null : { type: meeple.type, segmentId: meeple.segmentId },
  } };
}

// actorId must come from the trusted transport, never from the command.
export function submitCommand(session, actorId, input) {
  const command = normalize(input);
  const { state, history, revision } = session;
  const previous = history.find(h => h.playerId === actorId && h.id === command.id);
  if (previous) {
    if (previous.revision !== command.revision ||
        JSON.stringify(previous.move) !== JSON.stringify(command.move)) {
      throw new CommandError("COMMAND_CONFLICT");
    }
    return session;
  }
  if (command.revision !== revision) throw new CommandError("STALE_REVISION");
  if (state.players[state.currentPlayerIndex].id !== actorId) throw new CommandError("NOT_YOUR_TURN");
  const next = applyMove(state, command.move);
  const events = next.lastEvents.filter(e => e.type !== "tile_returned_to_deck");
  const entry = { ...command, playerId: actorId, events };
  return { ...session, state: next, revision: revision + 1, history: [...history, entry] };
}

export function getGameHistory(session) {
  return structuredClone(session.history);
}

export function getPublicState({ state, revision }, { includeBoard = true } = {}) {
  const { version, phase, turnNumber, currentPlayerIndex, players, board,
    currentTileId, finalBreakdown, winnerIds, lastMove, lastEvents } = state;
  return structuredClone({ version, revision, phase, turnNumber, currentPlayerIndex,
    players, ...(includeBoard ? { board } : {}), currentTileId, finalBreakdown, winnerIds, lastMove,
    remaining: getRemainingTiles(state),
    lastEvents: lastEvents.filter(e => e.type !== "tile_returned_to_deck") });
}

// Persist only initial conditions and accepted inputs. Recompute all scores on load.
export function saveGame({ state, initialDeck, history }) {
  const players = state.players.map(({ name, id, color }) => ({ name, id, color }));
  const commands = history.map(({ id, type, revision, playerId, move }) =>
    ({ id, type, revision, playerId, move }));
  return JSON.stringify({ format: 1, players, initialDeck, commands });
}

export function replayGame(json, through) {
  const saved = JSON.parse(json);
  if (saved?.format !== 1 || !Array.isArray(saved.players) || !Array.isArray(saved.commands) ||
      saved.commands.length > 71 || !Array.isArray(saved.initialDeck)) {
    throw new CommandError("INVALID_SAVE");
  }
  const count = through === undefined ? saved.commands.length : through;
  if (!Number.isInteger(count) || count < 0 || count > saved.commands.length) {
    throw new CommandError("INVALID_REVISION");
  }
  let session = createSession({ players: saved.players, shuffleFn: () => saved.initialDeck });
  for (let i = 0; i < count; i++) {
    const cmd = saved.commands[i];
    if (cmd?.revision !== i) throw new CommandError("INVALID_SAVE");
    session = submitCommand(session, cmd.playerId, cmd);
  }
  return session;
}

// One synchronous writer per game in a single process.
export function openGame(session) {
  let current = structuredClone(session);
  return {
    snapshot: () => getPublicState(current),
    history: () => getGameHistory(current),
    stats: id => getPlayerStats(current, id),
    save: () => saveGame(current),
    submit(actorId, command) {
      const next = submitCommand(current, actorId, command);
      const duplicate = next === current;
      current = next;
      return { duplicate, snapshot: getPublicState(current) };
    },
  };
}

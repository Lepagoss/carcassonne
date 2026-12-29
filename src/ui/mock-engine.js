/**
 * ВРЕМЕННЫЙ MOCK-ДВИЖОК ДЛЯ РАЗРАБОТКИ UI ПО КОНТРАКТУ docs/engine-api.md (v1.1).
 *
 * TODO: После слияния PR с настоящим движком в src/engine/ заменить импорт в game.html
 * с "./src/ui/mock-engine.js" на "./src/engine/index.js" и удалить этот файл.
 *
 * Ограничения: чистый ES-модуль, без DOM, состояние полностью JSON-сериализуемо,
 * ни одна функция не мутирует переданный state.
 */
import { BASE_TILES } from "../../data/tiles-base.js";

const DIRS = ["N", "E", "S", "W"];
const DIR_INDEX = { N: 0, E: 1, S: 2, W: 3 };
const DIR_DELTA = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

const DEFAULT_COLORS = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea"];
const DEFAULT_PLAYERS = [
  { id: "p1", name: "Игрок 1", color: DEFAULT_COLORS[0] },
  { id: "p2", name: "Игрок 2", color: DEFAULT_COLORS[1] },
];
const MEEPLES_PER_PLAYER = 7;

const FEATURE_ORDER = {
  city: 0,
  road: 1,
  monastery: 2,
  field: 3,
};

const TILE_MAP = new Map(BASE_TILES.map((t) => [t.id, t]));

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
  constructor(code, message = code, details = null) {
    super(message);
    this.name = "EngineError";
    this.code = code;
    if (details !== null && details !== undefined) {
      this.details = details;
    }
  }
}

export function coordKey(x, y) {
  const nx = x === 0 ? 0 : x;
  const ny = y === 0 ? 0 : y;
  return `${nx},${ny}`;
}

export function parseCoordKey(key) {
  const [rawX, rawY] = String(key).split(",");
  const x = Number(rawX);
  const y = Number(rawY);
  return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

function normRot(steps) {
  return ((steps % 4) + 4) % 4;
}

function rotateDir(dir, steps) {
  return DIRS[(DIR_INDEX[dir] + normRot(steps)) % 4];
}

function rotatePort(port, steps) {
  return `${rotateDir(port[0], steps)}${port[1]}`;
}

function getEdgeType(tileDef, dir, rotation) {
  return tileDef.edges[rotateDir(dir, -rotation)];
}

function isValidRotation(rotation) {
  return Number.isInteger(rotation) && rotation >= 0 && rotation <= 3;
}

function cloneState(state) {
  if (typeof structuredClone === "function") {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state));
}

function hashSeed(seed) {
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let t = hashSeed(seed);
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function fisherYatesShuffle(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizePlayers(rawPlayers) {
  const input = rawPlayers === undefined ? DEFAULT_PLAYERS : rawPlayers;
  if (!Array.isArray(input) || input.length < 2 || input.length > 5) {
    throw new EngineError(
      ERROR_CODES.INVALID_PLAYERS,
      "Количество игроков должно быть от 2 до 5."
    );
  }

  const seenIds = new Set();
  const seenColors = new Set();

  return input.map((p, idx) => {
    if (!p || typeof p.name !== "string" || p.name.trim() === "") {
      throw new EngineError(
        ERROR_CODES.INVALID_PLAYERS,
        `У игрока #${idx + 1} должно быть непустое имя.`
      );
    }

    const id =
      typeof p.id === "string" && p.id.trim() !== "" ? p.id.trim() : `p${idx + 1}`;
    const color =
      typeof p.color === "string" && p.color.trim() !== ""
        ? p.color.trim()
        : DEFAULT_COLORS[idx];

    if (seenIds.has(id)) {
      throw new EngineError(
        ERROR_CODES.INVALID_PLAYERS,
        `Дублирующийся идентификатор игрока: ${id}.`,
        { id }
      );
    }
    const lowerColor = color.toLowerCase();
    if (seenColors.has(lowerColor)) {
      throw new EngineError(
        ERROR_CODES.INVALID_PLAYERS,
        `Дублирующийся цвет игрока: ${color}.`,
        { color }
      );
    }

    seenIds.add(id);
    seenColors.add(lowerColor);

    return {
      id,
      name: p.name.trim(),
      color,
      score: 0,
      meeplesLeft: MEEPLES_PER_PLAYER,
    };
  });
}

class DSU {
  constructor() {
    this.parent = new Map();
  }

  add(key) {
    if (!this.parent.has(key)) {
      this.parent.set(key, key);
    }
  }

  find(key) {
    this.add(key);
    let root = key;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root);
    }
    let cur = key;
    while (cur !== root) {
      const next = this.parent.get(cur);
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }
}

function findCityAtEdge(tileDef, baseEdge) {
  return tileDef.cities.find((c) => c.edges.includes(baseEdge)) ?? null;
}

function findRoadAtEdge(tileDef, baseEdge) {
  return tileDef.roads.find((r) => r.edges.includes(baseEdge)) ?? null;
}

function findFieldAtPort(tileDef, basePort) {
  return tileDef.fields.find((f) => f.ports.includes(basePort)) ?? null;
}

function buildFeatureGraph(board) {
  const cityDsu = new DSU();
  const roadDsu = new DSU();
  const fieldDsu = new DSU();

  const cityOpen = new Map();
  const roadOpen = new Map();
  const cityShields = new Map();
  const cityTouchField = [];

  const citySegMeta = new Map();
  const roadSegMeta = new Map();
  const fieldSegMeta = new Map();

  const entries = Object.entries(board);

  // Регистрация всех сегментов каждого тайла
  for (const [key, placed] of entries) {
    const def = TILE_MAP.get(placed.tileId);
    if (!def) continue;

    for (const c of def.cities) {
      const node = `C:${key}:${c.id}`;
      cityDsu.add(node);
      cityOpen.set(node, 0);
      cityShields.set(node, c.shield ? 1 : 0);
      citySegMeta.set(node, {
        coord: key,
        x: placed.x,
        y: placed.y,
        segmentId: c.id,
        meeple:
          placed.meeple &&
          placed.meeple.type === "city" &&
          placed.meeple.segmentId === c.id
            ? placed.meeple
            : null,
      });
    }

    for (const r of def.roads) {
      const node = `R:${key}:${r.id}`;
      roadDsu.add(node);
      roadOpen.set(node, 0);
      roadSegMeta.set(node, {
        coord: key,
        x: placed.x,
        y: placed.y,
        segmentId: r.id,
        meeple:
          placed.meeple &&
          placed.meeple.type === "road" &&
          placed.meeple.segmentId === r.id
            ? placed.meeple
            : null,
      });
    }

    for (const f of def.fields) {
      const node = `F:${key}:${f.id}`;
      fieldDsu.add(node);
      fieldSegMeta.set(node, {
        coord: key,
        x: placed.x,
        y: placed.y,
        segmentId: f.id,
        meeple:
          placed.meeple &&
          placed.meeple.type === "field" &&
          placed.meeple.segmentId === f.id
            ? placed.meeple
            : null,
      });
      for (const cid of f.touchesCities) {
        cityTouchField.push({ fieldNode: node, cityNode: `C:${key}:${cid}` });
      }
    }
  }

  // Подсчёт открытых сторон и склейка соседних сегментов (симметрия: union только по E и S)
  for (const [key, placed] of entries) {
    const def = TILE_MAP.get(placed.tileId);
    if (!def) continue;

    for (const dir of DIRS) {
      const { dx, dy } = DIR_DELTA[dir];
      const nKey = coordKey(placed.x + dx, placed.y + dy);
      const neighbor = board[nKey];
      const baseDir = rotateDir(dir, -placed.rotation);
      const edgeType = def.edges[baseDir];

      if (!neighbor) {
        if (edgeType === "C") {
          const c = findCityAtEdge(def, baseDir);
          if (c) {
            const node = `C:${key}:${c.id}`;
            cityOpen.set(node, (cityOpen.get(node) ?? 0) + 1);
          }
        } else if (edgeType === "R") {
          const r = findRoadAtEdge(def, baseDir);
          if (r) {
            const node = `R:${key}:${r.id}`;
            roadOpen.set(node, (roadOpen.get(node) ?? 0) + 1);
          }
        }
        continue;
      }

      if (dir !== "E" && dir !== "S") continue;

      const nDef = TILE_MAP.get(neighbor.tileId);
      if (!nDef) continue;

      const opp = rotateDir(dir, 2);
      const nBaseDir = rotateDir(opp, -neighbor.rotation);
      if (nDef.edges[nBaseDir] !== edgeType) continue;

      if (edgeType === "C") {
        const cA = findCityAtEdge(def, baseDir);
        const cB = findCityAtEdge(nDef, nBaseDir);
        if (cA && cB) {
          cityDsu.union(`C:${key}:${cA.id}`, `C:${nKey}:${cB.id}`);
        }
      } else if (edgeType === "R") {
        const rA = findRoadAtEdge(def, baseDir);
        const rB = findRoadAtEdge(nDef, nBaseDir);
        if (rA && rB) {
          roadDsu.union(`R:${key}:${rA.id}`, `R:${nKey}:${rB.id}`);
        }
      }

      if (edgeType === "F" || edgeType === "R") {
        // Стыковка портов: dir0 <-> opp1 и dir1 <-> opp0
        const pA0 = findFieldAtPort(def, rotatePort(`${dir}0`, -placed.rotation));
        const pB1 = findFieldAtPort(nDef, rotatePort(`${opp}1`, -neighbor.rotation));
        if (pA0 && pB1) {
          fieldDsu.union(`F:${key}:${pA0.id}`, `F:${nKey}:${pB1.id}`);
        }

        const pA1 = findFieldAtPort(def, rotatePort(`${dir}1`, -placed.rotation));
        const pB0 = findFieldAtPort(nDef, rotatePort(`${opp}0`, -neighbor.rotation));
        if (pA1 && pB0) {
          fieldDsu.union(`F:${key}:${pA1.id}`, `F:${nKey}:${pB0.id}`);
        }
      }
    }
  }

  // Сборка компонент городов, дорог и полей
  const cities = new Map();
  for (const [node, meta] of citySegMeta.entries()) {
    const root = cityDsu.find(node);
    if (!cities.has(root)) {
      cities.set(root, {
        openEdges: 0,
        shields: 0,
        tiles: new Set(),
        segments: [],
        meeples: [],
      });
    }
    const comp = cities.get(root);
    comp.openEdges += cityOpen.get(node) ?? 0;
    comp.shields += cityShields.get(node) ?? 0;
    comp.tiles.add(meta.coord);
    comp.segments.push({ x: meta.x, y: meta.y, segmentId: meta.segmentId });
    if (meta.meeple) {
      comp.meeples.push({
        x: meta.x,
        y: meta.y,
        playerId: meta.meeple.playerId,
        featureType: "city",
        segmentId: meta.segmentId,
      });
    }
  }

  const roads = new Map();
  for (const [node, meta] of roadSegMeta.entries()) {
    const root = roadDsu.find(node);
    if (!roads.has(root)) {
      roads.set(root, {
        openEdges: 0,
        tiles: new Set(),
        segments: [],
        meeples: [],
      });
    }
    const comp = roads.get(root);
    comp.openEdges += roadOpen.get(node) ?? 0;
    comp.tiles.add(meta.coord);
    comp.segments.push({ x: meta.x, y: meta.y, segmentId: meta.segmentId });
    if (meta.meeple) {
      comp.meeples.push({
        x: meta.x,
        y: meta.y,
        playerId: meta.meeple.playerId,
        featureType: "road",
        segmentId: meta.segmentId,
      });
    }
  }

  const fields = new Map();
  for (const [node, meta] of fieldSegMeta.entries()) {
    const root = fieldDsu.find(node);
    if (!fields.has(root)) {
      fields.set(root, {
        segments: [],
        meeples: [],
        completedCityRoots: new Set(),
      });
    }
    const comp = fields.get(root);
    comp.segments.push({ x: meta.x, y: meta.y, segmentId: meta.segmentId });
    if (meta.meeple) {
      comp.meeples.push({
        x: meta.x,
        y: meta.y,
        playerId: meta.meeple.playerId,
        featureType: "field",
        segmentId: meta.segmentId,
      });
    }
  }

  for (const { fieldNode, cityNode } of cityTouchField) {
    const fRoot = fieldDsu.find(fieldNode);
    const cRoot = cityDsu.find(cityNode);
    if (cities.get(cRoot)?.openEdges === 0) {
      fields.get(fRoot).completedCityRoots.add(cRoot);
    }
  }

  return { cityDsu, roadDsu, fieldDsu, cities, roads, fields };
}

function getMajorityWinners(meeples) {
  if (meeples.length === 0) return [];
  const counts = new Map();
  let max = 0;
  for (const m of meeples) {
    const next = (counts.get(m.playerId) ?? 0) + 1;
    counts.set(m.playerId, next);
    if (next > max) max = next;
  }
  const winners = [];
  for (const [playerId, count] of counts.entries()) {
    if (count === max) winners.push(playerId);
  }
  return winners.sort();
}

function countMonasteryNeighbors(board, x, y) {
  let count = 0;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      if (board[coordKey(x + dx, y + dy)]) count += 1;
    }
  }
  return count;
}

function sortSegments(segments) {
  return [...segments].sort(
    (a, b) => a.y - b.y || a.x - b.x || a.segmentId.localeCompare(b.segmentId)
  );
}

function validatePlacement(state, x, y, rotation, tileId = state.currentTileId) {
  if (state.phase !== "playing") {
    throw new EngineError(ERROR_CODES.GAME_FINISHED, "Партия уже завершена.");
  }

  const tileDef = TILE_MAP.get(tileId);
  if (!tileDef || tileId !== state.currentTileId) {
    throw new EngineError(
      ERROR_CODES.INVALID_TILE,
      `Недопустимый тайл: ${tileId}.`,
      { tileId }
    );
  }

  if (!isValidRotation(rotation)) {
    throw new EngineError(
      ERROR_CODES.INVALID_ROTATION,
      `Поворот должен быть 0, 1, 2 или 3 (получено: ${rotation}).`,
      { rotation }
    );
  }

  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    throw new EngineError(
      ERROR_CODES.CELL_OCCUPIED,
      "Координаты клетки должны быть целыми числами.",
      { x, y }
    );
  }

  const key = coordKey(x, y);
  if (state.board[key]) {
    throw new EngineError(
      ERROR_CODES.CELL_OCCUPIED,
      `Клетка (${x}, ${y}) уже занята.`,
      { x, y }
    );
  }

  let hasNeighbor = false;
  const mismatchedDirections = [];

  for (const dir of DIRS) {
    const { dx, dy } = DIR_DELTA[dir];
    const neighbor = state.board[coordKey(x + dx, y + dy)];
    if (!neighbor) continue;

    hasNeighbor = true;
    const nDef = TILE_MAP.get(neighbor.tileId);
    const opp = rotateDir(dir, 2);
    if (getEdgeType(tileDef, dir, rotation) !== getEdgeType(nDef, opp, neighbor.rotation)) {
      mismatchedDirections.push(dir);
    }
  }

  if (!hasNeighbor) {
    throw new EngineError(
      ERROR_CODES.NO_ADJACENT_TILE,
      `Клетка (${x}, ${y}) не примыкает ни к одному тайлу.`,
      { x, y }
    );
  }

  if (mismatchedDirections.length > 0) {
    throw new EngineError(
      ERROR_CODES.EDGE_MISMATCH,
      `Стороны не совпадают с соседями: ${mismatchedDirections.join(", ")}.`,
      { directions: mismatchedDirections }
    );
  }

  return { tileDef, key };
}

function drawNextPlayable(state, events) {
  const skipped = [];
  while (state.deck.length > 0) {
    const drawn = state.deck.pop();
    if (getValidPlacements(state, drawn).length > 0) {
      if (skipped.length > 0) {
        state.deck.push(...skipped);
        state.deck = fisherYatesShuffle(state.deck, Math.random);
      }
      state.currentTileId = drawn;
      return;
    }
    skipped.push(drawn);
    events.push({ type: "tile_returned_to_deck", tileId: drawn });
  }
  // Ни один оставшийся тайл нельзя поставить — возвращаем их в deck и заканчиваем партию
  state.deck.push(...skipped);
  state.currentTileId = null;
}

function computePendingBreakdown(state) {
  const result = {};
  for (const p of state.players) {
    result[p.id] = { roads: 0, cities: 0, monasteries: 0, fields: 0 };
  }

  const graph = buildFeatureGraph(state.board);

  for (const comp of graph.roads.values()) {
    const winners = getMajorityWinners(comp.meeples);
    if (winners.length === 0) continue;
    const pts = comp.tiles.size;
    for (const pid of winners) result[pid].roads += pts;
  }

  for (const comp of graph.cities.values()) {
    const winners = getMajorityWinners(comp.meeples);
    if (winners.length === 0) continue;
    const mult = comp.openEdges === 0 ? 2 : 1;
    const pts = (comp.tiles.size + comp.shields) * mult;
    for (const pid of winners) result[pid].cities += pts;
  }

  for (const placed of Object.values(state.board)) {
    if (!placed.meeple || placed.meeple.type !== "monastery") continue;
    const pts = 1 + countMonasteryNeighbors(state.board, placed.x, placed.y);
    result[placed.meeple.playerId].monasteries += pts;
  }

  for (const comp of graph.fields.values()) {
    const winners = getMajorityWinners(comp.meeples);
    if (winners.length === 0) continue;
    const pts = comp.completedCityRoots.size * 3;
    for (const pid of winners) result[pid].fields += pts;
  }

  return result;
}

export function createGame(options = {}) {
  const players = normalizePlayers(options.players);

  const startDef = BASE_TILES.find((t) => t.isStart);
  if (!startDef) {
    throw new Error("В BASE_TILES не найден стартовый тайл (isStart: true).");
  }

  const deckItems = [];
  for (const def of BASE_TILES) {
    const count = def.id === startDef.id ? def.count - 1 : def.count;
    for (let i = 0; i < count; i += 1) {
      deckItems.push(def.id);
    }
  }

  let shuffled;
  if (typeof options.shuffleFn === "function") {
    shuffled = [...options.shuffleFn([...deckItems])];
  } else if (options.seed !== undefined && options.seed !== null && options.seed !== "") {
    shuffled = fisherYatesShuffle(deckItems, makeRng(options.seed));
  } else {
    shuffled = fisherYatesShuffle(deckItems, Math.random);
  }

  const state = {
    version: 1,
    phase: "playing",
    turnNumber: 1,
    players,
    currentPlayerIndex: 0,
    board: {
      [coordKey(0, 0)]: {
        x: 0,
        y: 0,
        tileId: startDef.id,
        rotation: 0,
        meeple: null,
      },
    },
    deck: shuffled,
    currentTileId: null,
    finalBreakdown: null,
    winnerIds: [],
    lastMove: null,
    lastEvents: [],
  };

  drawNextPlayable(state, state.lastEvents);
  return state;
}

export function getValidPlacements(state, tileId = state.currentTileId) {
  if (state.phase !== "playing" || !tileId) return [];
  const tileDef = TILE_MAP.get(tileId);
  if (!tileDef) return [];

  const candidateKeys = new Set();
  for (const placed of Object.values(state.board)) {
    for (const dir of DIRS) {
      const { dx, dy } = DIR_DELTA[dir];
      const nKey = coordKey(placed.x + dx, placed.y + dy);
      if (!state.board[nKey]) {
        candidateKeys.add(nKey);
      }
    }
  }

  const placements = [];
  for (const key of candidateKeys) {
    const { x, y } = parseCoordKey(key);
    for (let rotation = 0; rotation < 4; rotation += 1) {
      let fits = true;
      for (const dir of DIRS) {
        const { dx, dy } = DIR_DELTA[dir];
        const neighbor = state.board[coordKey(x + dx, y + dy)];
        if (!neighbor) continue;
        const nDef = TILE_MAP.get(neighbor.tileId);
        const opp = rotateDir(dir, 2);
        if (getEdgeType(tileDef, dir, rotation) !== getEdgeType(nDef, opp, neighbor.rotation)) {
          fits = false;
          break;
        }
      }
      if (fits) {
        placements.push({ x, y, rotation });
      }
    }
  }

  placements.sort((a, b) => a.y - b.y || a.x - b.x || a.rotation - b.rotation);
  return placements;
}

export function getValidMeepleSpots(state, placement) {
  const tileId = placement?.tileId ?? state.currentTileId;
  const { x, y, rotation } = placement ?? {};
  const { tileDef, key } = validatePlacement(state, x, y, rotation, tileId);

  const player = state.players[state.currentPlayerIndex];
  if (!player || player.meeplesLeft <= 0) {
    return [];
  }

  const tempBoard = {
    ...state.board,
    [key]: { x, y, tileId, rotation, meeple: null },
  };
  const graph = buildFeatureGraph(tempBoard);
  const spots = [];

  for (const c of tileDef.cities) {
    const root = graph.cityDsu.find(`C:${key}:${c.id}`);
    if (graph.cities.get(root).meeples.length === 0) {
      spots.push({ type: "city", segmentId: c.id });
    }
  }

  for (const r of tileDef.roads) {
    const root = graph.roadDsu.find(`R:${key}:${r.id}`);
    if (graph.roads.get(root).meeples.length === 0) {
      spots.push({ type: "road", segmentId: r.id });
    }
  }

  if (tileDef.monastery) {
    spots.push({ type: "monastery", segmentId: "monastery" });
  }

  for (const f of tileDef.fields) {
    const root = graph.fieldDsu.find(`F:${key}:${f.id}`);
    if (graph.fields.get(root).meeples.length === 0) {
      spots.push({ type: "field", segmentId: f.id });
    }
  }

  spots.sort(
    (a, b) =>
      FEATURE_ORDER[a.type] - FEATURE_ORDER[b.type] ||
      a.segmentId.localeCompare(b.segmentId)
  );
  return spots;
}

export function applyMove(state, move) {
  const { x, y, rotation, meeple = null } = move ?? {};
  const { tileDef, key } = validatePlacement(state, x, y, rotation, state.currentTileId);

  const next = cloneState(state);
  const player = next.players[next.currentPlayerIndex];
  const playerById = new Map(next.players.map((p) => [p.id, p]));
  const events = [];

  // 1. Постановка тайла
  const placedTile = {
    x,
    y,
    tileId: tileDef.id,
    rotation,
    meeple: null,
  };
  next.board[key] = placedTile;
  events.push({
    type: "tile_placed",
    playerId: player.id,
    tileId: tileDef.id,
    x,
    y,
    rotation,
  });

  // 2. Валидация и постановка мипла (если выбран)
  if (meeple !== null && meeple !== undefined) {
    if (player.meeplesLeft <= 0) {
      throw new EngineError(
        ERROR_CODES.NO_MEEPLES_LEFT,
        "У игрока закончились миплы в запасе."
      );
    }

    const { type, segmentId } = meeple;
    const segmentExists =
      (type === "city" && tileDef.cities.some((c) => c.id === segmentId)) ||
      (type === "road" && tileDef.roads.some((r) => r.id === segmentId)) ||
      (type === "field" && tileDef.fields.some((f) => f.id === segmentId)) ||
      (type === "monastery" && Boolean(tileDef.monastery) && segmentId === "monastery");

    if (!segmentExists) {
      throw new EngineError(
        ERROR_CODES.INVALID_MEEPLE_SEGMENT,
        `Сегмент ${type}:${segmentId} отсутствует на тайле ${tileDef.id}.`,
        { type, segmentId }
      );
    }

    if (type !== "monastery") {
      const checkGraph = buildFeatureGraph(next.board);
      const nodePrefix = type === "city" ? "C" : type === "road" ? "R" : "F";
      const dsu =
        type === "city"
          ? checkGraph.cityDsu
          : type === "road"
          ? checkGraph.roadDsu
          : checkGraph.fieldDsu;
      const map =
        type === "city"
          ? checkGraph.cities
          : type === "road"
          ? checkGraph.roads
          : checkGraph.fields;
      const root = dsu.find(`${nodePrefix}:${key}:${segmentId}`);
      if (map.get(root).meeples.length > 0) {
        throw new EngineError(
          ERROR_CODES.FEATURE_OCCUPIED,
          "Этот объект уже занят другим миплом после стыковки.",
          { type, segmentId }
        );
      }
    }

    placedTile.meeple = { playerId: player.id, type, segmentId };
    player.meeplesLeft -= 1;
    events.push({
      type: "meeple_placed",
      playerId: player.id,
      x,
      y,
      featureType: type,
      segmentId,
    });
  }

  // 3. Проверка закрытия дорог, городов и монастырей
  const graph = buildFeatureGraph(next.board);

  for (const comp of graph.roads.values()) {
    if (comp.openEdges !== 0 || comp.meeples.length === 0) continue;
    const winners = getMajorityWinners(comp.meeples);
    const points = comp.tiles.size;
    for (const pid of winners) playerById.get(pid).score += points;
    for (const m of comp.meeples) {
      const target = next.board[coordKey(m.x, m.y)];
      target.meeple = null;
      playerById.get(m.playerId).meeplesLeft += 1;
    }
    events.push({
      type: "feature_scored",
      featureType: "road",
      points,
      playerIds: winners,
      segments: sortSegments(comp.segments),
      returnedMeeples: comp.meeples,
    });
  }

  for (const comp of graph.cities.values()) {
    if (comp.openEdges !== 0 || comp.meeples.length === 0) continue;
    const winners = getMajorityWinners(comp.meeples);
    const points = (comp.tiles.size + comp.shields) * 2;
    for (const pid of winners) playerById.get(pid).score += points;
    for (const m of comp.meeples) {
      const target = next.board[coordKey(m.x, m.y)];
      target.meeple = null;
      playerById.get(m.playerId).meeplesLeft += 1;
    }
    events.push({
      type: "feature_scored",
      featureType: "city",
      points,
      playerIds: winners,
      segments: sortSegments(comp.segments),
      returnedMeeples: comp.meeples,
    });
  }

  // Проверяем монастыри в области 3x3 вокруг нового тайла
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const mx = x + dx;
      const my = y + dy;
      const mTile = next.board[coordKey(mx, my)];
      if (!mTile || !mTile.meeple || mTile.meeple.type !== "monastery") continue;
      if (countMonasteryNeighbors(next.board, mx, my) < 8) continue;

      const ownerId = mTile.meeple.playerId;
      const returned = {
        x: mx,
        y: my,
        playerId: ownerId,
        featureType: "monastery",
        segmentId: "monastery",
      };
      mTile.meeple = null;
      playerById.get(ownerId).score += 9;
      playerById.get(ownerId).meeplesLeft += 1;
      events.push({
        type: "feature_scored",
        featureType: "monastery",
        points: 9,
        playerIds: [ownerId],
        segments: [{ x: mx, y: my, segmentId: "monastery" }],
        returnedMeeples: [returned],
      });
    }
  }

  next.lastMove = {
    playerId: player.id,
    tileId: tileDef.id,
    x,
    y,
    rotation,
    meeple: meeple ? { type: meeple.type, segmentId: meeple.segmentId } : null,
  };

  // 4. Переход хода
  next.turnNumber += 1;
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;

  // 5. Добор следующего выкладываемого тайла
  drawNextPlayable(next, events);

  // 6. Финальный подсчёт, если колода исчерпана (миплы остаются на доске)
  if (!next.currentTileId) {
    next.phase = "finished";
    const pending = computePendingBreakdown(next);
    const finalBreakdown = {};

    for (const p of next.players) {
      const completed = p.score;
      const b = pending[p.id];
      finalBreakdown[p.id] = {
        completed,
        roads: b.roads,
        cities: b.cities,
        monasteries: b.monasteries,
        fields: b.fields,
      };
      p.score = completed + b.roads + b.cities + b.monasteries + b.fields;
    }

    const maxScore = Math.max(...next.players.map((p) => p.score));
    next.finalBreakdown = finalBreakdown;
    next.winnerIds = next.players
      .filter((p) => p.score === maxScore)
      .map((p) => p.id);

    events.push({ type: "game_finished" });
  }

  next.lastEvents = events;
  return next;
}

export function getScores(state) {
  const isFinal = state.phase === "finished";
  const pendingByPlayer = isFinal ? null : computePendingBreakdown(state);
  const byPlayer = {};

  for (const p of state.players) {
    const pending = isFinal
      ? { roads: 0, cities: 0, monasteries: 0, fields: 0 }
      : pendingByPlayer[p.id];
    const total = isFinal
      ? p.score
      : p.score + pending.roads + pending.cities + pending.monasteries + pending.fields;

    byPlayer[p.id] = {
      confirmed: p.score,
      pending,
      total,
    };
  }

  return { isFinal, byPlayer };
}

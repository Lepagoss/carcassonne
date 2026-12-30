// tile-renderer.js
// Единый оригинальный SVG-рендер для всех манифестов Lepagoss/carcassonne (198 тайлов + фигурки).
// Сохраняет все ID тайлов и сегментов в data-* атрибутах.

import { BASE_TILES } from "./data/tiles-base.js";
import { CLASSIC_RIVER, MODERN_RIVER } from "./data/tiles-river.js";
import {
  MODERN_DRAGON_RIVER,
  DOUBLE_SOURCE_A,
  DOUBLE_SOURCE_B,
  DOUBLE_LAKE_A,
  DOUBLE_LAKE_FLIP,
  DOUBLE_LAKE_B,
  sourceFootprint,
  lakeFootprint,
} from "./data/tiles-dragon-river.js";
import { CLASSIC_INNS, MODERN_INNS } from "./data/tiles-inns.js";
import { CLASSIC_TRADERS, MODERN_TRADERS } from "./data/tiles-traders.js";
import { CLASSIC_PRINCESS_DRAGON } from "./data/tiles-princess-dragon.js";
import { MODERN_DRAGON_FAIRY } from "./data/tiles-dragon-fairy.js";

export const TILE_SETS = Object.freeze({
  base: BASE_TILES,
  "classic-river": CLASSIC_RIVER,
  "modern-river": MODERN_RIVER,
  "modern-dragon-river": MODERN_DRAGON_RIVER,
  "classic-inns": CLASSIC_INNS,
  "modern-inns": MODERN_INNS,
  "classic-traders": CLASSIC_TRADERS,
  "modern-traders": MODERN_TRADERS,
  "classic-princess-dragon": CLASSIC_PRINCESS_DRAGON,
  "modern-dragon-fairy": MODERN_DRAGON_FAIRY,
});

export const ALL_TILES = Object.values(TILE_SETS).flat();
export const TILES_BY_ID = new Map(ALL_TILES.map((t) => [t.id, t]));
export { sourceFootprint, lakeFootprint };

let uidCounter = 0;

// Координаты по контракту из tiles-base.js (по часовой стрелке от NW)
const DIRS = ["N", "E", "S", "W"];
const EDGE_MID = { N: [50, 0], E: [100, 50], S: [50, 100], W: [0, 50] };
const PORT_COORDS = {
  N0: [26, 0], N1: [74, 0],
  E0: [100, 26], E1: [100, 74],
  S0: [74, 100], S1: [26, 100],
  W0: [0, 74], W1: [0, 26],
};
const PORT_LABELS = {
  N0: [26, 9], N1: [74, 9],
  E0: [90, 28], E1: [90, 76],
  S0: [74, 94], S1: [26, 94],
  W0: [10, 76], W1: [10, 28],
};

// Точные оверрайды позиций элементов, где авторасчёт может быть тесным
const LAYOUT = {
  // Река 1 / 2
  CR1: { spring: [50, 44], riverPath: "M 50 44 L 50 100" },
  CR12: { lake: [50, 42], riverPath: "M 50 42 L 50 100" },
  MR1: { dam: true, spring: [57, 39], riverPath: "M 57 39 C 52 60, 50 78, 50 100" },
  MR12: { lake: [36, 54], riverPath: "M 50 0 Q 50 28 36 44", monastery: [74, 62] },
  CR2: { roadStop: { r1: [50, 58] }, dock: [50, 58] },
  MR2: { roadStop: { r1: [50, 58] }, dock: [50, 58] },
  CR8: { monastery: [50, 24], roadStop: { r1: [50, 58] }, footbridge: true },
  MR8: { monastery: [50, 24], roadStop: { r1: [50, 58] }, footbridge: true },
  CR9: { tightWater: true, tightRoad: true },
  MR9: { tightWater: true, tightRoad: true },
  CR10: { garden: [30, 30] },
  MR10: { garden: [30, 30] },
  // Таверны и соборы
  CIB: { garden: [50, 23], inns: { r1: [28, 68] } },
  MIB: { garden: [50, 23], inns: { r1: [28, 68] } },
  CIA: { inns: { r1: [24, 76] } },
  MIA: { inns: { r1: [24, 76] } },
  CIC: { inns: { r1: [76, 36], r3: [24, 36] }, junction: [50, 50] },
  MIC: { inns: { r1: [76, 36], r3: [24, 36] }, junction: [50, 50] },
  CIE: { tightRoad: true },
  MIE: { tightRoad: true },
  CIH: { garden: [50, 50], fieldAnchors: { f1: [34, 34] } },
  MIH: { garden: [50, 50], fieldAnchors: { f1: [34, 34] } },
  CII: {
    junction: [50, 50],
    well: true,
    smallWell: true,
    internalRoads: { r3: "M 50 50 L 50 18", r4: "M 50 50 L 50 82" },
    wallGates: [
      { pos: [50, 20], rot: 0 },
      { pos: [50, 80], rot: 180 },
    ],
    fieldAnchors: { f1: [76, 33], f2: [76, 69], f3: [24, 69], f4: [24, 33] },
    roadLabels: { r1: [78, 50], r2: [22, 50], r3: [50, 34], r4: [50, 68] },
  },
  MII: {
    junction: [50, 50],
    well: true,
    smallWell: true,
    internalRoads: { r3: "M 50 50 L 50 18", r4: "M 50 50 L 50 82" },
    wallGates: [
      { pos: [50, 20], rot: 0 },
      { pos: [50, 80], rot: 180 },
    ],
    fieldAnchors: { f1: [76, 33], f2: [76, 69], f3: [24, 69], f4: [24, 33] },
    roadLabels: { r1: [78, 50], r2: [22, 50], r3: [50, 34], r4: [50, 68] },
  },
  CIL: { inns: { r1: [76, 76] } },
  MIL: { inns: { r1: [76, 76] } },
  CIM: { inns: { r1: [24, 76] } },
  MIM: { inns: { r1: [24, 76] } },
  CIN: { inns: { r1: [66, 76] } },
  MIN: { inns: { r1: [66, 76] } },
  MIR: { gateTarget: { r1: [80, 50] } },
  MIS: { gateTarget: { r1: [20, 50] } },
  MIT: { inns: { r1: [68, 26] } },
  MIU: { gateTarget: { r1: [50, 20], r2: [50, 80] } },
  MIV: {
    cityShapeOverride: {
      c1: {
        fill: "M 0 0 H 100 C 80 26, 74 56, 50 58 C 26 56, 20 26, 0 0 Z",
        wall: "M 100 0 C 80 26, 74 56, 50 58 C 26 56, 20 26, 0 0",
        rot: 0,
        badge: [50, 26],
      },
    },
    gateTarget: { r1: [62, 50], r2: [50, 52], r3: [38, 50] },
    wallGates: [
      { pos: [67, 50], rot: 270 },
      { pos: [50, 58], rot: 0 },
      { pos: [33, 50], rot: 90 },
    ],
    fieldAnchors: { f1: [86, 36], f2: [14, 36], f3: [72, 76], f4: [28, 76] },
    roadLabels: { r1: [82, 50], r2: [50, 78], r3: [18, 50] },
  },
  MIW: { roundabout: true, inns: { r1: [78, 22] }, fieldAnchors: { f5: [50, 50] } },
  // Купцы и строители
  CTA: { gateTarget: { r1: [50, 24] } },
  MTA: { deadEnd: { r1: [64, 58] }, cottage: [60, 60] },
  CTB: { overpass: "r2" },
  MTB: { overpass: "r2" },
  CTC: { junction: [42, 62], cottage: [38, 66] },
  CTD: { gateTarget: { r1: [64, 34] } },
  CTK: { gateTarget: { r1: [66, 36] }, garden: [26, 56] },
  MTK: { gateTarget: { r1: [66, 36] }, garden: [26, 56] },
  CTL: { gateTarget: { r1: [64, 34] } },
  MTL: { gateTarget: { r1: [36, 34] } },
  CTJ: { monastery: [50, 44] },
  MTJ: { monastery: [54, 46] },
  CTN: { fieldAnchors: { f2: [50, 72] } },
  CTP: { fieldAnchors: { f2: [50, 72] } },
  MTN: { fieldAnchors: { f2: [50, 28] } },
  CTU: { junction: [56, 58], garden: [75, 25] },
  MTU: { junction: [56, 58], garden: [75, 25] },
  CTM: { fieldAnchors: { f1: [44, 62] } },
  MTM: { fieldAnchors: { f1: [56, 62] } },
  // Принцесса и Дракон (Classic C2)
  CPDB: { garden: [68, 68] },
  CPDG: { symbol: [66, 34] },
  CPDH: { symbol: [76, 50] },
  CPDI: { symbol: [50, 24] },
  CPDJ: { garden: [34, 62], symbol: [68, 62] },
  CPDK: { symbol: [68, 68] },
  CPDL: { symbol: [72, 68] },
  CPDM: { symbol: [28, 68] },
  CPDN: { cityBadgeOverride: { c1: [28, 50] }, symbol: [72, 50] },
  CPDO: { monastery: [64, 80], symbol: [34, 80] },
  CPDP: { monastery: [50, 46], symbol: [78, 22] },
  CPDQ: { symbol: [24, 50] },
  CPDR: { symbol: [50, 24] },
  CPDS: { symbol: [26, 80] },
  CPDT: { symbol: [72, 68] },
  CPDU: { symbol: [28, 68] },
  CPDV: { symbol: [82, 82] },
  CPDW: { tightRoad: true, symbol: [50, 50] },
  CPDX: { symbol: [66, 34] },
  CPDY: { symbol: [66, 66] },
  CPDZ: { symbol: [50, 62] },
  CPD1: { roadStop: { r1: [50, 52] }, symbol: [50, 46] },
  CPD2: { symbol: [50, 50] },
  CPD3: { symbol: [76, 50] },
  // Дракон и Фея (Modern C31)
  MDFC: { symbol: [82, 82] },
  MDFD: { symbol: [50, 81] },
  MDFG: { symbol: [66, 34] },
  MDFH: { symbol: [50, 24] },
  MDFI: { garden: [34, 62], symbol: [68, 62] },
  MDFJ: { symbol: [68, 68] },
  MDFK: { symbol: [72, 68] },
  MDFL: { symbol: [28, 68] },
  MDFM: { cityBadgeOverride: { c1: [28, 50] }, symbol: [72, 50] },
  MDFN: { monastery: [50, 80] },
  MDFO: { monastery: [50, 46], symbol: [78, 22] },
  MDFQ: { symbol: [50, 24] },
  MDFR: { symbol: [50, 81] },
  MDFS: { symbol: [72, 68] },
  MDFT: { symbol: [28, 68] },
  MDFU: { symbol: [82, 82] },
  MDFV: { tightRoad: true, symbol: [50, 50] },
  MDFW: { symbol: [66, 34] },
  MDFX: { symbol: [66, 66] },
  MDFY: { symbol: [50, 62] },
  MDFZ: { roadStop: { r1: [50, 52] }, symbol: [50, 46] },
  MDF1: { symbol: [50, 50] },
  MDF2: { symbol: [76, 50] },
};

// Точные полигоны двойной реки для интерактивного выделения берегов
const DOUBLE_RIVER_GEOM = {
  [DOUBLE_SOURCE_A]: {
    riverPath: "M 100 50 C 72 50, 50 72, 50 100",
    springSeam: [100, 50],
    fields: {
      f1: "M 100 0 C 68 18, 18 68, 0 100 L 50 100 C 50 72, 72 50, 100 50 Z",
      f2: "M 100 50 C 72 50, 50 72, 50 100 L 100 100 Z",
    },
    fieldAnchors: { f1: [54, 37], f2: [80, 82] },
  },
  [DOUBLE_SOURCE_B]: {
    riverPath: "M 0 50 C 28 50, 50 28, 50 0",
    springSeam: [0, 50],
    monastery: [66, 64],
    fields: {
      f1: "M 0 0 L 50 0 C 50 28, 28 50, 0 50 Z",
      f2: "M 50 0 L 100 0 L 100 100 L 0 100 L 0 50 C 28 50, 50 28, 50 0 Z",
    },
    fieldAnchors: { f1: [20, 20], f2: [82, 24] },
  },
  [DOUBLE_LAKE_A]: {
    riverPath: "M 50 100 C 50 72, 28 50, 0 50",
    garden: [66, 35],
    fields: {
      f1: "M 0 0 L 100 0 L 100 100 L 50 100 C 50 72, 28 50, 0 50 Z",
      f2: "M 0 50 C 28 50, 50 72, 50 100 L 0 100 Z",
    },
    fieldAnchors: { f1: [24, 22], f2: [20, 82] },
  },
  [DOUBLE_LAKE_FLIP]: {
    riverPath: "M 100 50 C 72 50, 50 72, 50 100",
    garden: [34, 35],
    fields: {
      f1: "M 0 0 L 100 0 L 100 50 C 72 50, 50 72, 50 100 L 0 100 Z",
      f2: "M 100 50 C 72 50, 50 72, 50 100 L 100 100 Z",
    },
    fieldAnchors: { f1: [76, 22], f2: [80, 82] },
  },
  [DOUBLE_LAKE_B]: {
    riverPath: "M 50 0 L 50 40",
    lake: [50, 58],
    hoard: [50, 58],
    fields: { f1: "M 0 0 H 100 V 100 H 0 Z" },
    fieldAnchors: { f1: [18, 86] },
  },
};

const FIELD_FILLS = ["#84ae49", "#7ba642"];
const DEBUG_COLORS = ["#0f4c24", "#9a3412", "#1e3a8a", "#6b21a8", "#854d0e"];

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function rotPt([x, y], deg) {
  if (deg === 90) return [100 - y, x];
  if (deg === 180) return [100 - x, 100 - y];
  if (deg === 270) return [y, 100 - x];
  return [x, y];
}

function averagePts(pts) {
  if (!pts.length) return [50, 50];
  const sx = pts.reduce((a, p) => a + p[0], 0);
  const sy = pts.reduce((a, p) => a + p[1], 0);
  return [Math.round(sx / pts.length), Math.round(sy / pts.length)];
}

function waterEdges(tile) {
  return DIRS.filter((d) => tile.edges?.[d] === "W");
}

function hasOtherCityOn(tile, currentCityId, edge) {
  return (tile.cities || []).some(
    (c) => c.id !== currentCityId && c.edges.includes(edge)
  );
}

// Расчёт геометрии любого города без перекрытий углов
function getCityShape(city, tile, cfg) {
  if (cfg.cityShapeOverride?.[city.id]) return cfg.cityShapeOverride[city.id];
  const e = new Set(city.edges);
  const count = city.edges.length;
  const multi = (tile.cities || []).length >= 2;
  const hasWater = waterEdges(tile).length > 0;

  if (count === 4) {
    return {
      fill: "M 0 0 H 100 V 100 H 0 Z",
      wall: "",
      rot: 0,
      badge: cfg.cityBadgeOverride?.[city.id] || [50, 50],
      debugBadge: cfg.cityDebugOverride?.[city.id] || (city.cathedral ? [50, 9] : [50, 26]),
      full: true,
    };
  }

  if (count === 3) {
    const missing = DIRS.find((d) => !e.has(d));
    const rotMap = { S: 0, W: 90, N: 180, E: 270 };
    const rot = rotMap[missing];
    const recessCtrl = tile.monastery ? 14 : 46;
    const badgeLocal = tile.monastery ? [50, 22] : [50, 28];
    return {
      fill: `M 0 0 H 100 V 100 Q 50 ${recessCtrl} 0 100 Z`,
      wall: `M 100 100 Q 50 ${recessCtrl} 0 100`,
      rot,
      badge: cfg.cityBadgeOverride?.[city.id] || rotPt(badgeLocal, rot),
    };
  }

  if (count === 2) {
    const isEW = e.has("E") && e.has("W");
    const isNS = e.has("N") && e.has("S");
    if (isEW || isNS) {
      const rot = isNS ? 90 : 0;
      let topCtrl = 46;
      let botCtrl = 54;
      let badgeLocal = [50, 50];
      if (isEW && hasOtherCityOn(tile, city.id, "S")) {
        botCtrl = 18;
        badgeLocal = [50, 41];
      } else if (isEW && hasOtherCityOn(tile, city.id, "N")) {
        topCtrl = 82;
        badgeLocal = [50, 59];
      }
      const tunnel = isEW && (tile.roads || []).some((r) => r.edges.includes("N") && r.edges.includes("S"));
      return {
        fill: `M 0 0 Q 50 ${topCtrl} 100 0 L 100 100 Q 50 ${botCtrl} 0 100 Z`,
        wall: `M 0 0 Q 50 ${topCtrl} 100 0 M 100 100 Q 50 ${botCtrl} 0 100`,
        rot,
        badge: cfg.cityBadgeOverride?.[city.id] || rotPt(badgeLocal, rot),
        tunnel,
      };
    }

    // Угловой город (2 смежные стороны)
    const rotMap = [
      ["N", "W", 0],
      ["N", "E", 90],
      ["E", "S", 180],
      ["S", "W", 270],
    ];
    const match = rotMap.find(([a, b]) => e.has(a) && e.has(b));
    const rot = match ? match[2] : 0;
    const ctrl = multi && tile.id !== "MDFF" && tile.id !== "CPDF" && tile.id !== "CTX" && tile.id !== "MTX" ? 32 : 28;
    return {
      fill: `M 0 0 H 100 Q ${ctrl} ${ctrl} 0 100 Z`,
      wall: `M 100 0 Q ${ctrl} ${ctrl} 0 100`,
      rot,
      badge: cfg.cityBadgeOverride?.[city.id] || rotPt([23, 23], rot),
    };
  }

  // 1 сторона — гарантированный зазор между смежными стенами с учётом их 3D-толщины
  const rotMap = { N: 0, E: 90, S: 180, W: 270 };
  const rot = rotMap[city.edges[0]] ?? 0;
  let depth = multi || hasWater || tile.garden || tile.monastery ? 18 : 27;
  if (hasOtherCityOn(tile, city.id, "N") || (tile.cities || []).some((c) => c.id !== city.id && c.edges.includes("E") && c.edges.includes("W"))) {
    depth = 15;
  }
  return {
    fill: `M 0 0 H 100 Q 50 ${depth * 2} 0 0 Z`,
    wall: `M 100 0 Q 50 ${depth * 2} 0 0`,
    rot,
    badge: cfg.cityBadgeOverride?.[city.id] || rotPt([50, Math.round(depth * 0.56)], rot),
  };
}

function renderObliqueHouse(x, y, w, h, wallH, [roofLight, roofDark, ridge], orient = "horiz", wallColor = "#e0d3ba") {
  const shadow = `<rect x="${(x + 1.6).toFixed(1)}" y="${(y + 2.0).toFixed(1)}" width="${w.toFixed(1)}" height="${(h + wallH).toFixed(1)}" rx="0.5" fill="#4a3a29" opacity="0.22" />`;
  if (orient === "horiz") {
    const ym = y + h / 2;
    return `
      ${shadow}
      <rect x="${x.toFixed(1)}" y="${(y + h).toFixed(1)}" width="${w.toFixed(1)}" height="${wallH.toFixed(1)}" fill="${wallColor}" stroke="#594534" stroke-width="0.45" />
      <rect x="${(x + w * 0.24).toFixed(1)}" y="${(y + h + wallH * 0.3).toFixed(1)}" width="1.0" height="${(wallH * 0.55).toFixed(1)}" fill="#594534" />
      <rect x="${(x + w * 0.66).toFixed(1)}" y="${(y + h + wallH * 0.3).toFixed(1)}" width="1.0" height="${(wallH * 0.55).toFixed(1)}" fill="#594534" />
      <polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${ym.toFixed(1)} ${x.toFixed(1)},${ym.toFixed(1)}" fill="${roofDark}" stroke="#4f261b" stroke-width="0.45" />
      <polygon points="${x.toFixed(1)},${ym.toFixed(1)} ${(x + w).toFixed(1)},${ym.toFixed(1)} ${(x + w).toFixed(1)},${(y + h).toFixed(1)} ${x.toFixed(1)},${(y + h).toFixed(1)}" fill="${roofLight}" stroke="#4f261b" stroke-width="0.45" />
      <line x1="${x.toFixed(1)}" y1="${ym.toFixed(1)}" x2="${(x + w).toFixed(1)}" y2="${ym.toFixed(1)}" stroke="${ridge}" stroke-width="0.8" />
    `;
  }
  const xm = x + w / 2;
  const gp = y + h - 2.6;
  return `
    ${shadow}
    <polygon points="${x.toFixed(1)},${(y + h).toFixed(1)} ${xm.toFixed(1)},${gp.toFixed(1)} ${(x + w).toFixed(1)},${(y + h).toFixed(1)} ${(x + w).toFixed(1)},${(y + h + wallH).toFixed(1)} ${x.toFixed(1)},${(y + h + wallH).toFixed(1)}" fill="${wallColor}" stroke="#594534" stroke-width="0.45" />
    <rect x="${(xm - 0.6).toFixed(1)}" y="${(y + h - 0.2).toFixed(1)}" width="1.2" height="${(wallH * 0.85).toFixed(1)}" fill="#594534" />
    <polygon points="${x.toFixed(1)},${y.toFixed(1)} ${xm.toFixed(1)},${y.toFixed(1)} ${xm.toFixed(1)},${gp.toFixed(1)} ${x.toFixed(1)},${(y + h).toFixed(1)}" fill="${roofLight}" stroke="#4f261b" stroke-width="0.45" />
    <polygon points="${xm.toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + h).toFixed(1)} ${xm.toFixed(1)},${gp.toFixed(1)}" fill="${roofDark}" stroke="#4f261b" stroke-width="0.45" />
    <line x1="${xm.toFixed(1)}" y1="${y.toFixed(1)}" x2="${xm.toFixed(1)}" y2="${gp.toFixed(1)}" stroke="${ridge}" stroke-width="0.8" />
  `;
}

function renderCityInteriorDecor(shape, city = null, tile = null) {
  if (shape.full) {
    const isCathedral = Boolean(city?.cathedral);
    const isModern = Boolean(tile?.id?.startsWith("M"));
    const isVariantB = Boolean(tile?.id?.endsWith("Kb"));
    const ground = isModern ? "#bc9f75" : "#baa17d";
    const avenue = isModern ? "#d5c3a1" : "#cebc9a";
    const plaza = isModern ? "#dfd0b3" : "#d6c5a5";
    const plazaEdge = "#a68e6c";
    const joint = "#a89270";
    const wallColor = isModern ? "#e7dcc6" : "#dfd2b9";
    const roofSets = isModern
      ? [
          ["#c45c3f", "#873320", "#ed9d82"],
          ["#ad4d35", "#732b1c", "#e08c72"],
          ["#cf7a48", "#944f28", "#f2b687"],
        ]
      : [
          ["#be6145", "#8e3e29", "#e69a82"],
          ["#ae543c", "#7c3423", "#de8d75"],
          ["#c8784d", "#96512e", "#edb087"],
        ];

    const houses = isVariantB
      ? [
          // NW квартал (вариант b — изменённые ориентации крыш)
          [-2, -2.5, 9.8, 9.4, 2.7, 2, "vert"],
          [9.8, -1.2, 11.0, 7.4, 2.6, 0, "horiz"],
          [-2, 10.8, 10.5, 6.6, 2.5, 1, "horiz"],
          // NE квартал
          [79.2, -1.2, 10.8, 7.4, 2.6, 2, "horiz"],
          [92.0, -2.5, 10.0, 9.4, 2.7, 0, "vert"],
          [91.5, 10.8, 10.5, 6.6, 2.5, 1, "horiz"],
          // SW квартал
          [-2, 80.8, 11.0, 6.6, 2.5, 0, "horiz"],
          [-0.5, 90.0, 10.2, 9.4, 2.4, 1, "vert"],
          [11.8, 91.2, 10.0, 7.8, 2.4, 2, "horiz"],
          // SE квартал
          [91.0, 80.8, 11.0, 6.6, 2.5, 2, "horiz"],
          [78.2, 91.2, 10.0, 7.8, 2.4, 0, "horiz"],
          [90.3, 90.0, 10.2, 9.4, 2.4, 1, "vert"],
          // Низкие дома по краям, обрамляющие открытые проспекты
          [23.2, -4.5, 9.4, 7.6, 2.3, 1, "horiz"],
          [67.4, -4.5, 9.4, 7.6, 2.3, 2, "horiz"],
          [24.0, 92.5, 9.2, 8.0, 2.2, 2, "horiz"],
          [66.8, 92.5, 9.2, 8.0, 2.2, 1, "horiz"],
          [-4.2, 21.8, 8.8, 9.2, 2.4, 2, "horiz"],
          [-4.2, 67.2, 8.8, 9.2, 2.4, 1, "horiz"],
          [95.4, 21.8, 8.8, 9.2, 2.4, 0, "horiz"],
          [95.4, 67.2, 8.8, 9.2, 2.4, 2, "horiz"],
        ]
      : [
          // NW квартал
          [-2, -1.0, 11.5, 8.0, 2.7, 0, "horiz"],
          [11.5, -3.2, 9.5, 9.0, 2.7, 1, "vert"],
          [-2, 10.6, 10.2, 6.8, 2.5, 2, "horiz"],
          // NE квартал
          [79.0, -3.0, 9.5, 9.0, 2.7, 0, "vert"],
          [90.5, -1.0, 11.5, 8.0, 2.7, 1, "horiz"],
          [91.8, 10.6, 10.2, 6.8, 2.5, 2, "horiz"],
          // SW квартал
          [-2, 80.5, 10.5, 6.8, 2.5, 1, "horiz"],
          [-2, 90.6, 11.5, 8.8, 2.5, 2, "horiz"],
          [11.5, 88.2, 10.0, 10.5, 2.4, 0, "vert"],
          // SE квартал
          [91.5, 80.5, 10.5, 6.8, 2.5, 0, "horiz"],
          [78.5, 88.2, 10.0, 10.5, 2.4, 1, "vert"],
          [90.5, 90.6, 11.5, 8.8, 2.5, 2, "horiz"],
          // Низкие дома по краям, обрамляющие открытые проспекты
          [23.5, -4.5, 9.2, 7.6, 2.3, 2, "horiz"],
          [67.3, -4.5, 9.2, 7.6, 2.3, 0, "horiz"],
          [24.0, 92.5, 9.2, 8.0, 2.2, 0, "horiz"],
          [66.8, 92.5, 9.2, 8.0, 2.2, 2, "horiz"],
          [-4.2, 21.8, 8.8, 9.2, 2.4, 0, "horiz"],
          [-4.2, 67.2, 8.8, 9.2, 2.4, 2, "horiz"],
          [95.4, 21.8, 8.8, 9.2, 2.4, 1, "horiz"],
          [95.4, 67.2, 8.8, 9.2, 2.4, 0, "horiz"],
        ];

    const housesSvg = houses
      .map(([x, y, w, h, wh, pi, orient]) => renderObliqueHouse(x, y, w, h, wh, roofSets[pi], orient, wallColor))
      .join("");

    const centerInlay = isCathedral
      ? `<path d="M 32 19 H 68 L 81 32 V 68 L 68 81 H 32 L 19 68 V 32 Z" fill="none" stroke="${joint}" stroke-width="0.65" opacity="0.52" />`
      : `<circle cx="50" cy="50" r="16.5" fill="#d0be9b" stroke="${joint}" stroke-width="0.8" opacity="0.85" />
         <circle cx="50" cy="50" r="10.8" fill="#dfcfb0" stroke="${joint}" stroke-width="0.55" opacity="0.88" />
         <path d="M 50 36 L 54 46 L 64 50 L 54 54 L 50 64 L 46 54 L 36 50 L 46 46 Z" fill="#ccb792" opacity="0.55" />`;

    return `
      <rect x="0" y="0" width="100" height="100" fill="${ground}" />
      <rect x="34" y="0" width="32" height="100" fill="${avenue}" />
      <rect x="0" y="34" width="100" height="32" fill="${avenue}" />
      <path d="M 27 14 H 73 L 86 27 V 73 L 73 86 H 27 L 14 73 V 27 Z" fill="${plaza}" stroke="${plazaEdge}" stroke-width="0.8" />
      <g stroke="${joint}" stroke-width="0.45" opacity="0.42">
        <line x1="34" y1="0" x2="34" y2="100" /><line x1="66" y1="0" x2="66" y2="100" />
        <line x1="0" y1="34" x2="100" y2="34" /><line x1="0" y1="66" x2="100" y2="66" />
        <line x1="50" y1="0" x2="50" y2="14" /><line x1="50" y1="86" x2="50" y2="100" />
        <line x1="0" y1="50" x2="14" y2="50" /><line x1="86" y1="50" x2="100" y2="50" />
        <line x1="21" y1="21" x2="30" y2="30" /><line x1="79" y1="21" x2="70" y2="30" />
        <line x1="21" y1="79" x2="30" y2="70" /><line x1="79" y1="79" x2="70" y2="70" />
      </g>
      ${centerInlay}
      ${housesSvg}
    `;
  }
  return `
    <g opacity="0.72">
      <rect x="14" y="5" width="14" height="9" rx="1.2" fill="#b85a43" stroke="#6b3022" stroke-width="0.9" />
      <line x1="14" y1="9.5" x2="28" y2="9.5" stroke="#df8a74" stroke-width="1" />
      <rect x="68" y="5" width="14" height="9" rx="1.2" fill="#a84e39" stroke="#6b3022" stroke-width="0.9" />
      <line x1="68" y1="9.5" x2="82" y2="9.5" stroke="#df8a74" stroke-width="1" />
      <rect x="37" y="11" width="16" height="10" rx="1.2" fill="#b45640" stroke="#6b3022" stroke-width="0.9" />
    </g>
  `;
}

function renderShield([x, y]) {
  return `
    <g transform="translate(${x}, ${y})" data-feature="shield">
      <path d="M -6.5 -7.5 H 6.5 V 1.2 C 6.5 5.2, 3.2 8.2, 0 9.6 C -3.2 8.2, -6.5 5.2, -6.5 1.2 Z"
        fill="#f5f3ea" stroke="#243a5a" stroke-width="1.2" />
      <path d="M 0 -6.8 H 5.8 V 1 C 5.8 4.4, 3 7, 0 8.5 Z" fill="#2c6eb5" />
      <path d="M -5.8 -6.8 H 0 V 0.2 H -5.8 Z" fill="#2c6eb5" />
      <path d="M -1.5 -3 L 1.5 -3" stroke="#f5c946" stroke-width="1.4" opacity="0.85" />
    </g>
  `;
}

function renderCathedral([x, y], variant = false) {
  const modern = typeof variant === "object" && variant !== null ? Boolean(variant.modern) : false;
  const variantB = typeof variant === "object" && variant !== null ? Boolean(variant.variantB) : Boolean(variant);

  const p = modern && variantB
    ? {
        roofL: "#4673b5", roofM: "#2f538c", roofD: "#1d345c", ridge: "#aec9f2", seam: "#142542",
        wallL: "#f3ebd8", wallS: "#ddd1b8", wallD: "#b9ab8f", wallK: "#3b3026",
        spireL: "#5180c2", spireD: "#1a3157", rib: "#f5d472", finial: "#ffea9c",
        glassG: "#f08c4b", glassD: "#202e4c", trim: "#ecd084",
      }
    : modern
    ? {
        roofL: "#4a82bf", roofM: "#31639c", roofD: "#1d3f6b", ridge: "#b5d5f7", seam: "#142e4f",
        wallL: "#f2ead6", wallS: "#dbd0b7", wallD: "#b8ab90", wallK: "#3d3227",
        spireL: "#5d97d6", spireD: "#19375e", rib: "#b5d5f7", finial: "#f5d067",
        glassG: "#f2b84b", glassD: "#1e3759", trim: "#ebe2cd",
      }
    : variantB
    ? {
        roofL: "#506b99", roofM: "#3a517a", roofD: "#263757", ridge: "#a8bce0", seam: "#1b2740",
        wallL: "#ece0c6", wallS: "#d7c7a8", wallD: "#b5a384", wallK: "#4d3c2d",
        spireL: "#5977ab", spireD: "#223452", rib: "#ebc667", finial: "#ffe38f",
        glassG: "#e38c4e", glassD: "#28334d", trim: "#e0c47a",
      }
    : {
        roofL: "#4b7499", roofM: "#375c80", roofD: "#233e59", ridge: "#9ec0de", seam: "#1a2f45",
        wallL: "#ebe1cb", wallS: "#d6c8ad", wallD: "#b3a387", wallK: "#4d3e30",
        spireL: "#5984ab", spireD: "#203952", rib: "#9ec0de", finial: "#e8e0cc",
        glassG: "#d9a441", glassD: "#2c3e52", trim: "#dfd3ba",
      };

  const crossingTop = variantB
    ? `
      <!-- Восьмигранный световой барабан и готический гранёный купол с золотыми рёбрами -->
      <polygon points="-4.8,-10.2 4.8,-10.2 4.8,-4.0 -4.8,-4.0" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.55" />
      <polygon points="1.8,-10.2 4.8,-10.2 4.8,-4.0 1.8,-4.0" fill="${p.wallS}" />
      <rect x="-3.1" y="-8.6" width="1.5" height="3.2" rx="0.7" fill="${p.glassG}" stroke="${p.wallK}" stroke-width="0.3" />
      <rect x="-0.75" y="-8.6" width="1.5" height="3.2" rx="0.7" fill="${p.glassG}" stroke="${p.wallK}" stroke-width="0.3" />
      <rect x="1.6" y="-8.6" width="1.5" height="3.2" rx="0.7" fill="${p.glassD}" stroke="${p.wallK}" stroke-width="0.3" />
      <path d="M -5.4 -9.8 Q -5.1 -17.6 0 -20.2 Q 5.1 -17.6 5.4 -9.8 Z" fill="${p.spireL}" stroke="${p.wallK}" stroke-width="0.55" />
      <path d="M 0 -20.2 Q 5.1 -17.6 5.4 -9.8 L 1.7 -9.8 Q 1.9 -15.8 0 -20.2 Z" fill="${p.spireD}" />
      <path d="M -1.9 -9.8 Q -2.0 -15.8 0 -20.2 Q 2.0 -15.8 1.9 -9.8" fill="none" stroke="${p.rib}" stroke-width="0.65" />
      <line x1="0" y1="-20.2" x2="0" y2="-9.8" stroke="${p.rib}" stroke-width="0.5" opacity="0.85" />
      <line x1="-5.4" y1="-9.8" x2="5.4" y2="-9.8" stroke="${p.trim}" stroke-width="0.9" />
      <polygon points="-1.4,-19.8 0,-26.0 1.4,-19.8" fill="${p.spireL}" stroke="${p.wallK}" stroke-width="0.4" />
      <path d="M 0 -26.0 V -29.8 M -1.6 -28.0 H 1.6" stroke="${p.finial}" stroke-width="1.05" stroke-linecap="round" />
      <circle cx="0" cy="-19.9" r="1.05" fill="${p.finial}" stroke="${p.wallK}" stroke-width="0.3" />
    `
    : `
      <!-- Пинакли и высокий готический шпиль средокрестия -->
      <polygon points="-5.6,-7.0 -4.8,-11.6 -4.0,-7.0" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.45" />
      <polygon points="4.0,-7.0 4.8,-11.6 5.6,-7.0" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.45" />
      <polygon points="-4.6,-5.8 0,-26.5 0,-3.2" fill="${p.spireL}" stroke="${p.wallK}" stroke-width="0.55" stroke-linejoin="round" />
      <polygon points="0,-26.5 4.6,-5.8 0,-3.2" fill="${p.spireD}" stroke="${p.wallK}" stroke-width="0.55" stroke-linejoin="round" />
      <line x1="0" y1="-26.5" x2="0" y2="-3.2" stroke="${p.rib}" stroke-width="0.7" />
      <polygon points="-1.2,-10.2 0,-13.0 1.2,-10.2" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.35" />
      <line x1="-0.75" y1="-10.6" x2="0.75" y2="-10.6" stroke="${p.glassD}" stroke-width="0.55" />
      <path d="M 0 -26.5 V -30.5 M -1.6 -28.8 H 1.6" stroke="${p.finial}" stroke-width="1.05" stroke-linecap="round" />
      <circle cx="0" cy="-26.4" r="0.95" fill="${p.finial}" stroke="${p.wallK}" stroke-width="0.3" />
    `;

  const westNwSpire = variantB
    ? `
      <path d="M -27.2 -14.2 Q -26.5 -21.2 -23.0 -23.8 Q -19.5 -21.2 -18.8 -14.2 Z" fill="${p.roofL}" stroke="${p.wallK}" stroke-width="0.5" />
      <path d="M -23.0 -23.8 Q -19.5 -21.2 -18.8 -14.2 L -21.5 -14.2 Q -21.7 -19.5 -23.0 -23.8 Z" fill="${p.roofD}" />
      <line x1="-23.0" y1="-23.8" x2="-23.0" y2="-14.2" stroke="${p.rib}" stroke-width="0.55" />
      <circle cx="-23.0" cy="-24.0" r="0.9" fill="${p.finial}" stroke="${p.wallK}" stroke-width="0.25" />
      <path d="M -23.0 -24.5 V -27.0 M -24.0 -25.9 H -22.0" stroke="${p.finial}" stroke-width="0.8" stroke-linecap="round" />
    `
    : `
      <polygon points="-27.2,-14.6 -23.0,-26.5 -23.0,-11.2" fill="${p.spireL}" stroke="${p.wallK}" stroke-width="0.5" stroke-linejoin="round" />
      <polygon points="-23.0,-26.5 -18.8,-14.6 -23.0,-11.2" fill="${p.spireD}" stroke="${p.wallK}" stroke-width="0.5" stroke-linejoin="round" />
      <line x1="-23.0" y1="-26.5" x2="-23.0" y2="-11.2" stroke="${p.rib}" stroke-width="0.55" />
      <path d="M -23.0 -26.5 V -29.2 M -24.1 -28.0 H -21.9" stroke="${p.finial}" stroke-width="0.85" stroke-linecap="round" />
    `;

  const westSwSpire = variantB
    ? `
      <path d="M -27.2 2.6 Q -26.5 -4.4 -23.0 -7.0 Q -19.5 -4.4 -18.8 2.6 Z" fill="${p.roofL}" stroke="${p.wallK}" stroke-width="0.5" />
      <path d="M -23.0 -7.0 Q -19.5 -4.4 -18.8 2.6 L -21.5 2.6 Q -21.7 -2.7 -23.0 -7.0 Z" fill="${p.roofD}" />
      <line x1="-23.0" y1="-7.0" x2="-23.0" y2="2.6" stroke="${p.rib}" stroke-width="0.55" />
      <circle cx="-23.0" cy="-7.2" r="0.9" fill="${p.finial}" stroke="${p.wallK}" stroke-width="0.25" />
      <path d="M -23.0 -7.7 V -10.2 M -24.0 -9.1 H -22.0" stroke="${p.finial}" stroke-width="0.8" stroke-linecap="round" />
    `
    : `
      <polygon points="-27.2,2.2 -23.0,-9.8 -23.0,5.6" fill="${p.spireL}" stroke="${p.wallK}" stroke-width="0.5" stroke-linejoin="round" />
      <polygon points="-23.0,-9.8 -18.8,2.2 -23.0,5.6" fill="${p.spireD}" stroke="${p.wallK}" stroke-width="0.5" stroke-linejoin="round" />
      <line x1="-23.0" y1="-9.8" x2="-23.0" y2="5.6" stroke="${p.rib}" stroke-width="0.55" />
      <path d="M -23.0 -9.8 V -12.5 M -24.1 -11.3 H -21.9" stroke="${p.finial}" stroke-width="0.85" stroke-linecap="round" />
    `;

  return `
    <g transform="translate(${x}, ${y})" data-feature="cathedral">
      <!-- Мягкая тень на брусчатке (свет сверху-слева -> тень на юго-восток) -->
      <g fill="#3a2d20" opacity="0.22" transform="translate(3.5, 4.2)">
        <path d="M -28 -16 H -18 V -9 H -7 V -18 H 7 V -9 H 19 C 25 -9 29 -4 29 3 C 29 10 24 14 18 14 H 8 V 25 H -8 V 14 H -19 V 18 H -28 Z" />
        <polygon points="0,-6 14,12 6,16 -5,-1" opacity="0.55" />
      </g>

      <!-- Северные контрфорсы (видны позади ската нефа и хоров) -->
      <g fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45">
        <rect x="-15.6" y="-11.0" width="2.2" height="3.8" />
        <rect x="-11.2" y="-11.0" width="2.2" height="3.8" />
        <rect x="9.0" y="-11.0" width="2.2" height="3.8" />
        <rect x="13.4" y="-11.0" width="2.2" height="3.8" />
      </g>

      <!-- Северный трансепт (ракурсно укорочен в 3/4) -->
      <g>
        <polygon points="-7.0,-18.0 0,-19.2 0,-1.0 -7.0,-1.0" fill="${p.roofL}" stroke="${p.wallK}" stroke-width="0.55" stroke-linejoin="round" />
        <polygon points="0,-19.2 7.0,-18.0 7.0,-1.0 0,-1.0" fill="${p.roofD}" stroke="${p.wallK}" stroke-width="0.55" stroke-linejoin="round" />
        <line x1="-3.5" y1="-18.6" x2="-3.5" y2="-4.0" stroke="${p.seam}" stroke-width="0.4" opacity="0.5" />
        <line x1="3.5" y1="-18.6" x2="3.5" y2="-4.0" stroke="${p.seam}" stroke-width="0.4" opacity="0.5" />
        <line x1="0" y1="-19.2" x2="0" y2="-1.0" stroke="${p.ridge}" stroke-width="0.8" />
      </g>

      <!-- Северо-западная башня -->
      <g>
        <rect x="-27.2" y="-10.8" width="8.4" height="6.8" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.5" />
        <rect x="-27.8" y="-15.2" width="9.6" height="4.8" rx="0.4" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.55" />
        ${westNwSpire}
      </g>

      <!-- Восточный хор и скруглённая апсида -->
      <g>
        <rect x="6.2" y="5.5" width="12.6" height="8.0" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.55" />
        <path d="M 18.6 5.5 L 18.6 13.5 C 24.8 12.8 27.6 9.5 27.6 5.8 L 27.6 -1.0 C 26.8 3.2 23.6 5.2 18.6 5.5 Z"
          fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.55" />
        <path d="M 23.8 3.5 L 23.8 11.4 C 26.5 10.0 27.6 8.0 27.6 5.8 L 27.6 -1.0 C 27.0 1.4 25.6 2.9 23.8 3.5 Z"
          fill="${p.wallD}" />
        <rect x="11.2" y="7.1" width="1.9" height="4.4" rx="0.95" fill="${p.glassD}" />
        <rect x="11.6" y="7.6" width="1.1" height="2.4" rx="0.5" fill="${p.glassG}" opacity="0.88" />
        <rect x="15.5" y="7.1" width="1.9" height="4.4" rx="0.95" fill="${p.glassD}" />
        <rect x="15.9" y="7.6" width="1.1" height="2.4" rx="0.5" fill="${p.glassG}" opacity="0.88" />
        <rect x="20.7" y="6.8" width="1.6" height="4.2" rx="0.8" fill="${p.glassD}" />
        <rect x="24.5" y="4.9" width="1.4" height="3.8" rx="0.7" fill="${p.glassD}" />
        <g fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45">
          <rect x="8.8" y="5.2" width="1.8" height="8.7" />
          <rect x="13.5" y="5.2" width="1.8" height="8.7" />
          <rect x="18.0" y="5.0" width="1.9" height="8.8" />
          <rect x="22.6" y="3.8" width="1.6" height="8.2" />
          <rect x="26.2" y="1.0" width="1.5" height="6.8" />
        </g>
      </g>

      <!-- Южная стена западного нефа с витражами и контрфорсами -->
      <g>
        <rect x="-20.0" y="5.5" width="13.8" height="8.0" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.55" />
        <rect x="-17.8" y="7.1" width="1.9" height="4.4" rx="0.95" fill="${p.glassD}" />
        <rect x="-17.4" y="7.6" width="1.1" height="2.4" rx="0.5" fill="${p.glassG}" opacity="0.88" />
        <rect x="-13.6" y="7.1" width="1.9" height="4.4" rx="0.95" fill="${p.glassD}" />
        <rect x="-13.2" y="7.6" width="1.1" height="2.4" rx="0.5" fill="${p.glassG}" opacity="0.88" />
        <rect x="-9.4" y="7.1" width="1.8" height="4.4" rx="0.9" fill="${p.glassD}" />
        <g fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45">
          <rect x="-15.6" y="5.1" width="1.8" height="8.8" />
          <rect x="-11.4" y="5.1" width="1.8" height="8.8" />
        </g>
      </g>

      <!-- Главная двускатная кровля нефа, хоров и коническая крыша апсиды -->
      <g>
        <polygon points="-20.0,-8.0 18.6,-8.0 18.6,-1.0 -20.0,-1.0" fill="${p.roofD}" stroke="${p.wallK}" stroke-width="0.55" />
        <polygon points="-20.0,-1.0 18.6,-1.0 18.6,6.0 -20.0,6.0" fill="${p.roofL}" stroke="${p.wallK}" stroke-width="0.55" />
        <g stroke="${p.seam}" stroke-width="0.4" opacity="0.48">
          <line x1="-16" y1="-7.8" x2="-16" y2="5.8" /><line x1="-12" y1="-7.8" x2="-12" y2="5.8" />
          <line x1="10" y1="-7.8" x2="10" y2="5.8" /><line x1="14" y1="-7.8" x2="14" y2="5.8" />
        </g>
        <path d="M 18.6 -1.0 L 18.6 -8.0 C 23.0 -7.6 25.8 -5.4 26.8 -3.8 Z" fill="${p.roofD}" stroke="${p.wallK}" stroke-width="0.45" />
        <path d="M 18.6 -1.0 L 26.8 -3.8 C 27.9 -2.0 27.9 0.2 26.8 2.0 Z" fill="${p.roofM}" stroke="${p.wallK}" stroke-width="0.45" />
        <path d="M 18.6 -1.0 L 26.8 2.0 C 25.6 4.0 22.8 5.8 18.6 6.0 Z" fill="${p.roofL}" stroke="${p.wallK}" stroke-width="0.45" />
        <line x1="18.6" y1="-1.0" x2="23.4" y2="4.6" stroke="${p.seam}" stroke-width="0.4" opacity="0.55" />
        <line x1="18.6" y1="-1.0" x2="24.2" y2="-6.0" stroke="${p.seam}" stroke-width="0.4" opacity="0.5" />
        <line x1="-20.0" y1="-1.0" x2="18.6" y2="-1.0" stroke="${p.ridge}" stroke-width="0.9" />
        <circle cx="18.6" cy="-1.0" r="1.05" fill="${p.finial}" stroke="${p.wallK}" stroke-width="0.3" />
      </g>

      <!-- Западный фасадный простенок между башнями -->
      <g>
        <rect x="-25.8" y="-7.5" width="6.2" height="12.5" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.5" />
        <rect x="-27.2" y="-4.5" width="2.0" height="7.5" fill="${p.wallD}" stroke="${p.wallK}" stroke-width="0.45" />
        <rect x="-24.2" y="-3.2" width="1.3" height="3.2" rx="0.65" fill="${p.glassD}" />
        <rect x="-22.0" y="-3.2" width="1.3" height="3.2" rx="0.65" fill="${p.glassD}" />
      </g>

      <!-- Юго-западная башня с полным фасадом, пояском и звонницей -->
      <g>
        <rect x="-27.2" y="6.8" width="8.4" height="10.4" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.55" />
        <rect x="-27.7" y="6.8" width="1.6" height="10.6" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45" />
        <rect x="-20.0" y="6.8" width="1.6" height="10.6" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45" />
        <line x1="-27.4" y1="13.0" x2="-18.6" y2="13.0" stroke="${p.wallK}" stroke-width="0.55" opacity="0.7" />
        <rect x="-25.0" y="8.3" width="1.6" height="3.7" rx="0.8" fill="${p.glassD}" />
        <rect x="-22.6" y="8.3" width="1.6" height="3.7" rx="0.8" fill="${p.glassD}" />
        <path d="M -24.6 17.2 V 14.7 A 1.6 1.6 0 0 1 -21.4 14.7 V 17.2 Z" fill="${p.glassD}" />
        <rect x="-27.8" y="2.0" width="9.6" height="4.8" rx="0.4" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.55" />
        <rect x="-27.0" y="6.0" width="1.3" height="1.0" fill="${p.wallK}" opacity="0.4" />
        <rect x="-24.6" y="6.0" width="1.3" height="1.0" fill="${p.wallK}" opacity="0.4" />
        <rect x="-22.2" y="6.0" width="1.3" height="1.0" fill="${p.wallK}" opacity="0.4" />
        <rect x="-19.8" y="6.0" width="1.3" height="1.0" fill="${p.wallK}" opacity="0.4" />
        ${westSwSpire}
      </g>

      <!-- Южный трансепт (щипец, готическая роза и портал) -->
      <g>
        <polygon points="-7.0,-1.0 0,-1.0 0,9.5 -7.0,16.0" fill="${p.roofL}" stroke="${p.wallK}" stroke-width="0.55" stroke-linejoin="round" />
        <polygon points="0,-1.0 7.0,-1.0 7.0,16.0 0,9.5" fill="${p.roofD}" stroke="${p.wallK}" stroke-width="0.55" stroke-linejoin="round" />
        <line x1="-3.5" y1="-0.8" x2="-3.5" y2="12.5" stroke="${p.seam}" stroke-width="0.4" opacity="0.48" />
        <line x1="3.5" y1="-0.8" x2="3.5" y2="12.5" stroke="${p.seam}" stroke-width="0.4" opacity="0.48" />
        <line x1="0" y1="-1.0" x2="0" y2="9.5" stroke="${p.ridge}" stroke-width="0.85" />
        <polygon points="-7.2,16.0 0,9.6 7.2,16.0 7.2,24.8 -7.2,24.8" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.6" stroke-linejoin="round" />
        <path d="M -8.0 16.5 L 0 9.0 L 8.0 16.5" fill="none" stroke="${p.trim}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M -8.0 16.5 L 0 9.0 L 8.0 16.5" fill="none" stroke="${p.wallK}" stroke-width="0.5" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="-7.9" y="15.8" width="1.8" height="9.2" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45" />
        <rect x="6.1" y="15.8" width="1.8" height="9.2" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45" />
        <polygon points="-7.9,15.8 -7.0,12.8 -6.1,15.8" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.4" />
        <polygon points="6.1,15.8 7.0,12.8 7.9,15.8" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.4" />
        <!-- Окно-роза -->
        <circle cx="0" cy="16.2" r="3.5" fill="${p.glassD}" stroke="${p.wallK}" stroke-width="0.55" />
        <circle cx="0" cy="16.2" r="2.4" fill="none" stroke="${p.glassG}" stroke-width="1.0" stroke-dasharray="1.3 0.85" />
        <path d="M -3.1 16.2 H 3.1 M 0 13.1 V 19.3" stroke="${p.wallK}" stroke-width="0.35" opacity="0.7" />
        <circle cx="0" cy="16.2" r="0.95" fill="${p.finial}" />
        <!-- Портал -->
        <path d="M -2.2 24.8 V 22.0 L 0 19.9 L 2.2 22.0 V 24.8 Z" fill="${p.glassD}" stroke="${p.wallK}" stroke-width="0.45" />
        <path d="M 0 9.0 V 6.6 M -1.0 7.6 H 1.0" stroke="${p.finial}" stroke-width="0.7" stroke-linecap="round" />
      </g>

      <!-- Центральная башня средокрестия -->
      <g>
        <ellipse cx="0" cy="-1.2" rx="7.6" ry="4.4" fill="#17283b" opacity="0.28" />
        <rect x="-5.4" y="-3.2" width="10.8" height="6.8" fill="${p.wallL}" stroke="${p.wallK}" stroke-width="0.55" />
        <rect x="2.2" y="-3.2" width="3.2" height="6.8" fill="${p.wallS}" stroke="${p.wallK}" stroke-width="0.45" />
        <rect x="-3.4" y="-1.5" width="1.7" height="3.4" rx="0.85" fill="${p.glassG}" stroke="${p.wallK}" stroke-width="0.3" />
        <rect x="-0.4" y="-1.5" width="1.7" height="3.4" rx="0.85" fill="${p.glassG}" stroke="${p.wallK}" stroke-width="0.3" />
        <rect x="2.9" y="-1.5" width="1.4" height="3.4" rx="0.7" fill="${p.glassD}" />
        <rect x="-6.0" y="-7.2" width="12.0" height="4.2" rx="0.4" fill="${p.trim}" stroke="${p.wallK}" stroke-width="0.55" />
        ${crossingTop}
      </g>
    </g>
  `;
}

function renderGoodsBadge(kind, [x, y]) {
  let inner = "";
  if (kind === "grain") {
    inner = `
      <path d="M 0 6 V -6 M -3.5 -3 L 0 -5 L 3.5 -3 M -4.2 0 L 0 -2 L 4.2 0 M -3.6 3 L 0 1 L 3.6 3"
        stroke="#c98e14" stroke-width="1.6" fill="none" stroke-linecap="round" />
      <rect x="-2.2" y="2.2" width="4.4" height="2" rx="0.6" fill="#8f5b12" />
    `;
  } else if (kind === "cloth") {
    inner = `
      <rect x="-5.5" y="-3.5" width="11" height="7" rx="1.5" fill="#2c6eb5" stroke="#193f6b" stroke-width="1" />
      <ellipse cx="4.5" cy="0" rx="2.2" ry="3.4" fill="#6fa6de" stroke="#193f6b" stroke-width="0.9" />
      <line x1="-2.5" y1="-3.5" x2="-2.5" y2="3.5" stroke="#f1c64d" stroke-width="1.4" />
    `;
  } else if (kind === "wine") {
    inner = `
      <ellipse cx="0" cy="0" rx="5" ry="6" fill="#8d5524" stroke="#4d2c10" stroke-width="1" />
      <line x1="-4.7" y1="-2.2" x2="4.7" y2="-2.2" stroke="#3c3f42" stroke-width="1.3" />
      <line x1="-4.7" y1="2.2" x2="4.7" y2="2.2" stroke="#3c3f42" stroke-width="1.3" />
      <circle cx="0" cy="0" r="1.1" fill="#c94b5d" />
    `;
  } else {
    // chicken (modern 3.1 Traders replacement for wine)
    inner = `
      <ellipse cx="-1" cy="1.8" rx="4.6" ry="3.3" fill="#f7ebd2" stroke="#7d562d" stroke-width="0.9" />
      <circle cx="3.2" cy="-2" r="2.6" fill="#f7ebd2" stroke="#7d562d" stroke-width="0.9" />
      <path d="M 2.3 -4.6 Q 3.4 -6.8 4.4 -4.5" fill="#d93845" />
      <polygon points="5.5,-2.3 7.6,-1.6 5.5,-0.9" fill="#eb9b23" />
      <circle cx="3.7" cy="-2.4" r="0.6" fill="#222" />
    `;
  }
  return `
    <g transform="translate(${x}, ${y})" data-feature="goods" data-goods="${esc(kind)}">
      <circle cx="0" cy="0" r="8.2" fill="#fbf6e6" stroke="#6b5638" stroke-width="1.2" />
      ${inner}
    </g>
  `;
}

function renderPrincessBadge([x, y]) {
  return `
    <g transform="translate(${x}, ${y})" data-feature="symbol" data-segment-id="princess">
      <circle cx="0" cy="0" r="8.5" fill="#fdeef3" stroke="#992b55" stroke-width="1.3" />
      <path d="M -5.5 4 L -6 -3 L -2.5 0.5 L 0 -4.8 L 2.5 0.5 L 6 -3 L 5.5 4 Z"
        fill="#f2c037" stroke="#8a5f08" stroke-width="0.9" stroke-linejoin="round" />
      <circle cx="0" cy="-0.3" r="1.4" fill="#d9385a" />
      <circle cx="-3.2" cy="1.6" r="0.9" fill="#4f94d4" />
      <circle cx="3.2" cy="1.6" r="0.9" fill="#4f94d4" />
    </g>
  `;
}

function renderSymbol(symbol, [x, y], { modern = false } = {}) {
  if (symbol === "dragon") {
    return `
      <g transform="translate(${x}, ${y})" data-segment-type="symbol" data-segment-id="dragon">
        <circle cx="0" cy="0" r="10.2" fill="#3a1717" stroke="#f0b65c" stroke-width="1.3" />
        <path d="M -5.5 4.5 C -6.5 -1, -2.5 -5.5, 2.5 -5 C 5.5 -4.6, 6 -1.5, 3 -0.5 C 5.5 0.8, 5 5.5, 0.5 5.5 C -2 5.5, -3.5 3, -1.5 1.5"
          fill="#d93f34" stroke="#ffd28a" stroke-width="0.8" />
        <path d="M -4.2 -3 L -6.8 -6.5 L -2 -4.8 Z" fill="#f0b65c" />
        <path d="M 1.2 -4.8 L 3.8 -7.8 L 3.8 -3.8 Z" fill="#f0b65c" />
        <circle cx="1.8" cy="-2.2" r="1" fill="#ffe985" />
      </g>
    `;
  }
  if (symbol === "portal") {
    return `
      <g transform="translate(${x}, ${y})" data-segment-type="symbol" data-segment-id="portal">
        <circle cx="0" cy="0" r="10.2" fill="#2c1646" stroke="#c39bff" stroke-width="1.3" />
        <circle cx="0" cy="0" r="6.8" fill="none" stroke="#a66bff" stroke-width="2" stroke-dasharray="9 3" />
        <circle cx="0" cy="0" r="4" fill="#6d28d9" stroke="#e9d5ff" stroke-width="1.2" />
        <circle cx="0" cy="0" r="1.6" fill="#ffffff" />
        <circle cx="-4.5" cy="-4.5" r="1" fill="#f5d0fe" />
        <circle cx="5" cy="3.8" r="1.1" fill="#f5d0fe" />
      </g>
    `;
  }
  if (symbol === "volcano") {
    const p = modern
      ? {
          ashBase: "#3b312c",
          ashEdge: "#211b18",
          rockL: "#6e5d52",
          rockM: "#4f423a",
          rockD: "#2c2420",
          ridge: "#8f7a6c",
          ink: "#1c1512",
          lavaOuter: "#dc2626",
          lavaMid: "#f97316",
          lavaCore: "#fef08a",
          smokeD: "#64748b",
          smokeL: "#cbd5e1",
        }
      : {
          ashBase: "#453a34",
          ashEdge: "#29221d",
          rockL: "#736358",
          rockM: "#574a42",
          rockD: "#332a25",
          ridge: "#948173",
          ink: "#211a16",
          lavaOuter: "#b91c1c",
          lavaMid: "#ea580c",
          lavaCore: "#fde047",
          smokeD: "#71717a",
          smokeL: "#d4d4d8",
        };

    return `
      <g transform="translate(${x}, ${y})" data-segment-type="symbol" data-segment-id="volcano">
        <!-- Мягкая тень на юго-восток (как у собора) -->
        <ellipse cx="2.2" cy="7.2" rx="13.2" ry="6.2" fill="#2b211a" opacity="0.28" />

        <!-- Обугленное базальтовое основание с неровным краем -->
        <path d="M -13.5 6.8 C -13.2 2.5, -9.2 0.2, -3.5 -0.8 C 2.8 -1.6, 9.8 0.5, 13.0 4.6 C 14.4 6.5, 12.6 9.8, 7.6 11.2 C 2.0 12.8, -5.8 12.6, -10.8 10.6 C -12.8 9.8, -13.8 8.2, -13.5 6.8 Z"
          fill="${p.ashBase}" stroke="${p.ashEdge}" stroke-width="0.7" />
        <!-- Каменные осколки вокруг подножия -->
        <g fill="${p.rockD}" stroke="${p.ink}" stroke-width="0.35">
          <polygon points="-11.4,7.6 -9.4,5.8 -7.8,8.0" />
          <polygon points="8.6,8.2 10.8,6.6 11.8,8.8" />
          <polygon points="-4.2,10.2 -2.4,9.0 -1.2,10.5" />
        </g>

        <!-- Дымовой шлейф позади кратера (уходит на северо-восток) -->
        <g opacity="0.88">
          <circle cx="0.6" cy="-7.6" r="2.9" fill="${p.smokeD}" />
          <circle cx="3.2" cy="-9.8" r="3.4" fill="${p.smokeL}" />
          <circle cx="6.2" cy="-11.6" r="2.7" fill="${p.smokeL}" opacity="0.82" />
          <circle cx="8.8" cy="-12.8" r="1.9" fill="${p.smokeL}" opacity="0.62" />
        </g>

        <!-- Основной конус вулкана (3/4 гранёный рельеф) -->
        <polygon points="-11.2,7.6 -4.6,-2.4 -3.8,-5.2 0,-4.4 -1.4,9.8 -7.4,9.4"
          fill="${p.rockL}" stroke="${p.ink}" stroke-width="0.55" stroke-linejoin="round" />
        <polygon points="-1.4,9.8 0,-4.4 3.8,-5.2 5.2,-1.6 11.2,7.4 6.2,9.8"
          fill="${p.rockD}" stroke="${p.ink}" stroke-width="0.55" stroke-linejoin="round" />
        <polygon points="-4.6,-2.4 0,-4.4 2.4,2.8 -1.4,9.8 -6.0,6.4"
          fill="${p.rockM}" opacity="0.72" />

        <!-- Рельефные хребты и трещины на склонах -->
        <g stroke="${p.ink}" stroke-width="0.45" stroke-linecap="round" opacity="0.65">
          <path d="M -7.6 3.2 L -5.2 6.8" />
          <path d="M 4.4 -1.8 L 7.6 5.4" />
          <path d="M 2.8 3.6 L 5.0 7.8" />
        </g>
        <line x1="-4.1" y1="-4.8" x2="-9.8" y2="6.8" stroke="${p.ridge}" stroke-width="0.55" opacity="0.65" />

        <!-- Светящееся озеро лавы в кратере -->
        <ellipse cx="0" cy="-4.6" rx="4.2" ry="1.9" fill="${p.lavaOuter}" stroke="${p.ink}" stroke-width="0.5" />
        <ellipse cx="0" cy="-4.7" rx="3.1" ry="1.25" fill="${p.lavaMid}" />
        <ellipse cx="-0.4" cy="-4.8" rx="1.8" ry="0.65" fill="${p.lavaCore}" />

        <!-- Основной и боковой потоки лавы по переднему склону -->
        <path d="M -2.2 -3.6 C -1.8 -1.0, -3.2 1.2, -2.6 4.2 C -2.2 6.2, -3.6 7.8, -2.4 9.2 L -0.4 9.0 C -1.0 7.2, 0.2 5.4, -0.4 3.4 C -0.8 1.6, 0.4 -0.6, 0.8 -3.4 Z"
          fill="${p.lavaOuter}" />
        <path d="M -1.5 -3.7 C -1.2 -1.2, -2.4 1.2, -1.9 4.1 C -1.6 5.8, -2.6 7.2, -1.7 8.4 L -1.0 8.2 C -1.4 6.8, -0.6 5.2, -1.0 3.4 C -1.4 1.4, -0.4 -0.8, 0.1 -3.6 Z"
          fill="${p.lavaMid}" />
        <path d="M -1.1 -3.9 C -0.9 -1.8, -1.6 0.4, -1.3 2.8" fill="none" stroke="${p.lavaCore}" stroke-width="0.7" stroke-linecap="round" />

        <!-- Боковой ручей лавы справа -->
        <path d="M 1.8 -3.7 C 2.4 -1.4, 3.8 0.4, 4.4 3.2 C 4.8 4.8, 5.8 6.0, 6.2 7.4 L 5.0 7.6 C 4.6 6.2, 3.6 4.8, 3.2 3.2 C 2.6 0.8, 1.4 -1.0, 0.9 -3.5 Z"
          fill="${p.lavaOuter}" />
        <path d="M 1.4 -3.6 C 2.0 -1.3, 3.2 0.6, 3.8 3.2 C 4.2 4.6, 5.0 5.8, 5.4 7.0"
          fill="none" stroke="${p.lavaMid}" stroke-width="0.8" stroke-linecap="round" />

        <!-- Искры и капли магмы над жерлом -->
        <g fill="${p.lavaCore}">
          <circle cx="-2.8" cy="-6.8" r="0.65" />
          <circle cx="1.6" cy="-7.2" r="0.55" />
          <circle cx="-1.2" cy="-8.8" r="0.5" />
        </g>
        <circle cx="2.8" cy="-5.8" r="0.6" fill="${p.lavaMid}" />
      </g>
    `;
  }
  if (symbol === "hoard") {
    return `
      <g transform="translate(${x}, ${y})" data-segment-type="symbol" data-segment-id="hoard">
        <ellipse cx="0" cy="1.2" rx="11.8" ry="8.4" fill="#8b7d65" stroke="#534836" stroke-width="1" />
        <ellipse cx="-0.5" cy="0.3" rx="9.4" ry="6.2" fill="#c2b290" />
        <circle cx="-4.6" cy="1.3" r="2.5" fill="#f2c037" stroke="#9e740b" stroke-width="0.8" />
        <circle cx="-0.6" cy="2.6" r="2.6" fill="#f7d358" stroke="#9e740b" stroke-width="0.8" />
        <circle cx="3.6" cy="1.8" r="2.5" fill="#f2c037" stroke="#9e740b" stroke-width="0.8" />
        <circle cx="1.8" cy="-1.2" r="2.4" fill="#ffe175" stroke="#9e740b" stroke-width="0.8" />
        <circle cx="-2.8" cy="-1.4" r="2.3" fill="#f2c037" stroke="#9e740b" stroke-width="0.8" />
        <polygon points="0,-6.2 3.8,-2.2 0,1.9 -3.8,-2.2" fill="#df405a" stroke="#7d1628" stroke-width="0.8" />
      </g>
    `;
  }
  return "";
}

function renderMonastery([cx, cy]) {
  return `
    <g data-segment-type="monastery" data-segment-id="monastery" transform="translate(${cx}, ${cy})">
      <rect x="-14" y="-13" width="28" height="26" rx="4" fill="#d9cca8" stroke="#ac9a70" stroke-width="1" />
      <path d="M -10 9 L -10 -3 L 0 -10 L 10 -3 L 10 9 Z" fill="#efe4cc" stroke="#6b563e" stroke-width="1.2" />
      <path d="M -11.5 -2.5 L 0 -11 L 11.5 -2.5 L 8.5 -0.8 L 0 -7.2 L -8.5 -0.8 Z" fill="#b8543d" stroke="#6e2e20" stroke-width="1" />
      <rect x="-2.8" y="2" width="5.6" height="7" rx="2.8" fill="#6f533a" />
      <rect x="5.4" y="-12" width="5" height="9" rx="0.6" fill="#efe4cc" stroke="#6b563e" stroke-width="0.9" />
      <path d="M 4.6 -12 L 7.9 -16.2 L 11.2 -12 Z" fill="#a84934" stroke="#6e2e20" stroke-width="0.8" />
      <path d="M 0 -15 V -10 M -2 -13 H 2" stroke="#5b4936" stroke-width="1.1" stroke-linecap="round" />
    </g>
  `;
}

function renderGarden([cx, cy]) {
  return `
    <g data-segment-type="garden" data-segment-id="garden" transform="translate(${cx}, ${cy})">
      <rect x="-13.5" y="-13.5" width="27" height="27" rx="5.5" fill="#3f6f2e" stroke="#294c1d" stroke-width="1.2" />
      <rect x="-10.8" y="-10.8" width="21.6" height="21.6" rx="3.5" fill="#5e913d" />
      <path d="M -10.8 0 H 10.8 M 0 -10.8 V 10.8" stroke="#dfd2ad" stroke-width="3.8" />
      <circle cx="0" cy="0" r="5" fill="#dfd2ad" stroke="#a69772" stroke-width="0.8" />
      <circle cx="0" cy="0" r="3" fill="#4fa3d1" />
      <circle cx="0" cy="0" r="1.2" fill="#c7ecff" />
      <circle cx="-6" cy="-6" r="1.9" fill="#de6379" />
      <circle cx="6" cy="-6" r="1.9" fill="#f1c64d" />
      <circle cx="-6" cy="6" r="1.9" fill="#f1c64d" />
      <circle cx="6" cy="6" r="1.9" fill="#de6379" />
    </g>
  `;
}

function renderInn([x, y]) {
  return `
    <g transform="translate(${x}, ${y})" data-feature="inn">
      <rect x="-8.5" y="-6" width="17" height="12" rx="1.6" fill="#ebe0c5" stroke="#61462e" stroke-width="1.1" />
      <path d="M -10 -1 L 0 -8.5 L 10 -1 Z" fill="#9c422c" stroke="#592215" stroke-width="1" />
      <rect x="-2" y="1.2" width="4" height="4.8" fill="#684323" />
      <rect x="-6.2" y="0.5" width="2.8" height="2.6" fill="#ffd966" stroke="#684323" stroke-width="0.6" />
      <rect x="3.4" y="0.5" width="2.8" height="2.6" fill="#ffd966" stroke="#684323" stroke-width="0.6" />
    </g>
  `;
}

function renderCottage([x, y]) {
  return `
    <g transform="translate(${x}, ${y})" opacity="0.95">
      <rect x="-5.5" y="-4" width="11" height="8" rx="1" fill="#e6d9bb" stroke="#68533b" stroke-width="1" />
      <path d="M -6.8 -1 L 0 -7 L 6.8 -1 Z" fill="#a85942" stroke="#5c2c1f" stroke-width="0.9" />
    </g>
  `;
}

function renderGateArch([x, y], rot = 0) {
  return `
    <g transform="translate(${x}, ${y}) rotate(${rot})" data-feature="gate" pointer-events="none">
      <!-- Тень проёма на дороге -->
      <rect x="-7.2" y="-1.5" width="14.4" height="5.5" rx="1" fill="#231c16" opacity="0.32" />
      <!-- Боковые контрфорсы / башенки тоннеля -->
      <rect x="-8.6" y="-4.5" width="3.2" height="8.2" rx="0.6" fill="#7c6b58" stroke="#3c3026" stroke-width="0.6" />
      <rect x="5.4" y="-4.5" width="3.2" height="8.2" rx="0.6" fill="#7c6b58" stroke="#3c3026" stroke-width="0.6" />
      <!-- Каменный свод над аркой -->
      <path d="M -7.4 -1.2 A 7.4 5.2 0 0 1 7.4 -1.2 V 3.4 H -7.4 Z" fill="#a8967f" stroke="#3c3026" stroke-width="0.7" />
      <!-- Тёмный туннель (уходит вглубь города) -->
      <path d="M -4.8 3.4 V -0.4 A 4.8 3.8 0 0 1 4.8 -0.4 V 3.4 Z" fill="#1e1712" stroke="#5a4938" stroke-width="0.7" />
      <path d="M -3.2 3.4 V -0.1 A 3.2 2.4 0 0 1 3.2 -0.1 V 3.4 Z" fill="#0f0b08" />
      <!-- Светлая верхняя кромка арки (зубец) -->
      <path d="M -6.2 -2.6 L -4.2 -4.0 H 4.2 L 6.2 -2.6" fill="none" stroke="#d5c7b0" stroke-width="1.0" stroke-linecap="round" />
    </g>
  `;
}

function strokeRoadPath(d, isBridge = false, linecap = "round") {
  const outer = isBridge
    ? `<path d="${d}" fill="none" stroke="#4f3720" stroke-width="15.5" stroke-linecap="butt" />
       <path d="${d}" fill="none" stroke="#9e7448" stroke-width="12.5" stroke-linecap="butt" />`
    : `<path d="${d}" fill="none" stroke="#6f624c" stroke-width="12.5" stroke-linecap="${linecap}" />`;
  return `
    ${outer}
    <path d="${d}" fill="none" stroke="#ece0c3" stroke-width="9" stroke-linecap="${linecap}" />
    <path d="${d}" fill="none" stroke="#cdbba0" stroke-width="1" stroke-dasharray="3.5 3.5" opacity="0.65" />
  `;
}

function strokeRiverPath(d) {
  return `
    <path d="${d}" fill="none" stroke="#c9b88b" stroke-width="18" stroke-linecap="butt" />
    <path d="${d}" fill="none" stroke="#2f6f99" stroke-width="14" stroke-linecap="butt" />
    <path d="${d}" fill="none" stroke="#4fa3d1" stroke-width="10" stroke-linecap="butt" />
    <path d="${d}" fill="none" stroke="#bfe8fc" stroke-width="1.3" stroke-dasharray="5 5" opacity="0.7" />
  `;
}

function buildRoadPath(road, tile, cfg) {
  if (cfg.internalRoads?.[road.id]) return cfg.internalRoads[road.id];
  const e = road.edges || [];
  if (e.length === 0) return null;

  if (e.length === 2) {
    const [a, b] = e;
    const pa = EDGE_MID[a];
    const pb = EDGE_MID[b];
    const opposite = (a === "N" && b === "S") || (a === "S" && b === "N") || (a === "E" && b === "W") || (a === "W" && b === "E");
    if (opposite) return `M ${pa[0]} ${pa[1]} L ${pb[0]} ${pb[1]}`;
    const cornerCtrl = cfg.tightRoad
      ? {
          NE: [68, 32], EN: [68, 32],
          ES: [68, 68], SE: [68, 68],
          SW: [32, 68], WS: [32, 68],
          NW: [32, 32], WN: [32, 32],
        }[a + b]
      : {
          NE: [54, 46], EN: [54, 46],
          ES: [54, 54], SE: [54, 54],
          SW: [46, 54], WS: [46, 54],
          NW: [46, 46], WN: [46, 46],
        }[a + b];
    return `M ${pa[0]} ${pa[1]} Q ${cornerCtrl[0]} ${cornerCtrl[1]} ${pb[0]} ${pb[1]}`;
  }

  if (e.length === 1) {
    const edge = e[0];
    const pa = EDGE_MID[edge];
    const target =
      cfg.roadStop?.[road.id] ||
      cfg.deadEnd?.[road.id] ||
      cfg.gateTarget?.[road.id] ||
      cfg.monastery ||
      cfg.junction ||
      [50, 50];
    // Если дорога плавно уходит к соседней стене (CTA, CTD, MIR, MIS, MIU, MIV)
    if (cfg.gateTarget?.[road.id]) {
      const ctrl = [
        edge === "E" || edge === "W" ? target[0] : pa[0],
        edge === "N" || edge === "S" ? target[1] : pa[1],
      ];
      return `M ${pa[0]} ${pa[1]} Q ${ctrl[0]} ${ctrl[1]} ${target[0]} ${target[1]}`;
    }
    return `M ${pa[0]} ${pa[1]} L ${target[0]} ${target[1]}`;
  }

  return null;
}

function defaultInnPos(road, tile) {
  const e = road.edges || [];
  if (e.length === 1) {
    const m = { N: [64, 24], E: [76, 36], S: [64, 76], W: [24, 36] };
    return m[e[0]] || [50, 50];
  }
  if (e.includes("E") && e.includes("W")) return [50, 32];
  if (e.includes("N") && e.includes("S")) return [68, 50];
  if (e.includes("E") && e.includes("S")) return [78, 78];
  if (e.includes("S") && e.includes("W")) return [22, 78];
  if (e.includes("N") && e.includes("W")) return [22, 22];
  return [78, 22];
}

function renderLakeShape([cx, cy]) {
  const path =
    "M -16 -19 C -8 -25, 8 -25, 16 -19 C 29 -12, 32 5, 24 17 C 15 27, -15 27, -24 17 C -32 5, -29 -12, -16 -19 Z";
  return `
    <g transform="translate(${cx}, ${cy})" data-segment-type="lake">
      <path d="${path}" fill="#c9b88b" transform="scale(1.1)" />
      <path d="${path}" fill="#2f6f99" />
      <path d="${path}" fill="#4fa3d1" transform="scale(0.9)" />
      <ellipse cx="-8" cy="-8" rx="6.5" ry="2" fill="#c7ecff" opacity="0.45" transform="rotate(-12 -8 -8)" />
    </g>
  `;
}

function renderDebugOverlay(tile, fieldAnchors, cityShapes, cfg = {}) {
  const nodes = [];
  for (let i = 0; i < (tile.fields || []).length; i++) {
    const field = tile.fields[i];
    const color = DEBUG_COLORS[i % DEBUG_COLORS.length];
    for (const port of field.ports || []) {
      const p = PORT_COORDS[port];
      const lp = PORT_LABELS[port];
      if (!p) continue;
      nodes.push(
        `<circle cx="${p[0]}" cy="${p[1]}" r="2.3" fill="${color}" stroke="#fff" stroke-width="0.7" />`,
        `<text x="${lp[0]}" y="${lp[1]}" font-size="5.3" font-family="ui-monospace, monospace" font-weight="700" text-anchor="middle" fill="#111" stroke="#fff" stroke-width="1.5" paint-order="stroke">${esc(port)}</text>`
      );
    }
    const anchor = fieldAnchors[field.id] || [50, 50];
    nodes.push(
      `<text x="${anchor[0]}" y="${anchor[1]}" font-size="6.6" font-family="ui-monospace, monospace" font-weight="700" text-anchor="middle" fill="${color}" stroke="#f2fadc" stroke-width="2" paint-order="stroke">${esc(field.id)}</text>`
    );
  }
  for (const city of tile.cities || []) {
    const pt = cityShapes[city.id]?.debugBadge || cityShapes[city.id]?.badge || [50, 50];
    nodes.push(
      `<text x="${pt[0]}" y="${pt[1] + 2.5}" font-size="6.4" font-family="ui-monospace, monospace" font-weight="700" text-anchor="middle" fill="#3a1c0c" stroke="#f7e8d4" stroke-width="2" paint-order="stroke">${esc(city.id)}</text>`
    );
  }
  for (const road of tile.roads || []) {
    const e = road.edges || [];
    const labelPt =
      cfg.roadLabels?.[road.id] ||
      (e.length === 0
        ? [50, 58 + (road.id === "r4" ? 8 : 0)]
        : e.length === 4
        ? [50, 26]
        : averagePts(e.map((d) => EDGE_MID[d])));
    const txt = road.placeable === false ? `${road.id}!` : road.id;
    nodes.push(
      `<text x="${labelPt[0]}" y="${labelPt[1]}" font-size="5.8" font-family="ui-monospace, monospace" font-weight="700" text-anchor="middle" fill="#2e2412" stroke="#fff6db" stroke-width="1.8" paint-order="stroke">${esc(txt)}</text>`
    );
  }
  return `<g data-debug-overlay="true" pointer-events="none">${nodes.join("")}</g>`;
}

function buildCellLayers(tile, { debug = false, showBorder = true, rotation = 0 } = {}) {
  const uid = `ct-${++uidCounter}`;
  const clipId = `${uid}-clip`;
  const defs = [`<clipPath id="${clipId}"><rect x="0" y="0" width="100" height="100" /></clipPath>`];
  const cfg = LAYOUT[tile.id] || {};
  const dr = DOUBLE_RIVER_GEOM[tile.id] || null;
  const fieldAnchors = { ...(cfg.fieldAnchors || {}), ...(dr?.fieldAnchors || {}) };

  // 1. Поля (точные полигоны для двойной реки + метаданные для всех остальных тайлов)
  let fieldsSvg = "";
  if (dr) {
    fieldsSvg = (tile.fields || [])
      .map((field, idx) => {
        const touches = field.touchesCities?.length
          ? ` data-touches-cities="${esc(field.touchesCities.join(" "))}"`
          : "";
        return `<path d="${dr.fields[field.id]}" fill="${FIELD_FILLS[idx % 2]}" data-segment-type="field" data-segment-id="${esc(field.id)}" data-ports="${esc((field.ports || []).join(" "))}"${touches} />`;
      })
      .join("");
  } else {
    fieldsSvg = `<rect x="0" y="0" width="100" height="100" fill="${FIELD_FILLS[0]}" />
      <g opacity="0.16" stroke="#365e1c" stroke-width="1" stroke-linecap="round">
        <path d="M 16 14 l -2 -3 m 2 3 l 2 -3 M 84 86 l -2 -3 m 2 3 l 2 -3 M 22 82 l -2 -3 m 2 3 l 2 -3 M 82 22 l -2 -3 m 2 3 l 2 -3" />
      </g>`;
    for (const field of tile.fields || []) {
      if (!fieldAnchors[field.id]) {
        const pts = (field.ports || []).map((p) => PORT_COORDS[p]).filter(Boolean);
        fieldAnchors[field.id] = averagePts(pts);
      }
      const touches = field.touchesCities?.length
        ? ` data-touches-cities="${esc(field.touchesCities.join(" "))}"`
        : "";
      fieldsSvg += `<g data-segment-type="field" data-segment-id="${esc(field.id)}" data-ports="${esc((field.ports || []).join(" "))}"${touches}></g>`;
    }
  }

  // 2. Река и озёра
  let riverSvg = "";
  const wEdges = waterEdges(tile);
  if (dr) {
    riverSvg = `<g data-segment-type="river">${strokeRiverPath(dr.riverPath)}${
      dr.springSeam
        ? `<circle cx="${dr.springSeam[0]}" cy="${dr.springSeam[1]}" r="11" fill="#c9b88b" />
           <circle cx="${dr.springSeam[0]}" cy="${dr.springSeam[1]}" r="8.4" fill="#2f6f99" />
           <circle cx="${dr.springSeam[0]}" cy="${dr.springSeam[1]}" r="6" fill="#59b0de" />
           <circle cx="${dr.springSeam[0]}" cy="${dr.springSeam[1]}" r="2.8" fill="#e1f5ff" />`
        : ""
    }${dr.lake ? renderLakeShape(dr.lake) : ""}</g>`;
  } else if (cfg.riverPath) {
    riverSvg = `<g data-segment-type="river">${strokeRiverPath(cfg.riverPath)}${
      cfg.spring
        ? `<circle cx="${cfg.spring[0]}" cy="${cfg.spring[1]}" r="12" fill="#c9b88b" />
           <circle cx="${cfg.spring[0]}" cy="${cfg.spring[1]}" r="9.5" fill="#2f6f99" />
           <circle cx="${cfg.spring[0]}" cy="${cfg.spring[1]}" r="6.8" fill="#56addc" />
           <circle cx="${cfg.spring[0]}" cy="${cfg.spring[1]}" r="3" fill="#e1f5ff" />`
        : ""
    }${cfg.lake ? renderLakeShape(cfg.lake) : ""}</g>`;
  } else if (wEdges.length === 2) {
    const [a, b] = wEdges;
    const pa = EDGE_MID[a];
    const pb = EDGE_MID[b];
    const opp = (a === "N" && b === "S") || (a === "E" && b === "W");
    const path = opp
      ? `M ${pa[0]} ${pa[1]} L ${pb[0]} ${pb[1]}`
      : cfg.tightWater
      ? `M ${pa[0]} ${pa[1]} Q 68 68 ${pb[0]} ${pb[1]}`
      : `M ${pa[0]} ${pa[1]} Q 50 50 ${pb[0]} ${pb[1]}`;
    riverSvg = `<g data-segment-type="river">${strokeRiverPath(path)}</g>`;
  }

  // 3. Дороги (отдельно нижний слой для тоннелей и верхний для мостов)
  const underRoads = [];
  const overRoads = [];
  const innBadges = [];
  for (const road of tile.roads || []) {
    const isPlaceable = road.placeable !== false;
    const isInternal = Boolean(cfg.internalRoads?.[road.id]);
    const placeableAttr = ` data-placeable="${isPlaceable}" data-interactive="${isPlaceable}"`;
    const innAttr = road.inn ? ` data-inn="true"` : "";
    const a11yAttr = isPlaceable
      ? ` role="button" tabindex="0" aria-label="${esc(`${tile.id} ${road.id}`)}"`
      : ` pointer-events="none" aria-disabled="true"`;

    if (cfg.roundabout && road.edges?.length === 4) {
      underRoads.push(`
        <g data-segment-type="road" data-segment-id="${esc(road.id)}"${placeableAttr}${innAttr}${a11yAttr}>
          ${strokeRoadPath("M 50 0 L 50 100 M 0 50 L 100 50")}
          <circle cx="50" cy="50" r="19" fill="none" stroke="#6f624c" stroke-width="12.5" />
          <circle cx="50" cy="50" r="19" fill="none" stroke="#ece0c3" stroke-width="9" />
          <circle cx="50" cy="50" r="14" fill="${FIELD_FILLS[0]}" stroke="#6f624c" stroke-width="1" />
        </g>
      `);
      if (road.inn) innBadges.push(renderInn(cfg.inns?.[road.id] || [78, 22]));
      continue;
    }

    const d = buildRoadPath(road, tile, cfg);
    if (!d) {
      underRoads.push(`<g data-segment-type="road" data-segment-id="${esc(road.id)}"${placeableAttr}${innAttr}${a11yAttr}></g>`);
      continue;
    }
    const isOverpass = cfg.overpass === road.id || cfg.dam || (wEdges.length === 2 && road.edges?.length === 2 && !cfg.tightRoad);
    const hitArea =
      isPlaceable && isInternal
        ? `<path d="${d}" fill="none" stroke="transparent" stroke-width="18" stroke-linecap="butt" pointer-events="stroke" />`
        : "";
    const markup = `<g data-segment-type="road" data-segment-id="${esc(road.id)}"${placeableAttr}${innAttr}${a11yAttr}>${strokeRoadPath(d, isOverpass, isInternal ? "butt" : "round")}${hitArea}</g>`;
    if (isOverpass) overRoads.push(markup);
    else underRoads.push(markup);

    if (road.inn) {
      innBadges.push(renderInn(cfg.inns?.[road.id] || defaultInnPos(road, tile)));
    }
  }

  // Лёгкий мостик к монастырю (CR8/MR8), причал (CR2/MR2), перекрёсток / колодец / домик
  const footbridgeSvg = cfg.footbridge
    ? `<rect x="44" y="39" width="12" height="22" rx="1" fill="#a87b4c" stroke="#4f3720" stroke-width="1.2" />
       <line x1="44" y1="45" x2="56" y2="45" stroke="#5b3f23" stroke-width="0.9" />
       <line x1="44" y1="50" x2="56" y2="50" stroke="#5b3f23" stroke-width="0.9" />
       <line x1="44" y1="55" x2="56" y2="55" stroke="#5b3f23" stroke-width="0.9" />`
    : "";
  const dockSvg = cfg.dock
    ? `<rect x="43" y="54" width="14" height="7" rx="1" fill="#8b6239" stroke="#4d3319" stroke-width="1" />`
    : "";

  const isJunction =
    !tile.monastery &&
    !cfg.roundabout &&
    !cfg.gateTarget &&
    (tile.roads || []).filter((r) => (r.edges || []).length === 1).length >= 2;
  const jPos = cfg.junction || [50, 50];
  const jOuter = cfg.smallWell ? 6.5 : 8.5;
  const jInner = cfg.smallWell ? 3.6 : 4.8;
  const junctionSvg = isJunction
    ? cfg.well
      ? `<g transform="translate(${jPos[0]}, ${jPos[1]})" pointer-events="none">
           <circle r="${jOuter}" fill="#d9cca8" stroke="#68563c" stroke-width="1.2" />
           <circle r="${jInner}" fill="#4fa3d1" stroke="#5d4c37" stroke-width="1.2" />
         </g>`
      : `<g transform="translate(${jPos[0]}, ${jPos[1]})" pointer-events="none">
           <circle r="8.5" fill="#b7a485" stroke="#5c4d3b" stroke-width="1.2" />
           <circle r="5.4" fill="#ece0c3" />
           <circle r="2" fill="#8b7355" />
         </g>`
    : "";

  // 4. Города
  const cityShapes = {};
  const citiesSvg = (tile.cities || [])
    .map((city) => {
      const shape = getCityShape(city, tile, cfg);
      cityShapes[city.id] = shape;
      const cClip = `${uid}-${city.id}-clip`;
      defs.push(
        `<clipPath id="${cClip}"><path d="${shape.fill}" transform="rotate(${shape.rot} 50 50)" /></clipPath>`
      );
      const attrs = [
        `data-segment-type="city"`,
        `data-segment-id="${esc(city.id)}"`,
        city.shield ? `data-shield="true"` : "",
        city.cathedral ? `data-cathedral="true"` : "",
        city.goods ? `data-goods="${esc(city.goods)}"` : "",
      ]
        .filter(Boolean)
        .join(" ");

      const badges = [];
      if (city.cathedral) {
        badges.push(
          renderCathedral(shape.badge, {
            modern: tile.id.startsWith("M"),
            variantB: tile.id.endsWith("Kb"),
          })
        );
      }
      if (city.shield) badges.push(renderShield(shape.badge));
      if (city.goods) badges.push(renderGoodsBadge(city.goods, shape.badge));
      if (tile.princessSegmentId === city.id) badges.push(renderPrincessBadge(shape.badge));

      const tunnelArch = shape.tunnel
        ? `${renderGateArch([50, 22], 0)}${renderGateArch([50, 78], 180)}`
        : "";

      return `
        <g ${attrs}>
          <g transform="rotate(${shape.rot} 50 50)">
            <path d="${shape.fill}" fill="#c4ab87" />
          </g>
          <g clip-path="url(#${cClip})">
            <g transform="rotate(${shape.rot} 50 50)">${renderCityInteriorDecor(shape, city, tile)}</g>
          </g>
          ${
            shape.wall
              ? `<g transform="rotate(${shape.rot} 50 50)" stroke-linecap="butt" stroke-linejoin="round">
                   <!-- Падающая тень от стены на поле (смещение вниз-вправо) -->
                   <path d="${shape.wall}" transform="translate(1.4, 1.8)" fill="none" stroke="#2c2219" stroke-width="6.2" opacity="0.26" />
                   <!-- Тёмное основание/контур кладки -->
                   <path d="${shape.wall}" fill="none" stroke="#3f3328" stroke-width="6.0" />
                   <!-- Основное тело стены (камень в тени) -->
                   <path d="${shape.wall}" fill="none" stroke="#756452" stroke-width="4.4" />
                   <!-- Зубцы (мерлоны) на верхней площадке -->
                   <path d="${shape.wall}" fill="none" stroke="#b5a590" stroke-width="3.0" stroke-dasharray="4.8 3.2" />
                   <!-- Светлая фаска по самому верху стены -->
                   <path d="${shape.wall}" fill="none" stroke="#d8cab4" stroke-width="1.0" stroke-dasharray="4.8 3.2" opacity="0.85" />
                 </g>`
              : ""
          }
          ${tunnelArch}
          ${badges.join("")}
        </g>
      `;
    })
    .join("");

  // 5. Особенности и символы
  const monasteryPos = dr?.monastery || cfg.monastery || (tile.monastery ? [50, 48] : null);
  const gardenPos = dr?.garden || cfg.garden || (tile.garden ? [68, 68] : null);
  const symbolPos = dr?.hoard ? dr.hoard : cfg.symbol || [50, 50];

  const gatesSvg = (cfg.wallGates || []).map((g) => renderGateArch(g.pos, g.rot)).join("");
  const featuresSvg = [
    gatesSvg,
    cfg.cottage ? renderCottage(cfg.cottage) : "",
    innBadges.join(""),
    tile.monastery && monasteryPos ? renderMonastery(monasteryPos) : "",
    tile.garden && gardenPos ? renderGarden(gardenPos) : "",
    tile.symbol && tile.symbol !== "princess"
      ? renderSymbol(tile.symbol, symbolPos, { modern: tile.id.startsWith("M") })
      : "",
  ].join("");

  const aliasAttr = tile.aliasOf ? ` data-alias-of="${esc(tile.aliasOf)}"` : "";
  const borderSvg = showBorder
    ? `<rect x="0.4" y="0.4" width="99.2" height="99.2" fill="none" stroke="#2c381e" stroke-width="0.8" opacity="0.5" />`
    : "";

  const inner = `
    ${fieldsSvg}
    ${riverSvg}
    ${footbridgeSvg}
    ${dockSvg}
    ${underRoads.join("")}
    ${overRoads.join("")}
    ${junctionSvg}
    ${citiesSvg}
    ${featuresSvg}
    ${borderSvg}
    ${debug ? renderDebugOverlay(tile, fieldAnchors, cityShapes, cfg) : ""}
  `;

  const body = `
    <g
      data-tile-id="${esc(tile.id)}"
      data-expansion="${esc(tile.expansion)}"
      data-count="${esc(tile.count)}"${aliasAttr}
      clip-path="url(#${clipId})"
    >
      <g${rotation ? ` transform="rotate(${rotation} 50 50)"` : ""}>${inner}</g>
    </g>
  `;

  return { defs: defs.join(""), body };
}

/**
 * Рендерит любой тайл по объекту из манифестов или его строковому ID.
 */
export function renderTile(tileOrId, options = {}) {
  const tile = typeof tileOrId === "string" ? TILES_BY_ID.get(tileOrId) : tileOrId;
  if (!tile) throw new Error(`Неизвестный тайл: ${tileOrId}`);
  const { size = 140, debug = false, rotation = 0 } = options;
  const { defs, body } = buildCellLayers(tile, { debug, rotation });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(tile.id)}" data-tile-id="${esc(tile.id)}"><defs>${defs}</defs>${body}</svg>`;
}

/**
 * Собирает двойную карту из footprint (sourceFootprint / lakeFootprint(flip)).
 */
export function renderDoubleCard(footprint, options = {}) {
  const { cellSize = 140, debug = false } = options;
  const xs = footprint.map((c) => c.x);
  const ys = footprint.map((c) => c.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const width = (maxX - minX + 1) * 100;
  const height = (maxY - minY + 1) * 100;
  const defs = [], bodies = [];
  for (const cell of footprint) {
    const tile = TILES_BY_ID.get(cell.tileId);
    if (!tile) throw new Error(`Неизвестный tileId в footprint: ${cell.tileId}`);
    const layer = buildCellLayers(tile, { debug, showBorder: false });
    defs.push(layer.defs);
    bodies.push(`<g transform="translate(${(cell.x - minX) * 100}, ${(cell.y - minY) * 100})">${layer.body}</g>`);
  }
  const seam =
    width > height
      ? `<line x1="100" y1="0" x2="100" y2="100" stroke="#1e2a14" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.6" />`
      : `<line x1="0" y1="100" x2="100" y2="100" stroke="#1e2a14" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.6" />`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${(width / 100) * cellSize}" height="${(height / 100) * cellSize}" role="img" aria-label="${esc(footprint.map((c) => c.tileId).join(" + "))}"><defs>${defs.join("")}</defs>${bodies.join("")}${seam}<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#2c381e" stroke-width="1" /></svg>`;
}

/**
 * Оригинальные SVG-фигурки: meeple | big-meeple | abbot | builder | pig | dragon | fairy.
 */
export function renderFigure(type, color = "#d64545", options = {}) {
  const { size = 48 } = options;
  const stroke = "#1e1b18";
  const shapes = {
    meeple: `<path d="M 32 10 C 37 10, 40 14, 40 19 C 40 22, 38 25, 36 27 L 50 32 C 53 33, 54 37, 51 39 L 41 41 L 47 56 C 48 59, 46 61, 43 61 H 36 L 32 49 L 28 61 H 21 C 18 61, 16 59, 17 56 L 23 41 L 13 39 C 10 37, 11 33, 14 32 L 28 27 C 26 25, 24 22, 24 19 C 24 14, 27 10, 32 10 Z" fill="${esc(color)}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round" />`,
    "big-meeple": `<path d="M 32 6 C 38.5 6, 42.5 10.5, 42.5 16.5 C 42.5 20.5, 40 24, 37.5 26 L 55 32 C 59 33.5, 60 39, 55.5 41 L 44 43 L 51 58 C 52.5 61, 50 62, 46.5 62 H 37 L 32 49 L 27 62 H 17.5 C 14 62, 11.5 61, 13 58 L 20 43 L 8.5 41 C 4 39, 5 33.5, 9 32 L 26.5 26 C 24 24, 21.5 20.5, 21.5 16.5 C 21.5 10.5, 25.5 6, 32 6 Z" fill="${esc(color)}" stroke="#f2c94c" stroke-width="2.6" stroke-linejoin="round" />`,
    abbot: `<path d="M 32 6 L 40 20 C 40 24, 38 26, 36 28 L 46 34 C 48 36, 48 40, 44 42 L 42 59 H 22 L 20 42 C 16 40, 16 36, 18 34 L 28 28 C 26 26, 24 24, 24 20 Z" fill="${esc(color)}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round" /><path d="M 32 29 V 45 M 26 35 H 38" stroke="#fff7df" stroke-width="2.4" stroke-linecap="round" opacity="0.85" />`,
    builder: `<path d="M 22 20 H 42 C 44 20, 44 24, 41 24 H 37 L 48 31 C 51 33, 50 38, 46 39 H 42 L 45 59 H 19 L 22 39 H 18 C 14 38, 13 33, 16 31 L 27 24 H 23 C 20 24, 20 20, 22 20 Z" fill="${esc(color)}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round" /><circle cx="32" cy="14" r="6.5" fill="${esc(color)}" stroke="${stroke}" stroke-width="2.4" />`,
    pig: `<path d="M 13 38 C 13 26, 22 21, 35 21 C 45 21, 51 27, 52 32 L 57 34 V 41 L 51 43 C 49 48, 46 52, 43 53 V 59 H 36 V 53 H 25 V 59 H 18 V 51 C 14 48, 13 43, 13 38 Z" fill="${esc(color)}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round" /><path d="M 13 33 C 7 32, 7 25, 11 26" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" /><circle cx="45" cy="31" r="1.8" fill="#1e1b18" />`,
    dragon: `<path d="M 18 56 C 14 46, 17 34, 25 27 L 13 18 L 28 20 C 31 12, 39 8, 46 13 C 51 17, 48 25, 42 26 C 48 29, 51 39, 45 48 C 40 55, 29 58, 18 56 Z" fill="#c9362b" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round" /><path d="M 38 11 L 44 6 L 44 13 Z" fill="#f0b65c" /><circle cx="41" cy="18" r="2" fill="#ffe985" />`,
    fairy: `<path d="M 32 32 C 16 14, 7 26, 21 38 C 11 45, 19 56, 30 42 Z M 32 32 C 48 14, 57 26, 43 38 C 53 45, 45 56, 34 42 Z" fill="#8bd3ff" stroke="#1e4b6e" stroke-width="2" /><circle cx="32" cy="18" r="6.5" fill="#7ec8ff" stroke="${stroke}" stroke-width="2.2" /><path d="M 24 58 L 29 29 H 35 L 40 58 Z" fill="#3fa9f5" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round" /><circle cx="32" cy="10" r="3" fill="#ffe066" />`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="${esc(type)}" data-figure-type="${esc(type)}">${shapes[type] || shapes.meeple}</svg>`;
}

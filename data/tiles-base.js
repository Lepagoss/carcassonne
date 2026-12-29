/**
 * Базовая коробка «Каркассона»: 24 типа тайлов (A–X), всего 72 тайла.
 * Контракт геометрии (см. AGENTS.md):
 *
 *       N0     N1
 *    ┌───[  N  ]───┐
 * W1 │             │ E0
 *    │W           E│
 * W0 │             │ E1
 *    └───[  S  ]───┘
 *       S1     S0
 *
 * - При повороте на 90° по часовой стрелке буквы сдвигаются N→E→S→W→N,
 *   индексы портов 0 и 1 сохраняются (N0→E0, N1→E1 и т.д.).
 * - У типа "D" ровно 1 экземпляр используется как стартовый тайл на (0, 0),
 *   остальные 3 — обычные и идут в колоду добора (итого 71 тайл в колоде).
 */
export const BASE_TILES = [
  {
    id: "A",
    expansion: "base",
    count: 2,
    edges: { N: "F", E: "F", S: "R", W: "F" },
    monastery: true,
    cities: [],
    roads: [{ id: "r1", edges: ["S"] }],
    fields: [
      {
        id: "f1",
        ports: ["N0", "N1", "E0", "E1", "S0", "S1", "W0", "W1"],
        touchesCities: [],
      },
    ],
  },
  {
    id: "B",
    expansion: "base",
    count: 4,
    edges: { N: "F", E: "F", S: "F", W: "F" },
    monastery: true,
    cities: [],
    roads: [],
    fields: [
      {
        id: "f1",
        ports: ["N0", "N1", "E0", "E1", "S0", "S1", "W0", "W1"],
        touchesCities: [],
      },
    ],
  },
  {
    id: "C",
    expansion: "base",
    count: 1,
    edges: { N: "C", E: "C", S: "C", W: "C" },
    cities: [{ id: "c1", edges: ["N", "E", "S", "W"], shield: true }],
    roads: [],
    fields: [],
  },
  {
    id: "D",
    expansion: "base",
    count: 4,
    isStart: true,
    edges: { N: "C", E: "R", S: "F", W: "R" },
    cities: [{ id: "c1", edges: ["N"], shield: false }],
    roads: [{ id: "r1", edges: ["E", "W"] }],
    fields: [
      { id: "f1", ports: ["E0", "W1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["E1", "S0", "S1", "W0"], touchesCities: [] },
    ],
  },
  {
    id: "E",
    expansion: "base",
    count: 5,
    edges: { N: "C", E: "F", S: "F", W: "F" },
    cities: [{ id: "c1", edges: ["N"], shield: false }],
    roads: [],
    fields: [
      { id: "f1", ports: ["E0", "E1", "S0", "S1", "W0", "W1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "F",
    expansion: "base",
    count: 2,
    edges: { N: "F", E: "C", S: "F", W: "C" },
    cities: [{ id: "c1", edges: ["E", "W"], shield: true }],
    roads: [],
    fields: [
      { id: "f1", ports: ["N0", "N1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["S0", "S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "G",
    expansion: "base",
    count: 1,
    edges: { N: "F", E: "C", S: "F", W: "C" },
    cities: [{ id: "c1", edges: ["E", "W"], shield: false }],
    roads: [],
    fields: [
      { id: "f1", ports: ["N0", "N1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["S0", "S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "H",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "F", S: "C", W: "F" },
    cities: [
      { id: "c1", edges: ["N"], shield: false },
      { id: "c2", edges: ["S"], shield: false },
    ],
    roads: [],
    fields: [
      { id: "f1", ports: ["E0", "E1", "W0", "W1"], touchesCities: ["c1", "c2"] },
    ],
  },
  {
    id: "I",
    expansion: "base",
    count: 2,
    edges: { N: "C", E: "C", S: "F", W: "F" },
    cities: [
      { id: "c1", edges: ["N"], shield: false },
      { id: "c2", edges: ["E"], shield: false },
    ],
    roads: [],
    fields: [
      { id: "f1", ports: ["S0", "S1", "W0", "W1"], touchesCities: ["c1", "c2"] },
    ],
  },
  {
    id: "J",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "R", S: "R", W: "F" },
    cities: [{ id: "c1", edges: ["N"], shield: false }],
    roads: [{ id: "r1", edges: ["E", "S"] }],
    fields: [
      { id: "f1", ports: ["E0", "S1", "W0", "W1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["E1", "S0"], touchesCities: [] },
    ],
  },
  {
    id: "K",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "F", S: "R", W: "R" },
    cities: [{ id: "c1", edges: ["N"], shield: false }],
    roads: [{ id: "r1", edges: ["S", "W"] }],
    fields: [
      { id: "f1", ports: ["E0", "E1", "S0", "W1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["S1", "W0"], touchesCities: [] },
    ],
  },
  {
    id: "L",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "R", S: "R", W: "R" },
    cities: [{ id: "c1", edges: ["N"], shield: false }],
    roads: [
      { id: "r1", edges: ["E"] },
      { id: "r2", edges: ["S"] },
      { id: "r3", edges: ["W"] },
    ],
    fields: [
      { id: "f1", ports: ["E0", "W1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["E1", "S0"], touchesCities: [] },
      { id: "f3", ports: ["S1", "W0"], touchesCities: [] },
    ],
  },
  {
    id: "M",
    expansion: "base",
    count: 2,
    edges: { N: "C", E: "F", S: "F", W: "C" },
    cities: [{ id: "c1", edges: ["N", "W"], shield: true }],
    roads: [],
    fields: [
      { id: "f1", ports: ["E0", "E1", "S0", "S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "N",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "F", S: "F", W: "C" },
    cities: [{ id: "c1", edges: ["N", "W"], shield: false }],
    roads: [],
    fields: [
      { id: "f1", ports: ["E0", "E1", "S0", "S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "O",
    expansion: "base",
    count: 2,
    edges: { N: "C", E: "R", S: "R", W: "C" },
    cities: [{ id: "c1", edges: ["N", "W"], shield: true }],
    roads: [{ id: "r1", edges: ["E", "S"] }],
    fields: [
      { id: "f1", ports: ["E0", "S1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["E1", "S0"], touchesCities: [] },
    ],
  },
  {
    id: "P",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "R", S: "R", W: "C" },
    cities: [{ id: "c1", edges: ["N", "W"], shield: false }],
    roads: [{ id: "r1", edges: ["E", "S"] }],
    fields: [
      { id: "f1", ports: ["E0", "S1"], touchesCities: ["c1"] },
      { id: "f2", ports: ["E1", "S0"], touchesCities: [] },
    ],
  },
  {
    id: "Q",
    expansion: "base",
    count: 1,
    edges: { N: "C", E: "C", S: "F", W: "C" },
    cities: [{ id: "c1", edges: ["N", "E", "W"], shield: true }],
    roads: [],
    fields: [
      { id: "f1", ports: ["S0", "S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "R",
    expansion: "base",
    count: 3,
    edges: { N: "C", E: "C", S: "F", W: "C" },
    cities: [{ id: "c1", edges: ["N", "E", "W"], shield: false }],
    roads: [],
    fields: [
      { id: "f1", ports: ["S0", "S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "S",
    expansion: "base",
    count: 2,
    edges: { N: "C", E: "C", S: "R", W: "C" },
    cities: [{ id: "c1", edges: ["N", "E", "W"], shield: true }],
    roads: [{ id: "r1", edges: ["S"] }],
    fields: [
      { id: "f1", ports: ["S0"], touchesCities: ["c1"] },
      { id: "f2", ports: ["S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "T",
    expansion: "base",
    count: 1,
    edges: { N: "C", E: "C", S: "R", W: "C" },
    cities: [{ id: "c1", edges: ["N", "E", "W"], shield: false }],
    roads: [{ id: "r1", edges: ["S"] }],
    fields: [
      { id: "f1", ports: ["S0"], touchesCities: ["c1"] },
      { id: "f2", ports: ["S1"], touchesCities: ["c1"] },
    ],
  },
  {
    id: "U",
    expansion: "base",
    count: 8,
    edges: { N: "R", E: "F", S: "R", W: "F" },
    cities: [],
    roads: [{ id: "r1", edges: ["N", "S"] }],
    fields: [
      { id: "f1", ports: ["N1", "E0", "E1", "S0"], touchesCities: [] },
      { id: "f2", ports: ["S1", "W0", "W1", "N0"], touchesCities: [] },
    ],
  },
  {
    id: "V",
    expansion: "base",
    count: 9,
    edges: { N: "F", E: "F", S: "R", W: "R" },
    cities: [],
    roads: [{ id: "r1", edges: ["S", "W"] }],
    fields: [
      { id: "f1", ports: ["N0", "N1", "E0", "E1", "S0", "W1"], touchesCities: [] },
      { id: "f2", ports: ["S1", "W0"], touchesCities: [] },
    ],
  },
  {
    id: "W",
    expansion: "base",
    count: 4,
    edges: { N: "F", E: "R", S: "R", W: "R" },
    cities: [],
    roads: [
      { id: "r1", edges: ["E"] },
      { id: "r2", edges: ["S"] },
      { id: "r3", edges: ["W"] },
    ],
    fields: [
      { id: "f1", ports: ["N0", "N1", "E0", "W1"], touchesCities: [] },
      { id: "f2", ports: ["E1", "S0"], touchesCities: [] },
      { id: "f3", ports: ["S1", "W0"], touchesCities: [] },
    ],
  },
  {
    id: "X",
    expansion: "base",
    count: 1,
    edges: { N: "R", E: "R", S: "R", W: "R" },
    cities: [],
    roads: [
      { id: "r1", edges: ["N"] },
      { id: "r2", edges: ["E"] },
      { id: "r3", edges: ["S"] },
      { id: "r4", edges: ["W"] },
    ],
    fields: [
      { id: "f1", ports: ["N1", "E0"], touchesCities: [] },
      { id: "f2", ports: ["E1", "S0"], touchesCities: [] },
      { id: "f3", ports: ["S1", "W0"], touchesCities: [] },
      { id: "f4", ports: ["W1", "N0"], touchesCities: [] },
    ],
  },
];

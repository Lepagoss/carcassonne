import assert from "node:assert/strict";
import { BASE_TILES } from "../data/tiles-base.js";

const DIRS = ["N", "E", "S", "W"];
const VALID_EDGE_TYPES = new Set(["C", "R", "F"]);

// 1. Контрольные суммы из AGENTS.md
assert.equal(BASE_TILES.length, 24, "Ожидается 24 типа тайлов");
assert.equal(new Set(BASE_TILES.map((t) => t.id)).size, 24, "ID тайлов должны быть уникальны");

const totalCount = BASE_TILES.reduce((sum, t) => sum + t.count, 0);
const singletons = BASE_TILES.filter((t) => t.count === 1).map((t) => t.id).sort();
const monasteries = BASE_TILES.filter((t) => t.monastery).reduce((sum, t) => sum + t.count, 0);
const shields = BASE_TILES.reduce(
  (sum, t) => sum + t.count * t.cities.filter((c) => c.shield).length,
  0
);
const withRoads = BASE_TILES.filter((t) => t.roads.length > 0).reduce((sum, t) => sum + t.count, 0);
const startTypes = BASE_TILES.filter((t) => t.isStart).map((t) => t.id);

assert.equal(totalCount, 72, "Всего должно быть 72 тайла");
assert.deepEqual(singletons, ["C", "G", "Q", "T", "X"], "Тайлы в 1 экземпляре");
assert.equal(monasteries, 6, "Монастырей должно быть 6");
assert.equal(shields, 10, "Щитов должно быть 10");
assert.equal(withRoads, 45, "Тайлов с дорогой должно быть 45");
assert.deepEqual(startTypes, ["D"], "Стартовым типом должен быть только D");

// 2. Геометрическая целостность каждого типа
for (const tile of BASE_TILES) {
  const expectedCities = [];
  const expectedRoads = [];
  const expectedPorts = [];

  for (const dir of DIRS) {
    const kind = tile.edges[dir];
    assert.ok(VALID_EDGE_TYPES.has(kind), `${tile.id}: некорректный тип стороны ${dir}=${kind}`);
    if (kind === "C") expectedCities.push(dir);
    if (kind === "R") expectedRoads.push(dir);
    if (kind === "R" || kind === "F") expectedPorts.push(`${dir}0`, `${dir}1`);
  }

  // Каждая C-сторона ровно в одном городе; каждая R-сторона ровно в одной дороге
  const actualCities = tile.cities.flatMap((c) => c.edges);
  const actualRoads = tile.roads.flatMap((r) => r.edges);
  const actualPorts = tile.fields.flatMap((f) => f.ports);

  assert.deepEqual([...actualCities].sort(), [...expectedCities].sort(), `${tile.id}: стороны городов`);
  assert.deepEqual([...actualRoads].sort(), [...expectedRoads].sort(), `${tile.id}: стороны дорог`);
  assert.deepEqual([...actualPorts].sort(), [...expectedPorts].sort(), `${tile.id}: порты полей`);

  // Уникальность ID сегментов и валидность ссылок touchesCities
  const cityIds = new Set(tile.cities.map((c) => c.id));
  assert.equal(cityIds.size, tile.cities.length, `${tile.id}: дубли id городов`);
  assert.equal(new Set(tile.roads.map((r) => r.id)).size, tile.roads.length, `${tile.id}: дубли id дорог`);
  assert.equal(new Set(tile.fields.map((f) => f.id)).size, tile.fields.length, `${tile.id}: дубли id полей`);

  for (const field of tile.fields) {
    for (const cid of field.touchesCities) {
      assert.ok(cityIds.has(cid), `${tile.id}.${field.id}: неизвестный город ${cid}`);
    }
  }
}

console.log(
  `OK: ${BASE_TILES.length} типов, ${totalCount} тайлов (монастыри: ${monasteries}, щиты: ${shields}, с дорогами: ${withRoads})`
);

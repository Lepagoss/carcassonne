import assert from "node:assert/strict";
import { BASE_TILES } from "../data/tiles-base.js";
import {
  coordKey, parseCoordKey, rotateDir, rotatePort, oppositeDir, oppositePort,
  getNeighbor, getRotatedEdges,
} from "../src/engine/geometry.js";

assert.equal(coordKey(-3, 2), "-3,2");
assert.deepEqual(parseCoordKey("-3,2"), { x: -3, y: 2 });
for (const key of ["", "2", "1,2,3", "0.5,1", "NaN,0"]) {
  assert.throws(() => parseCoordKey(key), RangeError);
}

const dirs = ["N", "E", "S", "W"];
assert.deepEqual(dirs.map(d => getNeighbor(-1, 2, d)), [
  { x: -1, y: 1 }, { x: 0, y: 2 }, { x: -1, y: 3 }, { x: -2, y: 2 },
]);
assert.deepEqual(dirs.map(oppositeDir), ["S", "W", "N", "E"]);
assert.deepEqual(dirs.map(d => rotateDir(d, 1)), ["E", "S", "W", "N"]);
for (const rotation of [-1, 0.5, 4, NaN]) {
  assert.throws(() => rotateDir("N", rotation), RangeError);
}

const ports = ["N0", "N1", "E0", "E1", "S0", "S1", "W0", "W1"];
assert.deepEqual(ports.map(oppositePort), ["S1", "S0", "W1", "W0", "N1", "N0", "E1", "E0"]);
for (const r of [0, 1, 2, 3]) {
  assert.deepEqual(ports.map(p => rotatePort(p, r)), ports.slice(2*r).concat(ports.slice(0, 2*r)));
  for (const tile of BASE_TILES) {
    const original = Object.freeze({ ...tile.edges });
    const rotated = getRotatedEdges({ edges: original }, r);
    const values = dirs.map(d => original[d]);
    assert.deepEqual(dirs.map(d => rotated[d]), values.slice(-r).concat(values.slice(0, -r)));
    assert.notEqual(rotated, original);
  }
}
console.log("OK: geometry, 8 ports, 24 tiles x 4 rotations");

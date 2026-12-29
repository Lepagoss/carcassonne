// @ts-check

/** @typedef {"N"|"E"|"S"|"W"} Direction */
/** @typedef {0|1|2|3} Rotation */
/** @typedef {`${Direction}${0|1}`} Port */

const directions = /** @type {const} */ (["N", "E", "S", "W"]);
const offsets = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

/** @param {number} x @param {number} y */
export function coordKey(x, y) {
  return `${x},${y}`;
}

/** @param {string} key */
export function parseCoordKey(key) {
  const [x, y] = key.split(",").map(Number);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || coordKey(x, y) !== key) {
    throw new RangeError("Invalid coordinate key");
  }
  return { x, y };
}

/** @param {Direction} direction @param {Rotation} rotation */
export function rotateDir(direction, rotation) {
  const index = directions.indexOf(direction);
  if (index < 0 || !Number.isInteger(rotation) || rotation < 0 || rotation > 3) {
    throw new RangeError("Invalid direction or rotation");
  }
  return directions[(index + rotation) % 4];
}

/** @param {Port} port @param {Rotation} rotation */
export function rotatePort(port, rotation) {
  const direction = /** @type {Direction} */ (port[0]);
  return /** @type {Port} */ (rotateDir(direction, rotation) + port[1]);
}

/** @param {Direction} direction */
export function oppositeDir(direction) {
  return rotateDir(direction, 2);
}

/** @param {Port} port @returns {Port} */
export function oppositePort(port) {
  // Adjacent edges traverse their shared boundary in opposite directions.
  const direction = oppositeDir(/** @type {Direction} */ (port[0]));
  return `${direction}${port[1] === "0" ? "1" : "0"}`;
}

/** @param {number} x @param {number} y @param {Direction} direction */
export function getNeighbor(x, y, direction) {
  const [dx, dy] = offsets[direction];
  return { x: x + dx, y: y + dy };
}

/** @param {{edges: Record<Direction, string>}} tile @param {Rotation} rotation */
export function getRotatedEdges(tile, rotation) {
  const edges = { ...tile.edges };
  for (const dir of directions) {
    edges[rotateDir(dir, rotation)] = tile.edges[dir];
  }
  return edges;
}

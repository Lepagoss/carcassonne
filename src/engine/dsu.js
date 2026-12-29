// @ts-check

import { BASE_TILES } from "../../data/tiles-base.js";
import {
  coordKey, getNeighbor, rotateDir, rotatePort, oppositeDir, oppositePort,
} from "./geometry.js";

const definitions = new Map(BASE_TILES.map(tile => [tile.id, tile]));

/** @typedef {{x:number,y:number,segmentId:string}} Segment */
/** @typedef {"road"|"city"|"field"} Kind */
/** @typedef {{type:Kind, segments:Segment[], openEdges:number, cities:Set<string>}} Feature */

/** @param {number} x @param {number} y @param {string} segmentId */
export function segmentKey(x, y, segmentId) {
  return coordKey(x, y) + ":" + segmentId;
}

/**
 * Builds a transient index for a legal board. Feature IDs are local to this snapshot.
 * @param {Parameters<typeof import("./placements.js").getValidPlacements>[0]["board"]} board
 */
export function buildFeatures(board) {
  const parent = new Map();
  const sizes = new Map();
  const nodes = new Map();
  const endpoints = new Map();

  /** @param {string} key @returns {string} */
  function find(key) {
    while (parent.get(key) !== key) {
      parent.set(key, parent.get(parent.get(key)));
      key = parent.get(key);
    }
    return key;
  }

  /** @param {string} a @param {string} b */
  function union(a, b) {
    let left = find(a);
    let right = find(b);
    if (left === right) return;
    if (sizes.get(left) < sizes.get(right)) [left, right] = [right, left];
    parent.set(right, left);
    sizes.set(left, sizes.get(left) + sizes.get(right));
  }

  for (const { tileId, x, y, rotation } of Object.values(board)) {
    const tile = definitions.get(tileId);
    if (!tile) throw new RangeError("Unknown board tile " + tileId);

    /**
     * @param {Kind} type
     * @param {{id:string, edges?:string[], ports?:string[], touchesCities?:string[]}} part
     */
    function add(type, part) {
      const key = segmentKey(x, y, part.id);
      parent.set(key, key);
      sizes.set(key, 1);
      const node = {
        type, segment: { x, y, segmentId: part.id }, openEdges: 0,
        cities: (part.touchesCities ?? []).map(id => segmentKey(x, y, id)),
      };
      nodes.set(key, node);
      for (const label of part.edges ?? part.ports ?? []) {
        const dir = rotateDir(/** @type {Parameters<typeof rotateDir>[0]} */ (label[0]), rotation);
        const neighbor = getNeighbor(x, y, dir);
        if (!board[coordKey(neighbor.x, neighbor.y)]) {
          if (type !== "field") node.openEdges++;
          continue;
        }
        const port = type === "field"
          ? rotatePort(/** @type {Parameters<typeof rotatePort>[0]} */ (label), rotation)
          : null;
        const opposite = port ? oppositePort(port) : oppositeDir(dir);
        const other = endpoints.get(segmentKey(neighbor.x, neighbor.y, opposite));
        if (other) union(key, other);
        endpoints.set(segmentKey(x, y, port ?? dir), key);
      }
    }

    for (const part of tile.cities) add("city", part);
    for (const part of tile.roads) add("road", part);
    for (const part of tile.fields) add("field", part);
  }

  /** @type {Map<string, Feature>} */
  const features = new Map();
  /** @type {Map<string, string>} */
  const bySegment = new Map();
  for (const [key, node] of nodes) {
    const root = find(key);
    bySegment.set(key, root);
    let feature = features.get(root);
    if (!feature) {
      feature = { type: node.type, segments: [], openEdges: 0, cities: new Set() };
      features.set(root, feature);
    }
    feature.segments.push(node.segment);
    feature.openEdges += node.openEdges;
    for (const city of node.cities) feature.cities.add(find(city));
  }
  return { features, bySegment };
}

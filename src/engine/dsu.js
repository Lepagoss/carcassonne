// @ts-check

import { normalizeFerryPair } from "./ferry-rules.js";
import { tileDefinitions } from "./tile-registry.js";
import {
  coordKey, getNeighbor, rotateDir, rotatePort, oppositeDir, oppositePort,
} from "./geometry.js";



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
export function buildFeatures(board, definitions = tileDefinitions()) {
  const parent = new Map();
  const sizes = new Map();
  const nodes = new Map();
  const endpoints = new Map();
  // #9 has city segments contacting different portions of the same edge.
  // Four logical lanes cover both centred and intentionally offset seams.
  // Ordinary tiles use all four lanes only in a manifest containing split cities.
  let splitCityTopology=false;
  for(const tile of definitions.values())if(tile.cities.some(c=>Array.isArray(c.cityPorts))){splitCityTopology=true;break;}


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
      if(type === "city" && splitCityTopology){
        const ports=part.cityPorts??(part.edges??[]).flatMap(d=>[0,1,2,3].map(lane=>d+lane));
        const open=new Set();
        for(const label of ports){
          const dir=rotateDir(label[0],rotation),lane=Number(label[1]);
          if(!Number.isInteger(lane)||lane<0||lane>3)throw new RangeError("Invalid city seam port");
          const neighbor=getNeighbor(x,y,dir);
          if(!board[coordKey(neighbor.x,neighbor.y)]){open.add(dir);continue;}
          const port="city-"+dir+lane,opposite="city-"+oppositeDir(dir)+(3-lane);
          const other=endpoints.get(segmentKey(neighbor.x,neighbor.y,opposite));
          if(other)union(key,other);
          endpoints.set(segmentKey(x,y,port),key);
        }
        node.openEdges+=open.size;
        return;
      }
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

  // Ferries join road stubs without changing persistent segment IDs.
  // Rebuild on every graph query, so repositioning can also split roads.
  for(const cell of Object.values(board))if(cell.ferryPair!==undefined){
    const pair=normalizeFerryPair(definitions.get(cell.tileId),cell.ferryPair);
    union(segmentKey(cell.x,cell.y,pair[0]),segmentKey(cell.x,cell.y,pair[1]));
  }

  // Large physical setup pieces can cross an internal seam in more than one
  // feature. Explicit links are permitted only within one declared setup group;
  // ordinary placements still use the standard edge/port contract.
  for(const cell of Object.values(board))for(const link of cell.setupLinks??[]){
    const other=board[coordKey(link.x,link.y)],a=segmentKey(cell.x,cell.y,link.fromSegmentId),b=segmentKey(link.x,link.y,link.segmentId);
    const def=definitions.get(cell.tileId),otherDef=other&&definitions.get(other.tileId);
    if(!cell.setup||!other?.setup||!cell.setupGroupId||cell.setupGroupId!==other.setupGroupId||!def?.setupGroup||def.setupGroup!==otherDef?.setupGroup||!nodes.has(a)||!nodes.has(b)||nodes.get(a).type!==nodes.get(b).type)throw new RangeError("Invalid setup segment link");
    union(a,b);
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

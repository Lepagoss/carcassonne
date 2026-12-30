import assert from "node:assert/strict";
import {CLASSIC_CIVIC,MODERN_CIVIC,CIVIC_PERSONAL_COUNTS} from "../data/tiles-civic.js";
import {buildFeatures,segmentKey} from "../src/engine/dsu.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {inspectFeatures} from "../src/engine/scoring.js";
import {civicStrength} from "../src/engine/civic-rules.js";
assert.equal(CLASSIC_CIVIC.length,12);
assert.equal(MODERN_CIVIC.length,12);
assert.equal(MODERN_CIVIC.filter(t=>t.deckGroup==="river").length,1);
assert.ok(CLASSIC_CIVIC.every(t=>t.deckGroup==="land"));
assert.deepEqual(Object.values(CIVIC_PERSONAL_COUNTS).map(x=>x.physicalCount),[6,6]);
for(const t of [...CLASSIC_CIVIC,...MODERN_CIVIC]){
 const cs=[],rs=[],fs=[];
 for(const [d,kind] of Object.entries(t.edges)){assert.ok(["C","R","F","W"].includes(kind));if(kind==="C")cs.push(d);else{if(kind==="R")rs.push(d);fs.push(d+"0",d+"1");}}
 assert.deepEqual(t.cities.flatMap(x=>x.edges).sort(),cs.sort(),t.id);
 assert.deepEqual(t.roads.flatMap(x=>x.edges).sort(),rs.sort(),t.id);
 assert.deepEqual(t.fields.flatMap(x=>x.ports).sort(),fs.sort(),t.id);
 const map=new Map([[t.id,t]]);
 for(const f of t.fields)for(const id of f.touchesCities)assert.ok(t.cities.some(c=>c.id===id),t.id);
 for(const r of t.roads){assert.ok(Array.isArray(r.ends),t.id);for(const e of r.ends)assert.ok((e.type==="road"?t.roads:t.cities).some(p=>p.id===e.segmentId),t.id);}
 for(let rotation=0;rotation<4;rotation++){let index=buildFeatures({"0,0":{x:0,y:0,tileId:t.id,rotation,meeple:null}},map);for(const x of [...t.roads,...t.cities,...t.fields])assert.ok(index.features.has(index.bySegment.get(segmentKey(0,0,x.id))),t.id);}
}
for(const t of [CLASSIC_CIVIC[1],MODERN_CIVIC[1]]){assert.equal(t.cities.length,2);assert.equal(t.fields.length,2);assert.ok(t.fields.every(f=>!f.ports.length&&f.touchesCities.length===2));}
assert.deepEqual(CLASSIC_CIVIC.find(t=>t.id==="CABL").fields.map(f=>f.ports),[["N0"],["N1"],["S0","S1"]]);
assert.equal(CLASSIC_CIVIC.find(t=>t.id==="CABM").roads.length,1);
assert.deepEqual(MODERN_CIVIC.find(t=>t.id==="MMML").fields.map(f=>f.ports),[["N0","N1"],["S0"],["S1"]]);
// Inject a fixture only into this test process; public profile factory does not admit civic yet.
for(const [edition,t] of [["classic-2.1",CLASSIC_CIVIC[2]],["modern-2025",MODERN_CIVIC[2]]]){
 const state={version:2,ruleset:{edition,expansions:[]},players:[{id:"p1"}],board:{"0,0":{x:0,y:0,tileId:t.id,rotation:0,meeple:null}}};
 const defs=tileDefinitions(state);defs.set(t.id,t);
 try{const city=[...inspectFeatures(state)].find(f=>f.type==="city");assert.equal(city.shields,2);assert.equal(city.points,3);assert.equal(civicStrength(state,city,{piece:"mayor"}),edition==="classic-2.1"?2:0);}
 finally{defs.delete(t.id);}
}
console.log("Civic inventories: 12 classic and 11+1 modern land cards, six personal copies per edition, explicit road ends, both shield counts, topology and rotations passed.");
// Wildcard geometry is accepted beside a previously placed hall; it does not
// connect fields or add a monastery point, but it does complete the 3x3.
import {getValidPlacements,validatePlacement} from "../src/engine/placements.js";
import {createLandDeck} from "../src/engine/deck.js";
import {personalTileOptions} from "../src/engine/civic-rules.js";
const modern={version:2,phase:"playing",ruleset:{edition:"modern-2025",expansions:["messengers-mayors"]},players:[{id:"p1",townHallLeft:1}],currentPlayerIndex:0,currentTileId:"E",board:{"0,0":{x:0,y:0,tileId:"CIV-TOWN-HALL",rotation:0,meeple:null}}};
assert.equal(tileDefinitions(modern).has("MMML"),false);
assert.ok(tileDefinitions({...modern,ruleset:{...modern.ruleset,expansions:["messengers-mayors","river"]}}).has("MMML"));
assert.equal(createLandDeck([...tileDefinitions(modern).values()],{seed:1}).includes("CIV-TOWN-HALL"),false);
assert.equal(getValidPlacements(modern,"CIV-TOWN-HALL").length,0);
assert.equal(getValidPlacements(modern).length,16);
validatePlacement(modern,{x:1,y:0,rotation:0});
assert.equal(personalTileOptions(modern).length,4);
const monastery={...modern,board:{}};
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)monastery.board[x+","+y]={x,y,tileId:x===0&&y===0?"B":x===1&&y===0?"CIV-TOWN-HALL":"B",rotation:0,meeple:null};
let center=[...inspectFeatures(monastery)].find(m=>m.type==="monastery"&&m.segments[0].x===0&&m.segments[0].y===0);
assert.equal(center.complete,true);assert.equal(center.points,8);
const roadHall={...modern,board:{"0,0":{x:0,y:0,tileId:"A",rotation:0,meeple:null},"0,1":{x:0,y:1,tileId:"CIV-TOWN-HALL",rotation:0,meeple:null}}};let road=[...inspectFeatures(roadHall)].find(m=>m.type==="road");
assert.equal(road.complete,true);assert.equal(road.points,1);
const classic={...modern,ruleset:{edition:"classic-2.1",expansions:["abbey-mayor"]},players:[{id:"p1",abbeyLeft:1}],board:{"0,0":{x:0,y:0,tileId:"B",rotation:0,meeple:null}}};
assert.equal(personalTileOptions(classic).length,0);assert.ok(tileDefinitions(classic).has("CIV-ABBEY"));
console.log("Personal wildcard registry, no generic draw, hall adjacency and eight-point complete monastery fixtures passed.");
import {BASE_TILES} from "../data/tiles-base.js";
const modernDefs=tileDefinitions(modern);
for(const t of BASE_TILES)for(const r of t.roads){assert.ok(Array.isArray(modernDefs.get(t.id).roads.find(x=>x.id===r.id).ends),t.id);assert.equal(r.ends,undefined);}
assert.deepEqual(modernDefs.get("L").roads[0].ends.map(e=>e.segmentId),["r2","r3"]);
assert.deepEqual(modernDefs.get("T").roads[0].ends,[{type:"city",segmentId:"c1"}]);
assert.deepEqual(modernDefs.get("J").roads[0].ends,[]);
console.log("Base messenger road endpoint table covers all road cards without changing legacy definitions.");
const fullModern={version:2,ruleset:{edition:"modern-2025",expansions:["river","abbot","inns-cathedrals","traders-builders","dragon-fairy","towers-thieves","messengers-mayors"]}};
const allModern=tileDefinitions(fullModern);
for(const t of allModern.values())for(const r of t.roads){
 assert.ok(Array.isArray(r.ends),t.id);
 for(const e of r.ends)assert.ok((e.type==="road"?t.roads:t.cities).some(p=>p.id===e.segmentId),t.id);
}
assert.deepEqual(allModern.get("MIV").roads[2].ends,[{type:"city",segmentId:"c1"}]);
assert.deepEqual(allModern.get("MII").roads.find(r=>r.id==="r3").ends.map(e=>e.segmentId),["r1","r2","r4","c1"]);
assert.deepEqual(allModern.get("MTC").roads[1].ends,[]);
assert.deepEqual(allModern.get("MTB").roads.map(r=>r.ends),[[],[]]);
assert.deepEqual(allModern.get("MTWH").roads[0].ends.map(e=>e.segmentId),["r2","r3"]);
console.log("All prior modern expansion road IDs carry explicit messenger metadata; bridge, city and junction distinctions checked.");

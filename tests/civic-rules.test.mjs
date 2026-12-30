import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/index.js";
import {initCivicState,personalTileOptions,placePersonalTile,ABBEY_TILE,TOWN_HALL_TILE,countsForMonastery,civicMajority,civicPlacementOptions,placeCivicFollower,barnOptions,placeBarn,scoreBarnConnections,barnFinalBonus,wagonDestinations,messengerDestinations,modernEnclosureDecisions,activateModernCivic,beginCivicTransfer,finishCivicTransfer} from "../src/engine/civic-rules.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {followersAt,addFollower,removeFollower} from "../src/engine/pieces.js";
const c=(x,y,tileId="B",rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const m=(playerId,type,segmentId,piece,uid)=>({playerId,type,segmentId,...(piece?{piece}:{}),...(uid?{uid}:{})});
function fixture(edition,n=2){return initCivicState(createOfficialBaseGame({edition,expansions:["inns-cathedrals","abbot"],seed:1,players:Array.from({length:n},(_,i)=>({name:"P"+i}))}));}
let a=fixture("classic-2.1");
a.board={"-1,0":c(-1,0),"1,0":c(1,0),"0,-1":c(0,-1),"0,1":c(0,1)};
assert.deepEqual(personalTileOptions(a),[{x:0,y:0}]);assert.throws(()=>placePersonalTile(a,{x:2,y:0}),{code:"INVALID_PERSONAL_TILE"});
a=placePersonalTile(a,{x:0,y:0});assert.equal(a.board["0,0"].tileId,ABBEY_TILE.id);assert.equal(a.players[0].abbeyLeft,0);
assert.ok(countsForMonastery(ABBEY_TILE));assert.ok(!countsForMonastery(TOWN_HALL_TILE));
assert.deepEqual(civicMajority(a,{type:"city",shields:0},[m("p1","city","c1","mayor")]),[]);
assert.deepEqual(civicMajority(a,{type:"city",shields:3},[m("p1","city","c1","mayor"),m("p2","city","c1","big")]),["p1"]);
// Four exact field corners, one closed city connected to the barn field.
// Large farmer wins the immediate barn scoring, later merged field earns 1.
let b=fixture("classic-2.1");
b.board={"0,0":c(0,0,"B",0,m("p1","field","f1")),"1,0":c(1,0,"B",0,m("p2","field","f1","big")),"0,1":c(0,1),"1,1":c(1,1),"2,0":c(2,0,"E",1),"3,0":c(3,0,"E",3)};
b.players[0].meeplesLeft=6;b.players[1].bigLeft=0;
assert.ok(barnOptions(b,{x:1,y:1}).some(p=>p.x===1&&p.y===1));
b=placeBarn(b,{x:1,y:1},{x:1,y:1});assert.equal(b.players[1].score,3);assert.equal(b.players[0].score,0);assert.equal(b.players[1].bigLeft,1);assert.equal(b.players[0].meeplesLeft,7);
assert.equal(b.players[0].barnLeft,0);assert.equal(barnFinalBonus(b,"p1"),4);
b.currentPlayerIndex=1;assert.equal(barnOptions(b,{x:1,y:1}).length,0);
addFollower(b.board["0,1"],m("p1","field","f1"));b.players[0].meeplesLeft--;
b=scoreBarnConnections(b);assert.equal(b.players[0].score,1);assert.equal(b.players[0].meeplesLeft,7);
// Classic wagon may move to incomplete unoccupied adjacent cities/roads/monastery,
// not fields. City occupied by standard blocks classical mayor placement.
let w=fixture("classic-2.1");
w.board={"0,0":c(0,0),"1,0":c(1,0,"E"),"0,1":c(0,1,"B"),"1,1":c(1,1,"E",0,m("p2","city","c1"))};
const wopts=wagonDestinations(w,{x:0,y:0});
assert.ok(wopts.some(o=>o.x===1&&o.y===0&&o.type==="city"));
assert.ok(!wopts.some(o=>o.type==="field"));
assert.ok(!civicPlacementOptions(w,{x:1,y:1}).some(o=>o.piece==="mayor"));
// Modern mayor: can join occupied city, choose opposing standard, convert to
// own normal even if a normal piece already shares its exact destination.
let d=fixture("modern-2025");
d.board={"0,0":c(0,0,"E",0),"0,-1":c(0,-1,"E",2,m("p2","city","c1")),"1,0":c(1,0),"-1,0":c(-1,0),"0,1":c(0,1)};
addFollower(d.board["0,-1"],m("p1","city","c1",undefined,"existing"),{allowOccupied:true});
d.players[1].meeplesLeft=6;d.players[0].meeplesLeft=6;
let option=civicPlacementOptions(d,{x:0,y:0}).find(o=>o.piece==="mayor");assert.ok(option);
d=placeCivicFollower(d,{x:0,y:0},option);
let decisions=modernEnclosureDecisions(d);assert.equal(decisions.length,1);assert.equal(decisions[0].actorId,"p1");
assert.equal(decisions[0].options.length,1);assert.equal(decisions[0].options[0].playerId,"p2");
d=activateModernCivic(d,"p1",decisions[0].options[0]);assert.equal(d.players[0].mayorLeft,1);assert.equal(d.players[0].meeplesLeft,5);assert.equal(d.players[1].meeplesLeft,7);
assert.equal(followersAt(d.board["0,-1"]).length,2);assert.notEqual(followersAt(d.board["0,-1"])[0].uid,followersAt(d.board["0,-1"])[1].uid);
assert.deepEqual(civicMajority(d,{type:"city"},[m("p1","city","c1","mayor")]),["p1"]);
assert.deepEqual(civicMajority(d,{type:"field"},[m("p1","field","f1","scarecrow")]),[]);
assert.deepEqual(civicMajority(d,{type:"field"},[{...m("p1","field","f1","scarecrow"),lying:true}]),["p1"]);
// Hall triggers crisis return, not activation.
let h=fixture("modern-2025");h.board={"0,0":c(0,0,"E",0,m("p2","city","c1","mayor","m2"))};h.players[1].mayorLeft=0;
h=placePersonalTile(h,{x:1,y:0});assert.equal(h.board["1,0"].tileId,TOWN_HALL_TILE.id);assert.equal(h.players[1].mayorLeft,1);
assert.equal(h.players[0].townHallLeft,0);assert.equal(followersAt(h.board["0,0"]).length,0);
// Enclosed scarecrow replaces onto an occupied field or lies down with strength 1.
let q=fixture("modern-2025");
q.board={"0,0":c(0,0,"B",0,m("p2","field","f1")),"0,-1":c(0,-1),"1,0":c(1,0),"0,1":c(0,1),"-1,0":c(-1,0)};q.players[1].meeplesLeft=6;
option=civicPlacementOptions(q,{x:0,y:0}).find(o=>o.piece==="scarecrow");q=placeCivicFollower(q,{x:0,y:0},option);
let lying=activateModernCivic(q,"p1","lie");assert.ok(followersAt(lying.board["0,0"]).find(m=>m.piece==="scarecrow").lying);
assert.equal(lying.players[0].scarecrowLeft,0);assert.equal(modernEnclosureDecisions(lying).length,0);
let replaced=activateModernCivic(q,"p1","replace");assert.equal(replaced.players[0].scarecrowLeft,1);assert.equal(replaced.players[0].meeplesLeft,6);assert.equal(followersAt(replaced.board["0,0"]).length,2);
// Messenger endpoint metadata must be explicit, not guessed from edges.
let x=fixture("modern-2025");x.board={"0,0":c(0,0,"JUNC",0,m("p2","road","r2")),"0,-1":c(0,-1,"A")};
const defs=new Map(tileDefinitions(x));defs.set("JUNC",{id:"JUNC",edges:{N:"R",E:"R",S:"C",W:"F"},roads:[{id:"r1",edges:["N"],ends:[{type:"road",segmentId:"r2"},{type:"city",segmentId:"c1"}]},{id:"r2",edges:["E"],ends:[]}],cities:[{id:"c1",edges:["S"],shield:false}],fields:[{id:"f1",ports:["N0","N1","E0","E1","W0","W1"],touchesCities:["c1"]}]});
defs.set("A",{...defs.get("A"),roads:[{id:"r1",edges:["S"],ends:[]}]});
const road=[{x:0,y:0,segmentId:"r1"},{x:0,y:-1,segmentId:"r1"}],ms=messengerDestinations(x,road,defs);
assert.ok(ms.some(o=>o.segmentId==="r2"&&o.type==="road"));assert.ok(ms.some(o=>o.type==="city"));
const incomplete=new Map(defs);incomplete.set("A",tileDefinitions(x).get("A"));assert.throws(()=>messengerDestinations(x,road,incomplete),{code:"CIVIC_ENDPOINT_METADATA_REQUIRED"});
x.players[0].messengerLeft=0;x=beginCivicTransfer(x,m("p1","road","r1","messenger","msg"),ms);
assert.throws(()=>finishCivicTransfer(x,"p2",null),{code:"INVALID_CIVIC_TRANSFER"});
x=finishCivicTransfer(x,"p1",ms.find(o=>o.type==="road"));assert.equal(followersAt(x.board["0,0"]).length,2);assert.equal(x.players[0].messengerLeft,0);
const existing=followersAt(x.board["0,0"])[0];removeFollower(x.board["0,0"],existing);assert.equal(followersAt(x.board["0,0"])[0].uid,"msg");
console.log("Civic primitives: personal tile holes/crisis, mayor strengths and conversion, barn scoring, wagon transfers, scarecrow choices and explicit messenger endpoints passed.");
// The modern fairy protects one exact figure after mayor conversion leaves
// two allied ordinary pieces on the same segment, not both.
import {initDragonState,assignFairy,removeDragonFollower} from "../src/engine/dragon-rules.js";
let z=initDragonState(d),cell=z.board["0,-1"],[first,second]=followersAt(cell);
assert.throws(()=>assignFairy(z,"p1",{x:0,y:-1,segmentId:"c1"},{eligible:true}),{code:"FAIRY_INVALID_ASSIGNMENT"});
z=assignFairy(z,"p1",{x:0,y:-1,segmentId:"c1",uid:first.uid},{eligible:true});
removeDragonFollower(z,z.board["0,-1"],followersAt(z.board["0,-1"]).find(m=>m.uid===second.uid));
assert.equal(z.fantasy.fairy.uid,first.uid);
assert.equal(z.players[0].meeplesLeft,6);
assert.equal(followersAt(z.board["0,-1"])[0].uid,first.uid);
let z2=initDragonState(fixture("modern-2025"));z2.board={"0,0":c(0,0,"B",0,m("p1","field","f1","scarecrow","sc1"))};z2.players[0].scarecrowLeft=0;
removeDragonFollower(z2,z2.board["0,0"]);assert.equal(z2.players[0].scarecrowLeft,1);assert.equal(z2.players[0].meeplesLeft,7);
console.log("Distinct fairy identity and civic special-supply return passed.");
import {inspectFeatures,scoreCompleted,getScores} from "../src/engine/scoring.js";
let cm=fixture("classic-2.1");
cm.board={"0,0":c(0,0,"E",0,m("p1","city","c1","mayor","cm")),"0,-1":c(0,-1,"E",2)};cm.players[0].mayorLeft=0;
assert.deepEqual([...inspectFeatures(cm,true)].find(f=>f.type==="city").playerIds,[]);
scoreCompleted(cm);assert.equal(cm.players[0].score,0);assert.equal(cm.players[0].mayorLeft,1);
let mm=fixture("modern-2025");mm.board={"0,0":c(0,0,"E",0,m("p1","city","c1","mayor","mm")),"0,-1":c(0,-1,"E",2)};mm.players[0].mayorLeft=0;
scoreCompleted(mm);assert.equal(mm.players[0].score,4);assert.equal(mm.players[0].mayorLeft,1);
assert.equal(getScores(b).byPlayer.p1.pending.fields,4);
console.log("Shared scoring applies civic majorities and final barn bonus to civic fixture states.");
import {initTowerState,registerTowerFoundation,classicCaptureOptions,applyClassicTowerFloor,ransomPrisoner} from "../src/engine/tower-rules.js";
let tc=initTowerState(fixture("classic-2.1"));tc.board={"0,0":c(0,0),"1,0":c(1,0,"E",0,m("p2","city","c1","mayor","mp"))};tc.players[1].mayorLeft=0;
tc=registerTowerFoundation(tc,{x:0,y:0});
const cap=classicCaptureOptions(tc,{x:0,y:0})[0];assert.equal(cap.uid,"mp");
tc=applyClassicTowerFloor(tc,{x:0,y:0},cap);assert.equal(tc.players[1].mayorLeft,0);assert.equal(tc.tower.prisoners[0].piece,"mayor");
tc.currentPlayerIndex=1;tc.players[1].score=3;tc=ransomPrisoner(tc,tc.tower.prisoners[0].id);assert.equal(tc.players[1].mayorLeft,1);assert.equal(tc.players[1].meeplesLeft,7);
console.log("Classical Tower captured mayor and ransom returned the correct special supply.");
let wd=initDragonState(w);wd.fantasy.dragon={x:1,y:0};
assert.ok(!wagonDestinations(wd,{x:0,y:0}).some(o=>o.x===1&&o.y===0));
console.log("Wagon cannot relocate onto the occupied dragon tile.");

import assert from "node:assert/strict";
import {getOfficialCivicOptions,getValidPlacements} from "../src/engine/index.js";
import {createOfficialSession,submitOfficialMove} from "../src/engine/official-session.js";
import {followersAt,addFollower} from "../src/engine/pieces.js";
import {initDragonState,removeDragonFollower} from "../src/engine/dragon-rules.js";
import {cleanupSpecials} from "../src/engine/traders.js";
const c=(x,y,tileId="B",rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const m=(playerId,type,segmentId,piece,uid)=>({playerId,type,segmentId,...(piece?{piece}:{}),uid});
const fixture=extra=>{
 const s=createOfficialSession({edition:"modern-2025",expansions:["messengers-mayors",...extra],experimentalModernCivic:true,seed:1});
 s.state.civic.pending=null;s.state.currentTileId="B";return s;
};
const submit=(s,id,action)=>submitOfficialMove(s,id,action);
let s=fixture([]);
s.state.currentPlayerIndex=1;
s.state.board={"0,0":c(0,0,"E",0,m("p1","city","c1","mayor","mayor")),"0,-1":c(0,-1,"M",2,m("p2","city","c1",undefined,"knight")),"1,0":c(1,0),"-1,0":c(-1,0)};
s.state.players[0].mayorLeft=0;s.state.players[1].meeplesLeft=6;
assert.throws(()=>submit(s,"p2",{x:0,y:1,rotation:0,meeple:{type:"monastery",segmentId:"monastery"}}),{code:"CIVIC_PLACE_TILE_FIRST"});
let stage=submit(s,"p2",{x:0,y:1,rotation:0});assert.equal(stage.state.civic.pending.kind,"enclosure");assert.equal(stage.state.civic.pending.actorId,"p1");
assert.throws(()=>submit(stage,"p2",{civicFollower:{}}),/Not your turn/);
let decision=stage.state.civic.pending.decisions[0];
stage=submit(stage,"p1",{civicEnclosure:{source:decision.source,choice:decision.options[0]}});
assert.equal(stage.state.players[0].mayorLeft,1);assert.equal(stage.state.players[1].meeplesLeft,7);
assert.equal(followersAt(stage.state.board["0,-1"])[0].playerId,"p1");
assert.equal(stage.state.civic.pending.kind,"follower");assert.equal(stage.state.civic.pending.actorId,"p2");
assert.ok(getOfficialCivicOptions(stage.state).meeples.some(o=>o.type==="monastery"));
stage=submit(stage,"p2",{civicFollower:{meeple:{type:"monastery",segmentId:"monastery"}}});
assert.ok(followersAt(stage.state.board["0,1"]).some(m=>m.playerId==="p2"));
// Crisis meeting takes precedence over ordinary mayor activation.
let hall=structuredClone(s);hall.state.currentTileId="CIV-TOWN-HALL";hall.state.civic.selectedPersonal=true;
hall=submit(hall,"p2",{x:0,y:1,rotation:0});assert.equal(hall.state.civic.pending.kind,"follower");assert.equal(hall.state.players[0].mayorLeft,1);
assert.equal(followersAt(hall.state.board["0,0"]).length,0);assert.equal(followersAt(hall.state.board["0,-1"])[0].playerId,"p2");
assert.equal(getOfficialCivicOptions(hall.state).meeples.length,0);
hall=submit(hall,"p2",{civicFollower:{}});assert.equal(hall.state.players[1].townHallLeft,0);
// New scarecrow in an already surrounded tile must activate before scoring.
let q=fixture(["traders-builders"]);
q.state.board={"0,-1":c(0,-1),"1,0":c(1,0),"0,1":c(0,1),"-1,0":c(-1,0)};
q=submit(q,"p1",{x:0,y:0,rotation:0});
const sc=getOfficialCivicOptions(q.state).meeples.find(m=>m.piece==="scarecrow");assert.ok(sc);
assert.equal(getOfficialCivicOptions(q.state,{meeple:sc}).specials.length,0);
q=submit(q,"p1",{civicFollower:{meeple:sc}});assert.equal(q.state.civic.pending.kind,"enclosure");
decision=q.state.civic.pending.decisions[0];q=submit(q,"p1",{civicEnclosure:{source:decision.source,choice:"lie"}});
assert.ok(followersAt(q.state.board["0,0"])[0].lying);
// Road-to-road transfer at a junction, not via a common city.
let x=fixture([]);x.state.currentPlayerIndex=1;x.state.currentTileId="A";
x.state.board={"0,0":c(0,0,"W",0,m("p1","road","r1","messenger","msg"))};x.state.players[0].messengerLeft=0;
x=submit(x,"p2",{x:1,y:0,rotation:1});x=submit(x,"p2",{civicFollower:{}});assert.equal(x.state.civic.pending.kind,"transfer");
assert.deepEqual(x.state.civic.pending.options.map(o=>o.segmentId).sort(),["r2","r3"]);
x=submit(x,"p1",{civicTransfer:x.state.civic.pending.options[0]});assert.equal(x.state.players[0].messengerLeft,0);assert.equal(followersAt(x.state.board["0,0"])[0].uid,"msg");
let y=fixture(["inns-cathedrals"]);y.state.currentPlayerIndex=1;y.state.currentTileId="A";y.state.board={"0,0":c(0,0,"MIV",0,m("p1","road","r1","messenger","msg2"))};y.state.players[0].messengerLeft=0;
y=submit(y,"p2",{x:1,y:0,rotation:1});y=submit(y,"p2",{civicFollower:{}});assert.equal(y.state.civic.pending.kind,"transfer");
assert.deepEqual(y.state.civic.pending.options.map(o=>[o.type,o.segmentId]),[["city","c1"]]);
y=submit(y,"p1",{civicTransfer:y.state.civic.pending.options[0]});assert.equal(followersAt(y.state.board["0,0"])[0].type,"city");
// Hall closure awards the actual closer's goods.
let g=fixture(["traders-builders"]);g.state.currentTileId="CIV-TOWN-HALL";g.state.civic.selectedPersonal=true;
g.state.board={"0,0":c(0,0,"MTD"),"0,-1":c(0,-1,"E",2)};
g=submit(g,"p1",{x:1,y:0,rotation:0});g=submit(g,"p1",{civicFollower:{}});assert.equal(g.state.players[0].goods.grain,1);
// An attachment follows the original UID, not another same-slot farmer.
let z=initDragonState(fixture(["traders-builders"]).state);z.board={"0,0":c(0,0,"B",0,m("p1","field","f1",undefined,"original"))};
addFollower(z.board["0,0"],m("p1","field","f1",undefined,"converted"),{allowOccupied:true});
z.board["0,0"].special={type:"pig",playerId:"p1",segmentId:"f1",followerUid:"original"};z.players[0].pigLeft=0;z.players[0].meeplesLeft=5;
removeDragonFollower(z,z.board["0,0"],followersAt(z.board["0,0"])[0]);cleanupSpecials(z);assert.equal(z.players[0].pigLeft,1);assert.equal(followersAt(z.board["0,0"])[0].uid,"converted");
console.log("Modern civic phase order, crisis, immediate scarecrow, road-to-road/city transfer, Hall goods and linked attachment identity passed.");
// The Dragon & Fairy rulebook p3 prohibits moving a meeple onto any hoard,
// including a Messenger transferring along a completed road.
import {messengerDestinations} from "../src/engine/civic-rules.js";
let blocked=initDragonState(fixture(["inns-cathedrals"]).state);
blocked.board={"0,0":c(0,0,"MIV"),"1,0":c(1,0,"A",1),"0,-1":c(0,-1,"M",2)};
const finishedRoad=[{x:0,y:0,segmentId:"r1"},{x:1,y:0,segmentId:"r1"}];
assert.equal(messengerDestinations(blocked,finishedRoad).length,2);
blocked.fantasy.hoards=[{x:0,y:0}];blocked.fantasy.dragon={x:0,y:-1};
assert.equal(messengerDestinations(blocked,finishedRoad).length,0);
blocked.fantasy.dragon=null;assert.deepEqual(messengerDestinations(blocked,finishedRoad).map(p=>[p.x,p.y]),[[0,-1]]);
console.log("Messenger destination excludes both hoards and the occupied dragon tile.");

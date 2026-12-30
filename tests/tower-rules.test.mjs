import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/index.js";
import {initTowerState,registerTowerFoundation,classicFloorOptions,classicCaptureOptions,applyClassicTowerFloor,choosePrisonerExchange,ransomPrisoner,towerWatchOptions,placeTowerWatch,beginModernThief,chooseModernTowerGrowth,watchmenFinalBonus,withinTowerRange} from "../src/engine/tower-rules.js";
import {followersAt,addFollower} from "../src/engine/pieces.js";
import {initDragonState,placeVolcanoOrHoard,beginClassicMovement,beginModernMovement,applyDragonDecision} from "../src/engine/dragon-rules.js";
const c=(x,y,m=null)=>({x,y,tileId:"B",rotation:0,meeple:m});
const m=(playerId,type="field",segmentId="f1",piece)=>({playerId,type,segmentId,...(piece?{piece}:{})});
function fixture(edition,n=2){
 return initTowerState(initDragonState(createOfficialBaseGame({edition,expansions:["abbot","inns-cathedrals"],players:Array.from({length:n},(_,i)=>({name:"P"+i})),seed:1})),{towerDeck:["test-tower"]});
}
for(const [n,floors] of [[2,10],[3,9],[4,7],[5,6],[6,5]]){
 const x=fixture("classic-2.1",n);assert.ok(x.players.every(p=>p.towerFloorsLeft===floors));assert.equal(x.tower.unusedFloors+n*floors,30);
}
// Capture across gaps, not diagonally. Big meeples and abbots are eligible.
let s=fixture("classic-2.1",3);
s.board={"0,0":c(0,0),"2,0":c(2,0,m("p2","field","f1","big")),"1,1":c(1,1,m("p3")),"0,-1":c(0,-1,m("p1","monastery","monastery","abbot"))};
s.players[1].bigLeft=0;s.players[0].abbotLeft=0;s.players[2].meeplesLeft=6;
s=registerTowerFoundation(s,{x:0,y:0});assert.equal(s.board["0,0"].towerHeight,0);
assert.deepEqual(classicCaptureOptions(s,{x:0,y:0}).map(o=>o.playerId),["p1"]);
const own=classicCaptureOptions(s,{x:0,y:0})[0];s=applyClassicTowerFloor(s,{x:0,y:0},own);assert.equal(s.players[0].abbotLeft,1);
assert.ok(withinTowerRange(s.board["0,0"],{x:2,y:0},2));assert.ok(!withinTowerRange(s.board["0,0"],{x:1,y:1},2));
const big=classicCaptureOptions(s,{x:0,y:0})[0];assert.equal(big.playerId,"p2");s=applyClassicTowerFloor(s,{x:0,y:0},big);
assert.equal(s.players[1].bigLeft,0);assert.equal(s.tower.prisoners[0].piece,"big");assert.equal(s.players[0].towerFloorsLeft,7);
s.currentPlayerIndex=1;s.players[1].score=2;assert.throws(()=>ransomPrisoner(s,1),{code:"INVALID_PRISONER_RANSOM"});
s.players[1].score=3;s=ransomPrisoner(s,1);assert.equal(s.players[1].bigLeft,1);assert.equal(s.players[1].score,0);assert.equal(s.players[0].score,3);
const again=structuredClone(s);again.players[1].score=3;again.tower.prisoners.push({id:9,ownerId:"p2",captorId:"p1",piece:"normal"});again.turnNumber++;again.bonusTurn=true;
assert.throws(()=>ransomPrisoner(again,9),{code:"INVALID_PRISONER_RANSOM"});
s.currentPlayerIndex=0;s=placeTowerWatch(s,{x:99,y:99},{x:0,y:0,piece:"big"});assert.equal(s.players[0].bigLeft,0);assert.equal(classicFloorOptions(s).length,0);
// Capturing a watcher reopens a tower, even if a fairy protected its tile from dragon.
s.board["2,0"].meeple=null;s=registerTowerFoundation(s,{x:2,y:0});
s.board["2,0"].towerHeight=1;s.currentPlayerIndex=2;s.fantasy.fairy={x:0,y:0,playerId:"p1",segmentId:"tower"};
let target=classicCaptureOptions(s,{x:2,y:0}).find(x=>x.type==="tower");s=applyClassicTowerFloor(s,{x:2,y:0},target);
assert.deepEqual(s.fantasy.fairy,{x:0,y:0});assert.equal(followersAt(s.board["0,0"]).length,0);assert.ok(classicFloorOptions(s).some(p=>p.x===0));
// Reciprocal prisoners; owner chooses which of multiple own prisoners to regain.
let ex=fixture("classic-2.1");
ex.board={"0,0":c(0,0),"1,0":c(1,0,m("p2"))};
ex.players[0].meeplesLeft=5;ex.players[1].meeplesLeft=6;
ex=registerTowerFoundation(ex,{x:0,y:0});
ex.tower.prisoners=[{id:1,captorId:"p2",ownerId:"p1",piece:"normal"},{id:2,captorId:"p2",ownerId:"p1",piece:"normal"}];ex.tower.nextPrisonerId=3;
ex=applyClassicTowerFloor(ex,{x:0,y:0},classicCaptureOptions(ex,{x:0,y:0})[0]);
assert.deepEqual(ex.tower.pending.options,[1,2]);assert.equal(ex.tower.pending.actorId,"p1");
assert.throws(()=>choosePrisonerExchange(ex,"p2",1),{code:"INVALID_PRISONER_EXCHANGE"});
ex=choosePrisonerExchange(ex,"p1",2);assert.equal(ex.tower.pending,null);assert.equal(ex.players[0].meeplesLeft,6);assert.equal(ex.players[1].meeplesLeft,7);assert.equal(ex.tower.prisoners.length,1);
// Modern: public shared floors; place watchman in range, replace for +2.
let d=fixture("modern-2025");
d.board={"0,0":c(0,0),"2,0":c(2,0),"0,3":c(0,3)};
d=registerTowerFoundation(d,{x:0,y:0});d=registerTowerFoundation(d,{x:2,y:0});d=registerTowerFoundation(d,{x:0,y:3});
assert.equal(d.tower.floorsLeft,17);assert.deepEqual(towerWatchOptions(d,{x:1,y:0}),[{x:0,y:0},{x:2,y:0}]);
assert.throws(()=>placeTowerWatch(d,{x:1,y:0},{x:0,y:0,piece:"big"}),{code:"INVALID_TOWER_WATCHMAN"});
d=placeTowerWatch(d,{x:1,y:0},{x:0,y:0});d.currentPlayerIndex=1;d=placeTowerWatch(d,{x:1,y:0},{x:0,y:0});
assert.equal(d.players[0].score,2);assert.equal(d.players[0].meeplesLeft,7);assert.equal(d.players[1].meeplesLeft,6);
d.tower.stolen={tileId:"old",value:4};assert.equal(watchmenFinalBonus(d,"p2"),9);
d.fantasy.fairy={x:0,y:0,playerId:"p2",segmentId:"tower"};
d=beginModernThief(d,"new",6);assert.equal(d.players[1].score,13);assert.equal(d.players[1].meeplesLeft,7);assert.equal(d.fantasy.fairy,null);
assert.deepEqual(d.discardedTiles,["old"]);assert.equal(d.board["0,0"].towerHeight,1);assert.equal(d.board["2,0"].towerHeight,2);
// Limited floor choices, exactly one per eligible tower, no repeated coordinates.
d.tower.floorsLeft=1;d=beginModernThief(d,"newer",3);assert.equal(d.tower.pending.count,1);
assert.throws(()=>chooseModernTowerGrowth(d,"p1",[{x:0,y:0}]),{code:"INVALID_TOWER_GROWTH"});
d=chooseModernTowerGrowth(d,"p2",[{x:2,y:0}]);assert.equal(d.tower.floorsLeft,0);assert.equal(d.tower.stolen.tileId,"newer");assert.equal(d.tower.replacement,"tower-stack");
d.towerDeck=[];d=beginModernThief(d,"latest",7);assert.deepEqual(d.discardedTiles,["old","newer"]);assert.equal(d.tower.stolen.tileId,"latest");assert.equal(d.tower.replacement,"land-stack");
assert.equal(d.board["2,0"].towerHeight,3);
// Dragon eats watchmen but leaves floor and foundation.
let z=fixture("classic-2.1");z.board={"0,0":c(0,0),"1,0":c(1,0)};z=registerTowerFoundation(z,{x:1,y:0});z=applyClassicTowerFloor(z,{x:1,y:0});z=placeTowerWatch(z,{x:0,y:0},{x:1,y:0});
z=placeVolcanoOrHoard(z,{x:0,y:0});z=beginClassicMovement(z);z=applyDragonDecision(z,"p1","E");
assert.equal(z.board["1,0"].towerHeight,1);assert.equal(followersAt(z.board["1,0"]).length,0);assert.equal(z.players[0].meeplesLeft,7);
console.log("Tower primitives: classic floor supplies, capture geometry, self/cross capture, ransom, prisoner choice; modern watchmen, growth, stolen stack and scoring; dragon interaction passed.");

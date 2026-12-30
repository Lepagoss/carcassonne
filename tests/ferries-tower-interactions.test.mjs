import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,getOfficialTowerOptions,applyOfficialFerryDecision,getOfficialFerryOptions} from "../src/engine/game.js";
import {followersAt} from "../src/engine/pieces.js";
const s=createOfficialBaseGame({edition:"classic-2.1",expansions:["ferries","tower"],experimentalFerries:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
s.board={"0,0":{tileId:"CFERH",x:0,y:0,rotation:0,meeple:{playerId:"b",type:"road",segmentId:"r3"},ferryPair:["r2","r3"]},"1,0":{tileId:"A",x:1,y:0,rotation:1,meeple:null,towerFoundation:true,towerHeight:1}};
s.ferries.supply=7;s.players[1].meeplesLeft--;s.currentTileId="U";
const p={tileId:"U",x:0,y:1,rotation:0,meeple:null};
const floor=getOfficialTowerOptions(s,p).floors.find(o=>o.x===1&&o.y===0);assert.ok(floor);
const capture=floor.captures.find(o=>o.x===0&&o.y===0&&o.segmentId==="r3");assert.ok(capture);
let n=applyMove(s,{...p,towerAction:{kind:"floor",x:1,y:0,capture}});
assert.ok(getOfficialFerryOptions(n));assert.equal(followersAt(n.board["0,0"]).length,0);assert.equal(n.tower.prisoners.length,1);
n=applyOfficialFerryDecision(n,"a",{moves:[{x:0,y:0,pair:["r3","r4"]}]});
assert.equal(n.tower.prisoners.length,1);assert.equal(n.tower.prisoners[0].ownerId,"b");assert.equal(n.players[1].meeplesLeft,6);assert.equal(n.players[1].score,0);
assert.equal(n.board["0,0"].ferryPair.join(","),"r3,r4");
console.log("Classical Tower captures exact ferry-road follower before relocation and keeps prisoner custody.");
{
 const s=createOfficialBaseGame({edition:"modern-2025",expansions:["ferries","towers-thieves","messages-mini"],experimentalFerries:true,experimentalTowerSupply:true,experimentalMessages:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
 s.board={"0,0":{tileId:"MFERH",x:0,y:0,rotation:0,meeple:null,ferryPair:["r1","r3"]},"0,2":{tileId:"A",x:0,y:2,rotation:2,meeple:{playerId:"b",type:"tower",segmentId:"tower"},towerFoundation:true,towerHeight:1}};
 s.ferries.supply=7;s.tower.floorsLeft=19;s.players[1].meeplesLeft--;s.currentTileId="U";
 const p={tileId:"U",x:0,y:1,rotation:0,meeple:null};
 const watch=getOfficialTowerOptions(s,p).watchmen.find(o=>o.x===0&&o.y===2);assert.ok(watch);
 let n=applyMove(s,{...p,towerAction:{kind:"watch",...watch}});
 assert.ok(getOfficialFerryOptions(n));assert.equal(n.players[1].score,2);assert.deepEqual(n.messages.awards,[{playerId:"b",points:2}]);assert.equal(n.messages.pending,null);
 n=applyOfficialFerryDecision(n,"a",{moves:[{x:0,y:0,pair:["r3","r4"]}]});
 assert.equal(n.messages.pending.actorId,"b");assert.equal(n.messages.pending.points,2);assert.equal(n.players[1].score,2);
 assert.equal(followersAt(n.board["0,2"])[0].playerId,"a");assert.equal(n.players[1].meeplesLeft,7);
}
console.log("Modern watchman replacement award survives ferry decision before message allocation.");

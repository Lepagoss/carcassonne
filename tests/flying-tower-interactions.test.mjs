import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/game.js";
import {classicCaptureOptions,applyClassicTowerFloor,towerWatchOptions} from "../src/engine/tower-rules.js";
import {followersAt} from "../src/engine/pieces.js";
import {flightLandingOptions} from "../src/engine/flying-rules.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
const s=createOfficialBaseGame({edition:"classic-2.1",expansions:["flying-machines","tower"],experimentalFlying:true,seed:1});
const [actor,other]=s.players;
s.board={"0,0":{x:0,y:0,tileId:"B",rotation:0,meeple:null,towerFoundation:true,towerHeight:1},
 "1,0":{x:1,y:0,tileId:"U",rotation:0,meeple:{type:"road",segmentId:"r1",playerId:other.id},extraMeeples:[{type:"road",segmentId:"r1",playerId:other.id,uid:"flight-1"}]},
 "2,0":{x:2,y:0,tileId:"CFLYG",rotation:0,meeple:null}};
other.meeplesLeft-=2;
const opts=classicCaptureOptions(s,{x:0,y:0});assert.equal(opts.length,2);
const captured=applyClassicTowerFloor(s,{x:0,y:0},opts.find(q=>q.uid==="flight-1"));
assert.equal(followersAt(captured.board["1,0"]).length,1);assert.equal(followersAt(captured.board["1,0"])[0].uid,undefined);
assert.equal(captured.tower.prisoners[0].ownerId,other.id);assert.equal(captured.tower.prisoners[0].piece,"normal");assert.equal(captured.players[1].meeplesLeft,5);
const reverse=applyClassicTowerFloor(s,{x:0,y:0},opts.find(q=>!q.uid));assert.equal(followersAt(reverse.board["1,0"])[0].uid,"flight-1");
assert.deepEqual(flightLandingOptions(s.board,{x:2,y:0},1,tileDefinitions(s)).spots.map(x=>x.type),["road"]);
assert.ok(towerWatchOptions(s,{x:2,y:0}).length);assert.deepEqual(flightLandingOptions(s.board,{x:2,y:0},2,tileDefinitions(s)).spots.map(x=>x.type),["monastery"]);
console.log("Flying + Tower: capture distinguishes both figures sharing a segment, normal prisoner custody; flight cannot claim the tower watch position.");

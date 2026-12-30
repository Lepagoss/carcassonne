import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyOfficialFerryDecision,getOfficialFerryOptions,getOfficialCountOptions,applyOfficialCountDecision} from "../src/engine/game.js";
function fixture(mode,start="standard"){
 const s=createOfficialBaseGame({edition:"classic-2.1",expansions:["ferries","count-king-robber"],classicSixMode:mode,classicStart:start,experimentalClassicCountCity:start==="count-city",experimentalFerries:true,seed:1,players:[{id:"a",name:"A"},{id:"b",name:"B"}]});
 s.board["10,0"]={x:10,y:0,tileId:"A",rotation:3,meeple:{type:"road",segmentId:"r1",playerId:"b"}};
 s.board["12,0"]={x:12,y:0,tileId:"A",rotation:1,meeple:null};
 s.players[1].meeplesLeft--;s.currentTileId="CFERD";
 return s;
}
{
 let s=fixture("king-robber");
 s=applyMove(s,{x:11,y:0,rotation:0,meeple:null});
 assert.ok(getOfficialFerryOptions(s));assert.equal(s.count.robber,null);
 s=applyOfficialFerryDecision(s,"a",{pair:["r1","r3"]});
 assert.equal(s.count.robber.size,3);assert.equal(s.count.robber.playerId,"a");assert.equal(s.players[1].score,3);
 assert.equal(s.ferries.countBeforeBoard,undefined);
}
{
 let s=fixture("count-city-only","count-city");
 s=applyMove(s,{x:11,y:0,rotation:0,meeple:null});
 assert.ok(getOfficialFerryOptions(s));assert.equal(getOfficialCountOptions(s),null);
 s=applyOfficialFerryDecision(s,"a",{pair:["r1","r3"]});
 assert.equal(s.players[1].score,3);
 const entry=getOfficialCountOptions(s);assert.equal(entry.kind,"entry");assert.equal(entry.actorId,"a");
 s=applyOfficialCountDecision(s,"a",{kind:"entry",choice:entry.options[0]});
 assert.equal(s.players[1].score,3);assert.equal(s.players[0].meeplesLeft,6);assert.equal(s.currentPlayerIndex,1);
}
console.log("Ferry closure determines actual Robber record and Count entry; no premature cap scoring.");

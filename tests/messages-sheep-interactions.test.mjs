import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/game.js";
import {herdFlock,FLOCK_INVENTORY} from "../src/engine/sheep-rules.js";
import {messageActionOptions,beginMessageScoring,allocateMessageScore,resolveMessageAction} from "../src/engine/message-mini.js";
const setup=edition=>createOfficialBaseGame({edition,expansions:["messages-mini",edition==="classic-2.1"?"hills-sheep":"sheep-shepherds"],experimentalMessages:true,experimentalSheep:true,seed:1});
function add(s,p,x,y,token){p.shepherdLeft=0;const id="shepherd-"+s.sheep.nextId++;s.sheep.bag.splice(s.sheep.bag.indexOf(token),1);s.sheep.shepherds.push({id,playerId:p.id,x,y,segmentId:"f1",tokens:[token],createdTurn:0});return id;}
for(const edition of ["classic-2.1","modern-2025"]){
 let s=setup(edition),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"B",rotation:0,meeple:null},"1,0":{x:1,y:0,tileId:"B",rotation:0,meeple:null}};
 const id=add(s,a,0,0,2);add(s,b,1,0,3);
 s=herdFlock(s,id,a.id);
 assert.deepEqual(s.messages.awards,[{playerId:a.id,points:5},{playerId:b.id,points:5}]);assert.equal(s.players[0].score,5);assert.equal(s.players[1].score,5);
 assert.equal(s.sheep.shepherds.length,0);assert.deepEqual(s.sheep.bag.sort(),[...FLOCK_INVENTORY].sort());
}
{
 let s=setup("modern-2025"),[a,b]=s.players;
 s.board={"0,0":{x:0,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:a.id}},"1,0":{x:1,y:0,tileId:"U",rotation:1,meeple:{type:"road",segmentId:"r1",playerId:b.id},extraMeeples:[{type:"road",segmentId:"r1",playerId:b.id,uid:"other"}]},"0,1":{x:0,y:1,tileId:"B",rotation:0,meeple:null}};
 const id=add(s,a,0,1,3);a.meeplesLeft--;b.meeplesLeft-=2;a.score=5;s.messages.deck=[8,1,2,3,4,5,6,7];
 const option=messageActionOptions(s,a.id,8).find(q=>q.target?.shepherdId===id);assert.equal(option.kind,"return-only");
 s=beginMessageScoring(s,[{playerId:a.id,points:5}]);s=allocateMessageScore(s,a.id,"main");s=resolveMessageAction(s,a.id,option);
 assert.equal(s.players[0].score,5);assert.equal(s.players[0].shepherdLeft,1);assert.equal(s.sheep.shepherds.length,0);assert.deepEqual(s.sheep.bag.sort(),[...FLOCK_INVENTORY].sort());
}
console.log("Messages + Sheep: shared herd awards are recorded for both owners, exact minority shepherd return restores tokens without score.");

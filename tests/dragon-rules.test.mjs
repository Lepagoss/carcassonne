import assert from "node:assert/strict";
import {addFollower} from "../src/engine/pieces.js";
import {scoreCompleted} from "../src/engine/scoring.js";
import {createOfficialBaseGame} from "../src/engine/index.js";
import {initDragonState,placeVolcanoOrHoard,beginClassicMovement,beginModernMovement,dragonDecision,applyDragonDecision,orientationOptions,returnHeldDragon,assignFairy,classicFairyStartBonus,fairyScoreBonus,fairyFinalBonus,princessTargets,removePrincessTarget,remotePortalOptions,drawClassicWithDeferral,reinsertDeferred,removeModernFive} from "../src/engine/dragon-rules.js";
const cell=(x,y,meeple=null,tileId="B",rotation=0,special=null)=>({x,y,tileId,rotation,meeple,...(special?{special}:{})});
const m=(playerId,type="field",segmentId="f1",piece)=>({playerId,type,segmentId,...(piece?{piece}:{})});
function fixture(edition,n=2){
 return initDragonState(createOfficialBaseGame({edition,expansions:["inns-cathedrals","traders-builders","abbot"],seed:1,players:Array.from({length:n},(_,i)=>({name:"P"+i}))}));
}
// Classic: 6 steps with round-robin actors, no revisits or fairy tile, early dead end.
let c=fixture("classic-2.1",3);
c.board=Object.fromEntries(Array.from({length:8},(_,x)=>[x+",0",cell(x,0,x===1?m("p2"):null)]));
c.players[1].meeplesLeft=6;c=placeVolcanoOrHoard(c,{x:0,y:0});
c=beginClassicMovement(c);
assert.deepEqual(dragonDecision(c).options,["E"]);
assert.throws(()=>applyDragonDecision(c,"p2","E"),{code:"DRAGON_INVALID_DECISION"});
for(let i=0;i<6;i++){
 const before=structuredClone(c);
 assert.equal(dragonDecision(c).actorId,"p"+(i%3+1));
 c=applyDragonDecision(c,"p"+(i%3+1),"E");
 assert.equal(before.fantasy.dragon.x,i);assert.equal(c.fantasy.dragon.x,i+1);
}
assert.equal(dragonDecision(c),null);assert.equal(c.players[1].meeplesLeft,7);
let dead=fixture("classic-2.1");dead.board={"0,0":cell(0,0),"1,0":cell(1,0,m("p1"))};
dead=assignFairy(dead,"p1",{x:1,y:0},{eligible:true});dead=placeVolcanoOrHoard(dead,{x:0,y:0});dead=beginClassicMovement(dead);
assert.equal(dragonDecision(dead),null);assert.ok(dead.board["1,0"].meeple);
dead=classicFairyStartBonus(dead);assert.equal(dead.players[0].score,1);
dead=classicFairyStartBonus(dead);assert.equal(dead.players[0].score,1);
dead.turnNumber++;dead.bonusTurn=true;dead=classicFairyStartBonus(dead);assert.equal(dead.players[0].score,1);
assert.equal(fairyScoreBonus(dead,dead.board["1,0"]),3);assert.deepEqual(dead.fantasy.fairy,{x:1,y:0});
assert.equal(fairyFinalBonus(dead,"p1"),0);

// Modern: line of sight prefers an occupied direction; dragon runs twice, not six cells.
let d=fixture("modern-2025");
d.board={"0,0":cell(0,0),"1,0":cell(1,0,m("p2")),"2,0":cell(2,0),"0,1":cell(0,1),"2,1":cell(2,1,m("p1","field","f1","big")),"2,2":cell(2,2)};
d.players[1].meeplesLeft=6;d.players[0].bigLeft=0;
d=placeVolcanoOrHoard(d,{x:0,y:0});
assert.deepEqual(orientationOptions(d),["E"]);assert.throws(()=>applyDragonDecision(d,"p1","S"),{code:"DRAGON_INVALID_DECISION"});
d=applyDragonDecision(d,"p1","E");
d=beginModernMovement(d);assert.equal(d.fantasy.dragon.x,2);assert.equal(d.fantasy.dragon.y,0);
assert.deepEqual(dragonDecision(d).options,["S"]);assert.equal(d.players[1].meeplesLeft,7);
d=applyDragonDecision(d,"p1","S");assert.equal(d.fantasy.dragon.y,2);assert.equal(d.players[0].bigLeft,1);
assert.deepEqual(dragonDecision(d).options,["N"]);d=applyDragonDecision(d,"p1","N");assert.equal(dragonDecision(d),null);

// Fairy expels dragon before second run, protects linked farmer/pig, returns on its owner's turn.
let f=fixture("modern-2025");
f.board={"0,0":cell(0,0),"1,0":cell(1,0,m("p2"),"B",0,{type:"pig",playerId:"p2",segmentId:"f1"}),"2,0":cell(2,0)};
addFollower(f.board["1,0"],m("p1","monastery","monastery"));
f.players[0].meeplesLeft=6;f.players[1].meeplesLeft=6;f.players[1].pigLeft=0;f.currentPlayerIndex=1;
f=assignFairy(f,"p2",{x:1,y:0},{eligible:true});f.currentPlayerIndex=0;
f=placeVolcanoOrHoard(f,{x:0,y:0});f=applyDragonDecision(f,"p1","E");f=beginModernMovement(f);
assert.equal(f.fantasy.dragon,null);assert.equal(f.fantasy.heldBy,"p2");assert.equal(dragonDecision(f),null);
assert.ok(f.board["1,0"].meeple&&f.board["1,0"].special);assert.equal(f.players[0].meeplesLeft,7);assert.equal(f.board["1,0"].extraMeeples,undefined);assert.equal(fairyFinalBonus(f,"p2"),3);
assert.throws(()=>returnHeldDragon(f,"p2",{x:0,y:0}),{code:"DRAGON_INVALID_RETURN"});
f.currentPlayerIndex=1;f=returnHeldDragon(f,"p2",{x:0,y:0});assert.equal(f.fantasy.heldBy,null);
assert.deepEqual(dragonDecision(f).options,["E"]);

// Portal allows remote unoccupied, incomplete features, forbids completed/occupied ones.
// One cell may have more than one eligible feature; future board storage must support this.
let portal=fixture("modern-2025");
portal.board={"0,0":cell(0,0,m("p2","monastery","monastery")),"1,0":cell(1,0,null,"E"),"1,-1":cell(1,-1,null,"E",2),"2,0":cell(2,0)};
portal.fantasy.hoards=[{x:2,y:0}];
const options=remotePortalOptions(portal);
assert.ok(options.some(o=>o.x===0&&o.y===0&&o.type==="field"));
assert.ok(!options.some(o=>o.x===0&&o.y===0&&o.type==="monastery"));
assert.ok(!options.some(o=>o.x===1&&o.y===0&&o.type==="city"));
assert.ok(!options.some(o=>o.x===2&&o.y===0));
portal.fantasy.dragon={x:0,y:0};
assert.ok(!remotePortalOptions(portal).some(o=>o.x===0&&o.y===0));
let classicPortal=fixture("classic-2.1");
classicPortal.board={"0,0":cell(0,0),"1,0":cell(1,0)};
classicPortal.fantasy.dragon={x:0,y:0};
assert.ok(!remotePortalOptions(classicPortal).some(o=>o.x===0&&o.y===0));
assert.ok(remotePortalOptions(classicPortal).some(o=>o.x===1&&o.y===0));
let princess=fixture("classic-2.1");
princess.board={"0,0":cell(0,0,m("p2","city","c1"),"E"),"0,-1":cell(0,-1,null,"E",2)};
princess.players[1].meeplesLeft=6;
const targets=princessTargets(princess,{x:0,y:-1},"c1");
assert.deepEqual(targets,[{x:0,y:0,playerId:"p2",segmentId:"c1"}]);
princess=removePrincessTarget(princess,{x:0,y:-1},"c1",targets[0]);
assert.equal(princess.players[1].meeplesLeft,7);assert.equal(princess.board["0,0"].meeple,null);
// Completing one feature on a multi-follower cell cannot return the other.
let multi=fixture("modern-2025");
multi.board={};
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)multi.board[x+","+y]=cell(x,y,null);
multi.board["0,0"].meeple=m("p1","monastery","monastery");
addFollower(multi.board["0,0"],m("p2","field","f1"));
multi.players[0].meeplesLeft=6;multi.players[1].meeplesLeft=6;
scoreCompleted(multi);assert.equal(multi.players[0].score,9);assert.equal(multi.players[0].meeplesLeft,7);
assert.equal(multi.board["0,0"].meeple.playerId,"p2");assert.equal(multi.players[1].meeplesLeft,6);
// Deferred classical symbols conserve their identity; modern hidden returns are
// private, no cards from the separate river stack should be passed here.
const draw=drawClassicWithDeferral(["v","d1","d2"],[],x=>x.startsWith("d"),false);
assert.deepEqual(draw,{tileId:"v",deck:[],deferred:["d2","d1"]});
assert.deepEqual([...reinsertDeferred(draw.deck,draw.deferred,1).deck].sort(),["d1","d2"]);
assert.deepEqual(removeModernFive([1,2,3,4,5,6]),{landDeck:[1],hiddenRemoved:[2,3,4,5,6]});
console.log("Dragon/Fairy isolated mechanics: classic 6-step, modern 2 runs, orientation, fairy, princess, portal fixtures passed.");

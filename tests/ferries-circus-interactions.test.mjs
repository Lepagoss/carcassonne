import assert from "node:assert/strict";
import {createOfficialSession,submitOfficialMove,publicOfficialState,saveOfficialSession,replayOfficialSession} from "../src/engine/official-session.js";
import {getValidPlacements,getValidMeepleSpots} from "../src/engine/index.js";
import {getOfficialCircusOptions} from "../src/engine/game.js";
import {moveBigTop,PERFORMANCE_INVENTORY} from "../src/engine/circus-rules.js";
import {seededRandom} from "../src/engine/deck.js";
import {offlineProfile} from "../src/engine/official-profile.js";

function config(classic,n,inns){
 return {edition:classic?"classic-2.1":"modern-2025",seed:41,
  experimentalCircus:true,experimentalFerries:true,
  expansions:["ferries",classic?"under-big-top":"circus-artists",...(inns?["inns-cathedrals"]:[])],
  players:Array.from({length:n},(_,i)=>({id:"p"+i,name:"P"+i}))};
}

for(const classic of [true,false]){
 const prefix=classic?"C":"M";
 const session=createOfficialSession(config(classic,2,false)),s=session.state;
 // The ringmaster is next to both circus sites. The west road ends at A.
 s.board={
  "-1,0":{x:-1,y:0,tileId:"A",rotation:3,meeple:{type:"road",segmentId:"r1",playerId:"p1",piece:"ringmaster"}},
  "-1,1":{x:-1,y:1,tileId:prefix+"CIRH",rotation:0,meeple:null},
  "0,0":{x:0,y:0,tileId:prefix+"FERH",rotation:0,meeple:null,ferryPair:["r3","r4"]}
 };
 s.ferries.supply=7;
 s.players[1].ringmasterLeft=0;
 s.currentTileId=prefix+"CIRG";
 session.state=moveBigTop(s,{x:-1,y:1});
 const value=session.state.circus.active.value;
 const pending=submitOfficialMove(session,"p0",{x:0,y:1,rotation:2,meeple:null});
 assert.throws(()=>submitOfficialMove(pending,"p1",{ferryAction:{moves:[]}}));
 assert.throws(()=>submitOfficialMove(pending,"p0",{x:1,y:1,rotation:0}));
 assert.equal(pending.state.ferries.pending.kind,"reposition");
 assert.equal(pending.state.players[1].score,0);
 assert.equal(pending.state.circus.revealed.length,0);
 assert.equal(publicOfficialState(pending).circus.active.value,undefined);
 for(const divert of [false,true]){
  const moves=divert?[{x:0,y:0,pair:["r1","r4"]}]:[];
  const end=submitOfficialMove(pending,"p0",{ferryAction:{moves}}).state;
  // Leave the road closed: three tiles plus two nearby sites. Divert north:
  // no road points, but the figure stays in the audience for the old tent.
  assert.equal(end.players[1].score,divert?value:7);
  assert.equal(end.players[1].ringmasterLeft,divert?0:1);
  assert.equal(end.lastEvents.find(e=>e.type==="circus_scored").audience.p1,divert?1:0);
  assert.deepEqual(end.circus.revealed,[{x:-1,y:1,value}]);
  assert.deepEqual([end.circus.active.x,end.circus.active.y],[0,1]);
 }
}

for(const classic of [true,false]){
 let games=0,placed=0,moved=0,acrobats=0,performances=0;
 for(let n=2;n<=6;n++)for(const inns of n===6?[true]:[false,true]){
  const options=config(classic,n,inns);
  assert.throws(()=>createOfficialSession({...options,experimentalCircus:false}));
  assert.throws(()=>createOfficialSession({...options,experimentalFerries:false}));
  assert.equal(offlineProfile({...options,playerCount:n}).trainingEligible,false);
  const extra={...options,expansions:[...options.expansions,"traders-builders"]};
  assert.throws(()=>createOfficialSession(extra));
  assert.throws(()=>offlineProfile({...extra,playerCount:n}));
  const random=seededRandom("circus-ferry"+n),pick=a=>a[Math.floor(random()*a.length)];
  let session=createOfficialSession(options);
  while(session.state.phase==="playing"){
   assert.ok(session.history.length<400);
   const state=session.state,view=publicOfficialState(session),pending=state.ferries.pending;
   assert.equal(view.circus.active?.value,undefined);
   assert.equal(view.circus.deck,undefined);
   let move;
   if(pending?.kind==="place"){
    move={ferryAction:{pair:pick(pending.options)}};
    placed++;
   }else if(pending){
    const {x,y,options}=pick(pending.candidates);
    move={ferryAction:{moves:[{x,y,pair:pick(options)}]}};
    moved++;
   }else{
    move=pick(getValidPlacements(state));
    const c=getOfficialCircusOptions(state,move);
    if(c.pyramids.length)move.scorePyramid=pick(c.pyramids);
    else if(c.acrobats.length){move.acrobat=pick(c.acrobats);acrobats++;}
    else move.meeple=pick(getValidMeepleSpots(state,move))??null;
   }
   session=submitOfficialMove(session,view.decisionActorId,move);
  }
  const {circus,board,ferries}=session.state;
  assert.ok(circus.finalized);
  assert.equal(circus.active,null);
  assert.equal(Object.values(board).filter(c=>c.ferryPair).length+ferries.supply,8);
  assert.deepEqual([...circus.deck,...circus.revealed.map(t=>t.value)].sort(),[...PERFORMANCE_INVENTORY].sort());
  performances+=circus.revealed.length;
  assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);
  games++;
 }
 assert.ok(placed&&moved&&acrobats&&performances);
 console.log({classic,games,placed,moved,acrobats,performances});
}

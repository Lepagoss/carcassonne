import assert from "node:assert/strict";
import {createOfficialSession,submitOfficialMove,replayOfficialSession,saveOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getOfficialSheepOptions,getValidPlacements} from "../src/engine/index.js";
import {getOfficialFerryOptions} from "../src/engine/game.js";
import {FLOCK_INVENTORY} from "../src/engine/sheep-rules.js";
import {offlineProfile} from "../src/engine/official-profile.js";

for(const edition of ["classic-2.1","modern-2025"]){
 const sheep=edition==="classic-2.1"?"hills-sheep":"sheep-shepherds";
 for(let n=2;n<=6;n++)for(const inns of n===6?[true]:[false,true]){
  const players=Array.from({length:n},(_,i)=>({id:"p"+i,name:"Player "+i}));
  const config={edition,players,seed:n,experimentalFerries:true,experimentalSheep:true,
   expansions:["ferries",sheep,...(inns?["inns-cathedrals"]:[])]};
  offlineProfile({...config,playerCount:n});
  for(const invalid of [{experimentalSheep:false},{experimentalFerries:false},
    {expansions:[...config.expansions,"traders-builders"]},
    {expansions:["ferries",edition==="classic-2.1"?"sheep-shepherds":"hills-sheep"]}]){
   assert.throws(()=>createOfficialSession({...config,...invalid}),RangeError);
   assert.throws(()=>offlineProfile({...config,playerCount:n,...invalid}),RangeError);
  }
  let lakes=0;
  let session=createOfficialSession(config),placed=0,changed=0,herded=0;
  while(session.state.phase==="playing"){
   assert.ok(session.history.length<500);
   const s=session.state,id=s.players[s.currentPlayerIndex].id;
   const ferry=getOfficialFerryOptions(s),opt=getOfficialSheepOptions(s);
   let action;
   if(ferry){
    assert.equal(opt,null);
    assert.equal(publicOfficialState(session).sheepDecision,null);
    assert.throws(()=>submitOfficialMove(session,id,{sheepFollower:{}}));
    if(ferry.kind==="place"){
     placed++;
     action={ferryAction:{pair:ferry.options[0]}};
    }else{
     changed++;
     const {x,y,options}=ferry.candidates[0];
     action={ferryAction:{moves:[{x,y,pair:options[0]}]}};
    }
   }else if(opt?.kind==="flock"){
    herded++;
    action={sheepChoice:"herd"};
   }else if(opt){
    const onLake=/^[CM]FER/.test(s.sheep.stage.tileId);
    if(onLake&&opt.shepherds.length)lakes++;
    action={sheepFollower:onLake&&opt.shepherds.length?{shepherd:opt.shepherds[0]}:{meeple:null}};
   }else action=getValidPlacements(s)[0];
   session=submitOfficialMove(session,id,action);
   const {bag,shepherds}=session.state.sheep;
   assert.deepEqual([...bag,...shepherds.flatMap(h=>h.tokens)].sort(),[...FLOCK_INVENTORY].sort());
   if(action.sheepFollower?.shepherd)assert.equal(getOfficialFerryOptions(session.state)?.kind,"place");
   if(ferry)assert.equal(publicOfficialState(session).sheep.bag,undefined);
  }
  if(n===4&&!inns)assert.ok(herded>0);
  assert.ok(lakes>0&&changed>0);
  assert.equal(placed+session.state.ferries.supply,8);
  assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);
  console.log(edition,n,placed,changed,herded,lakes);
 }
}

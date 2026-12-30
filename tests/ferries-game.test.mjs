import assert from "node:assert/strict";
import {enumerateFerryProfiles,enumerateFerryTraderProfiles,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getOfficialFerryOptions,canRecallAbbot} from "../src/engine/game.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {getValidMeepleSpots} from "../src/engine/meeples.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {getValidSpecialSpots} from "../src/engine/traders.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";
const profiles=process.env.FERRY_TRADERS?enumerateFerryTraderProfiles():enumerateFerryProfiles();assert.equal(profiles.length,72);
const selected=profiles.slice(+(process.env.FERRY_START??0),+(process.env.FERRY_START??0)+ +(process.env.FERRY_LIMIT??72));let games=0,steps=0,positions=0,repositions=0,declines=0,withoutFollower=0,specials=0,bonusTurns=0,pigChoices=0;const keys=new Set();
for(const profile of selected){
 const k=await profileDigest(profile);assert.ok(!keys.has(k));keys.add(k);assert.equal(offlineProfile(profile).trainingEligible,false);
 const seed="ferries:"+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,seed,players:Array.from({length:profile.playerCount},(_,i)=>({id:"p"+i,name:"P"+i}))});
 while(session.state.phase==="playing"){
  const s=session.state,p=s.players[s.currentPlayerIndex],obs=publicOfficialState(session);if(++steps>20000)throw new Error("Unbounded game");
  const board=Object.values(s.board),defs=tileDefinitions(s);
  assert.equal(s.ferries.supply+board.filter(c=>c.ferryPair).length,8);
  assert.equal(board.filter(c=>defs.get(c.tileId).ferryLake&&!c.ferryPair).length,s.ferries.pending?.kind==="place"?1:0);
  assert.equal(sampleOfficialLand(obs,"independent").deck.length,obs.knownLandDeckLength);
  for(const player of s.players){const on=board.flatMap(followersAt).filter(m=>m.playerId===player.id);
    assert.equal(player.meeplesLeft+on.filter(m=>!m.piece).length,7);
    if(player.bigLeft!==undefined)assert.equal(player.bigLeft+on.filter(m=>m.piece==="big").length,1);
    if(player.abbotLeft!==undefined)assert.equal(player.abbotLeft+on.filter(m=>m.piece==="abbot").length,1);
  }
  if(process.env.FERRY_TRADERS)for(const player of s.players){
    const special=board.flatMap(specialsAt).filter(m=>m.playerId===player.id);
    assert.equal(player.pigLeft+special.filter(m=>m.type==="pig").length,1);
    assert.equal(player.builderLeft+special.filter(m=>m.type==="builder").length+(s.pendingBuilder&&p.id===player.id?1:0),1);
  }
  if(s.pendingPigChoices?.length){session=submitOfficialMove(session,obs.decisionActorId,{returnFarmer:rand()<.5});pigChoices++;continue;}
  const q=getOfficialFerryOptions(s);assert.deepEqual(obs.ferries.pending,q);
  if(q){
   const old=JSON.stringify(s);
   assert.throws(()=>submitOfficialMove(session,"not-actor",{ferryAction:{pair:["r1","r2"]}}));
   assert.throws(()=>submitOfficialMove(session,q.actorId,{ferryAction:q.kind==="place"?{pair:["r1","r1"]}:{moves:[{x:999,y:999,pair:["r1","r2"]}]}}));
   assert.equal(JSON.stringify(s),old);
   if(q.kind==="place"){
    positions++; if(!followersAt(s.board[q.x+","+q.y]).length)withoutFollower++;
    session=submitOfficialMove(session,q.actorId,{ferryAction:{pair:choose(q.options)}});
   }else{
    const moves=q.candidates.filter(()=>rand()<.8).map(c=>({x:c.x,y:c.y,pair:choose(c.options)}));
    repositions+=moves.length;if(!moves.length)declines++;
    session=submitOfficialMove(session,q.actorId,{ferryAction:{moves}});
   }
   continue;
  }
  const placements=getValidPlacements(s);assert.ok(placements.length);
  const move={...choose(placements)};const spots=getValidMeepleSpots(s,move);
  const choices=getValidSpecialSpots(s,move);if(choices.length&&rand()<.7){move.special=choose(choices);specials++;}
  else if(spots.length&&rand()<.8)move.meeple=choose(spots);else if(canRecallAbbot(s,move)&&rand()<.5)move.recallAbbot=true;
  if(s.bonusTurn)bonusTurns++;
  session=submitOfficialMove(session,p.id,move);
 }
 assert.equal(session.state.phase,"finished");assert.equal(session.state.ferries.pending,null);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);games++;
}
console.log(JSON.stringify({games,steps,positions,repositions,declines,withoutFollower,specials,bonusTurns,pigChoices}));

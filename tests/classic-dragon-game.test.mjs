import assert from "node:assert/strict";
import {getClassicFantasyOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateOfflineProfiles} from "../src/engine/official-profile.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";

const profiles=enumerateOfflineProfiles().filter(p=>p.expansions.includes("princess-dragon")&&!p.expansions.includes("tower"));
assert.equal(profiles.length,72);
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["dragon-fairy","river"]}),RangeError);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].map(t=>[t.id,t.count]));
 if(state.river)counts.D--;
 for(const id of [...state.deck,...(state.river?.deck??[]),...(state.deferredDragonTiles??[]),...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...Object.values(state.board).map(c=>c.tileId)])counts[id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 const followers=Object.values(state.board).flatMap(followersAt),specials=Object.values(state.board).flatMap(specialsAt);
 for(const p of state.players){
  const owned=followers.filter(m=>m.playerId===p.id);
  assert.equal(p.meeplesLeft+owned.filter(m=>!m.piece).length,7);
  if(p.bigLeft!==undefined)assert.equal(p.bigLeft+owned.filter(m=>m.piece==="big").length,1);
  if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+owned.filter(m=>m.piece==="abbot").length,1);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+specials.filter(s=>s.playerId===p.id&&s.type==="builder").length,1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+specials.filter(s=>s.playerId===p.id&&s.type==="pig").length,1);
 }
 const d=state.fantasy.dragon;
 if(d){const cell=state.board[d.x+","+d.y];assert.ok(cell);assert.equal(followersAt(cell).length,0);assert.equal(specialsAt(cell).length,0);}
}
let games=0,replays=0,steps=0,portals=0,princesses=0,fairies=0,volcanoes=0,deferredSeen=0;
for(const profile of profiles)for(let seed=0;seed<2;seed++){
 const rand=seededRandom("classic-dragon/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 while(s.state.phase==="playing"){
  const old=s.state,decision=dragonDecision(old),actor=decision?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);
  assert.equal(observation.decisionActorId,actor);
  assert.equal(sampleOfficialLand(observation,"independent").deck.length,old.deck.length);
  assert.ok(!("deck" in observation)&&!("hiddenRemoved" in observation));
  let action;
  if(decision){
    action={dragonDirection:choose(decision.options)};steps++;
    if(steps===1){
      assert.throws(()=>submitOfficialMove(s,old.players.find(p=>p.id!==actor).id,action),RangeError);
      assert.throws(()=>submitOfficialMove(s,actor,{dragonDirection:"invalid"}),{code:"DRAGON_INVALID_DECISION"});
    }
  }else{
    const positions=getValidPlacements(old);
    assert.ok(positions.length,JSON.stringify(profile));
    const place=choose(positions),symbol=tileDefinition(old,old.currentTileId).symbol;
    const spots=getValidMeepleSpots(old,place);
    const opts=getClassicFantasyOptions(old,place);
    action={...place,meeple:null};
    if(symbol==="volcano"){volcanoes++;assert.equal(spots.length,0);assert.equal(getValidSpecialSpots(old,place).length,0);}
    const choice=rand();
    if(opts.princess?.length&&choice<.8){action.princessRemoval=choose(opts.princess);princesses++;}
    else if(opts.portal?.length&&choice<.8){action.portalMeeple=choose(opts.portal);portals++;}
    else if(opts.fairy?.length&&choice<.25){action.fairyTarget=choose(opts.fairy);fairies++;}
    else{
      if(spots.length&&choice<.8)action.meeple=choose(spots);
      const sp=getValidSpecialSpots(old,action);
      if(sp.length&&choice<.45)action.special=choose(sp);
      if(!action.meeple&&!action.special&&canRecallAbbot(old,place)&&choice<.2)action.recallAbbot=true;
    }
    if(n%13===0){
      assert.deepEqual(previewMove(old,action),previewMove(observation,action));
      assert.deepEqual(previewMove(old,action),previewMove({...old,deck:[...old.deck].reverse()},action));
    }
  }
  s=submitOfficialMove(s,actor,action);
  if(s.state.deferredDragonTiles.length)deferredSeen++;
  if(++n>2000)throw new Error("Nonterminating dragon game");
 }
 assertConservation(s.state);
 assert.ok(s.state.winnerIds.length);
 if(seed===0){assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;}
 games++;
}
assert.ok(steps>0&&portals>0&&princesses>0&&fairies>0&&volcanoes>0&&deferredSeen>0);
console.log({games,replays,steps,portals,princesses,fairies,volcanoes,deferredSeen});

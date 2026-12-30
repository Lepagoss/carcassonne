import assert from "node:assert/strict";
import {getClassicFantasyOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateDoubleRiverCandidates} from "../src/engine/official-profile.js";
import {DOUBLE_LAKE_A,DOUBLE_LAKE_B,DOUBLE_LAKE_FLIP,DOUBLE_SOURCE_A,DOUBLE_SOURCE_B} from "../data/tiles-dragon-river.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";

const profiles=enumerateDoubleRiverCandidates();
assert.equal(profiles.length,36);
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["dragon-fairy","river"]}),RangeError);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].map(t=>[t.id,t.count]));
 assert.equal(state.hiddenRemoved.length,5);counts.D--;
 for(const id of [...state.deck,...state.river.deck,...state.hiddenRemoved,...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...Object.values(state.board).map(c=>c.tileId)])counts[tileDefinition(state,id)?.aliasOf??id]--;
 if(state.river.deck.includes(DOUBLE_LAKE_A)||state.currentTileId===DOUBLE_LAKE_A)counts[DOUBLE_LAKE_B]--;
 assert.equal(Object.values(state.board).filter(c=>c.cardKey==="double-source").length,2);
 const lake=Object.values(state.board).filter(c=>c.cardKey==="double-lake");assert.ok(lake.length===0||lake.length===2);
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 const followers=Object.values(state.board).flatMap(followersAt),specials=Object.values(state.board).flatMap(specialsAt);
 for(const p of state.players){
  const owned=followers.filter(m=>m.playerId===p.id);
  assert.equal(p.meeplesLeft+owned.filter(m=>!m.piece).length,7);
  if(p.bigLeft!==undefined)assert.equal(p.bigLeft+owned.filter(m=>m.piece==="big").length,1);
  if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+owned.filter(m=>m.piece==="abbot").length,1);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+specials.filter(s=>s.playerId===p.id&&s.type==="builder").length+(state.pendingBuilder&&state.players[state.currentPlayerIndex].id===p.id?1:0),1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+specials.filter(s=>s.playerId===p.id&&s.type==="pig").length,1);
 }
 const d=state.fantasy.dragon;
 if(d){const cell=state.board[d.x+","+d.y];assert.ok(cell);assert.equal(followersAt(cell).length,0);assert.equal(specialsAt(cell).length,0);}
 const f=state.fantasy.fairy;
 if(f)assert.ok(followersAt(state.board[f.x+","+f.y]).some(m=>m.playerId===f.playerId&&m.segmentId===f.segmentId));
 for(const h of state.fantasy.hoards){const cell=state.board[h.x+","+h.y];assert.ok(cell);assert.equal(followersAt(cell).length,0);}
}
let flips=0,unflipped=0,riverDiscarded=0,openEnds=0;let games=0,replays=0,orientations=0,returns=0,fairies=0,portals=0,remoteSpecials=0,hoards=0,pigs=0,secretPairs=0;
for(const profile of profiles)for(let seed=0;seed<2;seed++){
 const rand=seededRandom("double-river/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 while(s.state.phase==="playing"){
  const old=s.state,decision=dragonDecision(old),actor=decision?.actorId??old.pendingPigChoices?.[0]?.actorId??old.pendingFairy?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);
  assert.equal(observation.decisionActorId,actor);
  const world=sampleOfficialLand(observation,"independent");
  assert.equal(world.deck.length,old.deck.length);
  assert.ok(!("deck" in observation)&&!("hiddenRemoved" in observation));
  let action;
  if(decision){
    assert.equal(getValidPlacements(old).length,0);
    if(decision.kind==="return-hoard"){action={dragonHoard:choose(decision.options)};returns++;}
    else{action={dragonDirection:choose(decision.options)};orientations++;}
  }else if(old.pendingPigChoices?.length){action={returnFarmer:rand()<.5};pigs++;}
  else if(old.pendingFairy){action={chooseFairy:rand()<.85?choose(old.pendingFairy.options):null};if(action.chooseFairy)fairies++;}
  else{
    const positions=getValidPlacements(old);
    assert.ok(positions.length,JSON.stringify(profile));
    const place=choose(positions),symbol=tileDefinition(old,old.currentTileId).symbol;
    const spots=getValidMeepleSpots(old,place);
    const opts=getClassicFantasyOptions(old,place);
    action={...place,meeple:null};
    if(place.flip===true)flips++;else if(place.flip===false)unflipped++;
    if(symbol==="hoard"){hoards++;assert.equal(spots.length,0);assert.equal(getValidSpecialSpots(old,place).length,0);}
    const choice=rand();
    if(opts.portal?.length&&choice<.8){action.portalMeeple=choose(opts.portal);portals++;}
    else if(spots.length&&choice<.8)action.meeple=choose(spots);
    const sp=getValidSpecialSpots(old,action);
    if(sp.length&&choice<.65){action.special=choose(sp);if(action.portalMeeple)remoteSpecials++;}
    if(!action.meeple&&!action.special&&!action.portalMeeple&&canRecallAbbot(old,place)&&choice<.2)action.recallAbbot=true;
    if(n%11===0&&old.deck.length){
      assert.deepEqual(previewMove(old,action),previewMove(observation,action));
      const other=structuredClone(old);
      const idx=other.deck.findIndex(id=>id!==other.hiddenRemoved[0]);
      if(idx>=0){
        [other.deck[idx],other.hiddenRemoved[0]]=[other.hiddenRemoved[0],other.deck[idx]];
        const otherView=publicOfficialState({...s,state:other});
        assert.deepEqual(otherView,observation);
        assert.deepEqual(getValidPlacements(otherView),positions);
        assert.deepEqual(previewMove(otherView,action),previewMove(observation,action));
        assert.deepEqual(sampleOfficialLand(otherView,"independent"),world);
        secretPairs++;
      }
    }
  }
  s=submitOfficialMove(s,actor,action);
  if(++n>2000)throw new Error("Nonterminating dragon game");
 }
 assertConservation(s.state);assert.ok(s.state.winnerIds.length);
 if(s.state.river.openEndsAtExhaustion?.length)openEnds++;
 riverDiscarded+=s.state.discardedTiles.filter(id=>tileDefinition(s.state,id)?.expansion==="river").length;
 if(seed===0){assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;}
 games++;
}
assert.ok(orientations&&returns&&fairies&&portals&&remoteSpecials&&hoards&&pigs&&secretPairs);
assert.ok(flips&&unflipped);console.log({games,replays,orientations,returns,fairies,portals,remoteSpecials,hoards,pigs,secretPairs,flips,unflipped,riverDiscarded,openEnds});

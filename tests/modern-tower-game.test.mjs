import assert from "node:assert/strict";
import {getClassicFantasyOptions,getOfficialTowerOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateModernTowerCandidates} from "../src/engine/official-profile.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand,sampleOfficialTower} from "../src/engine/official-observation.js";
import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from "../data/tiles-dragon-river.js";
const profiles=enumerateModernTowerCandidates();
assert.equal(profiles.length,144);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].map(t=>[t.id,t.count]));
 if(state.river)counts.D--;
 if(state.fantasy)assert.equal(state.hiddenRemoved.length,5);
 for(const id of [...state.deck,...state.towerDeck,...(state.river?.deck??[]),...(state.hiddenRemoved??[]),...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...(state.tower.stolen?[state.tower.stolen.tileId]:[]),...Object.values(state.board).map(c=>c.tileId)])counts[tileDefinition(state,id)?.aliasOf??id]--;
 if(state.river?.deck?.includes(DOUBLE_LAKE_A)||state.currentTileId===DOUBLE_LAKE_A)counts[DOUBLE_LAKE_B]--;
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
 const towers=Object.values(state.board).filter(c=>c.towerFoundation);
 assert.equal(state.tower.floorsLeft+towers.reduce((n,c)=>n+c.towerHeight,0),20);
 for(const t of towers){assert.ok(tileDefinition(state,t.tileId).towerFoundation);assert.ok(t.towerHeight<=5);assert.ok(followersAt(t).filter(m=>m.type==="tower").length<=1);}
 const d=state.fantasy?.dragon;
 if(d){let c=state.board[d.x+","+d.y];assert.ok(c);assert.equal(followersAt(c).length,0);assert.equal(specialsAt(c).length,0);}
 const f=state.fantasy?.fairy;if(f)assert.ok(followersAt(state.board[f.x+","+f.y]).some(m=>m.playerId===f.playerId&&m.segmentId===f.segmentId));
}
let games=0,replays=0,orientations=0,returns=0,pigs=0,fairies=0,watchmen=0,limitedGrowth=0,stolen=0,secretPairs=0,towerPairs=0,emptyFoundations=0,openRiver=0;
for(const profile of profiles){
 const seed=3,rand=seededRandom("modern-tower/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 while(s.state.phase==="playing"){
  const old=s.state,decision=old.fantasy?dragonDecision(old):null,tower=old.tower.pending,actor=tower?.actorId??decision?.actorId??old.pendingPigChoices?.[0]?.actorId??old.pendingFairy?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);assert.equal(observation.decisionActorId,actor);assert.equal(sampleOfficialLand(observation,"independent").deck.length,old.deck.length);
  assert.equal(sampleOfficialTower(observation,"independent").length,old.towerDeck.length);assert.ok(!("towerDeck" in observation)&&!("deck" in observation)&&!("hiddenRemoved" in observation));
  if(old.towerDeck.length>1&&n%17===0){
    const changed={...old,towerDeck:[...old.towerDeck].reverse()},other=publicOfficialState({...s,state:changed});
    assert.deepEqual(other,observation);assert.deepEqual(sampleOfficialTower(other,"independent"),sampleOfficialTower(observation,"independent"));towerPairs++;
  }
  let action;
  if(tower){
    assert.equal(tower.kind,"tower-growth");assert.equal(getValidPlacements(old).length,0);
    action={towerGrowth:tower.options.slice(0,tower.count)};limitedGrowth++;
  }else if(decision){
    if(decision.kind==="return-hoard"){action={dragonHoard:choose(decision.options)};returns++;}
    else {action={dragonDirection:choose(decision.options)};orientations++;}
  }else if(old.pendingPigChoices?.length){action={returnFarmer:rand()<.5};pigs++;}
  else if(old.pendingFairy){action={chooseFairy:rand()<.85?choose(old.pendingFairy.options):null};if(action.chooseFairy)fairies++;}
  else{
    const positions=getValidPlacements(old);assert.ok(positions.length,JSON.stringify(profile));
    const place=choose(positions),symbol=tileDefinition(old,old.currentTileId).symbol;
    const spots=getValidMeepleSpots(old,place),opts=getClassicFantasyOptions(old,place),tOpts=getOfficialTowerOptions(old,place);
    const choice=rand();action={...place,meeple:null};
    if(tOpts.watchmen.length&&choice<.36){action.towerAction={kind:"watch",...choose(tOpts.watchmen)};watchmen++;}
    else if(opts.portal?.length&&choice<.76)action.portalMeeple=choose(opts.portal);
    else if(spots.length&&choice<.93)action.meeple=choose(spots);
    const sp=getValidSpecialSpots(old,action);if(sp.length&&choice<.7)action.special=choose(sp);
    if(!action.towerAction&&!action.meeple&&!action.special&&!action.portalMeeple&&canRecallAbbot(old,place)&&choice<.2)action.recallAbbot=true;
    if(n%17===0){
      assert.deepEqual(previewMove(old,action),previewMove(observation,action));
      if(old.hiddenRemoved&&old.deck.length){
        const changed=structuredClone(old),idx=old.deck.findIndex(id=>id!==old.hiddenRemoved[0]);
        if(idx>=0){[changed.deck[idx],changed.hiddenRemoved[0]]=[changed.hiddenRemoved[0],changed.deck[idx]];
         const other=publicOfficialState({...s,state:changed});assert.deepEqual(other,observation);assert.deepEqual(previewMove(other,action),previewMove(observation,action));secretPairs++;}
      }
    }
  }
  s=submitOfficialMove(s,actor,action);
  if(s.state.tower.stolen?.tileId!==old.tower.stolen?.tileId&&s.state.tower.stolen)stolen++;
  if(++n>2500)throw new Error("Nonterminating tower game");
 }
 assertConservation(s.state);assert.ok(s.state.winnerIds.length);
 emptyFoundations+=s.state.tower.emptyFoundationFallbacks;
 if(s.state.river?.openEndsAtExhaustion?.length)openRiver++;
 assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;games++;
}
assert.ok(orientations&&returns&&pigs&&fairies&&watchmen&&limitedGrowth&&stolen&&secretPairs&&towerPairs&&emptyFoundations);
console.log({games,replays,orientations,returns,pigs,fairies,watchmen,limitedGrowth,stolen,secretPairs,towerPairs,emptyFoundations,openRiver});

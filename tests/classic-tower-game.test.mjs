import assert from "node:assert/strict";
import {getClassicFantasyOptions,getOfficialTowerOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateOfflineProfiles} from "../src/engine/official-profile.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";

const profiles=enumerateOfflineProfiles().filter(p=>p.expansions.includes("tower"));
assert.equal(profiles.length,144);
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["towers-thieves"]}),RangeError);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].map(t=>[t.id,t.count]));
 if(state.river)counts.D--;
 for(const id of [...state.deck,...(state.river?.deck??[]),...(state.deferredDragonTiles??[]),...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...Object.values(state.board).map(c=>c.tileId)])counts[id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 const followers=Object.values(state.board).flatMap(followersAt),specials=Object.values(state.board).flatMap(specialsAt);
 for(const p of state.players){
  const owned=followers.filter(m=>m.playerId===p.id),prisoners=state.tower.prisoners.filter(q=>q.ownerId===p.id);
  assert.equal(p.meeplesLeft+owned.filter(m=>!m.piece).length+prisoners.filter(q=>q.piece==="normal").length,7);
  if(p.bigLeft!==undefined)assert.equal(p.bigLeft+owned.filter(m=>m.piece==="big").length+prisoners.filter(q=>q.piece==="big").length,1);
  if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+owned.filter(m=>m.piece==="abbot").length+prisoners.filter(q=>q.piece==="abbot").length,1);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+specials.filter(s=>s.playerId===p.id&&s.type==="builder").length,1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+specials.filter(s=>s.playerId===p.id&&s.type==="pig").length,1);
 }
 const towers=Object.values(state.board).filter(c=>c.towerFoundation);
 assert.equal(state.tower.unusedFloors+state.players.reduce((n,p)=>n+p.towerFloorsLeft,0)+towers.reduce((n,c)=>n+c.towerHeight,0),30);
 for(const t of towers){assert.ok(tileDefinition(state,t.tileId).towerFoundation);assert.ok(followersAt(t).filter(m=>m.type==="tower").length<=1);}
 const d=state.fantasy?.dragon;
 if(d){const cell=state.board[d.x+","+d.y];assert.ok(cell);assert.equal(followersAt(cell).length,0);assert.equal(specialsAt(cell).length,0);}
}
let games=0,replays=0,steps=0,portals=0,princesses=0,fairies=0,floors=0,captures=0,watchmen=0,exchanges=0,ransoms=0,ransomSkips=0;
for(const profile of profiles){
 const seed=2,rand=seededRandom("classic-tower/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 while(s.state.phase==="playing"){
  const old=s.state,decision=old.fantasy?dragonDecision(old):null,exchange=old.tower.pending,ransom=old.pendingRansom,actor=exchange?.actorId??ransom?.actorId??decision?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);assert.equal(observation.decisionActorId,actor);assert.equal(sampleOfficialLand(observation,"independent").deck.length,old.deck.length);
  let action;
  if(exchange){action={exchangePrisonerId:choose(exchange.options)};exchanges++;}
  else if(ransom){action={ransomPrisonerId:rand()<.65?choose(ransom.options):null};if(action.ransomPrisonerId)ransoms++;else ransomSkips++;}
  else if(decision){action={dragonDirection:choose(decision.options)};steps++;}
  else{
    const positions=getValidPlacements(old);assert.ok(positions.length,JSON.stringify(profile));
    const place=choose(positions),symbol=tileDefinition(old,old.currentTileId).symbol;
    const tOpts=getOfficialTowerOptions(old,place);
    if(tOpts.ransom.length&&rand()<.15){s=submitOfficialMove(s,actor,{ransomPrisonerId:choose(tOpts.ransom)});ransoms++;continue;}
    const spots=getValidMeepleSpots(old,place),opts=getClassicFantasyOptions(old,place);
    action={...place,meeple:null};if(symbol==="volcano")assert.equal(spots.length,0);
    const choice=rand(),capturing=tOpts.floors.filter(t=>t.captures.length);
    if(capturing.length&&choice<.52){
      const t=choose(capturing),capture=choose(t.captures);
      action.towerAction={kind:"floor",x:t.x,y:t.y,capture};floors++;captures++;
    }else if(tOpts.floors.length&&choice<.57){
      const t=choose(tOpts.floors);action.towerAction={kind:"floor",x:t.x,y:t.y};floors++;
    }else if(tOpts.watchmen.length&&choice<.68){action.towerAction={kind:"watch",...choose(tOpts.watchmen)};watchmen++;}
    else if(opts.princess?.length&&choice<.85){action.princessRemoval=choose(opts.princess);princesses++;}
    else if(opts.portal?.length&&choice<.88){action.portalMeeple=choose(opts.portal);portals++;}
    else if(opts.fairy?.length&&choice<.78){action.fairyTarget=choose(opts.fairy);fairies++;}
    else{
      if(spots.length&&choice<.95)action.meeple=choose(spots);
      const sp=getValidSpecialSpots(old,action);
      if(sp.length&&choice<.87)action.special=choose(sp);
      if(!action.meeple&&!action.special&&canRecallAbbot(old,place)&&choice<.86)action.recallAbbot=true;
    }
    if(n%19===0){
      assert.deepEqual(previewMove(old,action),previewMove(observation,action));
      assert.deepEqual(previewMove(old,action),previewMove({...old,deck:[...old.deck].reverse()},action));
    }
  }
  s=submitOfficialMove(s,actor,action);
  if(++n>2500)throw new Error("Nonterminating tower game");
 }
 assertConservation(s.state);assert.ok(s.state.winnerIds.length);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;games++;
}
assert.ok(floors&&captures&&watchmen&&steps&&portals&&princesses&&fairies&&ransoms&&ransomSkips);
console.log({games,replays,steps,portals,princesses,fairies,floors,captures,watchmen,exchanges,ransoms,ransomSkips});

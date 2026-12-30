import assert from "node:assert/strict";
import {getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateClassicAbbeyCandidates} from "../src/engine/official-profile.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";

const profiles=enumerateClassicAbbeyCandidates();
assert.equal(profiles.length,288);
assert.throws(()=>createOfficialBaseGame({edition:"classic-2.1",expansions:["abbey-mayor"]}),RangeError);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].filter(t=>!t.personal).map(t=>[t.id,t.count]));
 if(state.river)counts.D--;
 for(const id of [...state.deck,...(state.river?.deck??[]),...(state.deferredDragonTiles??[]),...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...Object.values(state.board).map(c=>c.tileId)])if(id in counts)counts[id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 assert.equal(state.players.reduce((n,p)=>n+p.abbeyLeft,0)+Object.values(state.board).filter(c=>c.tileId==="CIV-ABBEY").length,state.players.length);
 const followers=Object.values(state.board).flatMap(followersAt),specials=Object.values(state.board).flatMap(specialsAt);
 for(const p of state.players){
  const owned=followers.filter(m=>m.playerId===p.id),prisoners=(state.tower?.prisoners??[]).filter(q=>q.ownerId===p.id);
  const transfers=[...(state.civic.transfers??[]).map(t=>t.piece),...(state.civic.pending?.kind==="transfer"?[state.civic.pending.piece]:[])].filter(q=>q.playerId===p.id);
  assert.equal(p.meeplesLeft+owned.filter(m=>!m.piece).length+prisoners.filter(q=>q.piece==="normal").length,7);
  for(const key of ["big","abbot","mayor","wagon"])if(p[key+"Left"]!==undefined)assert.equal(p[key+"Left"]+owned.filter(m=>m.piece===key).length+prisoners.filter(q=>q.piece===key).length+transfers.filter(q=>q.piece===key).length,1,key);
  assert.equal(p.barnLeft+state.civic.barns.filter(b=>b.playerId===p.id).length,1);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+specials.filter(s=>s.playerId===p.id&&s.type==="builder").length,1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+specials.filter(s=>s.playerId===p.id&&s.type==="pig").length,1);
 }
 const towers=Object.values(state.board).filter(c=>c.towerFoundation);
 if(state.tower)assert.equal(state.tower.unusedFloors+state.players.reduce((n,p)=>n+p.towerFloorsLeft,0)+towers.reduce((n,c)=>n+c.towerHeight,0),30);
 const d=state.fantasy?.dragon;
 if(d){const cell=state.board[d.x+","+d.y];assert.ok(cell);assert.equal(followersAt(cell).length,0);assert.equal(specialsAt(cell).length,0);}
}
let games=0,replays=0,steps=0,portals=0,princesses=0,fairies=0,floors=0,captures=0,watchmen=0,exchanges=0,ransoms=0,ransomSkips=0,personal=0,mandatory=0,personalPass=0,barns=0,mayors=0,wagons=0,transfers=0,transfersMoved=0;
const start=Number(process.env.CIVIC_START??0),selected=profiles.slice(start,process.env.CIVIC_LIMIT?start+Number(process.env.CIVIC_LIMIT):undefined);
for(const profile of selected){
 const seed=13,rand=seededRandom("classic-civic/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 try{
 while(s.state.phase==="playing"){
  const old=s.state,decision=old.fantasy?dragonDecision(old):null,exchange=old.tower?.pending,ransom=old.pendingRansom,civic=old.civic.pending,actor=civic?.actorId??exchange?.actorId??ransom?.actorId??decision?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);assert.equal(observation.decisionActorId,actor);assert.equal(sampleOfficialLand(observation,"independent").deck.length,old.deck.length);
  let action;
  if(civic?.kind==="personal"){const usePersonal=civic.mustPlace||(profile.playerCount%2!==0&&rand()<.4);action={usePersonal};if(usePersonal){personal++;if(civic.mustPlace)mandatory++;}else personalPass++;assert.equal(old.currentTileId,null);}
  else if(civic?.kind==="transfer"){action={civicTransfer:rand()<.8?choose(civic.options):null};transfers++;if(action.civicTransfer)transfersMoved++;}
  else if(exchange){action={exchangePrisonerId:choose(exchange.options)};exchanges++;}
  else if(ransom){action={ransomPrisonerId:rand()<.65?choose(ransom.options):null};if(action.ransomPrisonerId)ransoms++;else ransomSkips++;}
  else if(decision){action={dragonDirection:choose(decision.options)};steps++;}
  else{
    const positions=getValidPlacements(old);assert.ok(positions.length,JSON.stringify(profile));
    // Keep layouts compact; raises coverage of Abbey and Barn junction options.
    const compact=positions.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8),place=choose(compact.length&&rand()<.8?compact:positions),symbol=tileDefinition(old,old.currentTileId).symbol;
    const tOpts=getOfficialTowerOptions(old,place);
    if(tOpts.ransom.length&&rand()<.1){s=submitOfficialMove(s,actor,{ransomPrisonerId:choose(tOpts.ransom)});ransoms++;continue;}
    const spots=getValidMeepleSpots(old,place),opts=getClassicFantasyOptions(old,place),cOpts=getOfficialCivicOptions(old,place);
    action={...place,meeple:null};if(symbol==="volcano")assert.equal(spots.length,0);
    const choice=rand(),capturing=tOpts.floors.filter(t=>t.captures.length);
    if(cOpts.barns.length&&choice<.65){action.barn=choose(cOpts.barns);barns++;}
    else if(capturing.length&&choice<.25){const t=choose(capturing);action.towerAction={kind:"floor",x:t.x,y:t.y,capture:choose(t.captures)};floors++;captures++;}
    else if(tOpts.floors.length&&choice<.28){const t=choose(tOpts.floors);action.towerAction={kind:"floor",x:t.x,y:t.y};floors++;}
    else if(tOpts.watchmen.length&&choice<.33){action.towerAction={kind:"watch",...choose(tOpts.watchmen)};watchmen++;}
    else if(opts.princess?.length&&choice<.6){action.princessRemoval=choose(opts.princess);princesses++;}
    else if(opts.portal?.length&&choice<.6){action.portalMeeple=choose(opts.portal);portals++;}
    else if(opts.fairy?.length&&choice<.45){action.fairyTarget=choose(opts.fairy);fairies++;}
    else{
      const civicSpots=spots.filter(p=>p.piece==="mayor"||p.piece==="wagon");
      const sp=getValidSpecialSpots(old,action);
      if(sp.length&&choice<.38)action.special=choose(sp);
      else if(civicSpots.length&&choice<.8)action.meeple=choose(civicSpots);
      else if(spots.length&&choice<.93)action.meeple=choose(spots);
      if(action.meeple?.piece==="mayor")mayors++;if(action.meeple?.piece==="wagon")wagons++;
      if(!action.meeple&&!action.special&&canRecallAbbot(old,place)&&choice<.9)action.recallAbbot=true;
    }
    if(n%31===0){assert.deepEqual(previewMove(old,action),previewMove(observation,action));assert.deepEqual(previewMove(old,action),previewMove({...old,deck:[...old.deck].reverse()},action));}
  }
  s=submitOfficialMove(s,actor,action);
  if(++n>2500)throw new Error("Nonterminating civic game");
 }
 assertConservation(s.state);assert.ok(s.state.winnerIds.length);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;games++;
 if(games%24===0)console.log("progress",games);
 }catch(e){console.error("failed profile",profile,"step",n,"last action",s.history.at(-1), "state",s.state.civic);throw e;}
}
if(!process.env.CIVIC_LIMIT)assert.ok(floors&&captures&&watchmen&&steps&&portals&&princesses&&fairies&&ransoms&&ransomSkips&&personal&&mandatory&&personalPass&&barns&&mayors&&wagons&&transfersMoved);
console.log({games,replays,steps,portals,princesses,fairies,floors,captures,watchmen,exchanges,ransoms,ransomSkips,personal,mandatory,personalPass,barns,mayors,wagons,transfers,transfersMoved});
const final=createOfficialSession({edition:"classic-2.1",expansions:["abbey-mayor"],experimentalClassicAbbeyEnd:true,seed:1});
const c=(x,y,tileId="B",rotation=0)=>({x,y,tileId,rotation,meeple:null});
final.state.board={"0,-1":c(0,-1),"1,0":c(1,0),"0,1":c(0,1),"-1,0":c(-1,0),"1,1":c(1,1)};
final.state.deck=[];final.state.currentTileId="B";
const close=submitOfficialMove(final,"p1",{x:1,y:2,rotation:0,meeple:null});
assert.equal(close.state.civic.pending.kind,"personal");assert.equal(close.state.civic.pending.mustPlace,true);assert.equal(close.state.civic.pending.actorId,"p2");
assert.throws(()=>submitOfficialMove(close,"p2",{usePersonal:false}),{code:"INVALID_PERSONAL_CHOICE"});
const picked=submitOfficialMove(close,"p2",{usePersonal:true});
assert.ok(getValidPlacements(picked.state).some(p=>p.x===0&&p.y===0));
const end=submitOfficialMove(picked,"p2",{x:0,y:0,rotation:0,meeple:{type:"monastery",segmentId:"monastery"}});
assert.equal(end.state.phase,"finished");assert.equal(end.state.players[1].abbeyLeft,0);assert.equal(end.state.players[0].abbeyLeft,1);
console.log("Mandatory final Abbey round, hidden draw, invalid decline and last-card scoring fixture passed.");

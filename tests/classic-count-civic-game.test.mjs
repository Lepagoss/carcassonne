import {pairProfiles} from "./preflight-pairs.mjs";
import assert from "node:assert/strict";
import {getOfficialCountOptions,applyMove,getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateClassicCountCivicCandidates,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {kingRobberBonus} from "../src/engine/count-rules.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";

const profiles=enumerateClassicCountCivicCandidates();
assert.equal(profiles.length,1152);
assert.throws(()=>offlineProfile({edition:"classic-2.1",expansions:["count-king-robber"],playerCount:2}),RangeError);
assert.equal(offlineProfile(profiles[0]).trainingEligible,false);
assert.equal(new Set(await Promise.all(profiles.map(profileDigest))).size,1152);
assert.throws(()=>createOfficialBaseGame({edition:"classic-2.1",expansions:["count-king-robber"]}),RangeError);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].filter(t=>!t.personal&&t.deckGroup!=="setup").map(t=>[t.id,t.count]));
 if(state.river||state.ruleset.start==="count-city")counts.D--;
 for(const id of [...state.deck,...(state.river?.deck??[]),...(state.deferredDragonTiles??[]),...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...Object.values(state.board).map(c=>c.tileId)])if(id in counts)counts[id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 if(state.civic)assert.equal(state.players.reduce((n,p)=>n+p.abbeyLeft,0)+Object.values(state.board).filter(c=>c.tileId==="CIV-ABBEY").length,state.players.length);
 const followers=Object.values(state.board).flatMap(followersAt),specials=Object.values(state.board).flatMap(specialsAt);
 for(const p of state.players){
  const reserved=[...Object.values(state.count?.districts??{}).flat(),...(state.count?.pending?.released??[])].filter(m=>m.playerId===p.id),owned=[...followers.filter(m=>m.playerId===p.id),...reserved],prisoners=(state.tower?.prisoners??[]).filter(q=>q.ownerId===p.id);
  const transfers=[...(state.civic?.transfers??[]).map(t=>t.piece),...(state.civic?.pending?.kind==="transfer"?[state.civic?.pending.piece]:[])].filter(q=>q.playerId===p.id);
  assert.equal(p.meeplesLeft+owned.filter(m=>!m.piece).length+prisoners.filter(q=>q.piece==="normal").length,7);
  for(const key of ["big","abbot","mayor","wagon"])if(p[key+"Left"]!==undefined)assert.equal(p[key+"Left"]+owned.filter(m=>m.piece===key).length+prisoners.filter(q=>q.piece===key).length+transfers.filter(q=>q.piece===key).length,1,key);
  if(state.civic)assert.equal(p.barnLeft+state.civic.barns.filter(b=>b.playerId===p.id).length,1);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+specials.filter(s=>s.playerId===p.id&&s.type==="builder").length,1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+specials.filter(s=>s.playerId===p.id&&s.type==="pig").length,1);
 }
 const towers=Object.values(state.board).filter(c=>c.towerFoundation);
 if(state.tower)assert.equal(state.tower.unusedFloors+state.players.reduce((n,p)=>n+p.towerFloorsLeft,0)+towers.reduce((n,c)=>n+c.towerHeight,0),30);
 const d=state.fantasy?.dragon;
 if(d){const cell=state.board[d.x+","+d.y];assert.ok(cell);assert.equal(followersAt(cell).length,0);assert.equal(specialsAt(cell).length,0);}
}
let games=0,replays=0,kingRecords=0,robberRecords=0,shrineChallenges=0,shrineLosses=0,shrineMeeples=0,countEntries=0,countReleases=0,marketReleases=0,featureOrders=0,steps=0,portals=0,princesses=0,fairies=0,floors=0,captures=0,watchmen=0,exchanges=0,ransoms=0,ransomSkips=0,personal=0,mandatory=0,personalPass=0,barns=0,mayors=0,wagons=0,transfers=0,transfersMoved=0;
const start=Number(process.env.CCIV_START??0),selected=(process.env.PREFLIGHT_PAIRS?pairProfiles(profiles):profiles.slice(start,process.env.CCIV_LIMIT?start+Number(process.env.CCIV_LIMIT):undefined));
for(const profile of selected){
 const seed=13,rand=seededRandom("classic-count-civic/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 try{
 while(s.state.phase==="playing"){
  const old=s.state,count=getOfficialCountOptions(old),decision=old.fantasy?dragonDecision(old):null,exchange=old.tower?.pending,ransom=old.pendingRansom,civic=old.civic?.pending,actor=count?.actorId??civic?.actorId??exchange?.actorId??ransom?.actorId??decision?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);assert.equal(observation.decisionActorId,actor);assert.equal(sampleOfficialLand(observation,"independent").deck.length,old.deck.length);
  let action;
  if(count?.kind==="entry"){const o=rand()<.9?choose(count.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(count.districts)}:null}};if(o)countEntries++;}
  else if(count?.kind==="feature-order"){action={countAction:{kind:"feature-order",key:choose(count.options).key}};featureOrders++;}
  else if(count?.kind==="release"){const choices=count.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(count.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}
  else if(count?.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(count.figures).uid,target:choose(count.targets)}}};marketReleases++;}
  else if(civic?.kind==="personal"){const usePersonal=civic.mustPlace||(profile.playerCount%2!==0&&rand()<.4);action={usePersonal};if(usePersonal){personal++;if(civic.mustPlace)mandatory++;}else personalPass++;assert.equal(old.currentTileId,null);}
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
    if(cOpts.barns?.length&&choice<.65){action.barn=choose(cOpts.barns);barns++;}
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
  if(action.meeple?.type==="monastery"&&tileDefinition(old,old.currentTileId)?.shrine)shrineMeeples++;
  for(const e of s.state.lastEvents){if(e.type==="shrine_challenge_resolved")shrineChallenges++;if(e.type==="shrine_challenge_lost")shrineLosses++;}
  for(const marker of ["king","robber"]){const a=old.count?.[marker],b=s.state.count?.[marker];if(b?.size!==a?.size){assert.ok(b.size>(a?.size??0));assert.equal(b.playerId,actor);if(marker==="king")kingRecords++;else robberRecords++;}}
  if(++n>2500)throw new Error("Nonterminating civic game");
 }
 assertConservation(s.state);assert.ok(s.state.winnerIds.length);
 if(["king-robber","king-robber-cultists"].includes(profile.classicSixMode))for(const p of s.state.players){const b=kingRobberBonus(s.state,p.id);assert.equal(s.state.finalBreakdown[p.id].king,b.king);assert.equal(s.state.finalBreakdown[p.id].robber,b.robber);}
 assert.equal(publicOfficialState(s).count?.king?.size,s.state.count?.king?.size);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;games++;
 if(games%24===0)console.log("progress",games);
 }catch(e){console.error("failed profile",profile,"step",n,"last action",s.history.at(-1), "state",s.state.count);throw e;}
}
if(!process.env.PREFLIGHT_PAIRS&&!process.env.CCIV_LIMIT)assert.ok(countEntries&&countReleases&&marketReleases&&kingRecords&&robberRecords&&shrineMeeples&&floors&&captures&&watchmen&&steps&&portals&&fairies&&ransoms&&barns&&mayors&&wagons&&transfersMoved);
console.log({games,replays,countEntries,countReleases,marketReleases,featureOrders,kingRecords,robberRecords,shrineChallenges,shrineLosses,shrineMeeples,steps,portals,princesses,fairies,floors,captures,watchmen,exchanges,ransoms,ransomSkips,personal,mandatory,personalPass,barns,mayors,wagons,transfers,transfersMoved});


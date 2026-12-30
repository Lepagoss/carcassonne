import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from "../data/tiles-dragon-river.js";
import {joustRevealOptions} from "../src/engine/joust-protocol.js";
import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getOfficialSiegeDefenseOptions,getOfficialJoustRiverOptions,getOfficialJoustNominationOptions,dragonDecision,previewMove} from '../src/engine/index.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {enumerateModernSiegeDoubleCandidates,enumerateModernSiegeJoustCandidates,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {sampleOfficialLand,sampleOfficialTower} from '../src/engine/official-observation.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
import {seededRandom} from '../src/engine/deck.js';
import {canRecallAbbot} from '../src/engine/game.js';
const profiles=[...enumerateModernSiegeDoubleCandidates(),...enumerateModernSiegeJoustCandidates()];assert.equal(profiles.length,432);assert.equal(new Set(await Promise.all(profiles.map(profileDigest))).size,432);
assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['sieges-defenders']}));
assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['sieges-defenders','jousts-crests'],experimentalSiege:true,experimentalJousts:true}));
assert.throws(()=>offlineProfile({...profiles[0],expansions:['sieges-defenders','jousts-crests'],experimentalJousts:true}));
function conserve(s){
 const defs=tileDefinitions(s),j=s.joust,counts=new Map([...defs.values()].filter(t=>t.deckGroup!=='setup'&&!t.personal).map(t=>[t.id,t.count]));counts.set('D',counts.get('D')-1);
 for(const id of [...s.deck,...(s.towerDeck??[]),...(s.tower?.stolen?[s.tower.stolen.tileId]:[]),...(s.river?.deck??[]),...(s.hiddenRemoved??[]),...s.discardedTiles,...Object.values(s.board).map(c=>c.tileId),...(j?j.stacks.flatMap(st=>st.prizes):[]),...(j?.finalPrizes??[]),...(j?.awarded??[]).map(a=>a.tileId),...(j?.heldLand?[j.heldLand]:[]),...(s.currentTileId&&!j?.prizeActive?[s.currentTileId]:[])]){
  if(defs.get(id)?.personal||defs.get(id)?.deckGroup==='setup')continue;const canonical=defs.get(id)?.aliasOf??id;counts.set(canonical,counts.get(canonical)-1);
 }
 if(s.river?.deck.includes(DOUBLE_LAKE_A)||s.currentTileId===DOUBLE_LAKE_A)counts.set(DOUBLE_LAKE_B,counts.get(DOUBLE_LAKE_B)-1);
 if(j)assert.equal(j.stacks.reduce((n,st)=>n+st.landRemaining,0),s.deck.length);
 assert.ok([...counts].every(([_,n])=>n===0),JSON.stringify([...counts].filter(([_,n])=>n!==0)));
 const defenders=Object.values(s.siege.posts).flatMap(p=>[...p.row,...p.farmers]);
 for(const p of s.players){const pieces=Object.values(s.board).flatMap(followersAt).filter(m=>m.playerId===p.id);assert.equal(p.meeplesLeft+pieces.filter(m=>!m.piece).length+defenders.filter(id=>id===p.id).length,9);
  for(const key of ['big','abbot','mayor','messenger','scarecrow'])if(p[key+'Left']!==undefined)assert.equal(p[key+'Left']+pieces.filter(m=>m.piece===key).length+[...(s.civic?.transfers??[]).map(t=>t.piece),...(s.civic?.pending?.kind==='transfer'?[s.civic.pending.piece]:[])].filter(q=>q.playerId===p.id&&q.piece===key).length,1,key);
  const sp=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);if(p.pigLeft!==undefined)assert.equal(p.pigLeft+sp.filter(m=>m.type==='pig').length,1);if(p.builderLeft!==undefined)assert.equal(p.builderLeft+sp.filter(m=>m.type==='builder').length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0)+(j?.returnBuilderTo===p.id?1:0),1);
  if(j){const emblems=[...j.emblemsByPlayer[p.id],...j.nominations.filter(n=>n.playerId===p.id).map(n=>n.emblem),...(j.pending?.entries??[]).filter(n=>n.playerId===p.id).map(n=>n.emblem),...j.awarded.filter(n=>n.playerId===p.id&&n.emblem!==undefined).map(n=>n.emblem),...j.statues.filter(n=>n.playerId===p.id).map(n=>n.emblem),...j.discardedEmblems.filter(n=>n.playerId===p.id).map(n=>n.emblem)];assert.deepEqual(emblems.sort((a,b)=>a-b),[0,1,2,3,5]);}
 }
 for(const p of Object.values(s.siege.posts))assert.ok(p.row.length<=p.capacity);
 if(s.civic)assert.equal(s.players.reduce((n,p)=>n+p.townHallLeft,0)+Object.values(s.board).filter(c=>c.tileId==='CIV-TOWN-HALL').length,s.players.length);
 if(s.tower)assert.equal(s.tower.floorsLeft+Object.values(s.board).filter(c=>c.towerFoundation).reduce((n,c)=>n+c.towerHeight,0),20);
}
let reveals=0,nominations=0,prizes=0,insertions=0,games=0,replays=0,advances=0,attacks=0,removed=0,options=0,invested=0,farmerDefenders=0,counter=0,scored=0,final=0,discards=0,openEnds=0,personal=0,civic=0,watchmen=0,portal=0,pigs=0,builders=0,orientations=0,hoardReturns=0;
const start=Number(process.env.SIEGE_START??0),limit=Number(process.env.SIEGE_LIMIT??profiles.length);
for(const profile of profiles.slice(start,start+limit)){
 const seed=11,rand=seededRandom('siege:'+seed+':'+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];let session=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:'P'+i})),seed}),n=0;
 try{while(session.state.phase==='playing'){
  const s=session.state;conserve(s);const pending=s.siege.pending,joust=s.joust?joustRevealOptions(s):null,ci=s.civic?.pending,tower=s.tower?.pending,dragon=s.fantasy?dragonDecision(s):null,pig=s.pendingPigChoices?.[0],fairy=s.pendingFairy,actor=pending?.actorId??joust?.actorId??ci?.actorId??tower?.actorId??dragon?.actorId??pig?.actorId??fairy?.actorId??s.players[s.currentPlayerIndex].id;
  const view=publicOfficialState(session);assert.equal(view.decisionActorId,actor);assert.deepEqual(view.siege,s.siege);assert.equal(sampleOfficialLand(view,'independent').deck.length,view.knownLandDeckLength);if(s.tower)assert.equal(sampleOfficialTower(view,'independent').length,view.knownTowerDeckLength);if(s.joust){assert.ok(view.joust.nominations.every(n=>n.emblem===undefined));assert.ok(view.joust.awarded.every(a=>a.tileId===undefined));}
  let action;
  if(pending){assert.equal(getValidPlacements(s).length,0);if(pending.kind==='choose-post'){action={siegeAction:{post:choose(pending.options)}};options++;}else{action={siegeAction:{victim:choose(pending.options)}};removed++;}}
  else if(joust){const o=joustRevealOptions(s,actor);action={joustReveal:choose(o.options)};reveals++;}
  else if(s.joust?.riverPending){const o=getOfficialJoustRiverOptions(s,actor),choice=choose(o.options);assert.ok(choice);const n=choice.nominationOptions?.length?choose(choice.nominationOptions):null;action={joustRiverInsertion:{choice,nomination:n?{...n,emblem:choose(n.emblems)}:null}};insertions++;}
  else if(ci?.kind==='personal'){action={usePersonal:ci.mustPlace||rand()<.035};if(action.usePersonal)personal++;}
  else if(ci?.kind==='enclosure'){const d=choose(ci.decisions);action={civicEnclosure:{source:d.source,choice:d.kind==='mayor'?(d.options.length?choose(d.options):null):choose(d.options)}};civic++;}
  else if(ci?.kind==='transfer'){action={civicTransfer:rand()<.8?choose(ci.options):null};civic++;}
  else if(ci?.kind==='follower'){
    const o=getOfficialCivicOptions(s),chance=rand(),f={};const roles=o.meeples.filter(m=>['mayor','messenger','scarecrow'].includes(m.piece));
    if(o.tower.watchmen.length&&chance<.18){f.towerAction={kind:'watch',...choose(o.tower.watchmen)};watchmen++;}
    else if(o.fantasy.portal?.length&&chance<.5){f.portalMeeple=choose(o.fantasy.portal);portal++;}
    else if(roles.length&&chance<.68)f.meeple=choose(roles);else if(o.meeples.length&&chance<.93)f.meeple=choose(o.meeples);
    const sp=getOfficialCivicOptions(s,f).specials;if(sp.length&&chance<.8){f.special=choose(sp);if(f.special.type==='pig')pigs++;else builders++;}
    if(!f.towerAction&&!f.meeple&&!f.special&&!f.portalMeeple&&o.recallAbbot&&chance<.2)f.recallAbbot=true;
    const def=getOfficialSiegeDefenseOptions(s,f);if(def.length&&rand()<.8){f.siegeDefense=choose(def);invested++;if(f.siegeDefense.slot==='farmers')farmerDefenders++;}
    action={civicFollower:f};
  }else if(tower)action={towerGrowth:tower.options.slice(0,tower.count)};
  else if(dragon){if(dragon.kind==='return-hoard'){action={dragonHoard:choose(dragon.options)};hoardReturns++;}else{action={dragonDirection:choose(dragon.options)};orientations++;}}
  else if(pig)action={returnFarmer:rand()<.5};
  else if(fairy)action={chooseFairy:rand()<.85?choose(fairy.options):null};
  else{
   const moves=getValidPlacements(s);assert.ok(moves.length);const compact=moves.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8),p=choose(compact.length&&rand()<.85?compact:moves);
   action={...p,meeple:null};
   if(s.joust?.prizeActive){assert.equal(getValidMeepleSpots(s,p).length,0);assert.equal(getOfficialTowerOptions(s,p).watchmen.length,0);prizes++;}
   else if(!s.civic){const spots=getValidMeepleSpots(s,p),f=getClassicFantasyOptions(s,p),t=getOfficialTowerOptions(s,p),chance=rand();
    if(t.watchmen.length&&chance<.24){action.towerAction={kind:'watch',...choose(t.watchmen)};watchmen++;}
    else if(f.portal?.length&&chance<.55){action.portalMeeple=choose(f.portal);portal++;}
    else if(spots.length&&chance<.94)action.meeple=choose(spots);
    const sp=getValidSpecialSpots(s,action);if(sp.length&&chance<.85){action.special=choose(sp);if(action.special.type==='pig')pigs++;else builders++;}
    if(!action.towerAction&&!action.meeple&&!action.special&&!action.portalMeeple&&canRecallAbbot(s,p)&&chance<.2)action.recallAbbot=true;
    const def=getOfficialSiegeDefenseOptions(s,action);if(def.length&&rand()<.85){action.siegeDefense=choose(def);invested++;if(action.siegeDefense.slot==='farmers')farmerDefenders++;}
   }
   if(s.joust){const o=getOfficialJoustNominationOptions(s,p,actor);if(o.length&&rand()<.8){const pick=choose(o);action.joustNomination={...pick,emblem:choose(pick.emblems)};nominations++;}if(n%43===0){assert.deepEqual(previewMove(s,action),previewMove({...s,deck:[...s.deck].reverse()},action));assert.throws(()=>previewMove(view,action),{code:'JOUST_BELIEF_REQUIRED'});}}
   else if(n%43===0)assert.deepEqual(previewMove(s,action),previewMove(view,action));
  }
  session=submitOfficialMove(session,actor,action);
  const oldEvents=s.lastEvents,newEvents=session.state.lastEvents;let common=0;
  while(common<oldEvents.length&&common<newEvents.length&&JSON.stringify(oldEvents[common])===JSON.stringify(newEvents[common]))common++;
  const ev=newEvents.slice(common);
  if(ev.some(e=>e.type==='siege_advance'))advances++;
  if(ev.some(e=>e.type==='siege_attack'))attacks++;
  if(action.siegeDefense||action.civicFollower?.siegeDefense){if(ev.some(e=>e.type==='siege_defender_scored'))counter++;}
  scored+=ev.filter(e=>e.type==='siege_defender_scored').length;
  if(++n>3000)throw new Error('Unbounded Siege match');
 }
 conserve(session.state);assert.equal(session.state.siege.finalized,true);assert.ok(Object.values(session.state.siege.posts).every(p=>!p.row.length&&!p.farmers.length&&!p.catapult));final++;assert.ok(session.state.winnerIds.length);
 discards+=session.state.discardedTiles.filter(id=>(tileDefinitions(session.state).get(id)?.deckGroup==='river'||tileDefinitions(session.state).get(id)?.expansion==='river')).length;if(session.state.river?.openEndsAtExhaustion?.length)openEnds++;
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);games++;replays++;if(games%24===0)console.log('progress',games);
 }catch(e){console.error('Failed siege profile',profile,'step',n,'last',session.history.at(-1),'siege',session.state.siege);throw e;}
}
console.log({reveals,nominations,prizes,insertions,games,replays,advances,attacks,removed,options,invested,farmerDefenders,counter,scored,final,discards,openEnds,personal,civic,watchmen,portal,pigs,builders,orientations,hoardReturns});

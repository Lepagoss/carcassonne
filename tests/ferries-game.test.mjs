import {pairProfiles} from "./preflight-pairs.mjs";
import assert from "node:assert/strict";
import {enumerateFerryProfiles,enumerateFerryTraderProfiles,enumerateFerryMiniProfiles,enumerateFerryDragonProfiles,enumerateFerryTowerProfiles,enumerateFerryCivicProfiles,enumerateFerryCountProfiles,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getOfficialFerryOptions,getOfficialFlightOptions,getOfficialMessageOptions,getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getOfficialCountOptions,canRecallAbbot} from "../src/engine/game.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {getValidMeepleSpots} from "../src/engine/meeples.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {getValidSpecialSpots} from "../src/engine/traders.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {dragonDecision} from "../src/engine/dragon-rules.js";
import {sampleOfficialLand} from "../src/engine/official-observation.js";
const profiles=process.env.FERRY_COUNT?enumerateFerryCountProfiles():process.env.FERRY_CIVIC?enumerateFerryCivicProfiles():process.env.FERRY_TOWER?enumerateFerryTowerProfiles():process.env.FERRY_DRAGON?enumerateFerryDragonProfiles():process.env.FERRY_MINIS?enumerateFerryMiniProfiles():process.env.FERRY_TRADERS?enumerateFerryTraderProfiles():enumerateFerryProfiles();assert.equal(profiles.length,process.env.FERRY_COUNT?19008:process.env.FERRY_CIVIC?2016:process.env.FERRY_TOWER?864:process.env.FERRY_DRAGON?576:process.env.FERRY_MINIS?432:72);
const selected=(process.env.PREFLIGHT_PAIRS?pairProfiles(profiles):profiles.slice(+(process.env.FERRY_START??0),+(process.env.FERRY_START??0)+ +(process.env.FERRY_LIMIT??72)));let games=0,steps=0,positions=0,repositions=0,declines=0,withoutFollower=0,specials=0,bonusTurns=0,pigChoices=0,flights=0,landings=0,allocations=0,messages=0,dragonSteps=0,fairies=0,portals=0,towerGrowths=0,watchmen=0,floorActions=0,ransoms=0,captures=0,personal=0,civicEnclosures=0,civicTransfers=0,classicBarns=0,countEntries=0,countReleases=0,marketReleases=0;const keys=new Set();
for(const profile of selected){
 const k=await profileDigest(profile);assert.ok(!keys.has(k));keys.add(k);assert.equal(offlineProfile(profile).trainingEligible,false);
 const seed="ferries:"+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,seed,players:Array.from({length:profile.playerCount},(_,i)=>({id:"p"+i,name:"P"+i}))});
 while(session.state.phase==="playing"){
  const s=session.state,p=s.players[s.currentPlayerIndex],obs=publicOfficialState(session);if(++steps>20000)throw new Error("Unbounded game");
  const board=Object.values(s.board),defs=tileDefinitions(s);
  assert.equal(s.ferries.supply+board.filter(c=>c.ferryPair).length,8);
  assert.equal(board.filter(c=>defs.get(c.tileId).ferryLake&&!c.ferryPair).length,s.ferries.pending?.kind==="place"||s.tower?.resume==="after-tower-placement"&&defs.get(s.lastMove?.tileId)?.ferryLake||s.civic?.stagedMove&&defs.get(s.civic.stagedMove.tileId)?.ferryLake?1:0);
  assert.equal(sampleOfficialLand(obs,"independent").deck.length,obs.knownLandDeckLength);
  for(const player of s.players){const on=[...board.flatMap(followersAt),...Object.values(s.count?.districts??{}).flat(),...(s.count?.pending?.released??[])].filter(m=>m.playerId===player.id);
    assert.equal(player.meeplesLeft+on.filter(m=>!m.piece).length+(s.tower?.prisoners??[]).filter(q=>q.ownerId===player.id&&q.piece==="normal").length+(s.flying?.pending?.actorId===player.id&&s.flying.pending.piece==="normal"?1:0),7);
    if(player.bigLeft!==undefined)assert.equal(player.bigLeft+on.filter(m=>m.piece==="big").length+(s.tower?.prisoners??[]).filter(q=>q.ownerId===player.id&&q.piece==="big").length+(s.flying?.pending?.actorId===player.id&&s.flying.pending.piece==="big"?1:0),1);
    if(player.abbotLeft!==undefined)assert.equal(player.abbotLeft+on.filter(m=>m.piece==="abbot").length+(s.tower?.prisoners??[]).filter(q=>q.ownerId===player.id&&q.piece==="abbot").length,1);
    const transfers=[...(s.civic?.transfers??[]).map(t=>t.piece),...(s.civic?.pending?.kind==="transfer"?[s.civic.pending.piece]:[])].filter(q=>q.playerId===player.id);
    for(const piece of ["mayor","wagon","messenger","scarecrow"])if(player[piece+"Left"]!==undefined)assert.equal(player[piece+"Left"]+on.filter(m=>m.piece===piece).length+transfers.filter(q=>q.piece===piece).length+(s.tower?.prisoners??[]).filter(q=>q.ownerId===player.id&&q.piece===piece).length,1);
    if(player.barnLeft!==undefined)assert.equal(player.barnLeft+s.civic.barns.filter(b=>b.playerId===player.id).length,1);
  }
  if(s.ruleset.expansions.includes("traders-builders"))for(const player of s.players){
    const special=board.flatMap(specialsAt).filter(m=>m.playerId===player.id);
    assert.equal(player.pigLeft+special.filter(m=>m.type==="pig").length,1);
    assert.equal(player.builderLeft+special.filter(m=>m.type==="builder").length+(s.pendingBuilder&&p.id===player.id?1:0),1);
  }
  if(s.messages){assert.equal(obs.messages.deck,undefined);for(const player of s.players){const marker=s.messages.markers[player.id];const unallocated=(s.messages.stage?.queue??[]).filter(a=>a.playerId===player.id).reduce((n,a)=>n+a.points,0);assert.equal(marker.main+marker.courier+unallocated+s.messages.awards.filter(a=>a.playerId===player.id).reduce((n,a)=>n+a.points,0),player.score);}}
  if(s.flying){assert.equal(obs.flying.seed,undefined);}
  if(s.flying?.pending){session=submitOfficialMove(session,obs.decisionActorId,{flightLanding:choose(s.flying.pending.spots)});landings++;continue;}
  if(s.messages?.pending){
   const q=getOfficialMessageOptions(s);
   const markers=s.messages.markers[q.actorId];
   const preferred=q.kind==="allocate"?q.markers.find(m=>(markers[m]+q.points)%5===0):null;
   const action=q.kind==="allocate"?{kind:"allocate",marker:preferred??choose(q.markers)}:choose(q.options);
   if(!action)throw new Error("Missing message option");
   session=submitOfficialMove(session,obs.decisionActorId,{messageAction:action});
   if(q.kind==="allocate")allocations++;else messages++;
   continue;
  }
  if(getOfficialCountOptions(s)){
   const c=getOfficialCountOptions(s);let action;
   if(c.kind==="entry"){const o=rand()<.9?choose(c.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(c.districts)}:null}};if(o)countEntries++;}
   else if(c.kind==="feature-order")action={countAction:{kind:"feature-order",key:choose(c.options).key}};
   else if(c.kind==="release"){const choices=c.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(c.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}
   else if(c.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(c.figures).uid,target:choose(c.targets)}}};marketReleases++;}
   else throw new Error("Unknown Count decision");
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.civic?.pending){const q=s.civic.pending;let action;
   if(q.kind==="personal"){action={usePersonal:q.mustPlace||rand()<.25};if(action.usePersonal)personal++;}
   else if(q.kind==="enclosure"){const d=choose(q.decisions);action={civicEnclosure:{source:d.source,choice:d.kind==="mayor"?(d.options.length?choose(d.options):null):choose(d.options)}};civicEnclosures++;}
   else if(q.kind==="transfer"){action={civicTransfer:rand()<.8?choose(q.options):null};civicTransfers++;}
   else if(q.kind==="follower"){const o=getOfficialCivicOptions(s),f={};
    if(o.flying?.length&&rand()<.8){f.fly=choose(o.flying);flights++;}
    else if(o.tower?.watchmen?.length&&rand()<.55){f.towerAction={kind:"watch",...choose(o.tower.watchmen)};watchmen++;}
    else if(o.fantasy?.portal?.length&&rand()<.5){f.portalMeeple=choose(o.fantasy.portal);portals++;}
    else if(o.meeples.length&&rand()<.85)f.meeple=choose(o.meeples);
    else if(o.recallAbbot&&rand()<.4)f.recallAbbot=true;
    const sp=getOfficialCivicOptions(s,f).specials;if(sp.length&&rand()<.8){f.special=choose(sp);specials++;}action={civicFollower:f};
   }else throw new Error("Unknown Civic decision");
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.tower?.pending||s.pendingRansom){
   let action;if(s.pendingRansom){action={ransomPrisonerId:rand()<.7?choose(s.pendingRansom.options):null};if(action.ransomPrisonerId)ransoms++;}
   else{const q=s.tower.pending;action=q.kind==="tower-growth"?{towerGrowth:q.options.slice(0,q.count)}:{exchangePrisonerId:choose(q.options)};if(q.kind==="tower-growth")towerGrowths++;}
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.fantasy?.pending||s.pendingFairy){const q=s.pendingFairy;let action;if(q){action={chooseFairy:rand()<.8?choose(q.options):null};if(action.chooseFairy)fairies++;}else{const d=dragonDecision(s);action=d.kind==="return-hoard"?{dragonHoard:choose(d.options)}:{dragonDirection:choose(d.options)};dragonSteps++;}session=submitOfficialMove(session,obs.decisionActorId,action);continue;}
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
  const move={...choose(placements)};if(s.civic&&profile.edition==="modern-2025"){session=submitOfficialMove(session,p.id,move);continue;}const spots=getValidMeepleSpots(s,move);
  const fantasy=s.fantasy?getClassicFantasyOptions(s,move):{};
  const t=s.tower?getOfficialTowerOptions(s,move):{};
  const f=getOfficialFlightOptions(s,move);const choices=getValidSpecialSpots(s,move);if(fantasy.portal?.length&&rand()<.60){move.portalMeeple=choose(fantasy.portal);portals++;}
  else if(fantasy.princess?.length&&rand()<.5)move.princessRemoval=choose(fantasy.princess);
  else if(fantasy.fairy?.length&&rand()<.2)move.fairyTarget=choose(fantasy.fairy);
  else if(t.floors?.length&&rand()<.35){const q=choose(t.floors),capture=q.captures?.length&&rand()<.8?choose(q.captures):null;move.towerAction={kind:"floor",x:q.x,y:q.y,...(capture?{capture}:{})};floorActions++;if(capture)captures++;}
  else if(t.watchmen?.length&&rand()<.35){move.towerAction={kind:"watch",...choose(t.watchmen)};watchmen++;}
  else if(f.length&&rand()<.8){move.fly=choose(f);flights++;}
  else if(choices.length&&rand()<.7){move.special=choose(choices);specials++;}
  else if(spots.length&&rand()<.8)move.meeple=choose(spots);else if(canRecallAbbot(s,move)&&rand()<.5)move.recallAbbot=true;
  if(s.civic&&profile.edition==="classic-2.1"&&rand()<.45){const opts=getOfficialCivicOptions(s,move).barns;if(opts?.length){delete move.meeple;delete move.special;delete move.fly;delete move.fairyTarget;delete move.princessRemoval;delete move.portalMeeple;delete move.towerAction;delete move.recallAbbot;move.barn=choose(opts);classicBarns++;}}
  if(s.bonusTurn)bonusTurns++;
  session=submitOfficialMove(session,p.id,move);
 }
 assert.equal(session.state.phase,"finished");assert.equal(session.state.ferries.pending,null);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);games++;
}
console.log(JSON.stringify({games,steps,positions,repositions,declines,withoutFollower,specials,bonusTurns,pigChoices,flights,landings,allocations,messages,dragonSteps,fairies,portals,towerGrowths,watchmen,floorActions,ransoms,captures,personal,civicEnclosures,civicTransfers,classicBarns,countEntries,countReleases,marketReleases}));

import assert from "node:assert/strict";
import {enumerateMessageProfiles,enumerateMessageFlyingProfiles,enumerateMessageTraderProfiles,enumerateMessageDragonProfiles,enumerateMessageModernTowerProfiles,enumerateMessageCivicProfiles,enumerateMessageCountProfiles,enumerateMessageJoustProfiles,enumerateMessageSiegeProfiles,enumerateMessageModernBuildingProfiles,enumerateMessageClassicDraftProfiles,enumerateMessageBuildingComplexProfiles,enumerateMessageSheepProfiles,enumerateMessageCircusProfiles,enumerateMessageComplexProfiles,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
import {createOfficialBaseGame,getOfficialMessageOptions,canRecallAbbot,applyMove,getOfficialFlightOptions,getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getOfficialCountOptions,getOfficialJoustNominationOptions,getOfficialJoustRiverOptions,getOfficialSiegeDefenseOptions,getOfficialSheepOptions,getOfficialCircusOptions} from "../src/engine/game.js";
import {getOfficialBuildingOptions} from "../src/engine/building-stage.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {getValidMeepleSpots} from "../src/engine/meeples.js";
import {joustRevealOptions} from "../src/engine/joust-protocol.js";
import {PERFORMANCE_INVENTORY} from "../src/engine/circus-rules.js";
import {FLOCK_INVENTORY} from "../src/engine/sheep-rules.js";
import {dragonDecision} from "../src/engine/dragon-rules.js";
import {getValidSpecialSpots} from "../src/engine/traders.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {previewMove} from "../src/engine/preview.js";
assert.throws(()=>createOfficialBaseGame({edition:"classic-2.1",expansions:["messages-mini"]}));
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["messages-mini","tower"],experimentalMessages:true}));
const complexCount={BC:6336,BJ:1152,BS:1728,SC:6336,SJ:1152,SS:1728,SB:1728,SBC:6336,SBJ:1152,SBS:1728,CC:6336,CJ:1152,CS:1728,CB:1728,CBC:6336,CBJ:1152,CBS:1728,CSH:1728,CSC:6336,CSJ:1152,CSS:1728,CSB:1728,CSBC:6336,CSBJ:1152,CSBS:1728};
const profiles=process.env.MSG_COMPLEX?enumerateMessageComplexProfiles(process.env.MSG_COMPLEX):process.env.MSG_CIRCUS?enumerateMessageCircusProfiles():process.env.MSG_SHEEP?enumerateMessageSheepProfiles():process.env.MSG_COMPLEX_BUILD?enumerateMessageBuildingComplexProfiles(process.env.MSG_COMPLEX_BUILD):process.env.MSG_DRAFT?enumerateMessageClassicDraftProfiles():process.env.MSG_BUILD?enumerateMessageModernBuildingProfiles():process.env.MSG_SIEGE?enumerateMessageSiegeProfiles():process.env.MSG_JOUST?enumerateMessageJoustProfiles():process.env.MSG_COUNT?enumerateMessageCountProfiles():process.env.MSG_CIVIC?enumerateMessageCivicProfiles():process.env.MSG_TOWER?enumerateMessageModernTowerProfiles():process.env.MSG_DRAGON?enumerateMessageDragonProfiles():process.env.MSG_TRADERS?enumerateMessageTraderProfiles():process.env.MSG_FLY?enumerateMessageFlyingProfiles():enumerateMessageProfiles();assert.equal(profiles.length,process.env.MSG_COMPLEX?complexCount[process.env.MSG_COMPLEX]:process.env.MSG_CIRCUS?1728:process.env.MSG_SHEEP?1728:process.env.MSG_COMPLEX_BUILD?({BC:6336,BJ:1152,BS:1728}[process.env.MSG_COMPLEX_BUILD]):process.env.MSG_DRAFT?576:process.env.MSG_BUILD?1152:process.env.MSG_SIEGE?1728:process.env.MSG_JOUST?1152:process.env.MSG_COUNT?6336:process.env.MSG_CIVIC?864:process.env.MSG_TOWER?288:process.env.MSG_DRAGON?288:process.env.MSG_TRADERS?144:72);
const selected=profiles.slice(Number(process.env.MSG_START??0),Number(process.env.MSG_START??0)+Number(process.env.MSG_LIMIT??profiles.length));
const keys=new Set();for(const p of selected){const k=await profileDigest(p);assert.ok(!keys.has(k));keys.add(k);assert.equal(offlineProfile(p).trainingEligible,false);}
let games=0,steps=0,allocations=0,draws=0,extraTurns=0,returned=0,chains=0,previews=0,minority=0,flights=0,landings=0,pigChoices=0,specials=0,builderTurns=0,dragonSteps=0,fairies=0,portals=0,watchmen=0,towerGrowths=0,personal=0,civicEnclosures=0,civicTransfers=0,classicBarns=0,countEntries=0,countReleases=0,marketReleases=0,nominations=0,joustReveals=0,joustPrizes=0,riverInsertions=0,siegeInvestments=0,siegeVictims=0,builtCastles=0,builtBarns=0,maidens=0,bazaars=0,shepherds=0,grows=0,herds=0,acrobats=0,pyramids=0;const cardCounts={};
function optionalBuilding(o,f,rand,choose){
 if(o?.castles?.length&&rand()<.55){const c=choose(o.castles);f.building={kind:"castle",target:c.cells[0]};builtCastles++;if(!c.figure&&rand()<.4){f.maiden="place";maidens++;}return true;}
 if(o?.barns?.length&&rand()<.55){const b=choose(o.barns),m=choose(b.farmers);f.building={kind:"barn",vertex:{x:b.x,y:b.y},farmer:{x:m.x,y:m.y,segmentId:m.segmentId,...(m.uid?{uid:m.uid}:{})}};builtBarns++;return true;}
 if(o?.redeemMaidens?.length&&rand()<.3){f.maiden={redeemCastleId:choose(o.redeemMaidens)};maidens++;return true;}return false;
}
for(const profile of selected){
 const seed="messages:"+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,seed,players:Array.from({length:profile.playerCount},(_,i)=>({id:"p"+i,name:"P"+i}))});
 while(session.state.phase==="playing"){
  const s=session.state,p=s.players[s.currentPlayerIndex];if(++steps>30000)throw new Error("Unbounded game");
  const obs=publicOfficialState(session);if(s.circus){assert.deepEqual([...s.circus.deck,...(s.circus.active?[s.circus.active.value]:[]),...s.circus.revealed.map(r=>r.value)].sort((a,b)=>a-b),PERFORMANCE_INVENTORY.slice().sort((a,b)=>a-b));assert.equal(obs.circus.deck,undefined);assert.equal(obs.circus.active?.value,undefined);}if(s.sheep){assert.deepEqual([...s.sheep.bag,...s.sheep.shepherds.flatMap(h=>h.tokens)].sort((a,b)=>a-b),FLOCK_INVENTORY.slice().sort((a,b)=>a-b));assert.equal(obs.sheep.bag,undefined);assert.equal(obs.sheep.seed,undefined);assert.equal(obs.sheep.coveredHillCards,undefined);}assert.equal(obs.messages.cardCount,8);assert.ok(!Object.hasOwn(obs.messages,"deck"));assert.ok(!Object.hasOwn(obs.messages,"stage"));
  assert.equal(new Set([...s.messages.deck,...(s.messages.stage?.activeCard?[s.messages.stage.activeCard]:[])]).size,8);
  for(const player of s.players){const marker=s.messages.markers[player.id];const unallocated=(s.messages.stage?.queue??[]).filter(a=>a.playerId===player.id).reduce((n,a)=>n+a.points,0);assert.equal(marker.main+marker.courier+unallocated+s.messages.awards.filter(a=>a.playerId===player.id).reduce((n,a)=>n+a.points,0),player.score);
   const on=[...Object.values(s.board).flatMap(followersAt),...(s.buildings?.castles??[]).map(c=>c.figure).filter(Boolean),...Object.values(s.count?.districts??{}).flat(),...(s.count?.pending?.released??[])].filter(m=>m.playerId===player.id);
   assert.equal(player.meeplesLeft+on.filter(m=>!m.piece).length+(s.flying?.pending?.actorId===player.id&&s.flying.pending.piece==="normal"?1:0)+Object.values(s.siege?.posts??{}).flatMap(q=>[...q.row,...q.farmers]).filter(id=>id===player.id).length+(s.circus?.acrobats??[]).filter(q=>q.playerId===player.id).length,7+(s.siege?2:0)+(s.circus&&profile.edition==="modern-2025"?2:0));if(player.bigLeft!==undefined)assert.equal(player.bigLeft+on.filter(m=>m.piece==="big").length+(s.flying?.pending?.actorId===player.id&&s.flying.pending.piece==="big"?1:0),1);if(player.abbotLeft!==undefined)assert.equal(player.abbotLeft+on.filter(m=>m.piece==="abbot").length,1);
   const transfers=[...(s.civic?.transfers??[]).map(t=>t.piece),...(s.civic?.pending?.kind==="transfer"?[s.civic.pending.piece]:[])].filter(q=>q.playerId===player.id);
   for(const piece of ["mayor","wagon","messenger","scarecrow"])if(player[piece+"Left"]!==undefined)assert.equal(player[piece+"Left"]+on.filter(m=>m.piece===piece).length+transfers.filter(q=>q.piece===piece).length,1,piece);
   if(player.ringmasterLeft!==undefined)assert.equal(player.ringmasterLeft+on.filter(m=>m.piece==="ringmaster").length+(s.flying?.pending?.actorId===player.id&&s.flying.pending.piece==="ringmaster"?1:0),1);
   if(s.sheep)assert.equal(player.shepherdLeft+s.sheep.shepherds.filter(h=>h.playerId===player.id).length,1);
   if(player.barnLeft!==undefined)assert.equal(player.barnLeft+s.civic.barns.filter(b=>b.playerId===player.id).length,1);
  }
  if(s.ruleset.expansions.includes("traders-builders"))for(const p of s.players){const pieces=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);assert.equal(p.pigLeft+pieces.filter(m=>m.type==="pig").length,1);assert.equal(p.builderLeft+pieces.filter(m=>m.type==="builder").length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0)+(s.joust?.returnBuilderTo===p.id?1:0),1);}
  const so=getOfficialSheepOptions(s);
  if(so?.kind==="follower"){const f={};
   if(s.buildings&&p.meeplesLeft>0&&optionalBuilding(so.buildings,f,rand,choose)){}
   else if(so.flying?.length&&rand()<.8){f.fly=choose(so.flying);flights++;}
   else if(so.circus?.pyramids?.length&&rand()<.8){f.scorePyramid=choose(so.circus.pyramids);pyramids++;}
   else if(so.circus?.portalAcrobats?.length&&rand()<.6){f.portalAcrobat=choose(so.circus.portalAcrobats);acrobats++;}
   else if(so.circus?.acrobats?.length&&rand()<.65){f.acrobat=choose(so.circus.acrobats);acrobats++;}
   else if(so.portalShepherds?.length&&rand()<.4){f.portalShepherd=choose(so.portalShepherds);shepherds++;}
   else if(so.shepherds.length&&rand()<.6){f.shepherd=choose(so.shepherds);shepherds++;}
   else if(so.barns?.length&&rand()<.4){f.barn=choose(so.barns);classicBarns++;}
   else if(so.tower?.watchmen?.length&&rand()<.5){f.towerAction={kind:"watch",...choose(so.tower.watchmen)};watchmen++;}
   else if(so.fantasy?.portal?.length&&rand()<.5){f.portalMeeple=choose(so.fantasy.portal);portals++;}
   else if(so.fantasy?.princess?.length&&rand()<.35)f.princessRemoval=choose(so.fantasy.princess);
   else if(so.fantasy?.fairy?.length&&rand()<.25)f.fairyTarget=choose(so.fantasy.fairy);
   else if(so.meeples.length&&rand()<.85){f.meeple=choose(so.meeples);const opts=so.specialsByMeeple?.find(q=>q.meeple.type===f.meeple.type&&q.meeple.segmentId===f.meeple.segmentId&&q.meeple.piece===f.meeple.piece)?.options;if(opts?.length&&rand()<.8){f.special=choose(opts);specials++;}}
   else if(so.recallAbbot&&rand()<.4)f.recallAbbot=true;
   else if(so.specials?.length&&rand()<.7){f.special=choose(so.specials);specials++;}
   if(s.siege){const def=getOfficialSiegeDefenseOptions(s,f);if(def.length&&rand()<.8){f.siegeDefense=choose(def);siegeInvestments++;}}
   session=submitOfficialMove(session,obs.decisionActorId,{sheepFollower:f});continue;
  }
  if(so?.kind==="flock"){const choice=so.options.includes("grow")&&rand()<.55?"grow":"herd";session=submitOfficialMove(session,obs.decisionActorId,{sheepChoice:choice});if(choice==="grow")grows++;else herds++;continue;}
  if(s.buildings?.pending){const q=s.buildings.pending;const action={castleAction:q.kind==="classic-castle"?{build:true}:{featureKey:choose(q.options).key}};if(action.castleAction.build)builtCastles++;session=submitOfficialMove(session,obs.decisionActorId,action);continue;}
  if(s.bazaar?.pending){const q=s.bazaar.pending;assert.equal(q.kind,"draft");session=submitOfficialMove(session,obs.decisionActorId,{bazaarAction:{cardId:choose(q.options).cardId}});bazaars++;continue;}
  if(s.siege?.pending){const q=s.siege.pending;const action={siegeAction:q.kind==="choose-post"?{post:choose(q.options)}:{victim:choose(q.options)}};if(q.kind!=="choose-post")siegeVictims++;session=submitOfficialMove(session,obs.decisionActorId,action);continue;}
  if(s.joust?.riverPending){const o=getOfficialJoustRiverOptions(s,obs.decisionActorId),choice=choose(o.options),opts=choice.nominationOptions??[],nom=opts.length?choose(opts):null;session=submitOfficialMove(session,obs.decisionActorId,{joustRiverInsertion:{choice,nomination:nom?{...nom,emblem:choose(nom.emblems)}:null}});riverInsertions++;if(nom)nominations++;continue;}
  if(s.joust?.pending){const o=joustRevealOptions(s,obs.decisionActorId);session=submitOfficialMove(session,obs.decisionActorId,{joustReveal:choose(o.options)});joustReveals++;continue;}
  if(getOfficialCountOptions(s)){const c=getOfficialCountOptions(s);let action;
   if(c.kind==="entry"){const o=rand()<.9?choose(c.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(c.districts)}:null}};if(o)countEntries++;}
   else if(c.kind==="feature-order")action={countAction:{kind:"feature-order",key:choose(c.options).key}};
   else if(c.kind==="release"){const choices=c.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(c.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}
   else if(c.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(c.figures).uid,target:choose(c.targets)}}};marketReleases++;}
   else throw new Error("Unknown Count decision");session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.civic?.pending){const q=s.civic.pending;let action;
   if(q.kind==="personal"){action={usePersonal:q.mustPlace||rand()<.25};if(action.usePersonal)personal++;}
   else if(q.kind==="enclosure"){const d=choose(q.decisions);action={civicEnclosure:{source:d.source,choice:d.kind==="mayor"?(d.options.length?choose(d.options):null):choose(d.options)}};civicEnclosures++;}
   else if(q.kind==="transfer"){action={civicTransfer:rand()<.8?choose(q.options):null};civicTransfers++;}
   else if(q.kind==="follower"){const o=getOfficialCivicOptions(s),f={};
    if(s.buildings&&s.players[s.currentPlayerIndex].meeplesLeft>0&&optionalBuilding(o.buildings,f,rand,choose)){}
    else if(o.circus?.pyramids?.length&&rand()<.8){f.scorePyramid=choose(o.circus.pyramids);pyramids++;}
    else if(o.circus?.portalAcrobats?.length&&rand()<.6){f.portalAcrobat=choose(o.circus.portalAcrobats);acrobats++;}
    else if(o.circus?.acrobats?.length&&rand()<.65){f.acrobat=choose(o.circus.acrobats);acrobats++;}
    else if(o.flying?.length&&rand()<.8){f.fly=choose(o.flying);flights++;}
    else if(o.tower?.watchmen?.length&&rand()<.55){f.towerAction={kind:"watch",...choose(o.tower.watchmen)};watchmen++;}
    else if(o.fantasy?.portal?.length&&rand()<.5){f.portalMeeple=choose(o.fantasy.portal);portals++;}
    else if(o.meeples.length&&rand()<.85)f.meeple=choose(o.meeples);
    else if(o.recallAbbot&&rand()<.4)f.recallAbbot=true;
    const sp=f.maiden?[]:getOfficialCivicOptions(s,f).specials;if(sp.length&&rand()<.8){f.special=choose(sp);specials++;}if(s.siege){const def=getOfficialSiegeDefenseOptions(s,f);if(def.length&&rand()<.8){f.siegeDefense=choose(def);siegeInvestments++;}}action={civicFollower:f};
   }else throw new Error("Unknown Civic decision");
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.tower?.pending){const q=s.tower.pending;assert.equal(q.kind,"tower-growth");session=submitOfficialMove(session,obs.decisionActorId,{towerGrowth:q.options.slice(0,q.count)});towerGrowths++;continue;}
  if(s.fantasy?.pending||s.pendingFairy){const q=s.pendingFairy;let action;if(q){action={chooseFairy:rand()<.8?choose(q.options):null};if(action.chooseFairy)fairies++;}else{const d=dragonDecision(s);action=d.kind==="return-hoard"?{dragonHoard:choose(d.options)}:{dragonDirection:choose(d.options)};dragonSteps++;}session=submitOfficialMove(session,obs.decisionActorId,action);continue;}
  if(s.pendingPigChoices?.length){assert.equal(getOfficialMessageOptions(s),null);session=submitOfficialMove(session,obs.decisionActorId,{returnFarmer:rand()<.5});pigChoices++;continue;}
  if(s.bonusTurn&&!s.messages.pending&&!s.flying?.pending)builderTurns++;
  if(s.flying?.pending){const q=s.flying.pending;assert.equal(getOfficialMessageOptions(s),null);
   session=submitOfficialMove(session,q.actorId,{flightLanding:choose(q.spots)});landings++;continue;}
  const msg=getOfficialMessageOptions(s);
  if(msg){
   assert.deepEqual(obs.messages.pending,msg);assert.equal(obs.decisionActorId,msg.actorId);
   assert.throws(()=>submitOfficialMove(session,"wrong",{messageAction:{kind:"fallback"}}));
   assert.throws(()=>applyMove(s,{x:999,y:999,rotation:0,meeple:null}));
   let action;
   if(msg.kind==="allocate"){
    const markers=obs.messages.markers[msg.actorId];
    const can=m=>{const target=markers[m]+msg.points;return target%5===0&&(profile.edition!=="classic-2.1"||!s.players.some(pl=>pl.id!==msg.actorId&&Object.values(obs.messages.markers[pl.id]).some(v=>v%50===target%50)));};
    action={kind:"allocate",marker:msg.actorId===p.id?msg.markers.find(can)??choose(msg.markers):choose(msg.markers)};allocations++;
   }else{
    draws++;cardCounts[profile.edition+":"+msg.card]=(cardCounts[profile.edition+":"+msg.card]??0)+1;
    const usable=msg.options.filter(o=>o.kind!=="fallback"&&(o.points??3)>=2);
    action=usable.length&&rand()<.8?choose(usable):msg.card===8&&msg.options.some(o=>o.kind==="return-only")&&rand()<.5?choose(msg.options.filter(o=>o.kind==="return-only")):{kind:"fallback"};
    if(action.kind==="extra-turn")extraTurns++;
    if(action.kind==="return-only"||action.kind==="score-return"){returned++;if(action.kind==="return-only")minority++;}
    if(s.messages.stage.reward)chains++;
   }
   session=submitOfficialMove(session,msg.actorId,{messageAction:action});continue;
  }
  const choices=getValidPlacements(s);assert.ok(choices.length);
  const compact=choices.filter(q=>Math.abs(q.x)+Math.abs(q.y)<9),pool=compact.length&&rand()<.8?compact:choices;
  // Sample visible placement previews only; prefer a completed own feature.
  let pick=choose(pool);if(!s.civic&&!s.joust&&!s.siege&&!s.buildings&&!s.sheep&&!s.circus&&rand()<.7){let best=-1;for(const q of Array.from({length:Math.min(10,pool.length)},()=>choose(pool))){const z=previewMove(obs,{...q,meeple:null}).scoreDelta[p.id];if(z>best){best=z;pick=q;}}}
  const nomination=move=>{if(!s.joust)return move;const opts=getOfficialJoustNominationOptions(s,{x:move.x,y:move.y,rotation:move.rotation,...(move.flip!==undefined?{flip:move.flip}:{})},p.id);if(opts.length&&rand()<.8){const q=choose(opts);nominations++;return {...move,joustNomination:{...q,emblem:choose(q.emblems)}};}return move;};
  if(s.joust?.prizeActive){session=submitOfficialMove(session,p.id,nomination({...pick,meeple:null}));joustPrizes++;continue;}
  if(s.sheep||s.civic&&profile.edition==="modern-2025"){session=submitOfficialMove(session,p.id,nomination(pick));continue;}
  const spots=getValidMeepleSpots(s,pick);
  let move={...pick,meeple:spots.length&&rand()<.85?choose(spots):null};if(!move.meeple&&canRecallAbbot(s,pick)&&rand()<.6)move.recallAbbot=true;
  if(s.buildings&&p.meeplesLeft>0){const f={...pick};if(optionalBuilding(getOfficialBuildingOptions(s,pick),f,rand,choose)){session=submitOfficialMove(session,p.id,nomination(f));continue;}}
  if(s.circus){const o=getOfficialCircusOptions(s,pick);let f=null;if(o.pyramids?.length&&rand()<.8){f={...pick,scorePyramid:choose(o.pyramids)};pyramids++;}else if(o.portalAcrobats?.length&&rand()<.6){f={...pick,portalAcrobat:choose(o.portalAcrobats)};acrobats++;}else if(o.acrobats?.length&&rand()<.65){f={...pick,acrobat:choose(o.acrobats)};acrobats++;}if(f){session=submitOfficialMove(session,p.id,nomination(f));continue;}}
  if(s.flying){const opts=getOfficialFlightOptions(s,pick);if(opts.length&&rand()<.8){move={...pick,fly:choose(opts)};flights++;session=submitOfficialMove(session,p.id,nomination(move));continue;}}
  if(s.fantasy){const opts=getClassicFantasyOptions(s,pick);if(opts.portal?.length&&rand()<.6){move={...pick,portalMeeple:choose(opts.portal)};portals++;}else if(opts.princess?.length&&rand()<.5)move={...pick,princessRemoval:choose(opts.princess)};else if(opts.fairy?.length&&rand()<.25)move={...pick,fairyTarget:choose(opts.fairy)};}
  if(s.tower&&rand()<.55){const opts=getOfficialTowerOptions(s,pick);if(opts.watchmen?.length){move={...pick,towerAction:{kind:"watch",...choose(opts.watchmen)}};watchmen++;}}
  if(s.civic&&profile.edition==="classic-2.1"&&rand()<.45){const opts=getOfficialCivicOptions(s,pick).barns;if(opts?.length){move={...pick,barn:choose(opts)};classicBarns++;}}
  if(s.ruleset.expansions.includes("traders-builders")&&rand()<.8){const opts=getValidSpecialSpots(s,move);if(opts.length){move.special=choose(opts);specials++;}}
  if(s.siege){const def=getOfficialSiegeDefenseOptions(s,move);if(def.length&&rand()<.8){move.siegeDefense=choose(def);siegeInvestments++;}}
  if(!s.civic&&!s.joust&&!s.siege&&!s.buildings&&!s.sheep&&!s.circus&&steps%17===0){const alt=structuredClone(s);alt.messages.deck.reverse();assert.deepEqual(previewMove(s,move),previewMove(alt,move));assert.deepEqual(previewMove(s,move),previewMove(obs,move));previews++;}
  session=submitOfficialMove(session,p.id,nomination(move));
 }
 const final=session.state;assert.equal(final.messages.finalized,true);assert.equal(final.messages.pending,null);
 for(const p of final.players){assert.deepEqual(final.messages.markers[p.id],{main:p.score,courier:0});}
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,final);games++;console.log("passed",profile.edition,profile.playerCount,profile.expansions.join("+"));
}
console.log(JSON.stringify({games,steps,allocations,draws,extraTurns,returned,chains,previews,minority,cardCounts,flights,landings,pigChoices,specials,builderTurns,dragonSteps,fairies,portals,watchmen,towerGrowths,personal,civicEnclosures,civicTransfers,classicBarns,countEntries,countReleases,marketReleases,nominations,joustReveals,joustPrizes,riverInsertions,siegeInvestments,siegeVictims,builtCastles,builtBarns,maidens,bazaars,shepherds,grows,herds,acrobats,pyramids}));

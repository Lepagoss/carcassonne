import assert from "node:assert/strict";
import {enumerateFlyingProfiles,enumerateFlyingTraderProfiles,enumerateFlyingDragonProfiles,enumerateFlyingTowerProfiles,enumerateFlyingCivicProfiles,enumerateFlyingCountProfiles,enumerateFlyingJoustProfiles,enumerateFlyingSiegeProfiles,enumerateFlyingBuildingProfiles,enumerateFlyingBuildingDraftProfiles,enumerateFlyingSheepProfiles,enumerateFlyingCircusProfiles,enumerateFlyingComplexProfiles,FLYING_COMPLEX_GROUPS,offlineProfile,profileDigest} from "../src/engine/official-profile.js";
import {createOfficialBaseGame,applyMove,getOfficialFlightOptions,previewOfficialPlacement,getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getOfficialCountOptions,getOfficialJoustNominationOptions,getOfficialJoustRiverOptions,getOfficialSiegeDefenseOptions,getOfficialSheepOptions,getOfficialCircusOptions} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {getValidMeepleSpots} from "../src/engine/meeples.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {getValidSpecialSpots} from "../src/engine/traders.js";
import {followersAt,specialsAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {getOfficialBuildingOptions} from "../src/engine/building-stage.js";
import {joustRevealOptions} from "../src/engine/joust-protocol.js";
import {dragonDecision} from "../src/engine/dragon-rules.js";
import {flightLandingOptions,blockedFlightLandings} from "../src/engine/flying-rules.js";
assert.throws(()=>createOfficialBaseGame({edition:"classic-2.1",expansions:["flying-machines"]}));
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["flying-machines","circus-artists"],experimentalFlying:true}));
const profiles=process.env.FLY_COMPLEX?enumerateFlyingComplexProfiles(process.env.FLY_COMPLEX):process.env.FLY_CIRCUS?enumerateFlyingCircusProfiles():process.env.FLY_SHEEP?enumerateFlyingSheepProfiles():process.env.FLY_DRAFT?enumerateFlyingBuildingDraftProfiles():process.env.FLY_BUILD?enumerateFlyingBuildingProfiles():process.env.FLY_SIEGE?enumerateFlyingSiegeProfiles():process.env.FLY_JOUST?enumerateFlyingJoustProfiles():process.env.FLY_COUNT?enumerateFlyingCountProfiles():process.env.FLY_CIVIC?enumerateFlyingCivicProfiles():process.env.FLY_TOWER?enumerateFlyingTowerProfiles():process.env.FLY_DRAGON?enumerateFlyingDragonProfiles():process.env.FLY_TRADER?enumerateFlyingTraderProfiles():enumerateFlyingProfiles();
assert.equal(profiles.length,process.env.FLY_COMPLEX?FLYING_COMPLEX_GROUPS[process.env.FLY_COMPLEX]:process.env.FLY_CIRCUS?1152:process.env.FLY_SHEEP?1152:process.env.FLY_DRAFT?576:process.env.FLY_BUILD?1152:process.env.FLY_SIEGE?864:process.env.FLY_JOUST?576:process.env.FLY_COUNT?6336:process.env.FLY_CIVIC?576:process.env.FLY_TOWER?288:process.env.FLY_DRAGON?144:72);
const selected=profiles.slice(Number(process.env.FLY_START??0),Number(process.env.FLY_START??0)+Number(process.env.FLY_LIMIT??profiles.length));
const keys=new Set();
for(const p of (process.env.FLY_PROFILE_ONLY?profiles:selected)){const key=await profileDigest(p);assert.ok(!keys.has(key));keys.add(key);}
if(process.env.FLY_PROFILE_ONLY){assert.equal(keys.size,profiles.length);console.log(JSON.stringify({profileIdentities:keys.size}));process.exit(0);}
function optionalBuilding(o,f,rand,choose){
 if(o?.castles?.length&&rand()<.55){const c=choose(o.castles);f.building={kind:"castle",target:c.cells[0]};return true;}
 if(o?.barns?.length&&rand()<.55){const b=choose(o.barns),m=choose(b.farmers);f.building={kind:"barn",vertex:{x:b.x,y:b.y},farmer:{x:m.x,y:m.y,segmentId:m.segmentId,...(m.uid?{uid:m.uid}:{})}};return true;}
 return false;
}
let games=0,steps=0,rolls=0,landings=0,misses=0,big=0,occupied=0,pigChoices=0,specials=0,bonusTurns=0,dragonSteps=0,fairies=0,portals=0,floorActions=0,watchmen=0,ransoms=0,captures=0,personal=0,civicEnclosures=0,civicTransfers=0,classicBarns=0,countEntries=0,countReleases=0,marketReleases=0,nominations=0,joustReveals=0,joustPrizes=0,riverInsertions=0,siegeInvestments=0,siegeVictims=0,bridges=0,builtCastles=0,builtBarns=0,maidens=0,bazaars=0,shepherds=0,grows=0,herds=0,acrobats=0,pyramids=0,ringFlights=0;
for(const profile of profiles.slice(Number(process.env.FLY_START??0),Number(process.env.FLY_START??0)+Number(process.env.FLY_LIMIT??profiles.length))){
 assert.equal(offlineProfile(profile).trainingEligible,false);
 const seed="flying:"+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,seed,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i,id:"p"+i}))});
 while(session.state.phase==="playing"){
  const s=session.state,p=s.players[s.currentPlayerIndex],actor=p.id;let move;
  assert.ok(++steps<600000);
  const defs=tileDefinitions(s);
  for(const player of s.players){
   const onBoard=[...Object.values(s.board).flatMap(followersAt),...Object.values(s.count?.districts??{}).flat(),...(s.buildings?.castles??[]).map(c=>c.figure).filter(Boolean),...(s.count?.pending?.released??[])].filter(m=>m.playerId===player.id);
   for(const [piece,key,count] of [["normal","meeplesLeft",s.ruleset.edition==="classic-2.1"?7:7+(s.siege?2:0)+(s.circus?2:0)],["big","bigLeft",1],["abbot","abbotLeft",1],["ringmaster","ringmasterLeft",1]]){
    if(player[key]===undefined)continue;
    const reserve=s.flying.pending?.actorId===player.id&&s.flying.pending.piece===piece?1:0;
    assert.equal(player[key]+onBoard.filter(m=>(m.piece??"normal")===piece).length+reserve+(piece==="normal"?Object.values(s.siege?.posts??{}).flatMap(q=>[...q.row,...q.farmers]).filter(id=>id===player.id).length+(s.circus?.acrobats??[]).filter(a=>a.playerId===player.id).length:0)+(s.tower?.prisoners??[]).filter(q=>q.ownerId===player.id&&q.piece===piece).length,count,key);
   }
  }
  if(s.ruleset.expansions.includes("traders-builders"))for(const p of s.players){const pieces=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);assert.equal(p.pigLeft+pieces.filter(m=>m.type==="pig").length,1);assert.equal(p.builderLeft+pieces.filter(m=>m.type==="builder").length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0)+(s.joust?.returnBuilderTo===p.id?1:0),1);}
  if(s.sheep)for(const p of s.players)assert.equal(p.shepherdLeft+s.sheep.shepherds.filter(h=>h.playerId===p.id).length,1);
  const obs=publicOfficialState(session,actor);
  assert.ok(!Object.hasOwn(obs.flying,"seed"));assert.ok(!Object.hasOwn(obs.flying,"nextUid"));
  const so=getOfficialSheepOptions(s);
  if(so?.kind==="follower"){
   const f={};if(so.flying?.length){if(optionalBuilding(so.buildings,f,rand,choose)){if(f.building.kind==="castle")builtCastles++;else builtBarns++;}f.fly=choose(so.flying);if(f.fly==="ringmaster")ringFlights++;rolls++;if(f.fly==="big")big++;assert.deepEqual(getOfficialFlightOptions(s),so.flying);}
   else if(optionalBuilding(so.buildings,f,rand,choose)){if(f.building.kind==="castle")builtCastles++;else builtBarns++;}
   else if(so.buildings?.redeemMaidens?.length&&rand()<.3){f.maiden={redeemCastleId:choose(so.buildings.redeemMaidens)};maidens++;}
   else if(so.circus?.pyramids?.length&&rand()<.85){f.scorePyramid=choose(so.circus.pyramids);pyramids++;}
   else if(so.circus?.portalAcrobats?.length&&rand()<.6){f.portalAcrobat=choose(so.circus.portalAcrobats);acrobats++;}
   else if(so.circus?.acrobats?.length&&rand()<.6){f.acrobat=choose(so.circus.acrobats);acrobats++;}
   else if(so.portalShepherds?.length&&rand()<.3){f.portalShepherd=choose(so.portalShepherds);shepherds++;}
   else if(so.shepherds.length&&rand()<.55){f.shepherd=choose(so.shepherds);shepherds++;}
   else if(so.barns?.length&&rand()<.4){f.barn=choose(so.barns);classicBarns++;}
   else if(so.tower?.floors?.length&&rand()<.3){const q=choose(so.tower.floors),capture=q.captures?.length&&rand()<.8?choose(q.captures):null;f.towerAction={kind:"floor",x:q.x,y:q.y,...(capture?{capture}:{})};floorActions++;}
   else if(so.tower?.watchmen?.length&&rand()<.3){f.towerAction={kind:"watch",...choose(so.tower.watchmen)};watchmen++;}
   else if(so.fantasy?.portal?.length&&rand()<.5){f.portalMeeple=choose(so.fantasy.portal);portals++;}
   else if(so.fantasy?.princess?.length&&rand()<.4)f.princessRemoval=choose(so.fantasy.princess);
   else if(so.fantasy?.fairy?.length&&rand()<.2)f.fairyTarget=choose(so.fantasy.fairy);
   else if(so.meeples.length&&rand()<.8){f.meeple=choose(so.meeples);const opts=so.specialsByMeeple?.find(q=>q.meeple.type===f.meeple.type&&q.meeple.segmentId===f.meeple.segmentId&&q.meeple.piece===f.meeple.piece)?.options;if(opts?.length&&rand()<.7){f.special=choose(opts);specials++;}}
   else if(so.recallAbbot&&rand()<.4)f.recallAbbot=true;
   else if(so.specials?.length&&rand()<.7){f.special=choose(so.specials);specials++;}
   if(s.siege){const def=getOfficialSiegeDefenseOptions(s,f);if(def.length&&rand()<.8){f.siegeDefense=choose(def);siegeInvestments++;}}
   const next=submitOfficialMove(session,obs.decisionActorId,{sheepFollower:f});if(f.fly&&!next.state.flying.pending)misses++;session=next;continue;
  }
  if(so?.kind==="flock"){const choice=so.options.includes("grow")&&rand()<.6?"grow":"herd";session=submitOfficialMove(session,obs.decisionActorId,{sheepChoice:choice});if(choice==="grow")grows++;else herds++;continue;}
  if(s.buildings?.pending){const q=s.buildings.pending;const action={castleAction:q.kind==="classic-castle"?{build:true}:{featureKey:choose(q.options).key}};if(action.castleAction.build)builtCastles++;session=submitOfficialMove(session,obs.decisionActorId,action);continue;}
  if(s.bazaar?.pending){const q=s.bazaar.pending;const action={bazaarAction:q.kind==="draft"?{cardId:choose(q.options).cardId}:q.kind==="choose"?{cardId:choose(q.options).cardId,bid:Math.floor(rand()*3)}:q.kind==="bid"?{bid:rand()<.4?q.bid+1:null}:{buy:rand()<.5}};session=submitOfficialMove(session,obs.decisionActorId,action);bazaars++;continue;}
  if(s.siege?.pending){const q=s.siege.pending;const action={siegeAction:q.kind==="choose-post"?{post:choose(q.options)}:{victim:choose(q.options)}};if(q.kind!=="choose-post")siegeVictims++;session=submitOfficialMove(session,obs.decisionActorId,action);continue;}
  if(s.joust?.riverPending){const o=getOfficialJoustRiverOptions(s,obs.decisionActorId),choice=choose(o.options),opts=choice.nominationOptions??[],nom=opts.length?choose(opts):null;session=submitOfficialMove(session,obs.decisionActorId,{joustRiverInsertion:{choice,nomination:nom?{...nom,emblem:choose(nom.emblems)}:null}});riverInsertions++;if(nom)nominations++;continue;}
  if(s.joust?.pending){const o=joustRevealOptions(s,obs.decisionActorId);session=submitOfficialMove(session,obs.decisionActorId,{joustReveal:choose(o.options)});joustReveals++;continue;}
  if(getOfficialCountOptions(s)){
   const c=getOfficialCountOptions(s);let action;
   if(c.kind==="entry"){const o=rand()<.9?choose(c.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(c.districts)}:null}};if(o)countEntries++;}
   else if(c.kind==="feature-order")action={countAction:{kind:"feature-order",key:choose(c.options).key}};
   else if(c.kind==="release"){const choices=c.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(c.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}
   else if(c.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(c.figures).uid,target:choose(c.targets)}}};marketReleases++;}
   else throw new Error("Unknown Count decision");
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.civic?.pending){
   const q=s.civic.pending;let action;
   if(q.kind==="personal"){action={usePersonal:q.mustPlace||rand()<.25};if(action.usePersonal)personal++;}
   else if(q.kind==="enclosure"){const d=choose(q.decisions);action={civicEnclosure:{source:d.source,choice:d.kind==="mayor"?(d.options.length?choose(d.options):null):choose(d.options)}};civicEnclosures++;}
   else if(q.kind==="transfer"){action={civicTransfer:rand()<.8?choose(q.options):null};civicTransfers++;}
   else if(q.kind==="follower"){
    const o=getOfficialCivicOptions(s),f={};
    if(o.flying?.length){if(optionalBuilding(o.buildings,f,rand,choose)){if(f.building.kind==="castle")builtCastles++;else builtBarns++;}f.fly=choose(o.flying);if(f.fly==="ringmaster")ringFlights++;rolls++;if(f.fly==="big")big++;assert.deepEqual(getOfficialFlightOptions(s),o.flying);}
    else if(o.circus?.pyramids?.length&&rand()<.85){f.scorePyramid=choose(o.circus.pyramids);pyramids++;}
    else if(o.circus?.portalAcrobats?.length&&rand()<.6){f.portalAcrobat=choose(o.circus.portalAcrobats);acrobats++;}
    else if(o.circus?.acrobats?.length&&rand()<.6){f.acrobat=choose(o.circus.acrobats);acrobats++;}
    else if(optionalBuilding(o.buildings,f,rand,choose)){if(f.building.kind==="castle"){builtCastles++;if(!o.buildings.castles.find(c=>c.cells.some(q=>q.x===f.building.target.x&&q.y===f.building.target.y&&q.segmentId===f.building.target.segmentId))?.figure&&s.players[s.currentPlayerIndex].meeplesLeft>0&&rand()<.4){f.maiden="place";maidens++;}}else builtBarns++;}
    else if(o.buildings?.redeemMaidens?.length&&rand()<.3){f.maiden={redeemCastleId:choose(o.buildings.redeemMaidens)};maidens++;}
    else if(o.tower?.watchmen?.length&&rand()<.35){f.towerAction={kind:"watch",...choose(o.tower.watchmen)};watchmen++;}
    else if(o.fantasy?.portal?.length&&rand()<.5){f.portalMeeple=choose(o.fantasy.portal);portals++;}
    else if(o.meeples.length&&rand()<.8)f.meeple=choose(o.meeples);
    else if(o.recallAbbot&&rand()<.4)f.recallAbbot=true;
    const sp=f.maiden?[]:getOfficialCivicOptions(s,f).specials;if(f.fly)assert.deepEqual(sp,[]);if(sp.length&&rand()<.8){f.special=choose(sp);specials++;}
    if(s.siege){const def=getOfficialSiegeDefenseOptions(s,f);if(f.fly)assert.deepEqual(def,[]);if(def.length&&rand()<.8){f.siegeDefense=choose(def);siegeInvestments++;}}action={civicFollower:f};
   }else throw new Error("Unknown Civic decision");
   const next=submitOfficialMove(session,obs.decisionActorId,action);if(action.civicFollower?.fly&&!next.state.flying.pending)misses++;session=next;continue;
  }
  if(s.tower?.pending||s.pendingRansom){
   let action;if(s.pendingRansom){action={ransomPrisonerId:rand()<.7?choose(s.pendingRansom.options):null};if(action.ransomPrisonerId)ransoms++;}
   else{const q=s.tower.pending;action=q.kind==="tower-growth"?{towerGrowth:q.options.slice(0,q.count)}:{exchangePrisonerId:choose(q.options)};}
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.fantasy?.pending||s.pendingFairy){
   let action;if(s.pendingFairy){const a=s.pendingFairy.options.find(q=>q.uid?.startsWith("flight-"));action={chooseFairy:a??(rand()<.8?choose(s.pendingFairy.options):null)};if(action.chooseFairy)fairies++;}
   else{const q=dragonDecision(s);action=q.kind==="return-hoard"?{dragonHoard:choose(q.options)}:{dragonDirection:choose(q.options)};dragonSteps++;}
   session=submitOfficialMove(session,obs.decisionActorId,action);continue;
  }
  if(s.pendingPigChoices?.length){session=submitOfficialMove(session,obs.decisionActorId,{returnFarmer:rand()<.5});pigChoices++;continue;}
  if(s.flying.pending){
   const pending=s.flying.pending;
   assert.equal(s.currentTileId,null);
   assert.deepEqual(obs.flying.pending,pending);
   assert.throws(()=>submitOfficialMove(session,"wrong",{flightLanding:pending.spots[0]}));
   assert.throws(()=>submitOfficialMove(session,actor,{flightLanding:{...pending.spots[0],segmentId:"bogus"}}));
   assert.throws(()=>applyMove(s,{x:999,y:999,rotation:0,meeple:null}));
   const spot=choose(pending.spots);landings++;
   if(followersAt(s.board[spot.x+","+spot.y]).some(m=>m.segmentId===spot.segmentId))occupied++;
   move={flightLanding:spot};
  }else{
   const placements=getValidPlacements(s,s.currentTileId);assert.ok(placements.length);
   const t=defs.get(s.currentTileId);let pick=choose(placements);
   if(s.joust?.prizeActive){const nom=getOfficialJoustNominationOptions(s,pick,actor);if(nom.length&&rand()<.8){const q=choose(nom);pick={...pick,joustNomination:{...q,emblem:choose(q.emblems)}};nominations++;}session=submitOfficialMove(session,actor,{...pick,meeple:null});joustPrizes++;continue;}
   if(s.sheep||s.civic&&s.ruleset.edition==="modern-2025"){
    if(t.flightDirection&&getOfficialFlightOptions(s,pick).length){
     const ranked=placements.map(a=>{const b={...s.board,[a.x+","+a.y]:{...a,tileId:t.id,meeple:null}};return [a,[1,2,3].reduce((n,d)=>n+flightLandingOptions(b,a,d,defs,blockedFlightLandings(s)).spots.length,0)]}).sort((a,b)=>b[1]-a[1]);pick=ranked[0][0];
    }
    if(s.joust){const nom=getOfficialJoustNominationOptions(s,pick,actor);if(nom.length&&rand()<.8){const q=choose(nom);pick={...pick,joustNomination:{...q,emblem:choose(q.emblems)}};nominations++;}}
    session=submitOfficialMove(session,actor,pick);continue;
   }
   if(t.flightDirection){
    // Use public board and the odds only, never the private RNG or next roll.
    const options=getOfficialFlightOptions(s,pick);
    if(options.length){
     const ranked=placements.map(a=>{const b={...s.board,[a.x+","+a.y]:{...a,tileId:t.id,meeple:null}};return [a,[1,2,3].reduce((n,d)=>n+flightLandingOptions(b,a,d,defs,blockedFlightLandings(s)).spots.length,0)]}).sort((a,b)=>b[1]-a[1]);
     pick=ranked[0][0];const piece=choose(options);if(piece==="ringmaster")ringFlights++;
     move={...pick,fly:piece};if(s.buildings&&!pick.bridge&&optionalBuilding(getOfficialBuildingOptions(s,pick),move,rand,choose)){if(move.building.kind==="castle")builtCastles++;else builtBarns++;}rolls++;if(piece==="big")big++;
     assert.throws(()=>previewOfficialPlacement(s,move));assert.throws(()=>applyMove(s,{...move,fly:"abbot"}));
     assert.throws(()=>applyMove(s,{...move,flightLanding:{}}));
     assert.throws(()=>applyMove(s,{...move,recallAbbot:true}));assert.deepEqual(getValidSpecialSpots(s,move),[]);
    }
   }
   if(!move){
    const f=s.fantasy?getClassicFantasyOptions(s,pick):{},t=s.tower?getOfficialTowerOptions(s,pick):{},c=s.civic?getOfficialCivicOptions(s,pick):{},cir=s.circus?getOfficialCircusOptions(s,pick):{};
    if(cir.pyramids?.length&&rand()<.85){move={...pick,scorePyramid:choose(cir.pyramids)};pyramids++;}
    else if(cir.portalAcrobats?.length&&rand()<.6){move={...pick,portalAcrobat:choose(cir.portalAcrobats)};acrobats++;}
    else if(cir.acrobats?.length&&rand()<.6){move={...pick,acrobat:choose(cir.acrobats)};acrobats++;}
    else if(s.buildings&&!pick.bridge&&optionalBuilding(getOfficialBuildingOptions(s,pick),pick,rand,choose)){move={...pick};if(move.building.kind==="castle"){builtCastles++;if(!getOfficialBuildingOptions(s,pick).castles.find(c=>c.cells.some(q=>q.x===move.building.target.x&&q.y===move.building.target.y&&q.segmentId===move.building.target.segmentId))?.figure&&p.meeplesLeft>0&&rand()<.4){move.maiden="place";maidens++;}}else builtBarns++;}
    else if(c.barns?.length&&rand()<.4){move={...pick,barn:choose(c.barns)};classicBarns++;}
    else if(t.floors?.length&&rand()<.35){const q=choose(t.floors),capture=q.captures?.find(m=>m.uid?.startsWith("flight-"))??(q.captures?.length&&rand()<.8?choose(q.captures):null);move={...pick,towerAction:{kind:"floor",x:q.x,y:q.y,...(capture?{capture}:{})}};floorActions++;if(capture)captures++;}
    else if(t.watchmen?.length&&rand()<.35){move={...pick,towerAction:{kind:"watch",...choose(t.watchmen)}};watchmen++;}
    else if(f.portal?.length&&rand()<.6){move={...pick,portalMeeple:choose(f.portal)};portals++;}
    else if(f.princess?.length&&rand()<.5)move={...pick,princessRemoval:choose(f.princess)};
    else if(f.fairy?.length&&rand()<.25)move={...pick,fairyTarget:choose(f.fairy)};
    else{const spots=getValidMeepleSpots(s,pick);move={...pick,meeple:spots.length&&rand()<.85?choose(spots):null};}
    const sp=move.maiden?[]:getValidSpecialSpots(s,move);if(sp.length&&rand()<.8){move.special=choose(sp);specials++;}
   }
  }
  if(move.bridge)bridges++;
  if(s.joust&&!s.flying.pending){const nom=getOfficialJoustNominationOptions(s,{x:move.x,y:move.y,rotation:move.rotation,...(move.flip!==undefined?{flip:move.flip}:{}),...(move.bridge?{bridge:move.bridge}:{})},actor);if(nom.length&&rand()<.8){const q=choose(nom);move={...move,joustNomination:{...q,emblem:choose(q.emblems)}};nominations++;}}
  if(s.siege&&!s.flying.pending){const def=getOfficialSiegeDefenseOptions(s,move);if(move.fly)assert.deepEqual(def,[]);if(def.length&&rand()<.8){move.siegeDefense=choose(def);siegeInvestments++;}}
  const next=submitOfficialMove(session,actor,move);
  if(move.fly&&!next.state.flying.pending)misses++;
  if(next.state.bonusTurn&&!s.bonusTurn)bonusTurns++;
  session=next;
 }
 const final=session.state;assert.equal(final.flying.pending,null);
 for(const p of final.players){const on=[...Object.values(final.board).flatMap(followersAt),...Object.values(final.count?.districts??{}).flat(),...(final.buildings?.castles??[]).map(c=>c.figure).filter(Boolean)].filter(m=>m.playerId===p.id);const pr=(final.tower?.prisoners??[]).filter(q=>q.ownerId===p.id);assert.equal(p.meeplesLeft+on.filter(m=>!m.piece).length+pr.filter(q=>q.piece==="normal").length+Object.values(final.siege?.posts??{}).flatMap(q=>[...q.row,...q.farmers]).filter(id=>id===p.id).length,final.ruleset.edition==="classic-2.1"?7:7+(final.siege?2:0)+(final.circus?2:0));if(p.bigLeft!==undefined)assert.equal(p.bigLeft+on.filter(m=>m.piece==="big").length+pr.filter(q=>q.piece==="big").length,1);if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+on.filter(m=>m.piece==="abbot").length+pr.filter(q=>q.piece==="abbot").length,1);}
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,final);
 assert.equal(Object.values(final.board).filter(t=>tileDefinitions(final).get(t.tileId)?.flightDirection).length+final.discardedTiles.filter(t=>tileDefinitions(final).get(t)?.flightDirection).length+(final.hiddenRemoved??[]).filter(t=>tileDefinitions(final).get(t)?.flightDirection).length+(final.sheep?.coveredHillCards??[]).filter(t=>tileDefinitions(final).get(t)?.flightDirection).length,8);
 games++;console.log("passed",profile.edition,profile.playerCount,profile.expansions.join("+"));
}
assert.equal(rolls,landings+misses);
console.log(JSON.stringify({games,steps,rolls,landings,misses,big,occupied,pigChoices,specials,bonusTurns,dragonSteps,fairies,portals,floorActions,watchmen,ransoms,captures,personal,civicEnclosures,civicTransfers,classicBarns,countEntries,countReleases,marketReleases,nominations,joustReveals,joustPrizes,riverInsertions,siegeInvestments,siegeVictims,bridges,builtCastles,builtBarns,maidens,bazaars,shepherds,grows,herds,acrobats,pyramids,ringFlights}));

import {ferryPairs,withFerry,nearestExtendedFerries,normalizeFerryPair} from "./ferry-rules.js";
import {recordMessageAward} from "./message-ledger.js";
import {initMessageMini,beginMessageScoring,allocateMessageScore,resolveMessageAction} from "./message-mini.js";
import {flightLandingOptions,rollFlightDistance,blockedFlightLandings} from "./flying-rules.js";
import {initCircus,acrobatPlacementOptions,pyramidScoreOptions,placeAcrobat,scorePyramid,moveBigTop} from "./circus-rules.js";
import {initSheepState,shepherdOptions,farmerAllowedByShepherd,vineyardBonus,coverHill} from "./sheep-rules.js";
import {beginSheepPlacement,sheepDecision,applySheepDecision,finishSheepFollower,finishSheepScoring} from "./sheep-stage.js";
import {shouldStartBazaar,startBazaar,chooseBazaar,beginBazaarPlacements,completeBazaarPlacement,resumeBazaarBonus,beginDraftAward} from "./bazaar-stage.js";
import {classicBuildingsEnabled,advanceClassicCastles,decideClassicCastle} from "./classic-buildings-stage.js";
import {initBuildings,buildCastle,placeMaiden,redeemMaiden,buildModernBarn,scoreModernBarn,castleCoversFeature} from "./buildings-rules.js";
import {validateModernBuildingChoice,getOfficialBuildingOptions} from "./building-stage.js";
import {prepareBridgeMove,bridgeActionsEnabled} from "./bridge-overlay.js";
import {siegeFortressCells,FORTRESS_SOURCE,FORTRESS_LAKE,FORTRESS_RIVER_TIP} from "../../data/siege-setup-graph.js";
import {initSiegeState,beginSiegeDraw,chooseSiegePost,removeSiegeVictim,defensePostOptions,investDefender,resolveCounterAttack,finalSiegeScoring} from "./siege-rules.js";
import {joustRiverInsertionOptions,stageJoustRiverInsertion} from "./joust-river-placement.js";
import {joustSetupCells} from "../../data/joust-setup-graph.js";
import {initJoustProtocol,nextJoustLand,reconcileJoustNominations,joustNominationOptions,nominateJoust,beginJoustTournament,joustRevealOptions,revealJoustEmblem,prepareJoustPrize,recordJoustPrize,finishJoustNominations} from "./joust-protocol.js";
import {classicCountBoard} from "../../data/count-city-graph.js";
import {beginCountScoringPlan,countScoreOptions,selectCountScoreFeature,submitCountScoreRelease,advanceCountScoringPlan,beginCountMarket,countMarketOptions,submitCountMarketRelease,finishCountMarket,countBarnScoringFeatures} from "./count-stages.js";
import {createClassicRiverII} from "./classic-river-ii.js";
// @ts-check
import {DOUBLE_LAKE_A,DOUBLE_LAKE_FLIP,DOUBLE_LAKE_B,lakeFootprint} from "../../data/tiles-dragon-river.js";
import {footprintCells} from "./multi-tile-placement.js";
import {createDoubleRiver,putDoubleLake} from "./double-river.js";
import { BASE_TILES } from "../../data/tiles-base.js";
import { createDeck, createLandDeck, drawPlayableTile, drawOfficialPlayableTile,shuffle,seededRandom } from "./deck.js";
import { EngineError } from "./errors.js";
import { coordKey,getNeighbor,rotateDir } from "./geometry.js";
import { validateMove,getValidMeepleSpots } from "./meeples.js";
import { inspectFeatures,scoreCompleted, finishGame } from "./scoring.js";
import {initCountState,updateKingRobber,kingRobberCandidates,applyKingRobberCandidates,countDistrictOptions,countEntryAllowed,placeCountFigure,countReleaseOptions} from "./count-rules.js";
import { normalizeRuleset, supportsCircusFerries } from "./ruleset-config.js";
import { createRiver, riverStep } from "./river.js";
import { getValidPlacements,validatePlacement } from "./placements.js";
import { tileDefinition,tileDefinitions } from "./tile-registry.js";
import { followersAt,removeFollower,addFollower,followerSupplyKey } from "./pieces.js";
import { initDragonState,placeVolcanoOrHoard,beginClassicMovement,beginModernMovement,returnHeldDragon,removeModernFive,applyDragonDecision,dragonDecision,assignFairy,classicFairyStartBonus,princessTargets,removePrincessTarget,remotePortalOptions,drawClassicWithDeferral,reinsertDeferred } from "./dragon-rules.js";
import {initTowerState,registerTowerFoundation,classicFloorOptions,classicCaptureOptions,applyClassicTowerFloor,placeTowerWatch,towerWatchOptions,choosePrisonerExchange,ransomOptions,ransomPrisoner,beginModernThief,chooseModernTowerGrowth} from "./tower-rules.js";
import {initCivicState,personalTileOptions,barnOptions,placeBarn,scoreBarnConnections,advanceCivicTransfers,finishCivicTransfer,ABBEY_TILE,TOWN_HALL_TILE,placePersonalTile,modernEnclosureDecisions,activateModernCivic} from "./civic-rules.js";
import { hasTraders,isClassic,initTraders,validateSpecial,detectBuilderTrigger,placeSpecial,cleanupSpecials,scoreGoodsAndPigs,resolvePigChoice,getValidSpecialSpots } from "./traders.js";

/** @typedef {import("./types.js").GameState} State */
/** @typedef {{name:string, id?:string, color?:string}} PlayerInput */
const palette = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea", "#db2777"];

/** @param {PlayerInput[]} inputs */
function createPlayers(inputs,allowSix=false) {
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > (allowSix?6:5)) {
    throw new EngineError("INVALID_PLAYERS");
  }
  const ids = new Set();
  const colors = new Set();
  return Array.from(inputs, (input, i) => {
    const { name, id = "p" + (i + 1), color = palette[i] } = input ?? {};
    if (![name, id, color].every(s => typeof s === "string" && s.trim()) ||
        ids.has(id.trim()) || colors.has(color.trim().toLowerCase())) {
      throw new EngineError("INVALID_PLAYERS");
    }
    ids.add(id.trim());
    colors.add(color.trim().toLowerCase());
    return { name: name.trim(), id: id.trim(), color: color.trim(), score: 0, meeplesLeft: 7 };
  });
}

/** @param {State} draft */
function drawNext(draft,{skipPersonal=false}={}) {
  if(draft.joust){Object.assign(draft,draft.river?.tip?drawJoustRiver(draft):drawJoustTurn(draft));return;}
  if(draft.fantasy&&isClassic(draft)&&!draft.civic)Object.assign(draft,classicFairyStartBonus(draft));
  const payCivicFairy=()=>{if(draft.civic&&draft.fantasy&&isClassic(draft))Object.assign(draft,classicFairyStartBonus(draft));};
  if(draft.river?.tip&&draft.siege){if(drawSiegeRiver(draft))return;}
  if (draft.river?.tip) {
    if(draft.river.classicII){
      while(draft.river.deck.length){const id=draft.river.deck.pop();if(getValidPlacements(draft,id).length){draft.currentTileId=id;payCivicFairy();return;}
        draft.discardedTiles.push(id);if(id==="RIIK")draft.river.normalLakeDiscarded=true;draft.lastEvents.push({type:"tile_discarded",tileId:id,river:true,provisional:true});}
      draft.river.openEndsAtExhaustion=structuredClone(draft.river.tips);draft.river.tip=null;draft.river.tips=[];
    }else if(draft.river.double){
      // Provisional interpretation for experimental-only tests: the base
      // unplaceable-card discard rule applies to river draws too. Mandatory
      // lake discards / open ends are explicitly recorded for independent review.
      while(draft.river.deck.length){
        const id=draft.river.deck.pop();
        if(getValidPlacements(draft,id).length){draft.currentTileId=id;return;}
        draft.discardedTiles.push(id);
        if(id===DOUBLE_LAKE_A)draft.discardedTiles.push(DOUBLE_LAKE_B);
        if(id==="MR12")draft.river.normalLakeDiscarded=true;
        draft.lastEvents.push({type:"tile_discarded",tileId:id,river:true,...(id===DOUBLE_LAKE_A?{double:true}:{})});
      }
      draft.river.openEndsAtExhaustion=structuredClone(draft.river.tips);
      draft.river.tip=null;draft.river.tips=[];
    }else{
      const next = draft.river.deck.pop();
      if (!next || !getValidPlacements(draft,next).length) throw new EngineError("RIVER_BLOCKED");
      draft.currentTileId=next;
      payCivicFairy();return;
    }
  }
  if(draft.civic&&isClassic(draft)){
    if(!draft.deck.length)return finishOrOfferFinalAbbeys(draft);
    const options=personalTileOptions(draft);
    if(!skipPersonal&&options.length){
      payCivicFairy();draft.currentTileId=null;draft.civic.pending={kind:"personal",actorId:draft.players[draft.currentPlayerIndex].id,options,mustPlace:false};
      return;
    }
  }
  if(draft.civic&&!isClassic(draft)){
    const replacement=draft.tower?.replacement==="tower-stack"&&draft.towerDeck?.length;
    if(draft.fantasy?.heldBy===draft.players[draft.currentPlayerIndex].id&&(draft.deck.length||replacement||draft.players[draft.currentPlayerIndex].townHallLeft)){
      draft.fantasy.resume="civic-turn-start";draft.fantasy.pending={kind:"return-hoard",actorId:draft.fantasy.heldBy,options:structuredClone(draft.fantasy.hoards)};return;
    }
    if(!draft.deck.length&&!replacement)return finishOrOfferFinalHalls(draft);
    const options=personalTileOptions(draft);
    if(!skipPersonal&&!replacement&&options.length){
      draft.currentTileId=null;draft.civic.pending={kind:"personal",actorId:draft.players[draft.currentPlayerIndex].id,options,mustPlace:false};
      return;
    }
  }
  if((draft.fantasy||draft.tower||draft.siege)&&!isClassic(draft))return drawModernLand(draft);
  const { deck, currentTileId, events } = draft.fantasy ? drawClassicLand(draft) : draft.version === 2 ? drawOfficialPlayableTile(draft) : drawPlayableTile(draft);
  if (draft.version === 2) {
    for (const event of events) if (event.type === "tile_discarded") (draft.discardedTiles??=[]).push(event.tileId);
  }
  draft.deck = deck;
  draft.currentTileId = currentTileId;
  draft.lastEvents.push(...events);
  if (currentTileId === null) {if(draft.civic)return isClassic(draft)?finishOrOfferFinalAbbeys(draft):finishOrOfferFinalHalls(draft);if(hasTraders(draft))draft.bonusTurn=false;finishGameWithCount(draft);}
  else {if(draft.sheep&&tileDefinition(draft,currentTileId)?.hill)Object.assign(draft,coverHill(draft,currentTileId));payCivicFairy();}
}

// Latest reported 2024 publisher clarification: remaining playable Abbeys
// are mandatory in one clockwise final round. Kept provisional via explicit opt-in.
function finishOrOfferFinalAbbeys(draft){
  if(!draft.civic.experimentalFinalAbbeys)throw new EngineError("CIVIC_FINAL_RULE_REQUIRES_OPT_IN");
  draft.currentTileId=null;
  if(draft.civic.finalRoundRemaining===undefined)draft.civic.finalRoundRemaining=draft.players.length;
  while(draft.civic.finalRoundRemaining>0){
    draft.civic.finalRoundRemaining--;
    const options=personalTileOptions(draft);
    if(options.length){
      if(draft.fantasy)Object.assign(draft,classicFairyStartBonus(draft));
      draft.civic.pending={kind:"personal",actorId:draft.players[draft.currentPlayerIndex].id,options,mustPlace:true};
      return;
    }
    draft.currentPlayerIndex=(draft.currentPlayerIndex+1)%draft.players.length;
    if(hasTraders(draft))draft.bonusTurn=false;
  }
  if(hasTraders(draft))draft.bonusTurn=false;
  finishGameWithCount(draft);
}
function finishOrOfferFinalHalls(draft){
  draft.currentTileId=null;
  if(!draft.players.some(p=>p.townHallLeft>0)){
    if(hasTraders(draft))draft.bonusTurn=false;
    finishGameWithCount(draft);return;
  }
  while(!draft.players[draft.currentPlayerIndex].townHallLeft){
    draft.currentPlayerIndex=(draft.currentPlayerIndex+1)%draft.players.length;
    if(hasTraders(draft))draft.bonusTurn=false;
  }
  if(draft.fantasy?.heldBy===draft.players[draft.currentPlayerIndex].id){draft.fantasy.resume="civic-turn-start";draft.fantasy.pending={kind:"return-hoard",actorId:draft.fantasy.heldBy,options:structuredClone(draft.fantasy.hoards)};return;}
  const options=personalTileOptions(draft);
  draft.civic.pending={kind:"personal",actorId:draft.players[draft.currentPlayerIndex].id,options,mustPlace:true};
}
export function applyOfficialPersonalChoice(state,id,usePersonal){
  const decision=state.civic?.pending;
  if(decision?.kind!=="personal"||decision.actorId!==id||typeof usePersonal!=="boolean"||(!usePersonal&&decision.mustPlace))throw new EngineError("INVALID_PERSONAL_CHOICE");
  let next=structuredClone(state);next.civic.pending=null;
  if(next.joust){
    if(usePersonal){next.joust.pendingHall=true;next=installJoustPrize(next,next.joust.finalResolved);if(next.joust.prizeActive)return next;return openJoustHall(next);}
    next.joust.personalPassedTurn=next.turnNumber;return drawJoustTurn(next);
  }
  if(usePersonal){next.civic.selectedPersonal=true;next.currentTileId=isClassic(next)?ABBEY_TILE.id:TOWN_HALL_TILE.id;return next;}
  if(next.bazaar?.active?.mode==="bonus"){const result=resumeBazaarBonus(next,next.fantasy?drawClassicLand:undefined);if(result.resumeDraw)drawNext(result.state);return result.state;}
  drawNext(next,{skipPersonal:true});return next;
}

// A modern held dragon must return before exposing the next land card.
// Resolve every symbol on a drawn River card before allowing placement.
function drawSiegeRiver(draft){
 while(draft.river.deck.length){
  const id=draft.river.deck.pop();draft.currentTileId=id;const def=tileDefinition(draft,id);
  if(def?.siegeSymbols){draft.siege.resume="river";Object.assign(draft,beginSiegeDraw(draft,def.siegeSymbols));if(draft.siege.pending)return true;delete draft.siege.resume;}
  if(getValidPlacements(draft,id).length)return true;
  draft.discardedTiles.push(id);if(id===DOUBLE_LAKE_A)draft.discardedTiles.push(DOUBLE_LAKE_B);if(id==="MR12"&&draft.river.double)draft.river.normalLakeDiscarded=true;
  draft.lastEvents.push({type:"tile_discarded",tileId:id,river:true,provisional:true});draft.currentTileId=null;
 }
 draft.river.openEndsAtExhaustion=draft.river.double?structuredClone(draft.river.tips):[structuredClone(draft.river.tip)];draft.river.tip=null;if(draft.river.double)draft.river.tips=[];return false;
}
export function applyOfficialSiegeDecision(state,id,action){
 const pending=state.siege?.pending;if(!pending||pending.actorId!==id||!action||typeof action!=="object")throw new EngineError("INVALID_SIEGE_DECISION");
 let next;if(pending.kind==="choose-post"&&Object.keys(action).length===1&&Object.hasOwn(action,"post"))next=chooseSiegePost(state,id,action.post);
 else if(pending.kind==="remove"&&Object.keys(action).length===1&&Object.hasOwn(action,"victim"))next=removeSiegeVictim(state,id,action.victim);
 else throw new EngineError("INVALID_SIEGE_DECISION");
 if(next.siege.pending)return next;
 const resume=next.siege.resume;delete next.siege.resume;
 if(resume==="joust-land"){next=resumeJoustDraw(next);return next.currentTileId?next:drawJoustTurn(next);}
 if(getValidPlacements(next,next.currentTileId).length)return next;
 next.discardedTiles.push(next.currentTileId);next.lastEvents.push({type:"tile_discarded",tileId:next.currentTileId,...(["river","joust-river"].includes(resume)?{river:true,provisional:true}:{})});next.currentTileId=null;
 if(resume==="river"){if(drawSiegeRiver(next))return next;drawNext(next);return next;}
 if(resume==="joust-river")return drawJoustRiver(next);
 if(resume==="land"){drawModernLand(next,{returnCheck:false});return next;}
 throw new EngineError("INVALID_SIEGE_DECISION");
}
function drawModernLand(draft,{returnCheck=true}={}){
  const hasReplacement=()=>draft.tower?.replacement==="tower-stack"&&draft.towerDeck?.length;
  if(!draft.deck.length&&!hasReplacement()){draft.currentTileId=null;if(draft.civic)return finishOrOfferFinalHalls(draft);if(hasTraders(draft))draft.bonusTurn=false;finishGameWithCount(draft);return;}
  if(returnCheck&&draft.fantasy?.heldBy===draft.players[draft.currentPlayerIndex].id){
    draft.fantasy.resume="draw";
    draft.fantasy.pending={kind:"return-hoard",actorId:draft.fantasy.heldBy,options:structuredClone(draft.fantasy.hoards)};
    return;
  }
  while(draft.deck.length||hasReplacement()){
    const fromTower=!!hasReplacement();
    const id=fromTower?draft.towerDeck.pop():draft.deck.pop();
    if(draft.tower)draft.tower.replacement=null;
    draft.currentTileId=id;
    const def=tileDefinition(draft,id);
    if(def?.siegeSymbols&&draft.siege){draft.siege.resume="land";Object.assign(draft,beginSiegeDraw(draft,def.siegeSymbols));if(draft.siege.pending)return;delete draft.siege.resume;}
    if(def?.thiefValue&&draft.tower){
      Object.assign(draft,beginModernThief(draft,id,def.thiefValue));
      if(draft.tower.pending)return;
      if(draft.tower.replacement){draft.currentTileId=null;continue;}
    }
    if(def?.symbol==="dragon"&&draft.fantasy?.dragon){
      draft.fantasy.resume="after-draw";
      Object.assign(draft,beginModernMovement(draft));
      if(draft.fantasy.pending)return;
      draft.fantasy.resume=null;
    }
    if(getValidPlacements(draft,id).length)return;
    draft.discardedTiles.push(id);draft.lastEvents.push({type:"tile_discarded",tileId:id});draft.currentTileId=null;
    if(fromTower&&draft.tower)draft.tower.replacement=draft.towerDeck.length?"tower-stack":"land-stack";
  }
  if(draft.civic)return finishOrOfferFinalHalls(draft);
  if(hasTraders(draft))draft.bonusTurn=false;finishGameWithCount(draft);
}
// A deferred card was publicly revealed, not discarded or removed secretly.
function drawClassicLand(draft){
  let deck=[...draft.deck],deferred=[...(draft.deferredDragonTiles??[])],events=[];
  while(deck.length){
    const was=deferred.length;
    const result=drawClassicWithDeferral(deck,deferred,id=>tileDefinition(draft,id)?.symbol==="dragon",!!draft.fantasy.dragon);
    deck=result.deck;deferred=result.deferred;
    for(const id of deferred.slice(was))events.push({type:"dragon_tile_deferred",tileId:id});
    if(result.tileId===null)break;
    if(getValidPlacements(draft,result.tileId).length){
      draft.deferredDragonTiles=deferred;
      return {deck,currentTileId:result.tileId,events};
    }
    events.push({type:"tile_discarded",tileId:result.tileId});
  }
  draft.deferredDragonTiles=deferred;
  return {deck,currentTileId:null,events};
}

/**
 * @param {{players?:PlayerInput[],seed?:string|number,shuffleFn?:(items:string[])=>string[]}} [options]
 * @returns {State}
 */
export function createGame(options = {}) {
  return createBaseState(options);
}

/**
 * Experimental official engine, offline (through Dragon/Fairy; double River opt-in only). Reject unsupported rules
 * rather than silently pretending to implement an expansion.
 * @param {{edition:string, players?:PlayerInput[], expansions?:string[], experimentalDoubleRiver?:boolean, seed?:string|number, shuffleFn?:(items:string[])=>string[]}} options
 */
export function createOfficialBaseGame({edition, experimentalDoubleRiver=false, experimentalTowerSupply=false, experimentalClassicAbbeyEnd=false, experimentalModernCivic=false, classicSixMode=null,classicBazaarMode="auction", classicStart="standard",experimentalClassicRiverII=false,experimentalClassicCountCity=false,classicCountFlags=true,experimentalJousts=false,experimentalSiege=false,experimentalBridgeOnly=false,experimentalBuildings=false,experimentalSheep=false,experimentalCircus=false,experimentalFlying=false,experimentalMessages=false,experimentalFerries=false, players = [{ name: "Игрок 1" }, { name: "Игрок 2" }], expansions = [], ...options}) {
  const ruleset = normalizeRuleset({edition, playerCount:players.length, expansions,classicSixMode,classicStart,classicCountFlags,classicBazaarMode});
  if(experimentalFerries!==ruleset.expansions.includes("ferries")||(experimentalFerries&&!supportsCircusFerries(ruleset)&&ruleset.expansions.some(x=>!["ferries","abbot","river","inns-cathedrals","traders-builders","flying-machines","messages-mini","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber"].includes(x))))throw new RangeError("Ferries experiment incomplete");
  if(ruleset.expansions.includes("messages-mini")&&(!experimentalMessages||ruleset.expansions.some(x=>!["messages-mini","abbot","river","inns-cathedrals","ferries","flying-machines","traders-builders","princess-dragon","dragon-fairy","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","castles-bridges","bridges-castles-bazaars","hills-sheep","sheep-shepherds","under-big-top","circus-artists"].includes(x))))throw new RangeError("Messages mini experiment incomplete");
  if(experimentalMessages&&ruleset.expansions.includes("bridges-castles-bazaars")&&ruleset.classicBazaarMode!=="draft")throw new RangeError("Messages + Bazaar auction marker payment unspecified");
  if(experimentalMessages&&!ruleset.expansions.includes("messages-mini"))throw new RangeError("Messages mini required");
  if(ruleset.expansions.includes("flying-machines")&&(!experimentalFlying||ruleset.expansions.some(x=>!["flying-machines","abbot","river","inns-cathedrals","ferries","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","bridges-castles-bazaars","castles-bridges","hills-sheep","sheep-shepherds","under-big-top","circus-artists",...(experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Flying Machines experiment incomplete");
  if(experimentalFlying&&!ruleset.expansions.includes("flying-machines"))throw new RangeError("Flying Machines module required");
  if(experimentalCircus&&(!ruleset.expansions.includes(edition==="classic-2.1"?"under-big-top":"circus-artists")||!["standard","river-i","river-ii","river-i-ii","count-city"].includes(ruleset.start)||ruleset.expansions.some(x=>!["under-big-top","circus-artists","ferries","abbot","river","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","castles-bridges","bridges-castles-bazaars","hills-sheep","sheep-shepherds",...(experimentalFlying?["flying-machines"]:[]),...(experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Circus experiment supports modules through Sheep only");
  if(experimentalSheep&&(!ruleset.expansions.includes(edition==="classic-2.1"?"hills-sheep":"sheep-shepherds")||!["standard","river-i","river-ii","river-i-ii","count-city"].includes(ruleset.start)||ruleset.expansions.some(x=>!["hills-sheep","sheep-shepherds","abbot","river","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","castles-bridges","bridges-castles-bazaars","under-big-top","circus-artists",...(experimentalFlying?["flying-machines"]:[]),...(experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Sheep experiment supports modules through #8");
  if(experimentalBuildings&&(!ruleset.expansions.includes(edition==="classic-2.1"?"bridges-castles-bazaars":"castles-bridges")||!(edition==="classic-2.1"?["standard","river-i","river-ii","river-i-ii","count-city"]:["standard","river-i"]).includes(ruleset.start)||ruleset.expansions.some(x=>!["river","castles-bridges","bridges-castles-bazaars","abbot","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders",...(experimentalSheep?["hills-sheep","sheep-shepherds"]:[]),...(experimentalCircus?["under-big-top","circus-artists"]:[]),...(experimentalFlying?["flying-machines"]:[]),...(experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Buildings experiment supports standard/River start and modules through Abbey/Mayors");
  if(experimentalBridgeOnly&&(ruleset.start!=="standard"||ruleset.expansions.some(x=>!["abbot","inns-cathedrals","traders-builders"].includes(x))))throw new RangeError("Bridge-only sandbox supports base, Abbot, Inns and Traders only");
  if((ruleset.expansions.includes("sieges-defenders")&&(!experimentalSiege||ruleset.expansions.includes("jousts-crests")&&!ruleset.expansions.includes("river")))||(ruleset.expansions.includes("jousts-crests")&&(!experimentalJousts||!ruleset.expansions.every(id=>["jousts-crests","abbot","inns-cathedrals","traders-builders","river","dragon-fairy","towers-thieves","messengers-mayors","sieges-defenders",...(experimentalBuildings?["castles-bridges"]:[]),...(experimentalSheep?["sheep-shepherds"]:[]),...(experimentalCircus?["circus-artists"]:[]),...(experimentalFlying?["flying-machines"]:[]),...(experimentalMessages?["messages-mini"]:[])].includes(id))))||(["river-ii","river-i-ii"].includes(ruleset.start)&&!experimentalClassicRiverII)||(ruleset.start==="count-city"&&!experimentalClassicCountCity)|| (ruleset.expansions.includes("messengers-mayors")&&!experimentalModernCivic)||(ruleset.expansions.includes("abbey-mayor")&&!experimentalClassicAbbeyEnd)||(ruleset.expansions.includes("towers-thieves")&&!experimentalTowerSupply)||(ruleset.expansions.includes("dragon-fairy")&&ruleset.expansions.includes("river")&&!experimentalDoubleRiver)||(ruleset.expansions.includes("count-king-robber")&&!["king-robber","cultists","king-robber-cultists","river-only","count-city-only"].includes(classicSixMode))||ruleset.expansions.some(id=>!["river","abbot","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders",...(experimentalBuildings?["castles-bridges","bridges-castles-bazaars"]:[]),...(experimentalSheep?["hills-sheep","sheep-shepherds"]:[]),...(experimentalCircus?["under-big-top","circus-artists"]:[]),...(experimentalFlying?["flying-machines"]:[]),...(experimentalMessages?["messages-mini"]:[]),...(experimentalFerries?["ferries"]:[])].includes(id))) throw new RangeError("Expansion rules not implemented in the official base engine");
  return createBaseState({players, ...options,experimentalTowerSupply,experimentalClassicAbbeyEnd,experimentalModernCivic,experimentalBridgeOnly,experimentalBuildings,experimentalSheep,experimentalCircus,experimentalFlying,experimentalMessages,experimentalFerries}, ruleset);
}

/** @param {{players?:PlayerInput[],seed?:string|number,shuffleFn?:(items:string[])=>string[]}} options
 * @param {ReturnType<typeof normalizeRuleset>} [ruleset] */
function createBaseState({ players = [{ name: "Игрок 1" }, { name: "Игрок 2" }], ...options } = {}, ruleset) {
  const start = BASE_TILES.find(t => t.isStart);
  if (!start) throw new EngineError("INVALID_TILE");
  /** @type {State} */
  const state = {
    version: ruleset ? 2 : 1, phase: "playing", turnNumber: 1, currentPlayerIndex: 0,
    players: createPlayers(players,ruleset?.expansions.includes("inns-cathedrals")),
    board: { "0,0": { x: 0, y: 0, rotation: 0, tileId: start.id, meeple: null } },
    deck: ruleset?[]:createDeck(options), currentTileId: null,
    finalBreakdown: null, winnerIds: [], lastMove: null, lastEvents: [],
  };
  if (ruleset) {
    state.ruleset = { edition:ruleset.edition, expansions:[...ruleset.expansions], start:ruleset.start,...(ruleset.start==="count-city"?{classicCountFlags:ruleset.classicCountFlags}:{}),...(ruleset.classicSixMode?{classicSixMode:ruleset.classicSixMode}:{}),...(ruleset.classicBazaarMode?{classicBazaarMode:ruleset.classicBazaarMode}:{}), unplaceableTile:"discard" };
    state.discardedTiles = [];
    if(options.experimentalFerries)state.ferries={supply:8,pending:null,lastResolvedTurn:0};
    if(options.experimentalMessages)Object.assign(state,initMessageMini(state,{seed:options.seed}));
    if(options.experimentalFlying)state.flying={seed:String(options.seed??Math.random()),rollCount:0,nextUid:1,pending:null};
    if(options.experimentalCircus)Object.assign(state,initCircus(state,{seed:options.seed}));
    if(options.experimentalSheep)Object.assign(state,initSheepState(state,{seed:options.seed}));
    if(options.experimentalBridgeOnly||options.experimentalBuildings){Object.assign(state,initBuildings(state));if(options.experimentalBridgeOnly)state.buildings.experimentalBridgeOnly=true;if(options.experimentalBuildings)state.buildings.experimentalBuildings=true;}
    if(ruleset.start==="count-city")state.board=classicCountBoard({flags:ruleset.classicCountFlags});
    if(["king-robber","king-robber-cultists"].includes(ruleset.classicSixMode)||ruleset.start==="count-city"&&ruleset.classicCountFlags)Object.assign(state,initCountState(state,{cityEnabled:ruleset.start==="count-city"&&ruleset.classicCountFlags}));
    if(ruleset.expansions.some(id=>id==="princess-dragon"||id==="dragon-fairy")){
      Object.assign(state,initDragonState(state));
      if(isClassic(state))state.deferredDragonTiles=[];
    }
    if(hasTraders(state))initTraders(state);
    if(ruleset.expansions.includes("abbey-mayor")||ruleset.expansions.includes("messengers-mayors"))Object.assign(state,initCivicState(state,{experimentalFinalAbbeys:options.experimentalClassicAbbeyEnd}));
    if(ruleset.expansions.includes("tower"))Object.assign(state,initTowerState(state));
    if(ruleset.expansions.includes("towers-thieves")){
      const towerDeck=shuffle([...tileDefinitions(state).values()].filter(t=>t.deckGroup==="tower").map(t=>t.id),options.seed===undefined?Math.random:seededRandom("tower:"+options.seed));
      Object.assign(state,initTowerState(state,{towerDeck,experimentalSupply:options.experimentalTowerSupply===true}));
    }
    if(ruleset.expansions.includes("sieges-defenders")){Object.assign(state,initSiegeState(state));state.board=siegeFortressCells();if(!(ruleset.start==="river-i"&&ruleset.expansions.includes("dragon-fairy")))state.board[coordKey(FORTRESS_SOURCE.x,FORTRESS_SOURCE.y)]={...FORTRESS_SOURCE};if(ruleset.start!=="river-i")state.board[coordKey(FORTRESS_LAKE.x,FORTRESS_LAKE.y)]={...FORTRESS_LAKE};}
    state.deck=createLandDeck([...tileDefinitions(state).values()].filter(t=>t.expansion!=="river"&&t.deckGroup!=="river"&&t.deckGroup!=="tower"&&t.deckGroup!=="setup"&&t.deckGroup!=="prize"&&t.deckGroup!=="overlay"),options);
    if(state.fantasy&&!isClassic(state)){
      const setup=removeModernFive(state.deck);state.deck=setup.landDeck;state.hiddenRemoved=setup.hiddenRemoved;
    }
    if(ruleset.expansions.includes("jousts-crests")){
      if(ruleset.start!=="river-i")state.board=joustSetupCells();const defs=[...tileDefinitions(state).values()],prizes=shuffle(defs.filter(t=>t.deckGroup==="prize").flatMap(t=>Array(t.count).fill(t.id)),options.seed===undefined?Math.random:seededRandom("joust-prizes:"+options.seed));
      const additionalLandTiles=defs.filter(t=>["inns-cathedrals","traders-builders","dragon-fairy","towers-thieves","messengers-mayors","sieges-defenders","castles-bridges","sheep-shepherds","circus-artists","flying-machines"].includes(t.expansion)&&t.deckGroup!=="tower"&&!t.personal).reduce((n,t)=>n+t.count,0);Object.assign(state,initJoustProtocol(state,{land:[...state.deck].reverse(),prizes,additionalLandTiles}));state.joust.boardInserted=ruleset.start!=="river-i";
    }
    if(ruleset.expansions.includes("inns-cathedrals"))for(const p of state.players)p.bigLeft=1;
    if(ruleset.expansions.includes("abbot"))for(const p of state.players)p.abbotLeft=1;
    if(["river-ii","river-i-ii"].includes(ruleset.start)){state.river=createClassicRiverII({combined:ruleset.start==="river-i-ii",seed:options.seed});state.board["0,0"].tileId="RIIA";}
    else if (ruleset.start==="river-i") {
      const riverOptions={...options,inns:ruleset.expansions.includes("inns-cathedrals"),traders:ruleset.expansions.includes("traders-builders"),tower:ruleset.expansions.includes("towers-thieves"),civic:ruleset.expansions.includes("messengers-mayors"),jousts:ruleset.expansions.includes("jousts-crests"),siege:!!state.siege,buildings:!!state.buildings?.experimentalBuildings,sheep:!!state.sheep,circus:!!state.circus};
      if(ruleset.expansions.includes("dragon-fairy"))Object.assign(state,createDoubleRiver(state,riverOptions));
      else{
       state.river=createRiver(ruleset.edition,riverOptions);
       if(state.siege){state.river.tip={...FORTRESS_RIVER_TIP};state.river.siegeFirst=true;}else state.board["0,0"].tileId=ruleset.edition==="classic-2.1"?"CR1":"MR1";
      }
    }
  }
  drawNext(state);
  return state;
}

/** @param {State} state @param {import("./types.js").Move} move */
export function applyMove(state, move) { if(state.ferries?.pending||move&&Object.hasOwn(move,"ferryAction"))throw new EngineError("FERRY_DECISION_REQUIRED"); if(state.messages?.pending||move&&Object.hasOwn(move,"messageAction"))throw new EngineError("MESSAGE_DECISION_REQUIRED"); if(state.flying?.pending||move&&Object.hasOwn(move,"flightLanding"))throw new EngineError("FLIGHT_DECISION_REQUIRED"); if(move&&Object.hasOwn(move,"discardBridgeOnly"))return discardClassicBridgeOnly(state,move,true);if(move&&Object.hasOwn(move,"bridge")&&!state.buildings?.experimentalBridgeOnly&&!state.buildings?.experimentalBuildings)throw new EngineError("INVALID_BUILDING_ACTION");if(state.joust?.riverPending)throw new EngineError("JOUST_RIVER_INSERTION_REQUIRED");if(state.joust?.observationOnly)throw new EngineError("JOUST_BELIEF_REQUIRED");if(state.joust?.prizeActive)return placeJoustPrizeMove(state,move,true);if(state.sheep)return stageSheepPlacement(state,move);return state.civic&&!isClassic(state)?stageModernCivicPlacement(state,move):resolveMove(state,move,true); }

// An abbot about to complete its feature must be scored normally in 3.1.
export function canRecallAbbot(state,move){
  const player=state.players[state.currentPlayerIndex];
  if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement)return false;
  if(!state.ruleset?.expansions.includes("abbot")||player.abbotLeft!==0||move.meeple||move.special)return false;
  const cell=Object.values(state.board).find(c=>followersAt(c).some(m=>m.piece==="abbot"&&m.playerId===player.id));
  if(!cell)return false;
  if(state.ruleset.edition==="classic-2.1")return true;
  let points=0;
  const cells=state.currentTileId===DOUBLE_LAKE_A?footprintCells(lakeFootprint(move.flip),move):[move];
  for(let i=cell.x-1;i<=cell.x+1;i++)for(let j=cell.y-1;j<=cell.y+1;j++)
    if(state.board[coordKey(i,j)]||cells.some(p=>p.x===i&&p.y===j))points++;
  return points<9;
}

// Speculative move: no future draw, no final-scoring claim based on hidden cards.
export function previewOfficialPlacement(state,move){
  if(state.version!==2)throw new RangeError("Official preview expects v2");
  if(move&&Object.hasOwn(move,"discardBridgeOnly"))return discardClassicBridgeOnly(state,move,false);
  if(move&&Object.hasOwn(move,"bridge")&&!state.buildings?.experimentalBridgeOnly&&!state.buildings?.experimentalBuildings)throw new EngineError("INVALID_BUILDING_ACTION");
  if(state.joust?.observationOnly)throw new EngineError("JOUST_BELIEF_REQUIRED");
  if(state.joust?.riverPending)throw new EngineError("JOUST_RIVER_INSERTION_REQUIRED");
  if(state.joust?.prizeActive)return placeJoustPrizeMove(state,move,false);
  if(state.sheep)return stageSheepPlacement(state,move);
  return state.civic&&!isClassic(state)?stageModernCivicPlacement(state,move):resolveMove(state,move,false);
}

// 2025 #5 Step 1 is authoritative and public before the Step 2 figure
// decision. Do not precommit a meeple while other players may replace figures.
function offerModernEnclosures(next,resume){
  const decisions=modernEnclosureDecisions(next);
  if(!decisions.length)return false;
  const actorId=decisions[0].actorId;
  next.civic.resume=resume;
  next.civic.pending={kind:"enclosure",actorId,decisions:decisions.filter(d=>d.actorId===actorId)};
  return true;
}
function stageModernCivicPlacement(state,move){
  let bridgeRecord=null;
  if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));state=prepared.state;move=prepared.move;bridgeRecord=prepared.record;}
  validatePlacement(state,move);
  if(Object.keys(move).some(k=>!["x","y","rotation","flip","tileId","meeple",...(state.joust?["joustNomination"]:[])].includes(k))||move.meeple!=null)throw new EngineError("CIVIC_PLACE_TILE_FIRST");
  const tileId=state.currentTileId,def=tileDefinition(state,tileId),{x,y,rotation}=move;
  let next=structuredClone(state);next.lastEvents=[];
  let cells=[{x,y}];
  if(def.personal){next=placePersonalTile(next,{x,y});next.civic.selectedPersonal=false;}
  else if(tileId===DOUBLE_LAKE_A){next.board=putDoubleLake({...state,board:next.board},move);cells=footprintCells(lakeFootprint(move.flip),move);}
  else next.board[coordKey(x,y)]={x,y,rotation,tileId,meeple:null};
  if(next.joust&&move.joustNomination!=null)next=nominateJoust(state,next,cells,state.players[state.currentPlayerIndex].id,move.joustNomination);
  const builderTriggered=detectBuilderTrigger(state,next,[...cells.map(p=>next.board[coordKey(p.x,p.y)]),...(state.joust?.insertionCells??[]).map(p=>next.board[coordKey(p.x,p.y)])]);
  next.civic.stagedMove={x,y,rotation,tileId,...(tileId===DOUBLE_LAKE_A?{flip:move.flip}:{}),cells,personal:!!def.personal,builderTriggered,...(bridgeRecord?{bridgeRecord}: {})};
  next.currentTileId=null;
  next.lastEvents=next.lastEvents.filter(e=>e.type!=="personal_tile_placed");
  next.lastEvents.push({type:"tile_staged",playerId:next.players[next.currentPlayerIndex].id,x,y,tileId,rotation});if(bridgeRecord)next.lastEvents.push({type:"bridge_staged",...bridgeRecord});
  if(offerModernEnclosures(next,"placement"))return next;
  next.civic.pending={kind:"follower",actorId:next.players[next.currentPlayerIndex].id};
  return next;
}
function restoreModernCivicPlacement(state){
  const stage=state.civic?.stagedMove;
  if(!stage)throw new EngineError("CIVIC_INVALID_STAGE");
  const next=structuredClone(state);
  for(const p of stage.cells)delete next.board[coordKey(p.x,p.y)];
  next.currentTileId=stage.tileId;
  if(stage.personal){next.players[next.currentPlayerIndex].townHallLeft=1;next.civic.selectedPersonal=true;}
  delete next.civic.stagedMove;delete next.civic.resume;next.civic.pending=null;next.civic.stagedBuilderTriggered=stage.builderTriggered;
  if(stage.bridgeRecord)next.buildings.stagedBridgeRecord=stage.bridgeRecord;
  const {x,y,rotation}=stage;
  return {state:next,placement:{x,y,rotation,...(stage.flip!==undefined?{flip:stage.flip}:{})}};
}
export function applyOfficialCivicFollower(state,id,action){
  if(state.civic?.pending?.kind!=="follower"||state.civic.pending.actorId!==id||!action||typeof action!=="object"||Array.isArray(action)||Object.keys(action).some(k=>!["meeple","special","recallAbbot","towerAction","portalMeeple",...(state.flying?["fly"]:[]),...(state.buildings?.experimentalBuildings?["building","maiden"]:[]),...(state.siege?["siegeDefense"]:[]),...(state.circus?["acrobat","scorePyramid","portalAcrobat"]:[])].includes(k)))throw new EngineError("CIVIC_INVALID_FOLLOWER_ACTION");
  const restored=restoreModernCivicPlacement(state);
  return resolveMove(restored.state,{...restored.placement,...action},true);
}
export function applyOfficialCivicEnclosure(state,id,selection){
  const pending=state.civic?.pending;
  if(pending?.kind!=="enclosure"||pending.actorId!==id||!selection||typeof selection!=="object"||!Object.hasOwn(selection,"choice")||(pending.decisions.length>1&&!selection.source))throw new EngineError("INVALID_CIVIC_ACTIVATION");
  const resume=state.civic.resume;
  let next=structuredClone(state);next.civic.pending=null;next=activateModernCivic(next,id,selection.choice,tileDefinitions(next),selection.source);if(next.joust)next=reconcileJoustNominations(next);
  if(offerModernEnclosures(next,resume))return next;
  delete next.civic.resume;
  if(resume==="placement"){next.civic.pending={kind:"follower",actorId:next.players[next.currentPlayerIndex].id};return next;}
  if(resume==="sheep-placement")return next;
  if(resume==="score")return finishPlacement(next,true);
  if(resume==="joust-prize")return scoreJoustPrize(next,true);
  throw new EngineError("CIVIC_INVALID_STAGE");
}

function resolveMove(state, move, advance) {
  if(state.flying?.pending||move&&Object.hasOwn(move,"flightLanding"))throw new EngineError("FLIGHT_DECISION_REQUIRED");
  const flying=move&&Object.hasOwn(move,"fly");
  if(flying){
    if(!state.flying||!tileDefinition(state,state.currentTileId)?.flightDirection||!advance||
      !["normal","big",...(state.circus&&isClassic(state)?["ringmaster"]:[])].includes(move.fly)||!(state.players[state.currentPlayerIndex][followerSupplyKey(move.fly)]>0)||
      Object.keys(move).some(k=>!["x","y","rotation","tileId","fly","meeple","takeExtraTurn",...(state.buildings?.experimentalBuildings?["bridge","building"]:[]),...(state.joust?["joustNomination"]:[])].includes(k))||move.meeple!=null)
      throw new EngineError("INVALID_FLIGHT_ACTION");
  }

  let bridgeRecord=state.buildings?.stagedBridgeRecord??null;
  if(bridgeRecord){state=structuredClone(state);delete state.buildings.stagedBridgeRecord;if(move&&Object.hasOwn(move,"bridge"))throw new EngineError("INVALID_BUILDING_ACTION");}
  if(move&&Object.hasOwn(move,"bridge")){
    const prepared=prepareBridgeMove(state,move,tileDefinitions(state));
    state=prepared.state;move=prepared.move;bridgeRecord=prepared.record;
  }
  if(state.buildings?.pending||state.bazaar?.pending)throw new EngineError("BUILDING_DECISION_REQUIRED");
  if(state.siege?.pending)throw new EngineError("SIEGE_DECISION_REQUIRED");
  if(state.tower?.pending||state.pendingRansom)throw new EngineError("TOWER_DECISION_REQUIRED");
  if(state.fantasy?.pending||state.pendingFairy)throw new EngineError("DRAGON_DECISION_REQUIRED");
  if(state.pendingPigChoices?.length)throw new EngineError("PIG_CHOICE_REQUIRED");
  if(state.civic?.pending)throw new EngineError("CIVIC_DECISION_REQUIRED");
  if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement&&[move.meeple,move.special,move.barn,move.towerAction,move.princessRemoval,move.portalMeeple,move.fairyTarget,move.recallAbbot].some(Boolean))throw new EngineError("FORBIDDEN_VOLCANO");
  if(bridgeRecord&&move.building)throw new EngineError("INVALID_BUILDING_ACTION");
  if(move?.acrobat!=null||move?.scorePyramid!=null||move?.portalAcrobat!=null){if(!state.circus||[move.acrobat,move.scorePyramid,move.portalAcrobat,move.meeple,move.recallAbbot,move.special,move.portalMeeple,move.towerAction,move.princessRemoval,move.fairyTarget,move.barn,move.maiden,move.shepherd,move.portalShepherd].filter(Boolean).length!==1||(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement||tileDefinition(state,state.currentTileId)?.townHall)||["hoard","volcano"].includes(tileDefinition(state,state.currentTileId)?.symbol))throw new EngineError("INVALID_CIRCUS_ACTION");const target=move.acrobat??move.scorePyramid??move.portalAcrobat;if(!target||Object.keys(target).some(k=>!["x","y"].includes(k))||!Number.isSafeInteger(target.x)||!Number.isSafeInteger(target.y))throw new EngineError("INVALID_CIRCUS_ACTION");}
  const buildingChoice=validateModernBuildingChoice(state,move);
  const meeple = validateMove(state, move);
  const special=validateSpecial(state,move);
  if(move.barn!=null&&(!state.civic||!isClassic(state)||typeof move.barn!=="object"||Array.isArray(move.barn)||meeple||special||move.towerAction||move.recallAbbot||move.princessRemoval||move.portalMeeple||move.fairyTarget))throw new EngineError("INVALID_BARN_PLACEMENT");
  if(move.towerAction!=null&&(!state.tower||typeof move.towerAction!=="object"||Array.isArray(move.towerAction)||meeple||special||move.recallAbbot||move.princessRemoval||move.portalMeeple||move.fairyTarget))
    throw new EngineError("INVALID_TOWER_ACTION");
  const fantasyChoices=[move.princessRemoval,move.portalMeeple,move.fairyTarget].filter(x=>x!=null);
  if(fantasyChoices.some(x=>typeof x!=="object"||Array.isArray(x))||fantasyChoices.length>1||
    (fantasyChoices.length&&(!state.fantasy||meeple||move.recallAbbot||(special&&(!move.portalMeeple||isClassic(state)))||(!isClassic(state)&&(move.fairyTarget||move.princessRemoval)))))throw new EngineError("INVALID_FANTASY_CHOICE");
  const playerBefore=state.players[state.currentPlayerIndex];
  const recall=move.recallAbbot===true;
  const recalled=recall?Object.values(state.board).find(c=>followersAt(c).some(m=>m.piece==="abbot"&&m.playerId===playerBefore.id)):null;
  if(move.recallAbbot!==undefined&&typeof move.recallAbbot!=="boolean")throw new EngineError("INVALID_ABBOT_RECALL");
  if(recall&&!canRecallAbbot(state,move))throw new EngineError("INVALID_ABBOT_RECALL");
  const tileId = state.currentTileId;
  if (!tileId) throw new EngineError("INVALID_TILE");
  let next = structuredClone(state);
  if(state.river?.tip){Object.assign(next.river,riverStep(state,tileId,move));if(next.river.siegeFirst)next.river.siegeFirst=false;}
  if(next.joust?.requiredBend)delete next.joust.requiredBend;
  const player = next.players[next.currentPlayerIndex];
  const playerId = player.id;
  const { x, y, rotation } = move;
  const double=tileId===DOUBLE_LAKE_A;
  const placement = { tileId:double&&move.flip?DOUBLE_LAKE_FLIP:tileId, x, y, rotation };
  const personal=tileDefinition(state,tileId)?.personal;
  if(personal){player[isClassic(next)?"abbeyLeft":"townHallLeft"]=0;next.civic.selectedPersonal=false;}
  const assignedMeeple=meeple&&{...meeple,playerId,...(next.civic&&(!isClassic(next)||["mayor","wagon"].includes(meeple.piece))?{uid:"civic-"+next.civic.nextUid++,...(meeple.piece==="scarecrow"?{lying:false}:{})}:next.joust?{uid:"joust-"+next.joust.nextFollowerUid++}:{})};
  if(double){
    // Use the pre-placement river state for footprint validation; its tips were
    // already updated on the copy, but the original state still has the last tip.
    next.board=putDoubleLake({...state,board:next.board},move);
    next.board[coordKey(x,y)].meeple=assignedMeeple;
    if(next.buildings)delete next.buildings.pendingDoubleBridge;
  }else next.board[coordKey(x, y)] = { ...placement, meeple: assignedMeeple };
  next.lastMove = { ...placement, playerId, meeple,...(double?{flip:move.flip}:{}) };
  next.lastEvents = [{ type:"tile_placed",playerId,...placement,...(double?{cardKey:"double-lake",flip:move.flip}:{}) }];
  if(bridgeRecord){next.lastMove.bridge=structuredClone(bridgeRecord);next.lastEvents.push({type:"bridge_built",...bridgeRecord});}
  if(double){
    const lake=Object.values(next.board).find(c=>(tileDefinition(next,c.tileId)?.aliasOf??c.tileId)===DOUBLE_LAKE_B);
    next.lastMove.footprint=[{x,y,tileId:placement.tileId,rotation},{x:lake.x,y:lake.y,tileId:lake.tileId,rotation:lake.rotation}];
    next.lastEvents.push({type:"tile_placed",playerId,x:lake.x,y:lake.y,tileId:lake.tileId,rotation:lake.rotation,cardKey:"double-lake"});
  }
  if(next.ferries&&next.count)next.ferries.countBeforeBoard=structuredClone(state.board);
  if(!next.ferries&&["king-robber","king-robber-cultists"].includes(next.ruleset?.classicSixMode)){if(classicBuildingsEnabled(next))next.count.deferredRecords=kingRobberCandidates(state,next);else {const records=updateKingRobber(state,next,playerId);next.count=records.count;next.lastEvents=records.lastEvents;}}
  if(Object.hasOwn(move,'joustNomination')&&move.joustNomination!==null&&!next.joust)throw new EngineError('INVALID_JOUST_DECISION');
  if(next.joust&&move.joustNomination!=null){const nominated=nominateJoust(state,next,{x,y},playerId,move.joustNomination);next.joust=nominated.joust;next.lastEvents=nominated.lastEvents;}
  if(next.count?.cityEnabled){next.count.turnScores=Object.fromEntries(state.players.map(p=>[p.id,p.score]));if(!next.ferries)next.count.deferredPlan=beginCountScoringPlan(state,next,playerId).count.pending;}
  const stagedTrigger=next.civic?.stagedBuilderTriggered??next.sheep?.resumeStage?.builderTriggered;
  if(next.civic)delete next.civic.stagedBuilderTriggered;
  const placedForBuilder=[next.board[coordKey(x,y)],...(double?[Object.values(next.board).find(c=>(tileDefinition(next,c.tileId)?.aliasOf??c.tileId)===DOUBLE_LAKE_B)]:[]),...(state.joust?.insertionCells??[]).map(p=>next.board[coordKey(p.x,p.y)])];
  const triggered=stagedTrigger===undefined?detectBuilderTrigger(state,next,placedForBuilder):stagedTrigger;
  if(stagedTrigger)next.lastEvents.push({type:"builder_triggered",playerId});
  if(next.sheep?.resumeEvents){next.lastEvents.push(...next.sheep.resumeEvents);delete next.sheep.resumeEvents;}
  if(move.takeExtraTurn!==undefined&&(typeof move.takeExtraTurn!=="boolean"||!hasTraders(state)||!isClassic(state)||(!triggered&&!move.takeExtraTurn)))throw new EngineError("INVALID_BONUS_CHOICE");
  if(move.takeExtraTurn!==undefined)next.lastMove.takeExtraTurn=move.takeExtraTurn;
  if(move.acrobat){next=placeAcrobat(next,playerId,double?footprintCells(lakeFootprint(move.flip),move):{x,y},move.acrobat);next.lastMove.acrobat=structuredClone(move.acrobat);}
  if(move.portalAcrobat){if(!next.fantasy||tileDefinition(next,tileId)?.symbol!=="portal")throw new EngineError("PORTAL_INVALID_TARGET");next=placeAcrobat(next,playerId,{x,y},move.portalAcrobat,{portal:true});next.lastMove.portalAcrobat=structuredClone(move.portalAcrobat);}
  if(move.scorePyramid){next=scorePyramid(next,playerId,move.scorePyramid);next.lastMove.scorePyramid=structuredClone(move.scorePyramid);}
  if (recall) {
    let points=0;
    for(let i=recalled.x-1;i<=recalled.x+1;i++)for(let j=recalled.y-1;j<=recalled.y+1;j++)if(next.board[coordKey(i,j)]&&!tileDefinition(next,next.board[coordKey(i,j)].tileId)?.townHall)points++;
    const abbot=followersAt(recalled).find(m=>m.piece==="abbot"&&m.playerId===playerId);
    removeFollower(next.board[coordKey(recalled.x,recalled.y)],abbot);
    if(next.fantasy?.fairy?.playerId===playerId&&next.fantasy.fairy.segmentId===abbot.segmentId&&next.fantasy.fairy.x===recalled.x&&next.fantasy.fairy.y===recalled.y)
      next.fantasy.fairy=isClassic(next)?{x:recalled.x,y:recalled.y}:null;
    if(next.sheep)points+=vineyardBonus(next,recalled,abbot.type,{recall:true});
    player.abbotLeft=1; player.score+=points;recordMessageAward(next,player.id,points);
    next.lastMove.recallAbbot=true;
    next.lastEvents.push({type:"abbot_recalled",playerId,x:recalled.x,y:recalled.y,points,featureType:abbot.type});
  }
  if (meeple) {
    player[followerSupplyKey(meeple.piece)]--;
    next.lastEvents.push({ type: "meeple_placed", playerId, x, y,
      featureType: meeple.type, segmentId: meeple.segmentId, ...(meeple.piece?{piece:meeple.piece}:{}) });
  }
  if(move.siegeDefense!=null){if(!next.siege||!assignedMeeple)throw new EngineError("INVALID_SIEGE_DEFENSE");next=investDefender(next,playerId,assignedMeeple,move.siegeDefense);next.lastMove.siegeDefense=structuredClone(move.siegeDefense);}
  if(personal)next.lastEvents.push({type:"personal_tile_placed",playerId,x,y,tileId});
  if(move.barn){next=placeBarn(next,{x,y},move.barn,tileDefinitions(next),{score:false});next.lastMove.barn=structuredClone(move.barn);}
  if(buildingChoice){
    const {building,maiden,buildingPlaced}=buildingChoice;
    if(building?.kind==="castle"){next=buildCastle(next,buildingPlaced??{x,y},building.target);next.lastMove.building=structuredClone(building);if(maiden==="place")next=placeMaiden(next,playerId,next.buildings.castles.at(-1).id);}
    if(building?.kind==="barn"){next=buildModernBarn(next,buildingPlaced??{x,y},building.vertex,building.farmer);next.lastMove.building=structuredClone(building);next.buildings.pendingBarnScore=next.buildings.barns.at(-1).id;}
    if(maiden&&maiden!=="place")next.buildings.pendingMaidenScore={playerId,castleId:maiden.redeemCastleId};
    if(maiden)next.lastMove.maiden=structuredClone(maiden);
  }
  if(special&&!move.portalMeeple){placeSpecial(next,next.board[coordKey(x,y)],special);next.lastMove.special=special;}
  if(hasTraders(next))next.pendingBonus=triggered&&(!isClassic(next)||move.takeExtraTurn!==false);
  if(next.sheep?.resumeStage){
    next.sheep.stage=next.sheep.resumeStage;delete next.sheep.resumeStage;
    if(move.portalShepherd&&(isClassic(next)||tileDefinition(next,tileId)?.symbol!=="portal"||!getPortalShepherdOptions(next,{x,y}).some(p=>sameSheepReference(p,move.portalShepherd))))throw new EngineError("PORTAL_INVALID_TARGET");
    const chosen=move.portalShepherd??move.shepherd??null;
    const farmer=meeple?.type==="field"&&(!meeple.piece||["big","ringmaster"].includes(meeple.piece))?{x,y,segmentId:meeple.segmentId}:move.portalMeeple?.type==="field"&&(!move.portalMeeple.piece||["big","ringmaster"].includes(move.portalMeeple.piece))?move.portalMeeple:null;
    const ordinaryFollower=!!(flying||meeple||special||move.recallAbbot||move.portalMeeple||move.towerAction||move.princessRemoval||move.fairyTarget||move.barn||move.maiden||move.acrobat||move.scorePyramid||move.portalAcrobat);
    next=finishSheepFollower(next,playerId,{shepherd:chosen,farmer,ordinaryFollower,portal:!!move.portalShepherd});
    if(chosen)next.lastMove.shepherd=structuredClone(chosen);
    if(move.portalShepherd)next.lastMove.portalShepherd=true;
  }

  if(next.tower){
    const definition=tileDefinition(next,tileId);
    if(definition.towerFoundation)next=registerTowerFoundation(next,{x,y});
    // A volcano relocates the dragon before the alternative follower action.
    if(move.towerAction&&next.fantasy&&definition.symbol==="volcano"){
      next=placeVolcanoOrHoard(next,{x,y});
      if(advance&&next.deferredDragonTiles.length){
        const result=reinsertDeferred(next.deck,next.deferredDragonTiles,next.deck.join(",")+":"+next.turnNumber);
        next.deck=result.deck;next.deferredDragonTiles=result.deferred;
      }
    }
    const a=move.towerAction;
    if(a){
      if(!isClassic(next)&&next.fantasy&&(definition.symbol==="hoard"||double)){
        const h=double?Object.values(next.board).find(c=>(tileDefinition(next,c.tileId)?.aliasOf??c.tileId)===DOUBLE_LAKE_B):{x,y};
        // Dragon relocates to the new hoard; orientation follows the watchman decision.
        next.fantasy.dragon={x:h.x,y:h.y};next.fantasy.heldBy=null;delete next.fantasy.heldOnTurn;
      }
      if(a.kind==="floor")next=applyClassicTowerFloor(next,a,a.capture??null);
      else if(a.kind==="watch")next=placeTowerWatch(next,next.lastMove.footprint??{x,y},a);
      else throw new EngineError("INVALID_TOWER_ACTION");
      next.lastMove.towerAction=structuredClone(a);
      if(next.tower.pending){next.tower.resume="after-tower-placement";next.currentTileId=null;return next;}
    }
  }
  if(next.fantasy){
    const tile=tileDefinition(next,tileId);
    if(move.princessRemoval){
      if(tile.symbol!=="princess")throw new EngineError("PRINCESS_INVALID_TARGET");
      next=removePrincessTarget(next,{x,y},tile.princessSegmentId,move.princessRemoval);
      next.lastMove.princessRemoval=structuredClone(move.princessRemoval);
    }
    if(move.portalMeeple){
      if(tile.symbol!=="portal")throw new EngineError("PORTAL_INVALID_TARGET");
      const pick=move.portalMeeple;
      const option=remotePortalOptions(next).find(o=>o.x===pick.x&&o.y===pick.y&&o.type===pick.type&&o.segmentId===pick.segmentId&&o.piece===pick.piece);
      if(!option||(pick.x===x&&pick.y===y))throw new EngineError("PORTAL_INVALID_TARGET");
      const {x:px,y:py,...piece}=option;
      addFollower(next.board[coordKey(px,py)],{...piece,playerId,...(next.civic&&(!isClassic(next)||["mayor","wagon"].includes(piece.piece))?{uid:"civic-"+next.civic.nextUid++,...(piece.piece==="scarecrow"?{lying:false}:next.joust?{uid:"joust-"+next.joust.nextFollowerUid++}:{})}:{})},{allowOccupied:!!next.civic&&!isClassic(next)&&["mayor","scarecrow"].includes(piece.piece)});
      const owner=next.players[next.currentPlayerIndex];
      owner[followerSupplyKey(piece.piece)]--;
      next.lastMove.portalMeeple=structuredClone(option);
      if(special){placeSpecial(next,next.board[coordKey(px,py)],special);next.lastMove.special=special;}
      next.lastEvents.push({type:"meeple_placed",playerId,x:px,y:py,featureType:piece.type,segmentId:piece.segmentId,...(piece.piece?{piece:piece.piece}:{})});
    }
    if(move.fairyTarget){
      next=assignFairy(next,playerId,move.fairyTarget,{eligible:true});
      next.lastMove.fairyTarget=structuredClone(move.fairyTarget);
    }
    if(tile.symbol==="volcano"&&!move.towerAction){
      next=placeVolcanoOrHoard(next,{x,y});
      if(advance&&next.deferredDragonTiles.length){
        const result=reinsertDeferred(next.deck,next.deferredDragonTiles,next.deck.join(",")+":"+next.turnNumber);
        next.deck=result.deck;next.deferredDragonTiles=result.deferred;
      }
    }
    if(tile.symbol==="hoard"||double){
      const hoard=double?Object.values(next.board).find(c=>(tileDefinition(next,c.tileId)?.aliasOf??c.tileId)===DOUBLE_LAKE_B):{x,y};
      next.fantasy.resume="finish-placement";
      next=placeVolcanoOrHoard(next,hoard);next.currentTileId=null;
      if(next.fantasy.pending)return next;
    }
    if(tile.symbol==="dragon"&&isClassic(next)){
      next=beginClassicMovement(next);
      next.currentTileId=null;
      if(next.fantasy.pending)return next;
    }
  }
  if(flying){
    const piece=move.fly,player=next.players[next.currentPlayerIndex],counter=next.flying.rollCount++;
    player[followerSupplyKey(piece)]--;
    const distance=rollFlightDistance(seededRandom("flight:"+next.flying.seed+":"+counter));
    const {target,spots}=flightLandingOptions(next.board,{x,y},distance,tileDefinitions(next),blockedFlightLandings(next));
    next.lastMove.fly=piece;
    next.lastEvents.push({type:"flight_rolled",playerId,origin:{x,y},distance,target,piece});
    next.currentTileId=null;
    if(spots.length){
      next.flying.pending={actorId:playerId,piece,distance,target,spots};
      return next;
    }
    player[followerSupplyKey(piece)]++;
    next.lastEvents.push({type:"flight_failed",playerId,target,piece});
  }
  return finishPlacement(next,advance);
}
export function getOfficialFlightOptions(state,placement){
 if(state.flying&&state.sheep?.stage?.phase==="follower"){const restored=restoreSheepPlacement(state);return getOfficialFlightOptions(restored.s,restored.placement);}
 if(state.flying&&state.civic?.pending?.kind==="follower"){const restored=restoreModernCivicPlacement(state);return getOfficialFlightOptions(restored.state,restored.placement);}
 if(!state.flying||state.flying.pending)return [];
 validatePlacement(state,placement);
 if(!tileDefinition(state,state.currentTileId)?.flightDirection)return [];
 const p=state.players[state.currentPlayerIndex];
 return ["normal","big",...(state.circus&&isClassic(state)?["ringmaster"]:[])].filter(piece=>p[followerSupplyKey(piece)]>0);
}
export function applyOfficialFlightLanding(state,actorId,choice){
 const pending=state.flying?.pending;
 if(!pending||pending.actorId!==actorId||!choice||Object.keys(choice).some(k=>!["type","segmentId","x","y"].includes(k)))throw new EngineError("INVALID_FLIGHT_LANDING");
 const spot=pending.spots.find(s=>s.x===choice.x&&s.y===choice.y&&s.type===choice.type&&s.segmentId===choice.segmentId);
 if(!spot)throw new EngineError("INVALID_FLIGHT_LANDING");
 const next=structuredClone(state),{x,y,type,segmentId}=spot;
 addFollower(next.board[coordKey(x,y)],{type,segmentId,playerId:actorId,...(pending.piece!=="normal"?{piece:pending.piece}:{}),uid:"flight-"+next.flying.nextUid++},{allowOccupied:true});
 next.flying.pending=null;
 next.lastMove.flightLanding=structuredClone(spot);
 next.lastEvents.push({type:"meeple_placed",playerId:actorId,x,y,featureType:type,segmentId,...(pending.piece!=="normal"?{piece:pending.piece}:{})});
 return finishPlacement(next,true);
}
export function applyOfficialTowerExchange(state,id,prisonerId){
  if(state.tower?.resume!=="after-tower-placement")throw new EngineError("INVALID_PRISONER_EXCHANGE");
  let next=choosePrisonerExchange(state,id,prisonerId);
  if(next.tower.pending)return next;
  next.tower.resume=null;
  if(next.fantasy&&tileDefinition(next,next.lastMove.tileId).symbol==="dragon"){
    next=beginClassicMovement(next);if(next.fantasy.pending)return next;
  }
  return finishPlacement(next,true);
}
export function applyOfficialTowerGrowth(state,id,choices){
  if(state.tower?.pending?.kind!=="tower-growth")throw new EngineError("INVALID_TOWER_GROWTH");
  let next=chooseModernTowerGrowth(state,id,choices);
  if(next.joust){next=reconcileJoustNominations(next);if(next.tower.replacement){delete next.joust.heldLand;delete next.joust.heldFromTower;return drawJoustTurn(next);}next=resumeJoustDraw(next);return next.currentTileId?next:drawJoustTurn(next);}
  if(next.tower.replacement){next.currentTileId=null;drawModernLand(next,{returnCheck:false});return next;}
  if(!getValidPlacements(next,next.currentTileId).length){
    next.discardedTiles.push(next.currentTileId);next.lastEvents.push({type:"tile_discarded",tileId:next.currentTileId});next.currentTileId=null;drawModernLand(next,{returnCheck:false});
  }
  return next;
}
export function getOfficialTowerOptions(state,move){
  if(move&&Object.hasOwn(move,"bridge")&&state.tower){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return getOfficialTowerOptions(prepared.state,prepared.move);}
  if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement||!state.tower||state.tower.pending||state.pendingRansom)return {floors:[],watchmen:[],ransom:[]};
  validateMove(state,{...move,meeple:null});
  const tile=tileDefinition(state,state.currentTileId);let next=structuredClone(state);
  const double=tile.id===DOUBLE_LAKE_A;
  if(double)next.board=putDoubleLake({...state,board:next.board},move);
  else next.board[coordKey(move.x,move.y)]={x:move.x,y:move.y,rotation:move.rotation,tileId:tile.id,meeple:null};
  if(tile.towerFoundation)next=registerTowerFoundation(next,move);
  if(next.fantasy&&!isClassic(next)&&(tile.symbol==="hoard"||double)){
    const h=double?Object.values(next.board).find(c=>(tileDefinition(next,c.tileId)?.aliasOf??c.tileId)===DOUBLE_LAKE_B):move;
    next.fantasy.dragon={x:h.x,y:h.y};next.fantasy.heldBy=null;delete next.fantasy.heldOnTurn;
  }
  if(next.fantasy&&tile.symbol==="volcano")next=placeVolcanoOrHoard(next,move);
  return {floors:classicFloorOptions(next).map(p=>({...p,captures:classicCaptureOptions(next,p)})),watchmen:towerWatchOptions(next,double?footprintCells(lakeFootprint(move.flip),move):move),ransom:ransomOptions(state)};
}
export function applyOfficialRansom(state,id,prisonerId){
  if(!state.tower||state.phase!=="playing"||state.players[state.currentPlayerIndex].id!==id||state.fantasy?.pending||state.tower.pending||state.pendingPigChoices?.length||state.pendingFairy)throw new EngineError("INVALID_PRISONER_RANSOM");
  if(state.pendingRansom){
    if(prisonerId!==null&&!state.pendingRansom.options.includes(prisonerId))throw new EngineError("INVALID_PRISONER_RANSOM");
    let next=prisonerId===null?structuredClone(state):ransomPrisoner(state,prisonerId);delete next.pendingRansom;
    return finishAfterRansom(next,true);
  }
  if(!state.currentTileId||prisonerId===null)throw new EngineError("INVALID_PRISONER_RANSOM");
  return ransomPrisoner(state,prisonerId);
}
export function getOfficialSiegeDefenseOptions(state,move){
 if(!state.siege||state.siege.pending||!move?.meeple||move.portalMeeple)return [];
 if(state.sheep?.stage?.phase==="follower"){const restored=restoreSheepPlacement(state);return getOfficialSiegeDefenseOptions(restored.s,{...restored.placement,...move});}
 if(state.civic?.pending?.kind==="follower"){const restored=restoreModernCivicPlacement(state);return getOfficialSiegeDefenseOptions(restored.state,{...restored.placement,...move});}
 const choice=validateMove(state,move);if(!choice)return [];
 const s=structuredClone(state),p=s.players[s.currentPlayerIndex];p[followerSupplyKey(choice.piece)]--;
 return defensePostOptions(s,p.id,{...choice,playerId:p.id});
}
export function getOfficialCivicOptions(state,move){
  if(!state.civic)return {};
  if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return getOfficialCivicOptions(prepared.state,prepared.move);}
  if(state.civic.pending?.kind==="follower"){
    const restored=restoreModernCivicPlacement(state),s=restored.state,p=restored.placement;
    return {decision:structuredClone(state.civic.pending),...(s.flying?{flying:getOfficialFlightOptions(s,p)}:{}),...(s.circus?{circus:getOfficialCircusOptions(s,p)}:{}),...(s.buildings?.experimentalBuildings?{buildings:getOfficialBuildingOptions(s,p)}:{}),meeples:getValidMeepleSpots(s,move?{...p,...move}:p),tower:getOfficialTowerOptions(s,p),fantasy:getClassicFantasyOptions(s,p),recallAbbot:canRecallAbbot(s,p),specials:move?getValidSpecialSpots(s,{...p,...move}):[]};
  }
  if(state.civic.pending)return {decision:structuredClone(state.civic.pending)};
  if(!move)return {};
  if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement)return {barns:[]};
  validateMove(state,{...move,meeple:null});
  const next=structuredClone(state),tile=tileDefinition(state,state.currentTileId);
  next.board[coordKey(move.x,move.y)]={x:move.x,y:move.y,rotation:move.rotation,tileId:tile.id,meeple:null};
  return {barns:barnOptions(next,move).map(({x,y})=>({x,y}))};
}
export function applyOfficialCivicTransfer(state,id,target){
  let next=finishCivicTransfer(state,id,target);
  next=advanceCivicTransfers(next);
  if(next.civic.pending)return next;
  if(next.joust?.prizeResume){const final=next.joust.prizeResume.final;delete next.joust.prizeResume;return resumeJoustAfterPrize(next,final);}
  return afterScoring(next,true);
}
const ferryRoadKey=f=>f.segments.map(s=>coordKey(s.x,s.y)+":"+s.segmentId).sort().join("|");
export function getOfficialFerryOptions(state){return state.ferries?.pending?structuredClone(state.ferries.pending):null;}
function offerFerryRepositions(next){
 const {x,y}=next.lastMove,defs=tileDefinitions(next),cell=next.board[coordKey(x,y)];
 const candidates=nearestExtendedFerries(next.board,cell,defs).map(({x,y,pair})=>({x,y,pair,options:ferryPairs(defs.get(next.board[coordKey(x,y)].tileId)).filter(p=>!p.every(v=>pair.includes(v)))}));
 if(candidates.length){next.ferries.pending={kind:"reposition",actorId:next.lastMove.playerId,candidates};return true;}
 return false;
}
export function applyOfficialFerryDecision(state,id,action){
 const pending=state.ferries?.pending;
 if(!pending||pending.actorId!==id||!action||typeof action!=="object"||Array.isArray(action))throw new RangeError("Invalid ferry decision");
 const next=structuredClone(state),defs=tileDefinitions(next);
 if(pending.kind==="place"){
   if(Object.keys(action).length!==1||!Object.hasOwn(action,"pair"))throw new RangeError("Ferry position required");
   const {x,y}=pending;next.board=withFerry(next.board,x,y,action.pair,defs);next.ferries.supply--;
   next.lastEvents.push({type:"ferry_placed",playerId:id,x,y,pair:[...next.board[coordKey(x,y)].ferryPair]});
   next.ferries.pending=null;
   if(offerFerryRepositions(next))return next;
 }else if(pending.kind==="reposition"){
   if(Object.keys(action).length!==1||!Array.isArray(action.moves)||action.moves.length>pending.candidates.length)throw new RangeError("Invalid ferry moves");
   const seen=new Set();
   for(const move of action.moves){
     if(!move||Object.keys(move).sort().join(",")!=="pair,x,y")throw new RangeError("Invalid ferry move");
     const choice=pending.candidates.find(c=>c.x===move.x&&c.y===move.y),key=coordKey(move.x,move.y);
     if(!choice||seen.has(key))throw new RangeError("Ineligible ferry");
     const pair=normalizeFerryPair(defs.get(next.board[key].tileId),move.pair);
     if(!choice.options.some(p=>p.every(v=>pair.includes(v))))throw new RangeError("Ferry did not change");
     seen.add(key);next.board=withFerry(next.board,move.x,move.y,pair,defs);
     next.lastEvents.push({type:"ferry_repositioned",playerId:id,x:move.x,y:move.y,pair:[...pair]});
   }
   next.ferries.pending=null;
 }else throw new RangeError("Invalid ferry stage");
 next.ferries.lastResolvedTurn=next.turnNumber;
 return finishPlacement(next,true);
}
function finishPlacement(next,advance){
  if(next.ferries&&next.ferries.lastResolvedTurn!==next.turnNumber){
    if(next.fantasy&&!isClassic(next))next.ferries.beforeCompleteRoads=[...inspectFeatures(next)].filter(f=>f.type==="road"&&f.complete).map(ferryRoadKey);
    const {x,y}=next.lastMove,cell=next.board[coordKey(x,y)],def=tileDefinition(next,cell.tileId);
    if(def.ferryLake&&!cell.ferryPair){
      if(next.ferries.supply<1)throw new RangeError("Ferry supply exhausted");
      next.ferries.pending={kind:"place",actorId:next.lastMove.playerId,x,y,options:ferryPairs(def)};
      next.currentTileId=null;return next;
    }
    if(offerFerryRepositions(next)){next.currentTileId=null;return next;}
    next.ferries.lastResolvedTurn=next.turnNumber;
  }
  if(next.ferries?.countBeforeBoard){
    const before={board:next.ferries.countBeforeBoard},actorId=next.lastMove.playerId;
    delete next.ferries.countBeforeBoard;
    if(["king-robber","king-robber-cultists"].includes(next.ruleset?.classicSixMode)){
      if(classicBuildingsEnabled(next))next.count.deferredRecords=kingRobberCandidates(before,next);
      else{const records=updateKingRobber(before,next,actorId);next.count=records.count;next.lastEvents=records.lastEvents;}
    }
    if(next.count?.cityEnabled)next.count.deferredPlan=beginCountScoringPlan(before,next,actorId).count.pending;
  }
  if(next.sheep?.stage){
    // In 2025 the civic Step 2 enclosure activation precedes deferred herd scoring.
    if(next.civic&&!isClassic(next)&&offerModernEnclosures(next,"score")){next.currentTileId=null;return next;}
    const p=next.sheep.stage;
    // The dragon may have eaten the eligible shepherd after figure placement.
    if(p.phase==="choice"&&!next.sheep.shepherds.some(h=>h.id===p.plan.choice?.shepherdId))p.phase="score";
    if(p.phase==="choice"){next.currentTileId=null;return next;}
    if(p.phase==="score")next=finishSheepScoring(next);
    else throw new EngineError("INVALID_SHEEP_PHASE");
  }
  const {x,y}=next.lastMove;
  // Count releases may change the majority or sole occupant before a city
  // is converted. Resolve the public release plan before offering a castle.
  if(next.count?.cityEnabled&&next.count.deferredPlan){next.count.pending=next.count.deferredPlan;delete next.count.deferredPlan;next.count.pending.features.push(...countBarnScoringFeatures(next));return progressCountScoring(next,advance);}
  if(classicBuildingsEnabled(next)){next=advanceClassicCastles(next);if(next.buildings.pending)return next;}
  if(next.count?.deferredRecords){const records=next.count.deferredRecords;delete next.count.deferredRecords;next=applyKingRobberCandidates(next,next.lastMove.playerId,records);}
  if(next.civic&&!isClassic(next)&&offerModernEnclosures(next,"score")){next.currentTileId=null;return next;}
  if(next.buildings?.pendingBarnScore){const id=next.buildings.pendingBarnScore;delete next.buildings.pendingBarnScore;next=scoreModernBarn(next,id);}
  if(next.buildings?.pendingMaidenScore){const {playerId,castleId}=next.buildings.pendingMaidenScore;delete next.buildings.pendingMaidenScore;next=redeemMaiden(next,playerId,castleId);}
  if(next.fantasy&&!isClassic(next)){
    // Completed unoccupied features also qualify; inspect all components before
    // normal scoring removes their followers. Other players may score points.
    const actor=next.players[next.currentPlayerIndex].id;
    next.fantasy.fairyEligible=!!next.joust?.prizeFairyEligible||[...inspectFeatures(next)].some(f=>f.complete&&(f.type==="road"||f.type==="city")&&!castleCoversFeature(next,f)&&
      ((f.type==="road"&&next.ferries?.beforeCompleteRoads&&next.lastEvents.some(e=>e.type==="ferry_placed"||e.type==="ferry_repositioned")&&!next.ferries.beforeCompleteRoads.includes(ferryRoadKey(f)))||f.segments.some(s=>{
        if((s.x===x&&s.y===y)||next.joust?.insertionCells?.some(p=>p.x===s.x&&p.y===s.y)||((next.lastMove.tileId===DOUBLE_LAKE_A||next.lastMove.tileId===DOUBLE_LAKE_FLIP)&&(tileDefinition(next,next.board[coordKey(s.x,s.y)]?.tileId)?.aliasOf??next.board[coordKey(s.x,s.y)]?.tileId)===DOUBLE_LAKE_B))return true;
        if(!tileDefinition(next,next.lastMove.tileId)?.townHall)return false;
        const cell=next.board[coordKey(s.x,s.y)],def=tileDefinition(next,cell.tileId),part=(f.type==="city"?def.cities:def.roads).find(p=>p.id===s.segmentId);
        return part.edges.some(d=>{const p=getNeighbor(s.x,s.y,rotateDir(d,cell.rotation));return p.x===x&&p.y===y;});
      }))&&!f.playerIds.includes(actor));
  }
  if(next.ferries)delete next.ferries.beforeCompleteRoads;
  if(next.joust)delete next.joust.prizeFairyEligible;
  if(next.siege?.counterAttack)next=resolveCounterAttack(next);
  scoreCompleted(next);
  if(next.joust)Object.assign(next,reconcileJoustNominations(next));
  if(next.count?.cityEnabled)next.count.completedWinners=[...new Set(next.lastEvents.filter(e=>(e.type==="feature_scored"||e.type==="classic_castle_scored")&&e.points>0).flatMap(e=>e.playerIds??[e.playerId]))];
  cleanupSpecials(next);
  scoreGoodsAndPigs(next,[next.board[coordKey(x,y)],...(next.joust?.insertionCells??[]).map(p=>next.board[coordKey(p.x,p.y)])]);
  if(next.joust)delete next.joust.insertionCells;
  next.currentTileId=null;
  if(next.pendingPigChoices?.length)return next;
  if(next.civic){
    if(isClassic(next)){next=scoreBarnConnections(next);if(next.count?.cityEnabled)next.count.completedWinners=[...new Set([...(next.count.completedWinners??[]),...next.lastEvents.filter(e=>e.type==="barn_farm_scored"&&e.completeCities>0).flatMap(e=>e.playerIds)])];}
    next=advanceCivicTransfers(next);
    if(next.civic.pending)return next;
  }
  return afterScoring(next,advance);
}
// Classic turn may pause for up to six decisions by multiple players.
export function applyOfficialDragonDecision(state,actorId,direction,hoard){
  if(!state.fantasy||state.phase!=="playing"||!dragonDecision(state))throw new EngineError("DRAGON_INVALID_PHASE");
  if(isClassic(state)){
    const next=applyDragonDecision(state,actorId,direction);
    return next.fantasy.pending?next:finishPlacement(next,true);
  }
  let next;
  if(state.fantasy.pending.kind==="return-hoard"){
    if(!hoard||actorId!==state.fantasy.pending.actorId||!state.fantasy.pending.options.some(p=>p.x===hoard.x&&p.y===hoard.y))throw new EngineError("DRAGON_INVALID_RETURN");
    const draft=structuredClone(state);draft.fantasy.pending=null;
    next=returnHeldDragon(draft,actorId,hoard);
  }else next=applyDragonDecision(state,actorId,direction);
  if(next.joust)next=reconcileJoustNominations(next);
  if(next.fantasy.pending)return next;
  const resume=next.fantasy.resume;next.fantasy.resume=null;
  if(resume==="joust-draw")return drawJoustTurn(next);
  if(resume==="joust-after-draw"){next=resumeJoustDraw(next);return next.currentTileId?next:drawJoustTurn(next);}
  if(resume==="civic-turn-start"){drawNext(next);return next;}
  if(resume==="draw"){drawNext(next,{skipPersonal:!!next.civic&&!isClassic(next)});return next;}
  if(resume==="after-draw"){
    if(!getValidPlacements(next,next.currentTileId).length){
      next.discardedTiles.push(next.currentTileId);next.lastEvents.push({type:"tile_discarded",tileId:next.currentTileId});next.currentTileId=null;drawModernLand(next,{returnCheck:false});
    }
    return next;
  }
  if(resume==="finish-placement")return finishPlacement(next,true);
  throw new EngineError("DRAGON_INVALID_PHASE");
}
// Client uses these options after choosing a legal tile position; no draw, no mutation.
export function getClassicFantasyOptions(state,move){
  if(move&&Object.hasOwn(move,"bridge")&&state.fantasy){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));return getClassicFantasyOptions(prepared.state,prepared.move);}
  if(tileDefinition(state,state.currentTileId)?.noMeepleOnPlacement||!state.fantasy||state.fantasy.pending) return {};
  validateMove(state,{...move,meeple:null});
  const tile=tileDefinition(state,state.currentTileId),next=structuredClone(state);
  if(tile.id===DOUBLE_LAKE_A)next.board=putDoubleLake({...state,board:next.board},move);
  else next.board[coordKey(move.x,move.y)]={x:move.x,y:move.y,rotation:move.rotation,tileId:tile.id,meeple:null};
  const fairy=!isClassic(state)?[]:Object.values(state.board).flatMap(cell=>followersAt(cell).filter(m=>m.playerId===state.players[state.currentPlayerIndex].id).map(m=>({x:cell.x,y:cell.y,segmentId:m.segmentId,...(m.uid?{uid:m.uid}:{})})));
  if(isClassic(state))for(const a of state.circus?.acrobats??[])if(a.playerId===state.players[state.currentPlayerIndex].id)fairy.push({x:a.x,y:a.y,acrobatUid:a.uid});
  if(isClassic(state))for(const c of state.buildings?.castles??[])if(c.figure?.playerId===state.players[state.currentPlayerIndex].id)fairy.push({castleId:c.id});
  return {fairy,princess:tile.symbol==="princess"?princessTargets(next,move,tile.princessSegmentId):[],portal:tile.symbol==="portal"?remotePortalOptions(next).filter(o=>o.x!==move.x||o.y!==move.y):[]};
}
function completeTurn(next,advance){
  const riverExtra=next.river?.classicII&&(tileDefinition(next,next.lastMove?.tileId)?.aliasOf??next.lastMove?.tileId)==="RIIL";
  if(hasTraders(next)){
    const actor=next.players[next.currentPlayerIndex];
    if(next.pendingBuilder){if(next.joust&&next.joust.stacks[next.joust.stackIndex]?.landRemaining===0)next.joust.returnBuilderTo=actor.id;else actor.builderLeft=1;delete next.pendingBuilder;}
    next.bonusTurn=next.pendingBonus===true;
    next.pendingBonus=false;
  }
  const messageExtra=!next.bonusTurn&&!riverExtra&&(next.messages?.queuedExtra??0)>0;
  if(messageExtra)next.messages.queuedExtra--;
  if(next.messages)next.messages.turnExtra=next.messages.queuedExtra>0;
  next.turnNumber++;
  if(!next.bonusTurn&&!riverExtra&&!messageExtra)next.currentPlayerIndex=(next.currentPlayerIndex+1)%next.players.length;
  if(advance)drawNext(next,{skipPersonal:riverExtra});
  return next;
}
export function applyPigChoice(state,actorId,returnFarmer){
  if(!hasTraders(state)||state.phase!=="playing")throw new EngineError("INVALID_PIG_CHOICE");
  const next=structuredClone(state);
  next.lastEvents=[];
  resolvePigChoice(next,actorId,returnFarmer);
  if(next.joust)Object.assign(next,reconcileJoustNominations(next));
  if(!next.pendingPigChoices.length&&next.joust?.prizeResume){const continued=next.civic?advanceCivicTransfers(next):next;if(continued.civic?.pending)return continued;const final=continued.joust.prizeResume.final;delete continued.joust.prizeResume;return resumeJoustAfterPrize(continued,final);}
  if(!next.pendingPigChoices.length){const continued=next.civic?advanceCivicTransfers(next):next;return continued.civic?.pending?continued:afterScoring(continued,true);}
  return next;
}


// Optional fairy assignment happens after ALL scoring (including pig decisions).
function afterScoring(next,advance,{skipMessages=false}={}){
  if(next.circus&&next.lastMove&&tileDefinition(next,next.lastMove.tileId)?.circusSite&&next.circus.lastMoveTurn!==next.turnNumber){const {x,y}=next.lastMove;if(advance)next=moveBigTop(next,{x,y});else next.lastEvents.push({type:"circus_pending",x,y});next.circus.lastMoveTurn=next.turnNumber;}
  if(next.messages&&advance&&!skipMessages){
    next=beginMessageScoring(next,next.messages.awards);
    if(next.messages.pending)return next;
  }
  if(next.count?.cityEnabled&&next.count.turnScores&&next.count.entryResolvedTurn!==next.turnNumber){
    const actorId=next.players[next.currentPlayerIndex].id,ledger=next.players.map(p=>({playerId:p.id,points:p.score-next.count.turnScores[p.id],completedFeature:next.count.completedWinners?.includes(p.id)??false}));
    const options=countDistrictOptions(next,actorId);
    if(options.length&&countEntryAllowed(next,actorId,ledger)){next.count.pending={kind:"entry",actorId,ledger};return next;}
    next.count.entryResolvedTurn=next.turnNumber;
  }
  if(next.count?.cityEnabled){delete next.count.turnScores;delete next.count.completedWinners;}
  if(next.fantasy&&!isClassic(next)&&next.fantasy.fairyEligible){
    const actorId=next.players[next.currentPlayerIndex].id;
    const options=Object.values(next.board).flatMap(cell=>followersAt(cell).filter(m=>!m.barnId&&m.playerId===actorId).map(m=>({x:cell.x,y:cell.y,segmentId:m.segmentId,...(m.uid?{uid:m.uid}:{})})));
    for(const h of next.sheep?.shepherds??[])if(h.playerId===actorId)options.push({x:h.x,y:h.y,shepherdId:h.id});
    for(const a of next.circus?.acrobats??[])if(a.playerId===actorId)options.push({x:a.x,y:a.y,acrobatUid:a.uid});
    next.fantasy.fairyEligible=false;
    if(options.length){next.pendingFairy={actorId,options};return next;}
  }
  if(next.tower&&isClassic(next)&&!(next.river?.classicII&&(tileDefinition(next,next.lastMove?.tileId)?.aliasOf??next.lastMove?.tileId)==="RIIL")){
    const options=ransomOptions(next);
    if(options.length){next.pendingRansom={actorId:next.players[next.currentPlayerIndex].id,options};return next;}
  }
  return finishAfterRansom(next,advance);
}
function finishAfterRansom(next,advance){
  if(classicBuildingsEnabled(next)){
    if(next.bazaar?.active){if(!advance)return next;const result=completeBazaarPlacement(next,{drawBonus:next.fantasy?drawClassicLand:undefined});if(result.resumeDraw)drawNext(result.state);return result.state;}
    if(shouldStartBazaar(next,tileDefinition(next,next.lastMove.tileId))){if(!advance){next.lastEvents.push({type:"bazaar_pending"});return next;}return startBazaar(next);}
  }
  return completeTurn(next,advance);
}
export function getOfficialMessageOptions(state){
 return state.messages?.pending?structuredClone(state.messages.pending):null;
}
export function applyOfficialMessageDecision(state,actorId,action){
 const pending=getOfficialMessageOptions(state);
 if(!pending||pending.actorId!==actorId||!action||typeof action!=="object"||Array.isArray(action))throw new EngineError("MESSAGE_DECISION_REQUIRED");
 let next;
 if(pending.kind==="allocate"){
  if(action.kind!=="allocate"||Object.keys(action).some(k=>!["kind","marker"].includes(k)))throw new EngineError("MESSAGE_DECISION_REQUIRED");
  next=allocateMessageScore(state,actorId,action.marker);
 }else next=resolveMessageAction(state,actorId,action);
 if(next.messages.pending)return next;
 return afterScoring(next,true,{skipMessages:true});
}
export function applyModernFairyChoice(state,actorId,target){
  const pending=state.pendingFairy;
  if(!pending||pending.actorId!==actorId||(target!==null&&!pending.options.some(p=>p.x===target?.x&&p.y===target?.y&&p.segmentId===target?.segmentId&&p.uid===target?.uid&&p.shepherdId===target?.shepherdId&&p.acrobatUid===target?.acrobatUid)))throw new EngineError("FAIRY_INVALID_ASSIGNMENT");
  let next=structuredClone(state);delete next.pendingFairy;
  if(target)next=assignFairy(next,actorId,target,{eligible:true});
  return completeTurn(next,true);
}

// Public decision projection: a Count stage never exposes a future deck draw.
export function getOfficialCountOptions(s){
 const p=s.count?.pending;if(!p)return null;
 if(p.kind==='score-plan'){const o=countScoreOptions(s);return ['feature-order','release'].includes(o?.kind)?o:null;}
 if(p.kind==='entry')return {kind:'entry',actorId:p.actorId,options:countDistrictOptions(s,p.actorId),districts:Object.keys(s.count.districts)};
 if(p.kind==='market'){const o=countMarketOptions(s);return o?.kind==='market-release'?o:null;}
 return null;
}
function attachCountFigure(s,f){
 const cell=s.board[coordKey(f.target.x,f.target.y)];if(!cell||tileDefinition(s,cell.tileId)?.cities.some(c=>c.id===f.target.segmentId&&c.countCityCore))throw new EngineError('COUNT_INVALID_SCORING_CHOICE');
 const {target,...piece}=f;addFollower(cell,{...piece,segmentId:target.segmentId},{allowOccupied:true});
 s.lastEvents.push({type:'count_release',playerId:f.playerId,uid:f.uid,x:target.x,y:target.y,segmentId:target.segmentId,featureType:f.type,...(f.piece?{piece:f.piece}:{})});
}
// All district releases transfer custody to the ordinary board. Existing
// completion/shrine/majority scoring then processes the entire placement.
function progressCountScoring(s,advance){
 while(s.count.pending?.kind==='score-plan'){
  const o=countScoreOptions(s);
  if(o.kind==='done'){s=advanceCountScoringPlan(s);break;}
  if(o.kind==='ready'){for(const f of o.released)attachCountFigure(s,f);s=advanceCountScoringPlan(s,o.released.map(f=>f.uid));continue;}
  if(o.kind==='release'&&!o.figures.length){s=submitCountScoreRelease(s,o.actorId,[]);continue;}
  if(o.kind==='feature-order'&&!o.options.some(f=>s.players.some(p=>countReleaseOptions(s,f.role,p.id).length))){s=selectCountScoreFeature(s,o.actorId,o.options[0].key);continue;}
  s.currentTileId=null;return s;
 }
 return finishPlacement(s,advance);
}
function finishGameWithCount(draft){
 if(draft.siege&&!draft.siege.finalized)Object.assign(draft,finalSiegeScoring(draft));
 if(draft.count?.cityEnabled&&draft.count.districts.market.length&&draft.count.location!=='market'){
  const actor=draft.lastMove?.playerId??draft.players[draft.currentPlayerIndex].id;
  Object.assign(draft,beginCountMarket(draft,actor));
  if(countMarketOptions(draft)?.kind==='market-release'){draft.currentTileId=null;return;}
  Object.assign(draft,finishCountMarket(draft));
 }
 finishGame(draft);
}
export function applyOfficialCountDecision(state,actorId,action){
 const o=getOfficialCountOptions(state),allowed={"feature-order":["kind","key"],release:["kind","choices"],entry:["kind","choice"],"market-release":["kind","choice"]};
 if(!o||o.actorId!==actorId||!action||typeof action!=='object'||Array.isArray(action)||action.kind!==o.kind||Object.keys(action).some(k=>!allowed[o.kind].includes(k)))throw new EngineError('COUNT_INVALID_SCORING_CHOICE');
 if(o.kind==='feature-order')return progressCountScoring(selectCountScoreFeature(state,actorId,action.key),true);
 if(o.kind==='release')return progressCountScoring(submitCountScoreRelease(state,actorId,action.choices),true);
 if(o.kind==='entry'){
   let next=structuredClone(state);const ledger=next.count.pending.ledger;next.count.pending=null;
   if(action.choice!==null){if(!action.choice||typeof action.choice!=='object')throw new EngineError('COUNT_INVALID_SCORING_CHOICE');
     next=placeCountFigure(next,actorId,action.choice,ledger,{moveCountTo:action.choice.moveCountTo??null});
     next.lastEvents.push({type:'count_entry',playerId:actorId,district:action.choice.district,...(action.choice.piece?{piece:action.choice.piece}:{}),countLocation:next.count.location});
   }
   next.count.entryResolvedTurn=next.turnNumber;return afterScoring(next,true);
 }
 if(o.kind==='market-release'){
   const {state:released,figure}=submitCountMarketRelease(state,actorId,action.choice);let next=released;attachCountFigure(next,figure);
   if(next.civic)next=scoreBarnConnections(next);
   if(countMarketOptions(next)?.kind==='done'){const finished=finishCountMarket(next);finishGame(finished);return finished;}
   return next;
 }
 throw new EngineError('COUNT_INVALID_SCORING_CHOICE');
}

// Restricted initial Jousts integration: plain tournament board, base + Abbot
// and Inns. Future modules require separate explicit interaction paths.
function installJoustPrize(s,final){
 const actor=s.players[s.currentPlayerIndex].id;let next=s;
 while(next.joust.awarded.some(a=>a.playerId===actor)){
   const prep=prepareJoustPrize(next,actor,id=>getValidPlacements(next,id).length>0);next=prep.state;
   if(prep.prize){next.currentTileId=prep.prize.tileId;next.joust.prizeActive={playerId:actor,final};return next;}
 }
 return next;
}
function openJoustHall(next){
 delete next.joust.pendingHall;if(next.joust.returnBuilderTo){next.players.find(p=>p.id===next.joust.returnBuilderTo).builderLeft=1;delete next.joust.returnBuilderTo;}next.civic.selectedPersonal=true;next.currentTileId=TOWN_HALL_TILE.id;return next;
}
function offerJoustHall(next,mustPlace){
 const options=personalTileOptions(next);if(!options.length)return false;
 next.civic.pending={kind:"personal",actorId:next.players[next.currentPlayerIndex].id,options,mustPlace};return true;
}
function drawJoustTurn(state){
 let next=structuredClone(state);next.currentTileId=null;
 for(;;){const j=next.joust,actor=next.players[next.currentPlayerIndex].id;
  if(j.pending||next.civic?.pending)return next;
  if(j.finalResolved){
   if(j.returnBuilderTo){next.players.find(p=>p.id===j.returnBuilderTo).builderLeft=1;delete j.returnBuilderTo;}
   let n=0;while(n<next.players.length&&!next.joust.awarded.some(p=>p.playerId===next.players[next.currentPlayerIndex].id)&&!next.players[next.currentPlayerIndex].townHallLeft){next.currentPlayerIndex=(next.currentPlayerIndex+1)%next.players.length;n++;}
   if(n===next.players.length){next=finishJoustNominations(next);finishGameWithCount(next);return next;}
   if(next.fantasy?.heldBy===next.players[next.currentPlayerIndex].id){next.fantasy.resume="joust-draw";next.fantasy.pending={kind:"return-hoard",actorId:next.fantasy.heldBy,options:structuredClone(next.fantasy.hoards)};return next;}
   if(next.players[next.currentPlayerIndex].townHallLeft)next.joust.pendingHall=true;
   next=installJoustPrize(next,true);if(next.joust.prizeActive)return next;
   if(next.joust.pendingHall){delete next.joust.pendingHall;if(offerJoustHall(next,true))return next;}
   next.currentPlayerIndex=(next.currentPlayerIndex+1)%next.players.length;continue;
  }
  if(next.fantasy?.heldBy===actor&&next.fantasy.heldOnTurn!==next.turnNumber){next.fantasy.resume="joust-draw";next.fantasy.pending={kind:"return-hoard",actorId:actor,options:structuredClone(next.fantasy.hoards)};return next;}
  const fromTower=next.tower?.replacement==="tower-stack"&&next.towerDeck?.length;
  if(next.civic&&!fromTower&&j.personalPassedTurn!==next.turnNumber&&offerJoustHall(next,false))return next;
  if(!fromTower&&!j.stacks[j.stackIndex].landRemaining){next=beginJoustTournament(next,actor);if(next.joust.pending)return next;continue;}
  if(j.returnBuilderTo){next.players.find(p=>p.id===j.returnBuilderTo).builderLeft=1;delete j.returnBuilderTo;}
  const d=fromTower?{state:next,tileId:next.towerDeck.pop()}:nextJoustLand(next);next=d.state;next.joust.heldLand=d.tileId;
  if(fromTower)next.joust.heldFromTower=true;
  if(next.tower)next.tower.replacement=null;
  const def=tileDefinition(next,d.tileId);
  if(def?.siegeSymbols&&next.siege){next.siege.resume="joust-land";next.lastEvents.push({type:"joust_siege_before_prize",playerId:actor});next=beginSiegeDraw(next,def.siegeSymbols);if(next.siege.pending)return next;delete next.siege.resume;}
  if(def?.thiefValue&&next.tower){
    next.lastEvents.push({type:"joust_thief_before_prize",playerId:actor});
    next=beginModernThief(next,d.tileId,def.thiefValue);next=reconcileJoustNominations(next);
    if(next.tower.pending)return next;
    if(next.tower.replacement){delete next.joust.heldLand;delete next.joust.heldFromTower;continue;}
  }
  if(tileDefinition(next,d.tileId)?.symbol==="dragon"&&next.fantasy?.dragon){next.fantasy.resume="joust-after-draw";next.lastEvents.push({type:"joust_dragon_before_prize",playerId:actor});next=beginModernMovement(next);next=reconcileJoustNominations(next);if(next.fantasy.pending)return next;next.fantasy.resume=null;}
  next=resumeJoustDraw(next);if(next.currentTileId||next.joust.pending||next.fantasy?.pending||next.phase==="finished")return next;

 }
}
function resumeJoustDraw(next){
 next=installJoustPrize(next,false);if(next.joust.prizeActive)return next;
 next.currentTileId=next.joust.heldLand;delete next.joust.heldLand;const fromTower=next.joust.heldFromTower;delete next.joust.heldFromTower;
 if(getValidPlacements(next).length)return next;
 if(fromTower&&next.tower)next.tower.replacement=next.towerDeck.length?"tower-stack":"land-stack";
 next.discardedTiles.push(next.currentTileId);next.lastEvents.push({type:'tile_discarded',tileId:next.currentTileId});next.currentTileId=null;return next;
}
function placeJoustPrizeMove(state,move,advance){
 const active=state.joust.prizeActive;if(!active||active.playerId!==state.players[state.currentPlayerIndex].id||!move||Object.keys(move).some(k=>!['x','y','rotation','meeple','joustNomination'].includes(k))||move.meeple!=null)throw new EngineError('INVALID_JOUST_PRIZE_MOVE');
 validatePlacement(state,move);let next=structuredClone(state),tileId=state.currentTileId,{x,y,rotation}=move,actor=active.playerId;next.board[coordKey(x,y)]={x,y,rotation,tileId,meeple:null};
 next.lastMove={x,y,rotation,tileId,playerId:actor,meeple:null,prize:true};next.lastEvents=[{type:'joust_prize_placed',playerId:actor,x,y,rotation,tileId}];
 if(move.joustNomination!=null)next=nominateJoust(state,next,{x,y},actor,move.joustNomination);next=recordJoustPrize(next,actor,{x,y});next.joust.prizeScore={final:active.final};delete next.joust.prizeActive;next.currentTileId=null;
 if(next.civic&&offerModernEnclosures(next,"joust-prize"))return next;
 return scoreJoustPrize(next,advance);
}
function scoreJoustPrize(next,advance){
 const {x,y,playerId:actor}=next.lastMove,active=next.joust.prizeScore;delete next.joust.prizeScore;
 if(next.fantasy){next.joust.prizeFairyEligible=!!next.joust.prizeFairyEligible||[...inspectFeatures(next)].some(f=>f.complete&&(f.type==="city"||f.type==="road")&&f.segments.some(p=>p.x===x&&p.y===y)&&!f.playerIds.includes(actor));}scoreCompleted(next);cleanupSpecials(next);scoreGoodsAndPigs(next,next.board[coordKey(x,y)]);next=reconcileJoustNominations(next);next.currentTileId=null;
 if(!advance)return next;
 if(next.pendingPigChoices?.length){next.joust.prizeResume={final:active.final};return next;}
 if(next.civic){next=advanceCivicTransfers(next);if(next.civic.pending){next.joust.prizeResume={final:active.final};return next;}}
 return resumeJoustAfterPrize(next,active.final);
}
function resumeJoustAfterPrize(next,final){
 if(next.joust.pendingHall){next=installJoustPrize(next,final);if(next.joust.prizeActive)return next;return openJoustHall(next);}
 if(final){if(next.fantasy&&next.joust.prizeFairyEligible){delete next.joust.prizeFairyEligible;next.fantasy.fairyEligible=true;return afterScoring(next,true);}if(next.messages)return afterScoring(next,true);next.currentPlayerIndex=(next.currentPlayerIndex+1)%next.players.length;next.turnNumber++;return drawJoustTurn(next);}
 next=resumeJoustDraw(next);return next.currentTileId?next:drawJoustTurn(next);
}
export function getOfficialJoustNominationOptions(state,placement,viewerId){
 if(placement?.bridge&&state.joust){const prepared=prepareBridgeMove(state,placement,tileDefinitions(state));return getOfficialJoustNominationOptions(prepared.state,prepared.move,viewerId);}
 if(!state.joust||state.joust.observationOnly||viewerId!==state.players[state.currentPlayerIndex].id||state.joust.pending)return [];validatePlacement(state,placement);
 const next=structuredClone(state),{x,y,rotation}=placement;
 if(tileDefinition(state,state.currentTileId)?.townHall)return [];
 let cells=[{x,y}];if(state.currentTileId===DOUBLE_LAKE_A){next.board=putDoubleLake({...state,board:next.board},placement);cells=footprintCells(lakeFootprint(placement.flip),placement);}else next.board[coordKey(x,y)]={x,y,rotation,tileId:state.currentTileId,meeple:null};return joustNominationOptions(state,next,cells,viewerId);
}
export function applyOfficialJoustReveal(state,actorId,choice){const next=revealJoustEmblem(state,actorId,choice);return next.joust.pending?next:drawJoustTurn(next);}

// Single-tip modern River with tournaments. First bend requires a staged board
// choice, then the ordinary bend placement and one scoring phase for both.
function drawJoustRiver(state){
 let next=structuredClone(state);next.currentTileId=null;
 while(next.river.deck.length){
  const id=next.river.deck.pop(),def=tileDefinition(next,id);
  const waters=Object.entries(def.edges).filter(([_,v])=>v==='W').map(([d])=>d),bend=waters.length===2&&!((waters.includes('N')&&waters.includes('S'))||(waters.includes('E')&&waters.includes('W')));
  next.currentTileId=id;
  if(def.siegeSymbols&&next.siege){next.siege.resume="joust-river";next=beginSiegeDraw(next,def.siegeSymbols);if(next.siege.pending)return next;delete next.siege.resume;}
  if((id===DOUBLE_LAKE_A||id==="MR12"&&!next.river.double)&&!next.joust.boardInserted)throw new EngineError("JOUST_RIVER_INSERTION_BLOCKED");
  if(!next.joust.boardInserted&&bend){if(joustRiverInsertionOptions(next,id,tileDefinitions(next)).length){next.joust.riverPending=true;return next;}}
  else if(getValidPlacements(next,id).length)return next;
  next.discardedTiles.push(id);if(id===DOUBLE_LAKE_A)next.discardedTiles.push(DOUBLE_LAKE_B);if(next.river.double&&id==="MR12")next.river.normalLakeDiscarded=true;next.lastEvents.push({type:'tile_discarded',tileId:id,river:true,provisional:true});next.currentTileId=null;
 }
 if(!next.joust.boardInserted)throw new EngineError('JOUST_RIVER_INSERTION_BLOCKED');
 next.river.openEndsAtExhaustion=next.river.double?structuredClone(next.river.tips):next.river.tip?[structuredClone(next.river.tip)]:[];next.river.tip=null;if(next.river.double)next.river.tips=[];return drawJoustTurn(next);
}
export function getOfficialJoustRiverOptions(s,viewerId=null){
 if(!s.joust?.riverPending||s.joust.observationOnly)return null;const actorId=s.players[s.currentPlayerIndex].id,defs=tileDefinitions(s);
 const options=joustRiverInsertionOptions(s,s.currentTileId,defs).map(option=>{
  if(viewerId!==actorId)return option;const staged=stageJoustRiverInsertion(s,s.currentTileId,option,defs),cells=Object.values(staged.board).filter(c=>c.setupGroupId==='modern-joust');
  return {...option,nominationOptions:joustNominationOptions(s,staged,cells,actorId,defs)};
 });return {kind:'river-insertion',actorId,options};
}
export function applyOfficialJoustRiverInsertion(s,id,action){
 const o=getOfficialJoustRiverOptions(s,id);if(!o||o.actorId!==id||!action||typeof action!=='object'||!action.choice)throw new EngineError('JOUST_RIVER_INSERTION_REQUIRED');
 let next=stageJoustRiverInsertion(s,s.currentTileId,action.choice,tileDefinitions(s));delete next.joust.riverPending;
 const cells=Object.values(next.board).filter(c=>c.setupGroupId==='modern-joust');next.joust.insertionCells=cells.map(({x,y})=>({x,y}));
 next.lastEvents=[{type:'joust_board_inserted',playerId:id,cells:cells.map(({x,y,tileId,rotation})=>({x,y,tileId,rotation}))}];
 if(action.nomination!=null)next=nominateJoust(s,next,cells,id,action.nomination);return next;
}

export function applyOfficialClassicCastleDecision(state,id,action){
 const next=decideClassicCastle(state,id,action);
 return next.buildings.pending?next:finishPlacement(next,true);
}

export function applyOfficialBazaarDecision(state,id,action){
 if(!classicBuildingsEnabled(state))throw new RangeError("No classic Bazaar");
 const next=chooseBazaar(state,id,action);
 if(next.bazaar.variant==="draft"){const result=beginDraftAward(next);if(result.resumeDraw)drawNext(result.state);return result.state;}
 if(!next.bazaar.ready)return next;
 const result=beginBazaarPlacements(next);if(result.resumeDraw)drawNext(result.state);return result.state;
}

// C2 optional bridge may be declined when the drawn tile cannot be placed
// normally; the usual discard-and-redraw occurs without consuming a bridge.
function discardClassicBridgeOnly(state,move,advance){
 if(!bridgeActionsEnabled(state)||!isClassic(state)||state.river?.tip||move.discardBridgeOnly!==true||Object.keys(move).length!==1||!state.currentTileId)throw new RangeError("INVALID_BRIDGE_DISCARD");
 const choices=getValidPlacements(state);if(!choices.length||choices.some(p=>!p.bridge))throw new RangeError("INVALID_BRIDGE_DISCARD");
 const next=structuredClone(state),tileId=next.currentTileId;next.discardedTiles.push(tileId);next.currentTileId=null;next.lastEvents=[{type:"tile_discarded",tileId,bridgeDeclined:true}];
 if(!advance)return next;
 if(next.bazaar?.active?.mode==="award"){const result=completeBazaarPlacement(next,{discarded:true,drawBonus:next.fantasy?drawClassicLand:undefined});if(result.resumeDraw)drawNext(result.state);return result.state;}
 if(next.bazaar?.active?.mode==="bonus"){
  const draw=next.fantasy?drawClassicLand(next):drawOfficialPlayableTile(next);next.deck=draw.deck;next.discardedTiles.push(...draw.events.filter(e=>e.type==="tile_discarded").map(e=>e.tileId));next.lastEvents.push(...draw.events);next.currentTileId=draw.currentTileId;if(next.currentTileId)return next;
  const result=completeBazaarPlacement(next,{discarded:true,drawBonus:next.fantasy?drawClassicLand:undefined});if(result.resumeDraw)drawNext(result.state);return result.state;
 }
 drawNext(next);return next;
}


// #9 adapter: public tile and flock decision, then reuse the existing
// authoritative move pipeline for ordinary followers and expansion interrupts.
const sameSheepReference=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.segmentId===b?.segmentId;
function getPortalShepherdOptions(state,placed){
 if(!state.sheep||isClassic(state)||!state.fantasy)return [];
 const actor=state.players[state.currentPlayerIndex].id;
 return Object.values(state.board).filter(c=>!(c.x===placed.x&&c.y===placed.y)&&!(state.fantasy.dragon?.x===c.x&&state.fantasy.dragon?.y===c.y)&&!state.fantasy.hoards.some(h=>h.x===c.x&&h.y===c.y)).flatMap(c=>shepherdOptions(state,c,actor));
}
function stageSheepPlacement(state,move){
 let bridgeRecord=null;if(move&&Object.hasOwn(move,"bridge")){const prepared=prepareBridgeMove(state,move,tileDefinitions(state));state=prepared.state;move=prepared.move;bridgeRecord=prepared.record;}
 if(!state.sheep||state.sheep.stage||!move||Object.keys(move).some(k=>!["x","y","rotation","tileId","flip",...(state.joust?["joustNomination","meeple"]:[])].includes(k))||move.meeple!=null)throw new RangeError("SHEEP_PLACE_TILE_FIRST");
 validatePlacement(state,move);let next=structuredClone(state);const {x,y,rotation}=move,tileId=state.currentTileId,playerId=state.players[state.currentPlayerIndex].id,double=tileId===DOUBLE_LAKE_A,personal=!!tileDefinition(state,tileId)?.personal;next.lastEvents=[];
 if(state.river?.tip)Object.assign(next.river,riverStep(state,tileId,move));
 const placed=double?footprintCells(lakeFootprint(move.flip),move):[{x,y}];
 if(personal){next=placePersonalTile(next,{x,y});next.civic.selectedPersonal=false;}
 else if(double){next.board=putDoubleLake(state,move);next.board[coordKey(x,y)].meeple=null;}
 else next.board[coordKey(x,y)]={x,y,rotation,tileId,meeple:null};
 next.lastMove={x,y,rotation,tileId:double&&move.flip?DOUBLE_LAKE_FLIP:tileId,playerId,meeple:null,...(double?{flip:move.flip,footprint:placed}: {})};next.lastEvents=[{type:"tile_placed",...next.lastMove},...next.lastEvents.filter(e=>e.type==="mayor_crisis_return")];next.currentTileId=null;
 if(next.joust&&move.joustNomination!=null)next=nominateJoust(state,next,placed,playerId,move.joustNomination);
 const staged=beginSheepPlacement(state,next,[...placed,...(state.joust?.insertionCells??[])],playerId);staged.sheep.stage.actualPlaced=placed;staged.sheep.stage.tileId=tileId;staged.sheep.stage.personal=personal;if(bridgeRecord)staged.sheep.stage.bridgeRecord=bridgeRecord;staged.sheep.stage.placement={x,y,rotation,...(double?{flip:move.flip}:{})};
 if(state.river?.tip)staged.sheep.stage.riverBefore={tip:structuredClone(state.river.tip),lastBend:state.river.lastBend,...((state.river.double||state.river.classicII)?{tips:structuredClone(state.river.tips)}:{}),...(state.river.classicII?{forkPlaced:state.river.forkPlaced}:{}),...(state.siege?{siegeFirst:state.river.siegeFirst}:{})};
 if(hasTraders(staged)){const triggered=detectBuilderTrigger(state,staged,[...placed,...(state.joust?.insertionCells??[])].map(p=>staged.board[coordKey(p.x,p.y)]));staged.sheep.stage.builderTriggered=triggered;staged.pendingBonus=triggered;}
 if(staged.civic&&!isClassic(staged)&&offerModernEnclosures(staged,"sheep-placement"))return staged;return staged;
}
function restoreSheepPlacement(state){
 const stage=state.sheep.stage,placement=stage.placement,s=structuredClone(state);
 for(const p of stage.actualPlaced??stage.placed)delete s.board[coordKey(p.x,p.y)];s.currentTileId=stage.tileId;if(stage.personal){s.players[s.currentPlayerIndex][isClassic(s)?"abbeyLeft":"townHallLeft"]=1;s.civic.selectedPersonal=true;}if(stage.riverBefore)Object.assign(s.river,stage.riverBefore);if(stage.bridgeRecord)s.buildings.stagedBridgeRecord=stage.bridgeRecord;delete s.sheep.stage;return {s,placement};
}
export function getOfficialSheepOptions(state){
 const stage=state.sheep?.stage;
 if(!stage||state.flying?.pending||state.fantasy?.pending||state.tower?.pending||state.siege?.pending||state.pendingRansom||state.pendingFairy||state.pendingPigChoices?.length||state.civic?.pending||state.count?.pending||state.buildings?.pending||state.bazaar?.pending)return null;
 if(stage.phase==="choice")return sheepDecision(state);
 if(stage.phase!=="follower")return null;
 const {s,placement}=restoreSheepPlacement(state);const id=stage.actorId;
 const meeples=getValidMeepleSpots(s,placement).filter(m=>m.type!=="field"||m.piece==="scarecrow"||farmerAllowedByShepherd(state,{...placement,segmentId:m.segmentId}));
 const fantasy=state.fantasy?getClassicFantasyOptions(s,placement):{},portalShepherds=tileDefinition(s,s.currentTileId)?.symbol==="portal"?getPortalShepherdOptions(state,placement):[];
 return {kind:"follower",actorId:id,meeples,...(s.flying?{flying:getOfficialFlightOptions(s,placement)}:{}),shepherds:shepherdOptions(state,placement,id),recallAbbot:canRecallAbbot(s,placement),...(state.circus?{circus:getOfficialCircusOptions(s,placement)}:{}),...(state.buildings?.experimentalBuildings?{buildings:getOfficialBuildingOptions(s,placement)}:{}),...(state.fantasy?{fantasy,portalShepherds}:{}),...(state.tower?{tower:{...getOfficialTowerOptions(s,placement),ransom:[]}}:{}),...(state.civic&&isClassic(state)?{barns:getOfficialCivicOptions(s,placement).barns??[]}:{}),...(hasTraders(state)?{specials:getValidSpecialSpots(s,placement),specialsByMeeple:meeples.map(m=>({meeple:m,options:getValidSpecialSpots(s,{...placement,meeple:m})})),specialsByPortal:(fantasy.portal??[]).map(m=>({meeple:m,options:getValidSpecialSpots(s,{...placement,portalMeeple:m})})),optionalBuilder:!!stage.builderTriggered&&isClassic(state)}:{})};
}
function advanceSheepPhase(s){return s.sheep.stage.phase==="score"?finishPlacement(s,true):s;}
export function applyOfficialSheepChoice(state,id,choice){const o=getOfficialSheepOptions(state);if(o?.kind!=="flock"||o.actorId!==id)throw new RangeError("INVALID_SHEEP_PHASE");return advanceSheepPhase(applySheepDecision(state,id,choice));}
export function applyOfficialSheepFollower(state,id,action){
 const opts=getOfficialSheepOptions(state);
 if(opts?.kind!=="follower"||opts.actorId!==id||!action||Array.isArray(action)||Object.keys(action).some(k=>!["meeple","shepherd","recallAbbot","special","takeExtraTurn","portalShepherd","portalMeeple","princessRemoval","fairyTarget","towerAction","barn",...(state.flying?["fly"]:[]),...(state.circus?["acrobat","scorePyramid","portalAcrobat"]:[]),...(state.siege?["siegeDefense"]:[]),...(state.buildings?.experimentalBuildings?["building","maiden"]:[])].includes(k))||[action.fly,action.meeple,action.shepherd,action.recallAbbot,action.portalShepherd,action.portalMeeple,action.princessRemoval,action.fairyTarget,action.towerAction,action.barn,action.maiden,action.acrobat,action.scorePyramid,action.portalAcrobat].filter(Boolean).length>1||(action.fly||action.shepherd||action.portalShepherd||action.recallAbbot)&&action.special||action.takeExtraTurn!==undefined&&(typeof action.takeExtraTurn!=="boolean"||!opts.optionalBuilder)||action.recallAbbot!==undefined&&typeof action.recallAbbot!=="boolean")throw new RangeError("INVALID_SHEEP_FOLLOWER");
 for(const [k,list] of [["shepherd",opts.shepherds],["portalShepherd",opts.portalShepherds]])if(action[k]&&(!list?.some(p=>sameSheepReference(p,action[k]))||Object.keys(action[k]).some(k=>!["x","y","segmentId"].includes(k))))throw new RangeError("INVALID_SHEEP_FOLLOWER");
 let {s,placement}=restoreSheepPlacement(state);
 const m=validateMove(s,{...placement,meeple:action.meeple??null});
 if(m&&!opts.meeples.some(q=>q.type===m.type&&q.segmentId===m.segmentId&&q.piece===m.piece)||action.recallAbbot&&!opts.recallAbbot)throw new RangeError("INVALID_SHEEP_FOLLOWER");
 if(s.bazaar?.active&&tileDefinition(s,s.currentTileId)?.hill){s.lastEvents=[];s=coverHill(s,s.currentTileId);}
 const hillEvents=s.bazaar?.active?s.lastEvents.filter(e=>e.type==="hill_covered"||e.type==="hill_without_cover"):[];
 s.sheep.resumeStage=structuredClone(state.sheep.stage);s.sheep.resumeEvents=[...hillEvents,...state.lastEvents.filter(e=>["flock_grown","flock_wolf","flock_herded","shepherd_removed","mayor_crisis_return","mayor_activated","scarecrow_activated","joust_nomination","joust_nominated"].includes(e.type))];
 return resolveMove(s,{...placement,...action},true);
}

export function getOfficialCircusOptions(state,move){
 if(state.circus&&move?.bridge){const p=prepareBridgeMove(state,move,tileDefinitions(state));return getOfficialCircusOptions(p.state,p.move);}
 if(state.circus&&state.sheep?.stage?.phase==="follower"){const restored=restoreSheepPlacement(state);return getOfficialCircusOptions(restored.s,restored.placement);}
 if(state.circus&&state.civic?.pending?.kind==="follower"){const restored=restoreModernCivicPlacement(state);return getOfficialCircusOptions(restored.state,restored.placement);}
 if(!state.circus||state.phase!=="playing"||!move||state.joust?.prizeActive)return {acrobats:[],pyramids:[],portalAcrobats:[]};
 validatePlacement(state,move);const next=structuredClone(state),{x,y,rotation}=move;
 const def=tileDefinition(state,state.currentTileId),double=state.currentTileId===DOUBLE_LAKE_A;if(def.noMeepleOnPlacement||def.townHall||["hoard","volcano"].includes(def.symbol))return {acrobats:[],pyramids:[],portalAcrobats:[]};
 const placed=double?footprintCells(lakeFootprint(move.flip),move):[{x,y}];if(double)next.board=putDoubleLake(state,move);else next.board[coordKey(x,y)]={x,y,rotation,tileId:state.currentTileId,meeple:null};
 const id=state.players[state.currentPlayerIndex].id;
 return {acrobats:acrobatPlacementOptions(next,placed,id),pyramids:pyramidScoreOptions(state,id),portalAcrobats:state.fantasy&&def.symbol==="portal"?acrobatPlacementOptions(next,placed,id,{portal:true}):[]};
}

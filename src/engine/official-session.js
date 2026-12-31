// Experimental ruleset session; no server wiring and no change to legacy v1 saves.
import { applyOfficialFerryDecision,applyOfficialMessageDecision,applyOfficialFlightLanding, getOfficialSheepOptions,applyOfficialSheepChoice,applyOfficialSheepFollower,createOfficialBaseGame, applyMove, applyPigChoice, applyOfficialDragonDecision,applyModernFairyChoice,applyOfficialTowerExchange,applyOfficialTowerGrowth,applyOfficialRansom,applyOfficialPersonalChoice,applyOfficialCivicTransfer,applyOfficialCivicFollower,applyOfficialCivicEnclosure,getOfficialCountOptions,applyOfficialCountDecision,applyOfficialJoustReveal,applyOfficialJoustRiverInsertion,applyOfficialSiegeDecision,applyOfficialClassicCastleDecision,applyOfficialBazaarDecision } from "./game.js";
import { publicObservation } from "./official-observation.js";
import { dragonDecision } from "./dragon-rules.js";
import { tileDefinitions } from "./tile-registry.js";
import { OFFLINE_ENGINE_VERSION } from "./official-profile.js";
export function createOfficialSession({edition,expansions=[],players,seed=Math.random().toString(36),experimentalDoubleRiver=false,experimentalTowerSupply=false,experimentalClassicAbbeyEnd=false,experimentalModernCivic=false,classicSixMode=null,classicBazaarMode="auction",classicStart="standard",experimentalClassicRiverII=false,experimentalClassicCountCity=false,classicCountFlags=true,experimentalJousts=false,experimentalSiege=false,experimentalBridgeOnly=false,experimentalBuildings=false,experimentalSheep=false,experimentalCircus=false,experimentalFlying=false,experimentalMessages=false,experimentalFerries=false}){
 if(typeof seed!=="string"&&typeof seed!=="number")throw new RangeError("Invalid seed");
 const state=createOfficialBaseGame({edition,expansions,players,seed,experimentalDoubleRiver,experimentalTowerSupply,experimentalClassicAbbeyEnd,experimentalModernCivic,classicSixMode,classicBazaarMode,classicStart,experimentalClassicRiverII,experimentalClassicCountCity,classicCountFlags,experimentalJousts,experimentalSiege,experimentalBridgeOnly,experimentalBuildings,experimentalSheep,experimentalCircus,experimentalFlying,experimentalMessages,experimentalFerries});
 return {initial:{edition,expansions:[...expansions],players:state.players.map(({name,id,color})=>({name,id,color})),seed,...(experimentalFerries?{experimentalFerries:true}:{}),...(experimentalMessages?{experimentalMessages:true}:{}),...(experimentalFlying?{experimentalFlying:true}:{}),...(experimentalCircus?{experimentalCircus:true}:{}),...(experimentalSheep?{experimentalSheep:true}:{}),...(experimentalBuildings?{experimentalBuildings:true}:{}),...(experimentalBridgeOnly?{experimentalBridgeOnly:true}:{}),...(experimentalSiege?{experimentalSiege:true}:{}),...(experimentalJousts?{experimentalJousts:true}:{}),...(experimentalClassicCountCity?{experimentalClassicCountCity:true,classicCountFlags}:{}),...(classicStart!=="standard"?{classicStart}:{}),...(experimentalClassicRiverII?{experimentalClassicRiverII:true}:{}),...(classicSixMode?{classicSixMode}:{}),...(classicBazaarMode!=="auction"?{classicBazaarMode}:{}),...(experimentalDoubleRiver?{experimentalDoubleRiver:true}:{}),...(experimentalTowerSupply?{experimentalTowerSupply:true}:{}),...(experimentalClassicAbbeyEnd?{experimentalClassicAbbeyEnd:true}:{}),...(experimentalModernCivic?{experimentalModernCivic:true}:{})},state,history:[]};
}
export function submitOfficialMove(session,actor,move){
 if(session.state.ferries?.pending){
  if(!move||Object.keys(move).length!==1||!Object.hasOwn(move,"ferryAction"))throw new RangeError("Ferry decision required");
  const state=applyOfficialFerryDecision(session.state,actor,move.ferryAction);
  return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};
 }
 if(move&&Object.hasOwn(move,"ferryAction"))throw new RangeError("No ferry decision pending");

 if(session.state.messages?.pending){
  if(!move||Object.keys(move).length!==1||!Object.hasOwn(move,"messageAction"))throw new RangeError("Message decision required");
  const state=applyOfficialMessageDecision(session.state,actor,move.messageAction);
  return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};
 }
 if(move&&Object.hasOwn(move,"messageAction"))throw new RangeError("No Message decision pending");
 if(session.state.flying?.pending){
  if(!move||Object.keys(move).length!==1||!Object.hasOwn(move,"flightLanding"))throw new RangeError("Flight landing required");
  const state=applyOfficialFlightLanding(session.state,actor,move.flightLanding);
  return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};
 }
 if(move&&Object.hasOwn(move,"flightLanding"))throw new RangeError("No flight landing pending");
 const sheep=getOfficialSheepOptions(session.state);
 if(sheep){if(sheep.actorId!==actor||!move||Object.keys(move).length!==1)throw new RangeError("Sheep decision required");const state=sheep.kind==="follower"&&Object.hasOwn(move,"sheepFollower")?applyOfficialSheepFollower(session.state,actor,move.sheepFollower):sheep.kind==="flock"&&Object.hasOwn(move,"sheepChoice")?applyOfficialSheepChoice(session.state,actor,move.sheepChoice):null;if(!state)throw new RangeError("Sheep decision required");return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,"sheepFollower")||Object.hasOwn(move,"sheepChoice"))throw new RangeError("No sheep decision pending");
 if(session.state.buildings?.pending){if(!move||Object.keys(move).length!==1||!Object.hasOwn(move,'castleAction'))throw new RangeError("Classic castle decision required");const state=applyOfficialClassicCastleDecision(session.state,actor,move.castleAction);return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,'castleAction'))throw new RangeError("No classic castle decision pending");
 if(session.state.bazaar?.pending){if(!move||Object.keys(move).length!==1||!Object.hasOwn(move,'bazaarAction'))throw new RangeError("Bazaar decision required");const state=applyOfficialBazaarDecision(session.state,actor,move.bazaarAction);return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,'bazaarAction'))throw new RangeError("No Bazaar decision pending");
 if(session.state.siege?.pending){if(!move||Object.keys(move).length!==1||!Object.hasOwn(move,"siegeAction"))throw new RangeError("Siege decision required");const state=applyOfficialSiegeDecision(session.state,actor,move.siegeAction);return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,"siegeAction"))throw new RangeError("No siege decision pending");
 if(session.state.joust?.riverPending){if(session.state.players[session.state.currentPlayerIndex].id!==actor||!move||Object.keys(move).length!==1||!Object.hasOwn(move,"joustRiverInsertion"))throw new RangeError("Tournament River insertion required");const state=applyOfficialJoustRiverInsertion(session.state,actor,move.joustRiverInsertion);return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,"joustRiverInsertion"))throw new RangeError("No Tournament River insertion pending");
 const jout=session.state.joust?.pending;
 if(jout){if(jout.kind!=="reveal"||jout.order[jout.cursor]!==actor||!move||Object.keys(move).length!==1||!Object.hasOwn(move,"joustReveal"))throw new RangeError("Tournament reveal required");const state=applyOfficialJoustReveal(session.state,actor,move.joustReveal);return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,"joustReveal"))throw new RangeError("No tournament reveal pending");
 const count=getOfficialCountOptions(session.state);
 if(count){if(count.actorId!==actor||!move||Object.keys(move).length!==1||!Object.hasOwn(move,"countAction"))throw new RangeError("Count decision required");const state=applyOfficialCountDecision(session.state,actor,move.countAction);return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};}
 if(Object.hasOwn(move,"countAction"))throw new RangeError("No Count decision pending");
 const civic=session.state.civic?.pending,tower=session.state.tower?.pending,ransom=session.state.pendingRansom,pending=session.state.pendingPigChoices?.[0],fairy=session.state.pendingFairy,dragon=session.state.fantasy?dragonDecision(session.state):null;
 if((civic?.actorId??tower?.actorId??ransom?.actorId??dragon?.actorId??pending?.actorId??fairy?.actorId??session.state.players[session.state.currentPlayerIndex].id)!==actor)throw new RangeError("Not your turn");
 if(!dragon&&(Object.hasOwn(move,"dragonDirection")||Object.hasOwn(move,"dragonHoard")))throw new RangeError("No dragon decision is pending");
 if(!fairy&&Object.hasOwn(move,"chooseFairy"))throw new RangeError("No fairy decision is pending");
 if(!tower&&Object.hasOwn(move,"exchangePrisonerId"))throw new RangeError("No prisoner exchange is pending");
 if(!tower&&Object.hasOwn(move,"towerGrowth"))throw new RangeError("No tower growth decision is pending");
 // A civic decision consumes one command. Never silently discard a bundled placement.
 if(civic){
  const key={personal:"usePersonal",transfer:"civicTransfer",enclosure:"civicEnclosure",follower:"civicFollower"}[civic.kind];
  if(!key||Array.isArray(move)||Object.keys(move).length!==1||!Object.hasOwn(move,key))throw new RangeError("Civic decision required");
 }
 if(civic?.kind!=="personal"&&Object.hasOwn(move,"usePersonal"))throw new RangeError("No personal tile decision is pending");
 if(civic?.kind!=="transfer"&&Object.hasOwn(move,"civicTransfer"))throw new RangeError("No civic transfer is pending");
 if(civic?.kind!=="enclosure"&&Object.hasOwn(move,"civicEnclosure"))throw new RangeError("No civic enclosure is pending");
 if(civic?.kind!=="follower"&&Object.hasOwn(move,"civicFollower"))throw new RangeError("No civic follower action is pending");
 const state=civic?(civic.kind==="personal"?applyOfficialPersonalChoice(session.state,actor,move.usePersonal):
   civic.kind==="follower"?applyOfficialCivicFollower(session.state,actor,move.civicFollower):
   civic.kind==="enclosure"?applyOfficialCivicEnclosure(session.state,actor,move.civicEnclosure):
   applyOfficialCivicTransfer(session.state,actor,move.civicTransfer)):
   tower?(tower.kind==="tower-growth"?applyOfficialTowerGrowth(session.state,actor,move.towerGrowth):applyOfficialTowerExchange(session.state,actor,move.exchangePrisonerId)):
   (ransom||Object.hasOwn(move,"ransomPrisonerId"))?applyOfficialRansom(session.state,actor,move.ransomPrisonerId):
   dragon?applyOfficialDragonDecision(session.state,actor,move.dragonDirection,move.dragonHoard):
   pending?applyPigChoice(session.state,actor,move.returnFarmer):
   fairy?applyModernFairyChoice(session.state,actor,move.chooseFairy):applyMove(session.state,move);
 return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};
}
export function saveOfficialSession(session){
 return JSON.stringify({format:2,engine:OFFLINE_ENGINE_VERSION,initial:session.initial,history:session.history});
}
export function replayOfficialSession(json,through){
 const saved=JSON.parse(json);
 if(saved?.format!==2||saved.engine!==OFFLINE_ENGINE_VERSION||!saved.initial||!Array.isArray(saved.history)||saved.history.length>10000)throw new RangeError("Invalid official save");
 const n=through??saved.history.length;
 if(!Number.isInteger(n)||n<0||n>saved.history.length)throw new RangeError("Invalid revision");
 let result=createOfficialSession(saved.initial);
 const max=[...tileDefinitions(result.state).values()].reduce((n,t)=>n+t.count,0)-1-(result.state.river?1:0);
 if(saved.history.length>max*(result.state.count?.cityEnabled?64:result.state.siege?32:12))throw new RangeError("History exceeds manifest");
 for(const {actor,move} of saved.history.slice(0,n))result=submitOfficialMove(result,actor,move);
 return result;
}
export function publicOfficialState(session,viewerId=null){
 return {...publicObservation(session.state,viewerId),revision:session.history.length};
}

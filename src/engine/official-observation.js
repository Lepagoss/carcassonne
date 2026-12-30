import {publicMessageMini} from "./message-mini.js";
import {publicCircus} from "./circus-rules.js";
import {publicSheep} from "./sheep-rules.js";
import {publicJoustObservation} from "./joust-protocol.js";
import {getOfficialSheepOptions,getOfficialCountOptions,getOfficialJoustRiverOptions} from "./game.js";
import {currentShrineChallenges} from "./count-rules.js";
// Public observation is deliberately separate from authoritative session/replay.
// Future hidden mechanics must extend this contract explicitly, not spread state.
import {getRemainingTiles} from "./analytics.js";
import {tileDefinitions} from "./tile-registry.js";
import {seededRandom,shuffle} from "./deck.js";
const select=(source,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(source,k)).map(k=>[k,source[k]]));
const publicKeys=["version","ruleset","phase","turnNumber","players","currentPlayerIndex","board","currentTileId","finalBreakdown","winnerIds","lastMove","lastEvents","bonusTurn","pendingBonus","pendingBuilder","pendingPigChoices","pendingFairy","pendingRansom","discardedTiles","deferredDragonTiles"];
const towerKeys=["unusedFloors","prisoners","nextPrisonerId","pending","lastRansomTurn","resume","floorsLeft","stolen","replacement","experimentalSupply","emptyFoundationFallbacks"];
const fantasyKeys=["dragon","fairy","heldBy","heldOnTurn","hoards","pending","lastFairyStartTurn","fairyStartPaid","resume","fairyEligible"];
export function publicObservation(state,viewerId=null){
 const remaining=getRemainingTiles(state),active=state.joust?.prizeActive,held=state.joust?.heldLand,heldOwner=state.players[state.currentPlayerIndex].id;
 if(active&&viewerId!==active.playerId&&state.currentTileId)remaining[state.currentTileId]++;
 if(held&&viewerId===heldOwner)remaining[held]--;
 // Include face-down removed cards in the unseen multiset; their identities
 // are unavailable. Exclude publicly revealed deferred cards from sampling.
 const deferred=state.deferredDragonTiles??[];
 const publicUnseenLand=Object.fromEntries([...tileDefinitions(state).values()]
   .filter(t=>t.expansion!=="river"&&t.deckGroup!=="river"&&t.deckGroup!=="tower"&&t.deckGroup!=="setup"&&t.deckGroup!=="prize"&&t.deckGroup!=="overlay"&&!t.personal).map(t=>[t.id,remaining[t.id]-deferred.filter(id=>id===t.id).length]));
 const hiddenRemovalCount=(state.hiddenRemoved?.length??0)+(state.sheep?.coveredHillCards.length??0);
 const heldTower=held&&tileDefinitions(state).get(held)?.deckGroup==="tower";
 const knownLandDeckLength=state.deck.length+(held&&!heldTower&&viewerId!==heldOwner?1:0);
 const view={...select(state,publicKeys),remaining,publicUnseenLand,knownLandDeckLength,hiddenRemovalCount,
   river:state.river?{tip:state.river.tip,lastBend:state.river.lastBend,...(state.siege?{siegeFirst:state.river.siegeFirst,openEndsAtExhaustion:state.river.openEndsAtExhaustion}:{}),remaining:state.river.deck.length,...(state.river.classicII?{classicII:true,tips:state.river.tips,forkPlaced:state.river.forkPlaced,normalLakeDiscarded:state.river.normalLakeDiscarded,openEndsAtExhaustion:state.river.openEndsAtExhaustion}:{}),...(state.river.double?{double:true,tips:state.river.tips,normalLakeDiscarded:state.river.normalLakeDiscarded,openEndsAtExhaustion:state.river.openEndsAtExhaustion}:{})}:undefined,
   decisionActorId:state.ferries?.pending?.actorId??state.messages?.pending?.actorId??state.flying?.pending?.actorId??getOfficialSheepOptions(state)?.actorId??state.buildings?.pending?.actorId??state.bazaar?.pending?.actorId??state.siege?.pending?.actorId??(state.joust?.pending?.order?.[state.joust.pending.cursor])??getOfficialCountOptions(state)?.actorId??state.civic?.pending?.actorId??state.tower?.pending?.actorId??state.pendingRansom?.actorId??state.fantasy?.pending?.actorId??state.pendingPigChoices?.[0]?.actorId??state.pendingFairy?.actorId??state.players[state.currentPlayerIndex].id};
 if(state.joust){view.joust=publicJoustObservation(state,viewerId);view.joust.boardInserted=state.joust.boardInserted;view.joust.riverDecision=getOfficialJoustRiverOptions(state,viewerId);view.joust.requiredBend=state.joust.requiredBend;if(active&&viewerId!==active.playerId)view.currentTileId=null;if(held&&viewerId===heldOwner)view.joust.heldLand=held;if(active)view.joust.prizeActive={playerId:active.playerId,final:active.final,...(viewerId===active.playerId?{tileId:state.currentTileId,heldLand:state.joust.heldLand}:{})};}
 if(state.ferries)view.ferries={supply:state.ferries.supply,pending:structuredClone(state.ferries.pending)};
 if(state.messages)view.messages=publicMessageMini(state);
 if(state.flying)view.flying={pending:structuredClone(state.flying.pending),rollCount:state.flying.rollCount};
 if(state.circus)view.circus=publicCircus(state);
 if(state.sheep){view.sheep=publicSheep(state);view.sheepDecision=getOfficialSheepOptions(state);}
 if(state.buildings)view.buildings=structuredClone(state.buildings);
 if(state.bazaar)view.bazaar=structuredClone(state.bazaar);
 if(state.siege)view.siege=structuredClone(state.siege);
 if(state.civic)view.civic=structuredClone(state.civic);
 if(state.count){view.count=structuredClone(state.count);view.countDecision=getOfficialCountOptions(state);}
 if(["cultists","king-robber-cultists"].includes(state.ruleset?.classicSixMode))view.shrineChallenges=currentShrineChallenges(state);
 if(state.fantasy)view.fantasy=select(state.fantasy,fantasyKeys);
 if(state.tower)view.tower=select(state.tower,towerKeys);
 if(state.towerDeck){
  view.knownTowerDeckLength=state.towerDeck.length+(heldTower&&viewerId!==heldOwner?1:0);
  view.publicUnseenTower=Object.fromEntries([...tileDefinitions(state).values()].filter(t=>t.deckGroup==="tower").map(t=>[t.id,remaining[t.id]]));
 }
 return structuredClone(view);
}
// For future policy use: without access to the true deck, sample a complete
// hypothetical partition of unseen lands and a draw order, independently seeded.
export function sampleOfficialLand(observation,searchSeed){
 if(typeof searchSeed!=="string"&&typeof searchSeed!=="number")throw new RangeError("Independent search seed required");
 const {publicUnseenLand,knownLandDeckLength,hiddenRemovalCount}=observation;
 if(!Number.isSafeInteger(knownLandDeckLength)||knownLandDeckLength<0||!Number.isSafeInteger(hiddenRemovalCount)||hiddenRemovalCount<0)throw new RangeError("Invalid public deck accounting");
 const pool=[];
 for(const id of Object.keys(publicUnseenLand).sort()){
  const n=publicUnseenLand[id];if(!Number.isSafeInteger(n)||n<0)throw new RangeError("Invalid public tile count");
  for(let i=0;i<n;i++)pool.push(id);
 }
 if(pool.length!==knownLandDeckLength+hiddenRemovalCount)throw new RangeError("Unseen pool does not match public stack lengths");
 const shuffled=shuffle(pool,seededRandom(searchSeed));
 return {deck:shuffled.slice(0,knownLandDeckLength),hiddenRemoved:shuffled.slice(knownLandDeckLength)};
}

// Separate random stack, sampled from known public inventory rather than true order.
export function sampleOfficialTower(observation,searchSeed){
 if(typeof searchSeed!=="string"&&typeof searchSeed!=="number")throw new RangeError("Independent search seed required");
 const {publicUnseenTower,knownTowerDeckLength}=observation,pool=[];
 for(const id of Object.keys(publicUnseenTower??{}).sort()){const n=publicUnseenTower[id];if(!Number.isSafeInteger(n)||n<0)throw new RangeError("Invalid public tower count");for(let i=0;i<n;i++)pool.push(id);}
 if(pool.length!==knownTowerDeckLength)throw new RangeError("Unseen tower pool does not match stack length");
 return shuffle(pool,seededRandom("tower-search:"+searchSeed));
}

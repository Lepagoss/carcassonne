import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from "../data/tiles-dragon-river.js";
import {dragonDecision,getOfficialCountOptions} from "../src/engine/index.js";
import assert from 'node:assert/strict';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {getOfficialSheepOptions,getValidPlacements,previewMove} from '../src/engine/index.js';
import {sampleOfficialLand,sampleOfficialTower} from '../src/engine/official-observation.js';
import {enumerateSheepProfiles,enumerateSheepRiverInnsProfiles,enumerateSheepTraderProfiles,enumerateSheepDragonProfiles,enumerateSheepTowerProfiles,enumerateSheepCivicProfiles,enumerateSheepCountProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {seededRandom} from '../src/engine/deck.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
import {FLOCK_INVENTORY,sheepTurnPlan} from '../src/engine/sheep-rules.js';
const profiles=process.env.SH_COUNT?enumerateSheepCountProfiles():process.env.SH_CIVIC?enumerateSheepCivicProfiles():process.env.SH_TOWER?enumerateSheepTowerProfiles():process.env.SH_DRAGON?enumerateSheepDragonProfiles():process.env.SH_TRADER?enumerateSheepTraderProfiles():process.env.SH_COMBINED?enumerateSheepRiverInnsProfiles():enumerateSheepProfiles();assert.equal(profiles.length,process.env.SH_COUNT?6336:process.env.SH_CIVIC?576:process.env.SH_TOWER?288:process.env.SH_DRAGON?144:process.env.SH_TRADER?72:process.env.SH_COMBINED?56:16);const identities=new Set();for(const p of (process.env.SH_PROFILE_ONLY?profiles:profiles.slice(Number(process.env.SH_START??0),Number(process.env.SH_START??0)+Number(process.env.SH_LIMIT??profiles.length)))){const key=await profileDigest(p);assert.ok(!identities.has(key),"duplicate profile "+key);identities.add(key);}if(process.env.SH_PROFILE_ONLY){assert.equal(identities.size,profiles.length);console.log(JSON.stringify({profileIdentities:identities.size}));process.exit(0);}
let games=0,steps=0,placements=0,shepherds=0,grows=0,herds=0,wolves=0,geese=0,hills=0,naked=0,vineyards=0,previews=0,recalls=0,pigs=0,builders=0,pigChoices=0,bonusTurns=0,dragonSteps=0,dragonReturns=0,fairyChoices=0,shepherdFairies=0,portalShepherds=0,portalMoves=0,removedShepherds=0,shepherdRepels=0,riverDiscards=0,openEnds=0,towerFloors=0,towerCaptures=0,towerWatch=0,towerGrow=0,towerExchanges=0,ransoms=0,stolen=0,emptyFloors=0,personal=0,civicEnclosures=0,civicTransfers=0,classicBarns=0,countEntries=0,countReleases=0,marketReleases=0;
function conserve(s){
 const defs=tileDefinitions(s),counts=Object.fromEntries([...defs.values()].filter(t=>t.deckGroup!=="overlay"&&t.deckGroup!=="setup").map(t=>[t.id,t.count]));
 if(s.river||s.ruleset.start==="count-city")counts.D--;
 const classic=s.ruleset.edition==="classic-2.1",personalId=classic?"CIV-ABBEY":"CIV-TOWN-HALL",personalKey=classic?"abbeyLeft":"townHallLeft";
 if(s.civic)counts[personalId]=s.players.length;
 const personalUnused=s.players.filter((p,i)=>p[personalKey]>0&&!(s.currentTileId===personalId&&i===s.currentPlayerIndex)).map(()=>personalId);
 const ids=[...personalUnused,...s.deck,...(s.river?.deck??[]),...(s.towerDeck??[]),...(s.tower?.stolen?[s.tower.stolen.tileId]:[]),...s.discardedTiles,...(s.hiddenRemoved??[]),...(s.deferredDragonTiles??[]),...s.sheep.coveredHillCards,...Object.values(s.board).filter(c=>!c.setup).map(c=>c.tileId),...(s.currentTileId?[s.currentTileId]:[])];
 if(s.river?.double&&(s.river.deck.includes(DOUBLE_LAKE_A)||s.currentTileId===DOUBLE_LAKE_A))ids.push(DOUBLE_LAKE_B);
 for(const id of ids)counts[defs.get(id)?.aliasOf??id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 assert.deepEqual([...s.sheep.bag,...s.sheep.shepherds.flatMap(h=>h.tokens)].sort((a,b)=>a-b),FLOCK_INVENTORY.slice().sort((a,b)=>a-b));
 if(s.fantasy){const d=s.fantasy.dragon;if(d)assert.ok(s.sheep.shepherds.every(h=>h.x!==d.x||h.y!==d.y));const fairy=s.fantasy.fairy;if(fairy?.shepherdId)assert.ok(s.sheep.shepherds.some(h=>h.id===fairy.shepherdId&&h.playerId===fairy.playerId&&h.x===fairy.x&&h.y===fairy.y));}
 if(s.tower){const floor=Object.values(s.board).reduce((n,c)=>n+(c.towerHeight??0),0);assert.equal(floor+(s.ruleset.edition==="classic-2.1"?s.tower.unusedFloors+s.players.reduce((n,p)=>n+p.towerFloorsLeft,0):s.tower.floorsLeft),s.ruleset.edition==="classic-2.1"?30:20);}
 for(const p of s.players){const pieces=[...Object.values(s.board).flatMap(followersAt),...Object.values(s.count?.districts??{}).flat(),...(s.count?.pending?.released??[])].filter(m=>m.playerId===p.id);const prisoners=(s.tower?.prisoners??[]).filter(q=>q.ownerId===p.id);assert.equal(p.meeplesLeft+pieces.filter(m=>!m.piece).length+prisoners.filter(q=>q.piece==="normal").length,7);assert.equal(p.shepherdLeft+s.sheep.shepherds.filter(h=>h.playerId===p.id).length,1);if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+pieces.filter(m=>m.piece==='abbot').length+prisoners.filter(q=>q.piece==='abbot').length,1);if(p.bigLeft!==undefined)assert.equal(p.bigLeft+pieces.filter(m=>m.piece==='big').length+prisoners.filter(q=>q.piece==='big').length,1);
 const transfers=[...(s.civic?.transfers??[]).map(t=>t.piece),...(s.civic?.pending?.kind==="transfer"?[s.civic.pending.piece]:[])].filter(q=>q.playerId===p.id);
 for(const piece of ["mayor","wagon","messenger","scarecrow"])if(p[piece+"Left"]!==undefined)assert.equal(p[piece+"Left"]+pieces.filter(m=>m.piece===piece).length+prisoners.filter(q=>q.piece===piece).length+transfers.filter(q=>q.piece===piece).length,1,piece);
 if(p.barnLeft!==undefined)assert.equal(p.barnLeft+s.civic.barns.filter(b=>b.playerId===p.id).length,1);const sp=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);if(p.pigLeft!==undefined)assert.equal(p.pigLeft+sp.filter(x=>x.type==="pig").length,1);if(p.builderLeft!==undefined)assert.equal(p.builderLeft+sp.filter(x=>x.type==="builder").length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0),1);}
}
for(const profile of profiles.slice(Number(process.env.SH_START??0),Number(process.env.SH_START??0)+Number(process.env.SH_LIMIT??profiles.length)))for(const i of process.env.SH_COMBINED||process.env.SH_TRADER||process.env.SH_DRAGON||process.env.SH_TOWER||process.env.SH_CIVIC||process.env.SH_COUNT?[1]:[1,2]){
 assert.equal(offlineProfile(profile).trainingEligible,false);const seed='sheep:'+JSON.stringify(profile)+':'+i,rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:'P'+i})),seed});
 let n=0;
 while(session.state.phase==='playing'){
  if(++n>1500)throw new Error('Unbounded sheep session');const s=session.state;conserve(s);const v=publicOfficialState(session);assert.equal(v.sheep.bag,undefined);assert.equal(v.sheep.seed,undefined);assert.equal(v.sheep.coveredHillCards,undefined);assert.equal(sampleOfficialLand(v,'holdout').deck.length,s.deck.length);if(s.towerDeck)assert.equal(sampleOfficialTower(v,"holdout").length,s.towerDeck.length);
  const opt=getOfficialSheepOptions(s),actor=v.decisionActorId;let action;
  if(opt?.kind==='follower'){
   if(opt.barns?.length&&rand()<.8){action={sheepFollower:{barn:choose(opt.barns)}};classicBarns++;}
   else if(opt.tower?.floors.length&&rand()<.3){const q=choose(opt.tower.floors);action={sheepFollower:{towerAction:{kind:"floor",x:q.x,y:q.y,...(q.captures?.length&&rand()<.85?{capture:choose(q.captures)}:{})}}};towerFloors++;if(action.sheepFollower.towerAction.capture)towerCaptures++;}
   else if(opt.tower?.watchmen.length&&rand()<.35){action={sheepFollower:{towerAction:{kind:"watch",...choose(opt.tower.watchmen)}}};towerWatch++;}
   else if(opt.portalShepherds?.length&&rand()<.78){action={sheepFollower:{portalShepherd:choose(opt.portalShepherds)}};portalShepherds++;}
   else if(opt.fantasy?.portal?.length&&rand()<.48){const m=choose(opt.fantasy.portal),s=opt.specialsByPortal?.find(q=>q.meeple.x===m.x&&q.meeple.y===m.y&&q.meeple.type===m.type&&q.meeple.segmentId===m.segmentId&&q.meeple.piece===m.piece)?.options;action={sheepFollower:{portalMeeple:m,...(s?.length&&rand()<.6?{special:choose(s)}:{})}};portalMoves++;}
   else if(opt.fantasy?.princess?.length&&rand()<.65){action={sheepFollower:{princessRemoval:choose(opt.fantasy.princess)}};}
   else if(opt.fantasy?.fairy?.length&&rand()<.2){action={sheepFollower:{fairyTarget:choose(opt.fantasy.fairy)}};fairyChoices++;}
   else if(opt.shepherds.length&&rand()<.77){action={sheepFollower:{shepherd:choose(opt.shepherds)}};shepherds++;}
   else if(opt.recallAbbot&&rand()<.35){action={sheepFollower:{recallAbbot:true}};recalls++;}
   else {const m=opt.meeples.length&&rand()<.85?choose(opt.meeples):null;let special=m?opt.specialsByMeeple?.find(q=>q.meeple.type===m.type&&q.meeple.segmentId===m.segmentId&&q.meeple.piece===m.piece)?.options:opt.specials;special=special?.length&&rand()<.85?choose(special):null;action={sheepFollower:{meeple:m,...(special?{special}:{})}};if(special?.type==="pig")pigs++;if(special?.type==="builder")builders++;}if(opt.optionalBuilder&&rand()<.1)action.sheepFollower.takeExtraTurn=false;
  }else if(opt?.kind==='flock'){const choice=opt.options.includes('grow')&&rand()<.65?'grow':'herd';action={sheepChoice:choice};if(choice==='grow')grows++;else herds++;}
  else if(getOfficialCountOptions(s)){const c=getOfficialCountOptions(s);if(c.kind==="entry"){const o=rand()<.9?choose(c.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(c.districts)}:null}};if(o)countEntries++;}else if(c.kind==="feature-order")action={countAction:{kind:"feature-order",key:choose(c.options).key}};else if(c.kind==="release"){const choices=c.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(c.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}else if(c.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(c.figures).uid,target:choose(c.targets)}}};marketReleases++;}else throw new Error("unexpected Count stage");}
  else if(s.civic?.pending){const q=s.civic.pending;if(q.kind==="personal"){action={usePersonal:q.mustPlace||rand()<.28};if(action.usePersonal)personal++;}else if(q.kind==="enclosure"){const d=choose(q.decisions);action={civicEnclosure:{source:d.source,choice:d.kind==="mayor"?(d.options.length?choose(d.options):null):choose(d.options)}};civicEnclosures++;}else if(q.kind==="transfer"){action={civicTransfer:rand()<.8?choose(q.options):null};civicTransfers++;}else throw new Error("unexpected civic pending "+q.kind);}
  else if(s.tower?.pending){const q=s.tower.pending;if(q.kind==="tower-growth"){action={towerGrowth:q.options.slice(0,q.count)};towerGrow++;}else{action={exchangePrisonerId:choose(q.options)};towerExchanges++;}}
  else if(s.pendingRansom){action={ransomPrisonerId:rand()<.8?choose(s.pendingRansom.options):null};if(action.ransomPrisonerId)ransoms++;}
  else if(s.fantasy?.pending){const d=dragonDecision(s);if(d.kind==='return-hoard'){action={dragonHoard:choose(d.options)};dragonReturns++;}else {action={dragonDirection:choose(d.options)};dragonSteps++;}}
  else if(s.pendingFairy){const choices=s.pendingFairy.options,h=choices.find(q=>q.shepherdId);action={chooseFairy:h&&rand()<.85?h:rand()<.9?choose(choices):null};if(action.chooseFairy?.shepherdId)shepherdFairies++;if(action.chooseFairy)fairyChoices++;}
  else if(s.pendingPigChoices?.length){action={returnFarmer:rand()<.5};pigChoices++;}
  else {
   if(s.bonusTurn)bonusTurns++;const choices=getValidPlacements(s);assert.ok(choices.length);const compact=choices.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8);action=choose(compact.length&&rand()<.8?compact:choices);placements++;
   if(s.currentTileId!==DOUBLE_LAKE_A&&s.sheep.shepherds.some(h=>h.playerId===actor)&&rand()<.7){
    for(const a of [action,...Array.from({length:10},()=>choose(choices))]){const next=structuredClone(s);next.board[a.x+','+a.y]={tileId:s.currentTileId,...a,meeple:null};if(sheepTurnPlan(s,next,a,actor).choice){action=a;break;}}
   }
   if(n%31===0){assert.deepEqual(previewMove(s,action),previewMove(v,action));assert.deepEqual(previewMove(s,action),previewMove({...s,sheep:{...s.sheep,bag:[...s.sheep.bag].reverse()}},action));previews++;}
  }
  try{session=submitOfficialMove(session,actor,action);}catch(error){console.error('failed',profile,n,action,s.currentTileId,opt);throw error;}
  if(session.state.tower?.stolen&&session.state.tower.stolen.tileId!==s.tower?.stolen?.tileId)stolen++;const ev=session.state.lastEvents;let same=0;while(same<s.lastEvents.length&&same<ev.length&&JSON.stringify(s.lastEvents[same])===JSON.stringify(ev[same]))same++;
  for(const e of ev.slice(same)){if(e.type==='flock_wolf')wolves++;if(e.type==="shepherd_removed")removedShepherds++;if(e.type==="dragon_repelled"&&e.shepherdId)shepherdRepels++;if(e.type==='flock_herded')geese+=e.geese;if(e.type==='hill_covered')hills++;if(e.type==='hill_without_cover')naked++;if(e.type==='feature_scored'&&['monastery','garden'].includes(e.featureType)&&e.points>9)vineyards++;}
  steps++;
 }
 conserve(session.state);emptyFloors+=session.state.tower?.emptyFoundationFallbacks??0;if(session.state.river){assert.equal(session.state.river.tip,null);if(session.state.river.openEndsAtExhaustion?.length)openEnds++;riverDiscards+=session.state.discardedTiles.filter(id=>tileDefinitions(session.state).get(id)&&["river","river-ii"].includes(tileDefinitions(session.state).get(id).expansion)).length;}assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);games++;console.log('passed',seed);
}
console.log(JSON.stringify({games,steps,placements,shepherds,grows,herds,wolves,geese,hills,naked,vineyards,previews,recalls,pigs,builders,pigChoices,bonusTurns,dragonSteps,dragonReturns,fairyChoices,shepherdFairies,portalShepherds,portalMoves,removedShepherds,shepherdRepels,riverDiscards,openEnds,towerFloors,towerCaptures,towerWatch,towerGrow,towerExchanges,ransoms,stolen,emptyFloors,personal,civicEnclosures,civicTransfers,classicBarns,countEntries,countReleases,marketReleases}));

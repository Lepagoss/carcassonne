import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from "../data/tiles-dragon-river.js";
import assert from 'node:assert/strict';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {enumerateCircusProfiles,enumerateCircusTraderProfiles,enumerateCircusDragonProfiles,enumerateCircusTowerProfiles,enumerateCircusCivicProfiles,enumerateCircusCountProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {getValidPlacements,getValidMeepleSpots,getOfficialCircusOptions,getValidSpecialSpots,getClassicFantasyOptions,getOfficialTowerOptions,getOfficialCivicOptions,getOfficialCountOptions,dragonDecision,previewMove} from '../src/engine/index.js';
import {canRecallAbbot} from '../src/engine/game.js';
import {PERFORMANCE_INVENTORY} from '../src/engine/circus-rules.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {sampleOfficialLand,sampleOfficialTower} from '../src/engine/official-observation.js';
import {seededRandom} from '../src/engine/deck.js';
const profiles=process.env.CIR_COUNT?enumerateCircusCountProfiles():process.env.CIR_CIVIC?enumerateCircusCivicProfiles():process.env.CIR_TOWER?enumerateCircusTowerProfiles():process.env.CIR_DRAGON?enumerateCircusDragonProfiles():process.env.CIR_TRADER?enumerateCircusTraderProfiles():enumerateCircusProfiles();assert.equal(profiles.length,process.env.CIR_COUNT?6336:process.env.CIR_CIVIC?576:process.env.CIR_TOWER?288:process.env.CIR_DRAGON?144:72);const selected=profiles.slice(Number(process.env.CIR_START??0),Number(process.env.CIR_START??0)+Number(process.env.CIR_LIMIT??profiles.length));const keys=new Set();for(const p of (process.env.CIR_PROFILE_ONLY?profiles:selected)){const key=await profileDigest(p);assert.ok(!keys.has(key));keys.add(key);}if(process.env.CIR_PROFILE_ONLY){assert.equal(keys.size,profiles.length);console.log(JSON.stringify({profileIdentities:keys.size}));process.exit(0);}
function conserve(s){
 const defs=tileDefinitions(s),counts=Object.fromEntries([...defs.values()].filter(t=>t.deckGroup!=="overlay"&&t.deckGroup!=="setup").map(t=>[t.id,t.count]));if(s.river||s.ruleset.start==="count-city")counts.D--;
 const classic=s.ruleset.edition==="classic-2.1",personalId=classic?"CIV-ABBEY":"CIV-TOWN-HALL",personalKey=classic?"abbeyLeft":"townHallLeft";
 if(s.civic)counts[personalId]=s.players.length;
 const personalUnused=s.players.filter((p,i)=>p[personalKey]>0&&!(s.currentTileId===personalId&&i===s.currentPlayerIndex)).map(()=>personalId);
 for(const id of [...personalUnused,...s.deck,...(s.towerDeck??[]),...(s.tower?.stolen?[s.tower.stolen.tileId]:[]),...(s.river?.deck??[]),...s.discardedTiles,...(s.hiddenRemoved??[]),...(s.deferredDragonTiles??[]),...Object.values(s.board).filter(c=>!c.setup).map(c=>c.tileId),...(s.currentTileId?[s.currentTileId]:[])])counts[defs.get(id)?.aliasOf??id]--;
 if(s.river?.double&&(s.river.deck.includes(DOUBLE_LAKE_A)||s.currentTileId===DOUBLE_LAKE_A))counts[DOUBLE_LAKE_B]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 assert.deepEqual([...s.circus.deck,...(s.circus.active?[s.circus.active.value]:[]),...s.circus.revealed.map(r=>r.value)].sort((a,b)=>a-b),PERFORMANCE_INVENTORY.slice().sort((a,b)=>a-b));
 for(const p of s.players){const pieces=[...Object.values(s.board).flatMap(followersAt),...Object.values(s.count?.districts??{}).flat(),...(s.count?.pending?.released??[])].filter(m=>m.playerId===p.id),prisoners=(s.tower?.prisoners??[]).filter(q=>q.ownerId===p.id);assert.equal(p.meeplesLeft+pieces.filter(m=>!m.piece).length+prisoners.filter(q=>q.piece==="normal").length+s.circus.acrobats.filter(a=>a.playerId===p.id).length,s.ruleset.edition==='classic-2.1'?7:9);assert.equal(p.ringmasterLeft+pieces.filter(m=>m.piece==='ringmaster').length+prisoners.filter(q=>q.piece==="ringmaster").length,1);if(p.bigLeft!==undefined)assert.equal(p.bigLeft+pieces.filter(m=>m.piece==='big').length+prisoners.filter(q=>q.piece==="big").length,1);if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+pieces.filter(m=>m.piece==='abbot').length+prisoners.filter(q=>q.piece==="abbot").length,1);const transfers=[...(s.civic?.transfers??[]).map(t=>t.piece),...(s.civic?.pending?.kind==="transfer"?[s.civic.pending.piece]:[])].filter(q=>q.playerId===p.id);
 for(const piece of ["mayor","wagon","messenger","scarecrow"])if(p[piece+"Left"]!==undefined)assert.equal(p[piece+"Left"]+pieces.filter(m=>m.piece===piece).length+prisoners.filter(q=>q.piece===piece).length+transfers.filter(q=>q.piece===piece).length,1,piece);
 if(p.barnLeft!==undefined)assert.equal(p.barnLeft+s.civic.barns.filter(b=>b.playerId===p.id).length,1);
 const sp=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);if(p.pigLeft!==undefined)assert.equal(p.pigLeft+sp.filter(q=>q.type==="pig").length,1);if(p.builderLeft!==undefined)assert.equal(p.builderLeft+sp.filter(q=>q.type==="builder").length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0),1);}
}
let games=0,steps=0,acrobats=0,pyramids=0,shows=0,ringmasters=0,ringmasterReturns=0,previews=0,recalls=0,finalAcrobats=0,pigs=0,builders=0,pigChoices=0,bonusTurns=0,dragonSteps=0,fairies=0,acrobatFairies=0,portalAcrobats=0,portalMoves=0,removedAcrobats=0,floorActions=0,watchmen=0,acrobatCaptures=0,ransoms=0,personal=0,civicEnclosures=0,civicTransfers=0,classicBarns=0,countEntries=0,countReleases=0,marketReleases=0;
for(const profile of profiles.slice(Number(process.env.CIR_START??0),Number(process.env.CIR_START??0)+Number(process.env.CIR_LIMIT??profiles.length))){
 assert.equal(offlineProfile(profile).trainingEligible,false);const seed='circus:'+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:'P'+i})),seed});
 let n=0;while(session.state.phase==='playing'){
  if(++n>1000)throw new Error('Unbounded circus game');const s=session.state,v=publicOfficialState(session);conserve(s);assert.equal(v.circus.deck,undefined);assert.equal(v.circus.active?.value,undefined);assert.equal(sampleOfficialLand(v,'holdout').deck.length,s.deck.length);if(s.towerDeck)assert.equal(sampleOfficialTower(v,"holdout").length,s.towerDeck.length);
  if(getOfficialCountOptions(s)){const c=getOfficialCountOptions(s);let action;if(c.kind==="entry"){const o=rand()<.9?c.options.find(o=>o.piece==="ringmaster")??choose(c.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(c.districts)}:null}};if(o)countEntries++;}else if(c.kind==="feature-order")action={countAction:{kind:"feature-order",key:choose(c.options).key}};else if(c.kind==="release"){const choices=c.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(c.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}else if(c.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(c.figures).uid,target:choose(c.targets)}}};marketReleases++;}else throw new Error("unexpected Count stage");session=submitOfficialMove(session,v.decisionActorId,action);steps++;continue;}
  if(s.civic?.pending){const q=s.civic.pending;let action;
   if(q.kind==="personal"){action={usePersonal:q.mustPlace||rand()<.25};if(action.usePersonal)personal++;}
   else if(q.kind==="enclosure"){const d=choose(q.decisions);action={civicEnclosure:{source:d.source,choice:d.kind==="mayor"?(d.options.length?choose(d.options):null):choose(d.options)}};civicEnclosures++;}
   else if(q.kind==="transfer"){action={civicTransfer:rand()<.8?choose(q.options):null};civicTransfers++;}
   else if(q.kind==="follower"){const o=getOfficialCivicOptions(s),c=o.circus,f={};
    if(c.pyramids.length&&rand()<.85){f.scorePyramid=choose(c.pyramids);pyramids++;}
    else if(c.portalAcrobats.length&&rand()<.65){f.portalAcrobat=choose(c.portalAcrobats);portalAcrobats++;}
    else if(c.acrobats.length&&rand()<.7){f.acrobat=choose(c.acrobats);acrobats++;}
    else if(o.tower?.floors?.length&&rand()<.3){const t=choose(o.tower.floors),capture=t.captures?.find(m=>m.type==="acrobat")??(t.captures?.length&&rand()<.8?choose(t.captures):null);f.towerAction={kind:"floor",x:t.x,y:t.y,...(capture?{capture}:{})};floorActions++;}
    else if(o.tower?.watchmen?.length&&rand()<.3){f.towerAction={kind:"watch",...choose(o.tower.watchmen)};watchmen++;}
    else if(o.fantasy?.portal?.length&&rand()<.5){f.portalMeeple=choose(o.fantasy.portal);portalMoves++;}
    else if(o.meeples.length&&rand()<.8){f.meeple=choose(o.meeples);if(f.meeple.piece==="ringmaster")ringmasters++;}
    else if(o.recallAbbot&&rand()<.4){f.recallAbbot=true;recalls++;}
    const sp=getOfficialCivicOptions(s,f).specials;if(sp.length&&rand()<.8){f.special=choose(sp);if(f.special.type==="pig")pigs++;else builders++;}action={civicFollower:f};
   }else throw new Error("unexpected civic pending "+q.kind);
   try{session=submitOfficialMove(session,v.decisionActorId,action);}catch(e){console.error(profile,n,action,s.currentTileId,q.kind);throw e;}for(const e of session.state.lastEvents){if(e.type==="circus_scored")shows++;if(e.type==="ringmaster_scored")ringmasterReturns++;}steps++;continue;
  }
  if(s.tower?.pending||s.pendingRansom){let action;if(s.pendingRansom){action={ransomPrisonerId:rand()<.7?choose(s.pendingRansom.options):null};if(action.ransomPrisonerId)ransoms++;}else{const q=s.tower.pending;action=q.kind==="tower-growth"?{towerGrowth:q.options.slice(0,q.count)}:{exchangePrisonerId:choose(q.options)};}session=submitOfficialMove(session,v.decisionActorId,action);steps++;continue;}
  if(s.fantasy?.pending||s.pendingFairy){let action;if(s.pendingFairy){const a=s.pendingFairy.options.find(q=>q.acrobatUid);action={chooseFairy:a&&rand()<.8?a:rand()<.8?choose(s.pendingFairy.options):null};if(action.chooseFairy){fairies++;if(action.chooseFairy.acrobatUid)acrobatFairies++;}}else {const q=dragonDecision(s);action=q.kind==="return-hoard"?{dragonHoard:choose(q.options)}:{dragonDirection:choose(q.options)};dragonSteps++;}session=submitOfficialMove(session,v.decisionActorId,action);for(const e of session.state.lastEvents){if(e.type==="acrobat_removed")removedAcrobats++;}steps++;continue;}
  if(s.pendingPigChoices?.length){session=submitOfficialMove(session,v.decisionActorId,{returnFarmer:rand()<.5});pigChoices++;steps++;for(const e of session.state.lastEvents){if(e.type==="circus_scored")shows++;}continue;}
  if(s.bonusTurn)bonusTurns++;const choices=getValidPlacements(s);assert.ok(choices.length);const compact=choices.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8);let action=choose(compact.length&&rand()<.8?compact:choices),o=getOfficialCircusOptions(s,action);
  if(!o.pyramids.length&&s.players[s.currentPlayerIndex].meeplesLeft>0&&rand()<.6)for(const p of [action,...Array.from({length:6},()=>choose(choices))]){const opts=getOfficialCircusOptions(s,p);if(opts.acrobats.length){action=p;o=opts;break;}}
  if(s.civic&&s.ruleset.edition!=="classic-2.1"){session=submitOfficialMove(session,v.decisionActorId,action);steps++;continue;}
  const civic=s.civic?getOfficialCivicOptions(s,action):{},f=s.fantasy?getClassicFantasyOptions(s,action):{},t=s.tower?getOfficialTowerOptions(s,action):{};if(civic.barns?.length&&rand()<.4){action={...action,barn:choose(civic.barns)};classicBarns++;}
  else if(t.floors?.length&&rand()<.3){const q=choose(t.floors),a=q.captures?.find(m=>m.type==="acrobat"),capture=a??(q.captures?.length&&rand()<.8?choose(q.captures):null);action={...action,towerAction:{kind:"floor",x:q.x,y:q.y,...(capture?{capture}:{})}};floorActions++;if(capture?.type==="acrobat")acrobatCaptures++;}
  else if(t.watchmen?.length&&rand()<.35){action={...action,towerAction:{kind:"watch",...choose(t.watchmen)}};watchmen++;}
  else if(o.portalAcrobats?.length&&rand()<.7){action={...action,portalAcrobat:choose(o.portalAcrobats)};portalAcrobats++;}
  else if(f.portal?.length&&rand()<.5){action={...action,portalMeeple:choose(f.portal)};portalMoves++;}
  else if(f.princess?.length&&rand()<.6){action={...action,princessRemoval:choose(f.princess)};}
  else if(f.fairy?.length&&rand()<.25){const a=f.fairy.find(q=>q.acrobatUid);action={...action,fairyTarget:a??choose(f.fairy)};fairies++;if(action.fairyTarget.acrobatUid)acrobatFairies++;}
  else if(o.pyramids.length&&rand()<.88){action={...action,scorePyramid:choose(o.pyramids)};pyramids++;}
  else if(o.acrobats.length&&rand()<.68){const best=o.acrobats.reduce((a,b)=>s.circus.acrobats.filter(q=>q.x===a.x&&q.y===a.y).length>=s.circus.acrobats.filter(q=>q.x===b.x&&q.y===b.y).length?a:b);action={...action,acrobat:best};acrobats++;}
  else {const spots=getValidMeepleSpots(s,action),ring=spots.filter(p=>p.piece==='ringmaster');if(ring.length&&rand()<.65){action={...action,meeple:choose(ring)};ringmasters++;}else if(spots.length&&rand()<.7)action={...action,meeple:choose(spots)};else if(canRecallAbbot(s,action)&&rand()<.4){action={...action,recallAbbot:true};recalls++;}}
  const sp=getValidSpecialSpots(s,action);if(sp.length&&rand()<.8){action={...action,special:choose(sp)};if(action.special.type==="pig")pigs++;else builders++;}
  if(n%13===0){const alt=structuredClone(s);if(alt.circus.active&&alt.circus.deck.length)[alt.circus.active.value,alt.circus.deck[0]]=[alt.circus.deck[0],alt.circus.active.value];alt.circus.deck.reverse();assert.deepEqual(publicOfficialState({...session,state:alt}),v);assert.deepEqual(previewMove(s,action),previewMove(v,action));assert.deepEqual(previewMove(s,action),previewMove(alt,action));previews++;}
  try{session=submitOfficialMove(session,v.decisionActorId,action);}catch(error){console.error(profile,n,action,s.currentTileId);throw error;}
  for(const e of session.state.lastEvents){if(e.type==='circus_scored')shows++;if(e.type==='ringmaster_scored')ringmasterReturns++;if(e.type==='acrobat_final')finalAcrobats++;}
  steps++;
 }
 conserve(session.state);assert.equal(session.state.circus.finalized,true);assert.equal(session.state.circus.active,null);assert.equal(session.state.circus.acrobats.length,0);if(session.state.river)assert.equal(session.state.river.tip,null);assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);games++;console.log('passed',seed);
}
console.log(JSON.stringify({games,steps,acrobats,pyramids,shows,ringmasters,ringmasterReturns,previews,recalls,finalAcrobats,pigs,builders,pigChoices,bonusTurns,dragonSteps,fairies,acrobatFairies,portalAcrobats,portalMoves,removedAcrobats,floorActions,watchmen,acrobatCaptures,ransoms,personal,civicEnclosures,civicTransfers,classicBarns,countEntries,countReleases,marketReleases}));

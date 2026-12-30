import assert from 'node:assert/strict';
import {getOfficialCountOptions,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,getClassicFantasyOptions,getOfficialBuildingOptions,getOfficialTowerOptions,getOfficialCivicOptions,dragonDecision,previewMove,getRemainingTiles} from '../src/engine/index.js';
import {canRecallAbbot} from '../src/engine/game.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {sampleOfficialLand,sampleOfficialTower} from '../src/engine/official-observation.js';
import {enumerateBuildingsCountProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {seededRandom} from '../src/engine/deck.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
import {tileDefinitions,tileDefinition} from '../src/engine/tile-registry.js';
import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from '../data/tiles-dragon-river.js';
const profiles=enumerateBuildingsCountProfiles();
const start=Number(process.env.BCOUNT_START??0), limit=Number(process.env.BCOUNT_LIMIT??12);
const rows=profiles.slice(start,start+limit).map(p=>({...p,...(process.env.BCOUNT_DRAFT?{classicBazaarMode:"draft"}:{})}));
if(process.env.BCOUNT_LIST){console.log(JSON.stringify({total:profiles.length,byStart:Object.fromEntries([...new Set(profiles.map(p=>p.classicStart??"standard"))].map(k=>[k,profiles.filter(p=>(p.classicStart??"standard")===k).length]))}));process.exit();}
let games=0,steps=0,hoards=0,portals=0,bridges=0,castles=0,barns=0,auctions=0,fairies=0,protectedBarns=0,hostBonuses=0,previews=0,riverDiscarded=0,openEnds=0,doubleBridges=0,doubleBarns=0,watchmen=0,floorActions=0,captures=0,ransoms=0,growths=0,exchanges=0,emptyFloors=0,personal=0,civicEnclosures=0,civicTransfers=0,scarecrowBarns=0,wagonCastles=0,countEntries=0,countReleases=0,marketReleases=0,kingRecords=0,robberRecords=0;
function conservation(s){
 const classic=s.ruleset.edition==='classic-2.1',defs=tileDefinitions(s),counts=Object.fromEntries([...defs.values()].filter(t=>t.deckGroup!=='overlay'&&t.deckGroup!=='setup').map(t=>[t.id,t.count]));
 if(s.river||s.ruleset.start==="count-city")counts.D--;
 const personalId=classic?'CIV-ABBEY':'CIV-TOWN-HALL',personalKey=classic?'abbeyLeft':'townHallLeft';
 if(s.civic)counts[personalId]=s.players.length;
 const personalUnused=s.players.filter((p,i)=>p[personalKey]>0&&!(s.currentTileId===personalId&&i===s.currentPlayerIndex)).map(()=>personalId);
 const ids=[...personalUnused,...s.deck,...(s.towerDeck??[]),...(s.tower?.stolen?[s.tower.stolen.tileId]:[]),...(s.river?.deck??[]),...(s.hiddenRemoved??[]),...(s.deferredDragonTiles??[]),...s.discardedTiles,...(s.currentTileId?[s.currentTileId]:[]),...Object.values(s.board).filter(c=>!c.setup).map(c=>c.tileId),...(s.bazaar?.cards??[]).map(c=>c.tileId),...(s.bazaar?.awards??[]).filter(a=>!a.status||a.status==='reserved').map(a=>a.tileId)];
 if(s.river?.double&&(s.river.deck.includes(DOUBLE_LAKE_A)||s.currentTileId===DOUBLE_LAKE_A))ids.push(DOUBLE_LAKE_B);
 for(const id of ids){const k=defs.get(id)?.aliasOf??id;assert.ok(Object.hasOwn(counts,k),id);counts[k]--;}
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 const fs=Object.values(s.board).flatMap(followersAt),sp=Object.values(s.board).flatMap(specialsAt);
 for(const p of s.players){
  const own=[...fs,...Object.values(s.count?.districts??{}).flat(),...(s.count?.pending?.released??[])].filter(m=>m.playerId===p.id),prisoners=(s.tower?.prisoners??[]).filter(m=>m.ownerId===p.id),castled=s.buildings.castles.filter(c=>c.figure?.playerId===p.id).map(c=>c.figure);
  assert.equal(p.meeplesLeft+[...own,...castled].filter(m=>!m.piece).length+prisoners.filter(m=>m.piece==="normal").length,7);
  if(p.bigLeft!==undefined)assert.equal(p.bigLeft+[...own,...castled].filter(m=>m.piece==='big').length+prisoners.filter(m=>m.piece==='big').length,1);
  if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+own.filter(m=>m.piece==='abbot').length+prisoners.filter(m=>m.piece==='abbot').length,1);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+sp.filter(x=>x.type==='builder'&&x.playerId===p.id).length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0),1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+sp.filter(x=>x.type==='pig'&&x.playerId===p.id).length,1);
  const deferredPieces=[...(s.civic?.transfers??[]).map(t=>t.piece),...(s.civic?.pending?.kind==="transfer"?[s.civic.pending.piece]:[])].filter(m=>m.playerId===p.id);
  for(const piece of s.civic?(classic?["wagon","mayor"]:["messenger","mayor","scarecrow"]):[])assert.equal(p[piece+"Left"]+[...own,...castled,...prisoners,...deferredPieces].filter(m=>m.piece===piece).length,1,p.id+" "+piece);
  if(classic){if(s.civic)assert.equal(p.barnLeft+s.civic.barns.filter(b=>b.playerId===p.id).length,1);const initial=s.players.length<=4?3:2;assert.equal(p.bridgesLeft+s.buildings.bridges.filter(b=>b.playerId===p.id).length,initial);assert.equal(p.castlesLeft+s.buildings.castles.filter(c=>c.ownerId===p.id).length,initial);}
 }
 if(!classic){if(s.fantasy)assert.equal(s.hiddenRemoved.length,5);assert.equal(s.buildings.bridgesLeft+s.buildings.bridges.length,12);assert.equal(s.buildings.castlesLeft+s.buildings.castles.length,6);assert.equal(s.buildings.barnsLeft+s.buildings.barns.length,6);}
 const floors=Object.values(s.board).reduce((n,c)=>n+(c.towerHeight??0),0);
 if(s.tower&&classic)assert.equal(floors+s.tower.unusedFloors+s.players.reduce((n,p)=>n+p.towerFloorsLeft,0),30);else if(s.tower)assert.equal(floors+s.tower.floorsLeft,20);
 const d=s.fantasy?.dragon;if(d){const cell=s.board[d.x+','+d.y];assert.ok(cell);assert.ok(followersAt(cell).every(m=>m.barnId));if(followersAt(cell).length)protectedBarns++;}
 const f=s.fantasy?.fairy;if(f?.castleId)assert.ok(s.buildings.castles.find(c=>c.id===f.castleId)?.figure?.playerId===f.playerId);
 else if(f?.playerId)assert.ok(followersAt(s.board[f.x+','+f.y]).some(m=>m.playerId===f.playerId&&m.segmentId===f.segmentId&&!m.barnId));
}
for(const profile of rows){
 const classic=profile.edition==='classic-2.1',seed="BCOUNT:"+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 assert.equal(offlineProfile(profile).trainingEligible,false);
 let session=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:'P'+i})),seed});
 for(let n=0;session.state.phase==='playing';n++){
  if(n>2500)throw new Error('Nonterminating '+seed);
  const old=session.state,view=publicOfficialState(session),decision=old.fantasy?dragonDecision(old):null,actor=view.decisionActorId;
  conservation(old);const world=sampleOfficialLand(view,seed+n);assert.equal(world.deck.length,old.deck.length);if(!classic&&old.tower)assert.equal(sampleOfficialTower(view,seed+n).length,old.towerDeck.length);
  let action;
  if(old.buildings.pending){const p=old.buildings.pending;action={castleAction:p.kind==='classic-castle'?{build:true}:{featureKey:p.options.reduce((a,b)=>a.points>=b.points?a:b).key}};if(action.castleAction.build){castles++;if(p.option?.figure?.piece==="wagon")wagonCastles++;}}
  else if(old.bazaar?.pending){const q=old.bazaar.pending;action={bazaarAction:q.kind==='draft'?{cardId:choose(q.options).cardId}:q.kind==='choose'?{cardId:choose(q.options).cardId,bid:Math.floor(rand()*3)}:q.kind==='bid'?{bid:rand()<.4?q.bid+1:null}:{buy:rand()<.5}};}
  else if(getOfficialCountOptions(old)){
    const c=getOfficialCountOptions(old);
    if(c.kind==="entry"){const o=rand()<.9?choose(c.options):null;action={countAction:{kind:"entry",choice:o?{...o,moveCountTo:choose(c.districts)}:null}};if(o)countEntries++;}
    else if(c.kind==="feature-order")action={countAction:{kind:"feature-order",key:choose(c.options).key}};
    else if(c.kind==="release"){const choices=c.figures.filter(()=>rand()<.8).map(f=>({uid:f.uid,target:choose(c.targets)}));action={countAction:{kind:"release",choices}};countReleases+=choices.length;}
    else if(c.kind==="market-release"){action={countAction:{kind:"market-release",choice:{uid:choose(c.figures).uid,target:choose(c.targets)}}};marketReleases++;}
    else throw new Error("unexpected Count stage");
  }
  else if(old.tower?.pending){const p=old.tower.pending;if(p.kind==='tower-growth'){const options=[...p.options];for(let i=options.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[options[i],options[j]]=[options[j],options[i]];}action={towerGrowth:options.slice(0,p.count)};growths++;}else{action={exchangePrisonerId:choose(p.options)};exchanges++;}}
  else if(old.pendingRansom){action={ransomPrisonerId:rand()<.7?choose(old.pendingRansom.options):null};if(action.ransomPrisonerId)ransoms++;}
  else if(decision){assert.equal(getValidPlacements(old).length,0);if(decision.kind==='return-hoard')action={dragonHoard:choose(decision.options)};else{action={dragonDirection:choose(decision.options)};steps++;}}
  else if(old.pendingPigChoices?.length)action={returnFarmer:rand()<.5};
  else if(old.pendingFairy){action={chooseFairy:rand()<.8?choose(old.pendingFairy.options):null};if(action.chooseFairy)fairies++;}
  else if(old.civic?.pending){
   const q=old.civic.pending;
   if(q.kind==='personal'){action={usePersonal:q.mustPlace||rand()<.52};if(action.usePersonal)personal++;}
   else if(q.kind==='enclosure'){const d=q.decisions[0];action={civicEnclosure:{source:d.source,choice:d.kind==='mayor'?(d.options.length?choose(d.options):null):d.options.includes('lie')&&rand()<.75?'lie':choose(d.options)}};civicEnclosures++;}
   else if(q.kind==='transfer'){action={civicTransfer:q.options.length&&rand()<.8?choose(q.options):null};if(action.civicTransfer)civicTransfers++;}
   else if(q.kind==='follower'){
    let opts=getOfficialCivicOptions(old),b=null,maiden=null;const r=rand(),bo=opts.buildings;
    if(bo.castles.length){const c=choose(bo.castles);b={kind:'castle',target:c.cells[0]};castles++;if(!c.figure&&old.players[old.currentPlayerIndex].meeplesLeft>0&&rand()<.6)maiden='place';}
    else if(bo.barns.length){const q=choose(bo.barns),f=choose(q.farmers);b={kind:'barn',vertex:{x:q.x,y:q.y},farmer:{x:f.x,y:f.y,segmentId:f.segmentId,...(f.uid?{uid:f.uid}:{})}};barns++;const src=followersAt(old.board[f.x+','+f.y]).find(m=>m.uid===f.uid&&m.playerId===f.playerId);if(src?.piece==='scarecrow')scarecrowBarns++;}
    if(!maiden&&bo.redeemMaidens.length&&rand()<.55)maiden={redeemCastleId:choose(bo.redeemMaidens)};
    let chosen={...(b?{building:b}:{}),...(maiden?{maiden}:{})};opts=getOfficialCivicOptions(old,chosen);
    if(!maiden){
     if(opts.tower.watchmen?.length&&r<.28){chosen.towerAction={kind:'watch',...choose(opts.tower.watchmen)};watchmen++;}
     else if(opts.fantasy.portal?.length&&r<.66){chosen.portalMeeple=choose(opts.fantasy.portal);portals++;}
     else if(opts.meeples.length&&r<.8){const preferred=opts.meeples.find(s=>s.segmentId==='bridge')??opts.meeples.find(s=>s.piece==='scarecrow')??opts.meeples.find(s=>s.type==='field');chosen.meeple=preferred&&rand()<.58?preferred:choose(opts.meeples);}
     const sp=getOfficialCivicOptions(old,chosen).specials;if(sp.length&&rand()<.6)chosen.special=choose(sp);
     if(!chosen.meeple&&!chosen.towerAction&&!chosen.portalMeeple&&!chosen.special&&opts.recallAbbot&&r<.2)chosen.recallAbbot=true;
    }
    action={civicFollower:chosen};
   }else throw new Error('unexpected civic phase '+q.kind);
  }
  else{
   const positions=getValidPlacements(old);assert.ok(positions.length,seed);let place=choose(positions),b=null,maiden=null;
   const eligible=positions.filter(p=>p.bridge);if(eligible.length&&rand()<.55)place=choose(eligible);
   if(!classic){
    if(!place.bridge)for(const candidate of [place,...Array.from({length:10},()=>choose(positions))]){if(candidate.bridge)continue;const opts=getOfficialBuildingOptions(old,candidate);if(opts.castles.length||opts.barns.length){place=candidate;break;}}
    action={...place};if(place.bridge)bridges++;
    if(n%31===0){assert.deepEqual(previewMove(old,action),previewMove(view,action));previews++;}
   }else{
   action={...place,...(b?{building:b}:{}),...(maiden?{maiden}:{})};const spots=getValidMeepleSpots(old,action),opts=getClassicFantasyOptions(old,place),tower=getOfficialTowerOptions(old,place),r=rand();
   if(tileDefinition(old,old.currentTileId).symbol==='hoard')hoards++;
   if(!maiden){
    if(classic&&tower.floors?.length&&r<.27){const pos=choose(tower.floors);action.towerAction={kind:'floor',x:pos.x,y:pos.y,...(pos.captures?.length&&rand()<.8?{capture:choose(pos.captures)}:{})};floorActions++;if(action.towerAction.capture)captures++;}
    else if(tower.watchmen?.length&&r<.38){const pos=choose(tower.watchmen);action.towerAction={kind:'watch',...pos};watchmen++;}
    else if(opts.princess?.length&&classic&&r<.7)action.princessRemoval=choose(opts.princess);
    else if(opts.portal?.length&&r<.6){action.portalMeeple=choose(opts.portal);portals++;}
    else if(opts.fairy?.length&&classic&&r<.2){action.fairyTarget=choose(opts.fairy);fairies++;}
    else {
     const preferred=spots.find(s=>s.segmentId==='bridge')??(classic?spots.find(s=>s.type==='city'):spots.find(s=>s.type==='field'));
     if(spots.length&&r<.75)action.meeple=preferred&&rand()<.6?preferred:choose(spots);
    }
    if(!action.meeple&&!action.towerAction&&!action.portalMeeple&&!action.princessRemoval&&!action.fairyTarget){
     const barnOpt=getOfficialCivicOptions(old,place).barns;if(barnOpt?.length&&rand()<.7&&!place.bridge){action.barn=choose(barnOpt);barns++;}
    }
    const special=action.barn?[]:getValidSpecialSpots(old,action);if(special.length&&rand()<.6)action.special=choose(special);
    if(!action.meeple&&!action.special&&!action.portalMeeple&&!action.princessRemoval&&!action.fairyTarget&&!action.towerAction&&!action.barn&&canRecallAbbot(old,place)&&r<.2)action.recallAbbot=true;
   }
   if(place.bridge){bridges++;if(old.currentTileId===DOUBLE_LAKE_A)doubleBridges++;}if(b?.kind==="barn"&&old.currentTileId===DOUBLE_LAKE_A)doubleBarns++;if(b?.kind==='castle')castles++;if(b?.kind==='barn')barns++;
   if(n%31===0){assert.deepEqual(previewMove(old,action),previewMove(view,action));previews++;}
   }
  }
  try{session=submitOfficialMove(session,actor,action);}catch(error){console.error(JSON.stringify({profile,n,actor,action,current:old.currentTileId,bazaar:old.bazaar?.active,decision}));throw error;}
  for(const marker of ["king","robber"]){const before=old.count?.[marker],after=session.state.count?.[marker];if(after?.size!==before?.size){assert.ok(after.size>(before?.size??0));if(marker==="king")kingRecords++;else robberRecords++;}}
  if(!old.bazaar&&session.state.bazaar){auctions++;if(session.state.bazaar.hostBonus)hostBonuses++;}
 }
 if(session.state.tower?.emptyFoundationFallbacks)emptyFloors+=session.state.tower.emptyFoundationFallbacks;
 if(session.state.river?.classicII||session.state.river?.double){riverDiscarded+=session.state.discardedTiles.filter(id=>["river","river-ii"].includes(tileDefinition(session.state,id)?.expansion)).length;if(session.state.river.openEndsAtExhaustion?.length)openEnds++;}
 conservation(session.state);assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);games++;
 console.log('passed',seed);
}
console.log(JSON.stringify({games,steps,hoards,portals,bridges,castles,barns,auctions,fairies,protectedBarns,hostBonuses,previews,riverDiscarded,openEnds,doubleBridges,doubleBarns,watchmen,floorActions,captures,ransoms,growths,exchanges,emptyFloors,personal,civicEnclosures,civicTransfers,scarecrowBarns,wagonCastles,countEntries,countReleases,marketReleases,kingRecords,robberRecords}));

import assert from "node:assert/strict";
import {getOfficialCivicOptions,getValidPlacements,previewMove,dragonDecision,createOfficialBaseGame} from "../src/engine/index.js";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {enumerateModernCivicCandidates} from "../src/engine/official-profile.js";
import {tileDefinitions,tileDefinition} from "../src/engine/tile-registry.js";
import {followersAt,specialsAt,matchesFollowerReference} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {sampleOfficialLand,sampleOfficialTower} from "../src/engine/official-observation.js";
import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from "../data/tiles-dragon-river.js";
const profiles=enumerateModernCivicCandidates();assert.equal(profiles.length,288);
assert.throws(()=>createOfficialBaseGame({edition:"modern-2025",expansions:["messengers-mayors"]}),RangeError);
function assertConservation(state){
 const counts=Object.fromEntries([...tileDefinitions(state).values()].filter(t=>!t.personal).map(t=>[t.id,t.count]));
 if(state.river)counts.D--;
 if(state.fantasy)assert.equal(state.hiddenRemoved.length,5);
 for(const id of [...state.deck,...(state.towerDeck??[]),...(state.river?.deck??[]),...(state.hiddenRemoved??[]),...state.discardedTiles,...(state.currentTileId?[state.currentTileId]:[]),...(state.tower?.stolen?[state.tower.stolen.tileId]:[]),...Object.values(state.board).map(c=>c.tileId)])if(id!=="CIV-TOWN-HALL")counts[tileDefinition(state,id)?.aliasOf??id]--;
 if(state.river?.deck?.includes(DOUBLE_LAKE_A)||state.currentTileId===DOUBLE_LAKE_A)counts[DOUBLE_LAKE_B]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 assert.equal(state.players.reduce((n,p)=>n+p.townHallLeft,0)+Object.values(state.board).filter(c=>c.tileId==="CIV-TOWN-HALL").length,state.players.length);
 const followers=Object.values(state.board).flatMap(followersAt),specials=Object.values(state.board).flatMap(specialsAt);
 for(const p of state.players){
  const owned=followers.filter(m=>m.playerId===p.id);
  const transfers=[...(state.civic.transfers??[]).map(t=>t.piece),...(state.civic.pending?.kind==="transfer"?[state.civic.pending.piece]:[])].filter(q=>q.playerId===p.id);
  assert.equal(p.meeplesLeft+owned.filter(m=>!m.piece).length,7);
  for(const key of ["big","abbot","mayor","messenger","scarecrow"])if(p[key+"Left"]!==undefined)assert.equal(p[key+"Left"]+owned.filter(m=>m.piece===key).length+transfers.filter(q=>q.piece===key).length,1,key);
  if(p.builderLeft!==undefined)assert.equal(p.builderLeft+specials.filter(s=>s.playerId===p.id&&s.type==="builder").length+(state.pendingBuilder&&state.players[state.currentPlayerIndex].id===p.id?1:0),1);
  if(p.pigLeft!==undefined)assert.equal(p.pigLeft+specials.filter(s=>s.playerId===p.id&&s.type==="pig").length,1);
 }
 for(const cell of Object.values(state.board))for(const s of specialsAt(cell))assert.ok(followersAt(cell).some(m=>m.playerId===s.playerId&&m.segmentId===s.segmentId&&m.uid===s.followerUid));
 const towers=Object.values(state.board).filter(c=>c.towerFoundation);
 if(state.tower)assert.equal(state.tower.floorsLeft+towers.reduce((n,c)=>n+c.towerHeight,0),20);
 for(const t of towers){assert.ok(tileDefinition(state,t.tileId).towerFoundation);assert.ok(t.towerHeight<=5);assert.ok(followersAt(t).filter(m=>m.type==="tower").length<=1);}
 const d=state.fantasy?.dragon;
 if(d){let c=state.board[d.x+","+d.y];assert.ok(c);assert.equal(followersAt(c).length,0);assert.equal(specialsAt(c).length,0);}
 const f=state.fantasy?.fairy;if(f)assert.ok(followersAt(state.board[f.x+","+f.y]).some(m=>matchesFollowerReference(m,f)));
}
let games=0,replays=0,orientations=0,returns=0,pigs=0,fairies=0,watchmen=0,limitedGrowth=0,stolen=0,secretPairs=0,towerPairs=0,emptyFoundations=0,openRiver=0,personal=0,mandatory=0,passes=0,mayors=0,scarecrows=0,messengers=0,enclosures=0,conversions=0,transfers=0,transferMoves=0,portal=0;
const start=Number(process.env.CIVIC_START??0),selected=profiles.slice(start,process.env.CIVIC_LIMIT?start+Number(process.env.CIVIC_LIMIT):undefined);
for(const profile of selected){
 const seed=13,rand=seededRandom("modern-civic/"+seed+"/"+profile.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let s=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:"P"+i})),seed});
 let n=0;
 try{
 while(s.state.phase==="playing"){
  const old=s.state,decision=old.fantasy?dragonDecision(old):null,tower=old.tower?.pending,civic=old.civic.pending,actor=civic?.actorId??tower?.actorId??decision?.actorId??old.pendingPigChoices?.[0]?.actorId??old.pendingFairy?.actorId??old.players[old.currentPlayerIndex].id;
  assertConservation(old);
  const observation=publicOfficialState(s);assert.equal(observation.decisionActorId,actor);assert.equal(sampleOfficialLand(observation,"independent").deck.length,old.deck.length);
  if(old.towerDeck)assert.equal(sampleOfficialTower(observation,"independent").length,old.towerDeck.length);
  assert.ok(!("towerDeck" in observation)&&!("deck" in observation)&&!("hiddenRemoved" in observation));
  if(old.towerDeck?.length>1&&n%43===0){
    const changed={...old,towerDeck:[...old.towerDeck].reverse()},other=publicOfficialState({...s,state:changed});
    assert.deepEqual(other,observation);assert.deepEqual(sampleOfficialTower(other,"independent"),sampleOfficialTower(observation,"independent"));towerPairs++;
  }
  let action;
  if(civic?.kind==="personal"){const usePersonal=civic.mustPlace||(profile.playerCount%2!==0&&rand()<.035);action={usePersonal};if(usePersonal){personal++;if(civic.mustPlace)mandatory++;}else passes++;}
  else if(civic?.kind==="enclosure"){
    const d=choose(civic.decisions);const choice=d.kind==="mayor"?(d.options.length?choose(d.options):null):choose(d.options);
    action={civicEnclosure:{source:d.source,choice}};enclosures++;if(choice!==null&&choice!=="return")conversions++;
  }
  else if(civic?.kind==="transfer"){action={civicTransfer:rand()<.85?choose(civic.options):null};transfers++;if(action.civicTransfer)transferMoves++;}
  else if(civic?.kind==="follower"){
    const opts=getOfficialCivicOptions(old),choice=rand(),f={};
    const civicSpots=opts.meeples.filter(m=>["mayor","scarecrow","messenger"].includes(m.piece));
    if(opts.tower.watchmen.length&&choice<.22){f.towerAction={kind:"watch",...choose(opts.tower.watchmen)};watchmen++;}
    else if(opts.fantasy.portal?.length&&choice<.55){f.portalMeeple=choose(opts.fantasy.portal);portal++;}
    else if(civicSpots.length&&choice<.83)f.meeple=choose(civicSpots);
    else if(opts.meeples.length&&choice<.94)f.meeple=choose(opts.meeples);
    const special=getOfficialCivicOptions(old,f).specials;
    if(special.length&&choice<.9)f.special=choose(special);
    if(!f.towerAction&&!f.meeple&&!f.special&&!f.portalMeeple&&opts.recallAbbot&&choice<.2)f.recallAbbot=true;
    const piece=(f.meeple??f.portalMeeple)?.piece;if(piece==="mayor")mayors++;if(piece==="scarecrow")scarecrows++;if(piece==="messenger")messengers++;
    action={civicFollower:f};
  }
  else if(tower){assert.equal(tower.kind,"tower-growth");action={towerGrowth:tower.options.slice(0,tower.count)};limitedGrowth++;}
  else if(decision){if(decision.kind==="return-hoard"){action={dragonHoard:choose(decision.options)};returns++;}else{action={dragonDirection:choose(decision.options)};orientations++;}}
  else if(old.pendingPigChoices?.length){action={returnFarmer:rand()<.5};pigs++;}
  else if(old.pendingFairy){action={chooseFairy:rand()<.85?choose(old.pendingFairy.options):null};if(action.chooseFairy)fairies++;}
  else{
    const positions=getValidPlacements(old);assert.ok(positions.length,JSON.stringify(profile));
    const compact=positions.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8);action=choose(compact.length&&rand()<.9?compact:positions);
    if(n%43===0){
      assert.deepEqual(previewMove(old,action),previewMove(observation,action));
      if(old.hiddenRemoved&&old.deck.length){const changed=structuredClone(old),idx=old.deck.findIndex(id=>id!==old.hiddenRemoved[0]);if(idx>=0){[changed.deck[idx],changed.hiddenRemoved[0]]=[changed.hiddenRemoved[0],changed.deck[idx]];const other=publicOfficialState({...s,state:changed});assert.deepEqual(other,observation);assert.deepEqual(previewMove(other,action),previewMove(observation,action));secretPairs++;}}
    }
  }
  s=submitOfficialMove(s,actor,action);
  if(s.state.tower?.stolen?.tileId!==old.tower?.stolen?.tileId&&s.state.tower?.stolen)stolen++;
  if(++n>3000)throw new Error("Nonterminating civic game");
 }
 assertConservation(s.state);assert.ok(s.state.winnerIds.length);assert.ok(s.state.players.every(p=>p.townHallLeft===0));
 emptyFoundations+=s.state.tower?.emptyFoundationFallbacks??0;if(s.state.river?.openEndsAtExhaustion?.length)openRiver++;
 assert.deepEqual(replayOfficialSession(saveOfficialSession(s)),s);replays++;games++;
 if(games%24===0)console.log("progress",games);
 }catch(e){console.error("failed profile",profile,"step",n,"last action",s.history.at(-1), "state",s.state.civic,"fantasy",s.state.fantasy);throw e;}
}
if(!process.env.CIVIC_LIMIT)assert.ok(orientations&&returns&&pigs&&fairies&&watchmen&&limitedGrowth&&stolen&&secretPairs&&towerPairs&&personal&&mandatory&&passes&&mayors&&scarecrows&&messengers&&enclosures&&conversions&&transferMoves);
console.log({games,replays,orientations,returns,pigs,fairies,watchmen,limitedGrowth,stolen,secretPairs,towerPairs,emptyFoundations,openRiver,personal,mandatory,passes,mayors,scarecrows,messengers,enclosures,conversions,transfers,transferMoves,portal});

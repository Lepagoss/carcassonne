import assert from 'node:assert/strict';
import {getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,getOfficialJoustNominationOptions,previewMove,createOfficialBaseGame} from '../src/engine/index.js';
import {canRecallAbbot} from '../src/engine/game.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {enumerateModernJoustTraderCandidates,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {seededRandom} from '../src/engine/deck.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
import {joustRevealOptions} from '../src/engine/joust-protocol.js';
import {statueBonus} from '../src/engine/joust-rules.js';
const profiles=enumerateModernJoustTraderCandidates();assert.equal(profiles.length,18);assert.equal(new Set(await Promise.all(profiles.map(profileDigest))).size,18);assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['jousts-crests']}));assert.throws(()=>offlineProfile({...profiles[0],expansions:['jousts-crests','towers-thieves']}));
function conserve(s){const j=s.joust,counts=new Map([...tileDefinitions(s).values()].filter(t=>t.deckGroup!=='setup').map(t=>[t.id,t.count]));counts.set('D',counts.get('D')-1);
 for(const id of [...s.deck,...s.discardedTiles,...Object.values(s.board).filter(c=>!c.setup).map(c=>c.tileId),...j.stacks.flatMap(st=>st.prizes),...j.finalPrizes,...j.awarded.map(a=>a.tileId),...(j.heldLand?[j.heldLand]:[]),...(s.currentTileId&&!j.prizeActive?[s.currentTileId]:[])])counts.set(id,counts.get(id)-1);
 assert.ok([...counts].every(([_,n])=>n===0),JSON.stringify([...counts].filter(([_,n])=>n!==0)));
 assert.equal(j.stacks.reduce((n,st)=>n+st.landRemaining,0),s.deck.length);
 for(const p of s.players){const pieces=Object.values(s.board).flatMap(followersAt).filter(m=>m.playerId===p.id);assert.equal(p.meeplesLeft+pieces.filter(m=>!m.piece).length,7);for(const role of ['big','abbot'])if(p[role+'Left']!==undefined)assert.equal(p[role+'Left']+pieces.filter(m=>m.piece===role).length,1);const special=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);assert.equal(p.pigLeft+special.filter(m=>m.type==='pig').length,1);assert.equal(p.builderLeft+special.filter(m=>m.type==='builder').length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0)+(j.returnBuilderTo===p.id?1:0),1);
  const emblems=[...j.emblemsByPlayer[p.id],...j.nominations.filter(n=>n.playerId===p.id).map(n=>n.emblem),...(j.pending?.entries??[]).filter(n=>n.playerId===p.id).map(n=>n.emblem),...j.awarded.filter(n=>n.playerId===p.id&&n.emblem!==undefined).map(n=>n.emblem),...j.statues.filter(n=>n.playerId===p.id).map(n=>n.emblem),...j.discardedEmblems.filter(n=>n.playerId===p.id).map(n=>n.emblem)];assert.deepEqual(emblems.sort((a,b)=>a-b),[0,1,2,3,5]);}
}
let games=0,replays=0,nominations=0,reveals=0,prizes=0,statues=0,finalPrizes=0,turns=0,pigs=0,builders=0,pigChoices=0,bonusTurns=0;
for(const p of profiles.slice(0,Number(process.env.JTR_LIMIT??18))){const seed=19,rand=seededRandom('joust:'+seed+':'+p.playerCount),choose=xs=>xs[Math.floor(rand()*xs.length)];let session=createOfficialSession({...p,players:Array.from({length:p.playerCount},(_,i)=>({name:'P'+i})),seed});let n=0;
 try{while(session.state.phase==='playing'){
 const s=session.state;conserve(s);const pending=joustRevealOptions(s),pig=s.pendingPigChoices?.[0],actor=pending?.actorId??pig?.actorId??s.players[s.currentPlayerIndex].id,view=publicOfficialState(session),own=publicOfficialState(session,actor);assert.equal(view.decisionActorId,actor);assert.ok(view.joust.nominations.every(n=>n.emblem===undefined));assert.ok(view.joust.awarded.every(a=>a.tileId===undefined));assert.equal(sampleOfficialLand(view,'holdout').deck.length,view.knownLandDeckLength);assert.equal(sampleOfficialLand(own,'holdout').deck.length,own.knownLandDeckLength);
 let action;if(pig){action={returnFarmer:rand()<.5};pigChoices++;}
 else if(pending){const o=joustRevealOptions(s,actor);assert.ok(o.options.length);action={joustReveal:choose(o.options)};reveals++;}
 else{const options=getValidPlacements(s);assert.ok(options.length);const compact=options.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8),place=choose(compact.length&&rand()<.8?compact:options);action={...place,meeple:null};
  if(s.joust.prizeActive){assert.equal(view.currentTileId,null);assert.equal(own.currentTileId,s.currentTileId);assert.equal(getValidMeepleSpots(s,place).length,0);prizes++;if(s.joust.prizeActive.final)finalPrizes++;}else{const spots=getValidMeepleSpots(s,place);if(spots.length&&rand()<.93)action.meeple=choose(spots);if(!action.meeple&&canRecallAbbot(s,place)&&rand()<.5)action.recallAbbot=true;const specials=getValidSpecialSpots(s,action);if(specials.length&&rand()<.85){action.special=choose(specials);if(action.special.type==='pig')pigs++;else builders++;}if(s.bonusTurn)bonusTurns++;turns++;}
  const nom=getOfficialJoustNominationOptions(s,place,actor);if(nom.length&&rand()<.9){const pick=choose(nom);action.joustNomination={...pick,emblem:choose(pick.emblems)};nominations++;}
  if(n%31===0){assert.deepEqual(previewMove(s,action),previewMove({...s,deck:[...s.deck].reverse()},action));assert.throws(()=>previewMove(view,action),{code:'JOUST_BELIEF_REQUIRED'});}
 }
 session=submitOfficialMove(session,actor,action);if(++n>1500)throw new Error('Unbounded tournament game');
 }conserve(session.state);assert.ok(session.state.joust.finalResolved);assert.equal(session.state.joust.nominations.length,0);assert.equal(session.state.joust.awarded.length,0);for(const q of session.state.players)assert.equal(session.state.finalBreakdown[q.id].statues,statueBonus(session.state,q.id));statues+=session.state.joust.statues.length;assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);games++;replays++;
 }catch(e){console.error('Failed Joust profile',p,'decision',n,'last',session.history.at(-1), 'joust',session.state.joust);throw e;}
}
if(!process.env.JTR_LIMIT)assert.ok(nominations&&reveals&&prizes&&statues&&finalPrizes&&pigs&&builders&&pigChoices&&bonusTurns);console.log({games,replays,nominations,reveals,prizes,statues,finalPrizes,turns,pigs,builders,pigChoices,bonusTurns});

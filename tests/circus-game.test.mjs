import assert from 'node:assert/strict';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {enumerateCircusProfiles,enumerateCircusTraderProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {getValidPlacements,getValidMeepleSpots,getOfficialCircusOptions,getValidSpecialSpots,previewMove} from '../src/engine/index.js';
import {canRecallAbbot} from '../src/engine/game.js';
import {PERFORMANCE_INVENTORY} from '../src/engine/circus-rules.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {seededRandom} from '../src/engine/deck.js';
const profiles=process.env.CIR_TRADER?enumerateCircusTraderProfiles():enumerateCircusProfiles();assert.equal(profiles.length,72);const keys=new Set();for(const p of profiles)keys.add(await profileDigest(p));assert.equal(keys.size,72);
function conserve(s){
 const defs=tileDefinitions(s),counts=Object.fromEntries([...defs.values()].map(t=>[t.id,t.count]));if(s.river)counts.D--;
 for(const id of [...s.deck,...(s.river?.deck??[]),...s.discardedTiles,...Object.values(s.board).map(c=>c.tileId),...(s.currentTileId?[s.currentTileId]:[])])counts[id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 assert.deepEqual([...s.circus.deck,...(s.circus.active?[s.circus.active.value]:[]),...s.circus.revealed.map(r=>r.value)].sort((a,b)=>a-b),PERFORMANCE_INVENTORY.slice().sort((a,b)=>a-b));
 for(const p of s.players){const pieces=Object.values(s.board).flatMap(followersAt).filter(m=>m.playerId===p.id);assert.equal(p.meeplesLeft+pieces.filter(m=>!m.piece).length+s.circus.acrobats.filter(a=>a.playerId===p.id).length,s.ruleset.edition==='classic-2.1'?7:9);assert.equal(p.ringmasterLeft+pieces.filter(m=>m.piece==='ringmaster').length,1);if(p.bigLeft!==undefined)assert.equal(p.bigLeft+pieces.filter(m=>m.piece==='big').length,1);if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+pieces.filter(m=>m.piece==='abbot').length,1);const sp=Object.values(s.board).flatMap(specialsAt).filter(m=>m.playerId===p.id);if(p.pigLeft!==undefined)assert.equal(p.pigLeft+sp.filter(q=>q.type==="pig").length,1);if(p.builderLeft!==undefined)assert.equal(p.builderLeft+sp.filter(q=>q.type==="builder").length+(s.pendingBuilder&&s.players[s.currentPlayerIndex].id===p.id?1:0),1);}
}
let games=0,steps=0,acrobats=0,pyramids=0,shows=0,ringmasters=0,ringmasterReturns=0,previews=0,recalls=0,finalAcrobats=0,pigs=0,builders=0,pigChoices=0,bonusTurns=0;
for(const profile of profiles.slice(Number(process.env.CIR_START??0),Number(process.env.CIR_START??0)+Number(process.env.CIR_LIMIT??profiles.length))){
 assert.equal(offlineProfile(profile).trainingEligible,false);const seed='circus:'+JSON.stringify(profile),rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:'P'+i})),seed});
 let n=0;while(session.state.phase==='playing'){
  if(++n>500)throw new Error('Unbounded circus game');const s=session.state,v=publicOfficialState(session);conserve(s);assert.equal(v.circus.deck,undefined);assert.equal(v.circus.active?.value,undefined);assert.equal(sampleOfficialLand(v,'holdout').deck.length,s.deck.length);
  if(s.pendingPigChoices?.length){session=submitOfficialMove(session,v.decisionActorId,{returnFarmer:rand()<.5});pigChoices++;steps++;for(const e of session.state.lastEvents){if(e.type==="circus_scored")shows++;}continue;}
  if(s.bonusTurn)bonusTurns++;const choices=getValidPlacements(s);assert.ok(choices.length);const compact=choices.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8);let action=choose(compact.length&&rand()<.8?compact:choices),o=getOfficialCircusOptions(s,action);
  if(!o.pyramids.length&&s.players[s.currentPlayerIndex].meeplesLeft>0&&rand()<.6)for(const p of [action,...Array.from({length:6},()=>choose(choices))]){const opts=getOfficialCircusOptions(s,p);if(opts.acrobats.length){action=p;o=opts;break;}}
  if(o.pyramids.length&&rand()<.88){action={...action,scorePyramid:choose(o.pyramids)};pyramids++;}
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
console.log(JSON.stringify({games,steps,acrobats,pyramids,shows,ringmasters,ringmasterReturns,previews,recalls,finalAcrobats,pigs,builders,pigChoices,bonusTurns}));

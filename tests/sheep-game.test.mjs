import assert from 'node:assert/strict';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {getOfficialSheepOptions,getValidPlacements,previewMove} from '../src/engine/index.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {enumerateSheepProfiles,enumerateSheepRiverInnsProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {seededRandom} from '../src/engine/deck.js';
import {followersAt} from '../src/engine/pieces.js';
import {FLOCK_INVENTORY,sheepTurnPlan} from '../src/engine/sheep-rules.js';
const profiles=process.env.SH_COMBINED?enumerateSheepRiverInnsProfiles():enumerateSheepProfiles();assert.equal(profiles.length,process.env.SH_COMBINED?56:16);assert.equal(new Set(await Promise.all(profiles.map(profileDigest))).size,profiles.length);
let games=0,steps=0,placements=0,shepherds=0,grows=0,herds=0,wolves=0,geese=0,hills=0,naked=0,vineyards=0,previews=0,recalls=0;
function conserve(s){
 const defs=tileDefinitions(s),counts=Object.fromEntries([...defs.values()].map(t=>[t.id,t.count]));
 if(s.river)counts.D--;
 for(const id of [...s.deck,...(s.river?.deck??[]),...s.discardedTiles,...s.sheep.coveredHillCards,...Object.values(s.board).map(c=>c.tileId),...(s.currentTileId?[s.currentTileId]:[])])counts[id]--;
 for(const [id,n] of Object.entries(counts))assert.equal(n,0,id);
 assert.deepEqual([...s.sheep.bag,...s.sheep.shepherds.flatMap(h=>h.tokens)].sort((a,b)=>a-b),FLOCK_INVENTORY.slice().sort((a,b)=>a-b));
 for(const p of s.players){const pieces=Object.values(s.board).flatMap(followersAt).filter(m=>m.playerId===p.id);assert.equal(p.meeplesLeft+pieces.filter(m=>!m.piece).length,7);assert.equal(p.shepherdLeft+s.sheep.shepherds.filter(h=>h.playerId===p.id).length,1);if(p.abbotLeft!==undefined)assert.equal(p.abbotLeft+pieces.filter(m=>m.piece==='abbot').length,1);if(p.bigLeft!==undefined)assert.equal(p.bigLeft+pieces.filter(m=>m.piece==='big').length,1);}
}
for(const profile of profiles.slice(Number(process.env.SH_START??0),Number(process.env.SH_START??0)+Number(process.env.SH_LIMIT??profiles.length)))for(const i of process.env.SH_COMBINED?[1]:[1,2]){
 assert.equal(offlineProfile(profile).trainingEligible,false);const seed='sheep:'+JSON.stringify(profile)+':'+i,rand=seededRandom(seed),choose=xs=>xs[Math.floor(rand()*xs.length)];
 let session=createOfficialSession({...profile,players:Array.from({length:profile.playerCount},(_,i)=>({name:'P'+i})),seed});
 let n=0;
 while(session.state.phase==='playing'){
  if(++n>1500)throw new Error('Unbounded sheep session');const s=session.state;conserve(s);const v=publicOfficialState(session);assert.equal(v.sheep.bag,undefined);assert.equal(v.sheep.seed,undefined);assert.equal(v.sheep.coveredHillCards,undefined);assert.equal(sampleOfficialLand(v,'holdout').deck.length,s.deck.length);
  const opt=getOfficialSheepOptions(s),actor=v.decisionActorId;let action;
  if(opt?.kind==='follower'){
   if(opt.shepherds.length&&rand()<.77){action={sheepFollower:{shepherd:choose(opt.shepherds)}};shepherds++;}
   else if(opt.recallAbbot&&rand()<.35){action={sheepFollower:{recallAbbot:true}};recalls++;}
   else action={sheepFollower:{meeple:opt.meeples.length&&rand()<.85?choose(opt.meeples):null}};
  }else if(opt?.kind==='flock'){const choice=opt.options.includes('grow')&&rand()<.65?'grow':'herd';action={sheepChoice:choice};if(choice==='grow')grows++;else herds++;}
  else {
   const choices=getValidPlacements(s);assert.ok(choices.length);const compact=choices.filter(p=>Math.abs(p.x)+Math.abs(p.y)<8);action=choose(compact.length&&rand()<.8?compact:choices);placements++;
   if(s.sheep.shepherds.some(h=>h.playerId===actor)&&rand()<.7){
    for(const a of [action,...Array.from({length:10},()=>choose(choices))]){const next=structuredClone(s);next.board[a.x+','+a.y]={tileId:s.currentTileId,...a,meeple:null};if(sheepTurnPlan(s,next,a,actor).choice){action=a;break;}}
   }
   if(n%31===0){assert.deepEqual(previewMove(s,action),previewMove(v,action));assert.deepEqual(previewMove(s,action),previewMove({...s,sheep:{...s.sheep,bag:[...s.sheep.bag].reverse()}},action));previews++;}
  }
  try{session=submitOfficialMove(session,actor,action);}catch(error){console.error('failed',profile,n,action,s.currentTileId,opt);throw error;}
  const ev=session.state.lastEvents;let same=0;while(same<s.lastEvents.length&&same<ev.length&&JSON.stringify(s.lastEvents[same])===JSON.stringify(ev[same]))same++;
  for(const e of ev.slice(same)){if(e.type==='flock_wolf')wolves++;if(e.type==='flock_herded')geese+=e.geese;if(e.type==='hill_covered')hills++;if(e.type==='hill_without_cover')naked++;if(e.type==='feature_scored'&&['monastery','garden'].includes(e.featureType)&&e.points>9)vineyards++;}
  steps++;
 }
 conserve(session.state);if(session.state.river)assert.equal(session.state.river.tip,null);assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);games++;console.log('passed',seed);
}
console.log(JSON.stringify({games,steps,placements,shepherds,grows,herds,wolves,geese,hills,naked,vineyards,previews,recalls}));

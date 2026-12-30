import assert from 'node:assert/strict';
import {createOfficialBaseGame,getScores,getFeatureInfo} from '../src/engine/index.js';
import {barnFinalBonus} from '../src/engine/civic-rules.js';
import {addSpecial} from '../src/engine/pieces.js';
import {offlineProfile} from '../src/engine/official-profile.js';
const setup={edition:'classic-2.1',expansions:['count-king-robber'],classicSixMode:'river-only',classicStart:'river-ii',experimentalClassicRiverII:true};
assert.throws(()=>createOfficialBaseGame({...setup,experimentalClassicRiverII:false}),RangeError);
assert.throws(()=>offlineProfile({...setup,playerCount:2,experimentalClassicRiverII:false}),RangeError);
const make=(modules=[])=>createOfficialBaseGame({...setup,expansions:[...setup.expansions,...modules],experimentalClassicAbbeyEnd:true,seed:4});
const cell=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
for(const enabled of [false,true]){
 const s=make(enabled?['inns-cathedrals']:[]);s.board={'0,0':cell(0,0,'RIID'),'-1,0':cell(-1,0,'A',3),'1,0':cell(1,0,'A',1)};
 const info=getFeatureInfo(s,{x:0,y:0,segmentId:'r1'});assert.equal(info.complete,true);assert.equal(info.points,enabled?6:3);
}
for(const enabled of [false,true]){
 const s=make(enabled?['traders-builders','abbey-mayor']:[]);s.board={'0,0':cell(0,0,'RIIF',0,{playerId:'p1',type:'field',segmentId:'f2'}),'1,0':cell(1,0,'E'),'1,-1':cell(1,-1,'E',2)};s.players[0].meeplesLeft--;
 assert.equal(getScores(s).byPlayer.p1.pending.fields,enabled?4:3);
 if(enabled){addSpecial(s.board['0,0'],{playerId:'p1',type:'pig',segmentId:'f2'});assert.equal(getScores(s).byPlayer.p1.pending.fields,5);s.civic.barns=[{playerId:'p1',anchor:{x:0,y:0,segmentId:'f2'}}];assert.equal(barnFinalBonus(s,'p1'),5);}
}
console.log('River II provisional gate, inn on/off, pigsty with/without own pig and barn checked.');
import {getValidPlacements,applyMove,getValidMeepleSpots} from '../src/engine/index.js';
import {seededRandom} from '../src/engine/deck.js';
import {tileDefinition} from '../src/engine/tile-registry.js';
const stats=[];
for(const combined of [false,true]){
 let discards=0,openEnds=0,volcanicTurns=0,discardedVolcano=0;
 for(let seed=0;seed<300;seed++){
  let s=createOfficialBaseGame({...setup,expansions:combined?['count-king-robber','river']:['count-king-robber'],classicStart:combined?'river-i-ii':'river-ii',seed});
  const rand=seededRandom('river-ii-choices:'+seed);let rounds=0;
  while(tileDefinition(s,s.currentTileId)?.deckGroup==='river'||tileDefinition(s,s.currentTileId)?.expansion==='river'){
   const id=s.currentTileId,options=getValidPlacements(s);assert.ok(options.length);const move=options[Math.floor(rand()*options.length)],actor=s.currentPlayerIndex;
   if(id==='RIIL'){assert.equal(getValidMeepleSpots(s,move).length,0);assert.throws(()=>applyMove(s,{...move,meeple:{type:'field',segmentId:'f1'}}),{code:'FORBIDDEN_VOLCANO'});}
   s=applyMove(s,{...move,meeple:null});if(id==='RIIL'){assert.equal(s.currentPlayerIndex,actor);volcanicTurns++;}if(++rounds>22)throw new Error('Unbounded River II');
  }
  const riverDiscards=s.discardedTiles.filter(t=>tileDefinition(s,t)?.deckGroup==="river"||tileDefinition(s,t)?.expansion==="river");discards+=riverDiscards.length;discardedVolcano+=s.discardedTiles.filter(t=>t==='RIIL').length;if(s.river.openEndsAtExhaustion?.length)openEnds++;
  assert.equal(s.river.deck.length,0);assert.equal(s.river.tip,null);assert.equal(Object.keys(s.board).length+riverDiscards.length,combined?22:12);
 }
 assert.equal(volcanicTurns+discardedVolcano,300);stats.push({combined,discards,openEnds,volcanicTurns,discardedVolcano});
}
console.log('600 authoritative start sequences under provisional fallback:',stats);

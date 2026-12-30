import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getValidPlacements,getValidMeepleSpots,getRemainingTiles,getScores,getFeatureInfo,previewMove,getValidSpecialSpots} from '../src/engine/index.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {offlineProfile} from '../src/engine/official-profile.js';
import {seededRandom} from '../src/engine/deck.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=edition=>createOfficialBaseGame({edition,experimentalBridgeOnly:true,seed:1});
let state=fresh('modern-2025');state.board={'0,0':p(0,0,'A')};state.currentTileId='B';state.deck=['A','A'];
let m=getValidPlacements(state).find(p=>p.x===0&&p.y===1&&p.rotation===0&&p.bridge?.axis==='NS');assert.ok(m);
assert.throws(()=>applyMove(state,{x:0,y:1,rotation:0}));assert.throws(()=>applyMove(state,{...m,bridge:{...m.bridge,axis:'EW'}}));
assert.ok(getValidMeepleSpots(state,m).some(s=>s.segmentId==='bridge'));
const before=structuredClone(state),move={...m,meeple:{type:'road',segmentId:'bridge'}},preview=previewMove(state,move);
assert.deepEqual(state,before);assert.equal(preview.board['0,1'].tileId,'B~bridge-NS');assert.equal(preview.buildings.bridgesLeft,11);
state=applyMove(state,move);assert.equal(state.board['0,1'].tileId,'B~bridge-NS');assert.equal(state.buildings.bridgesLeft,11);
assert.equal(getFeatureInfo(state,{x:0,y:1,segmentId:'bridge'}).points,2);
assert.equal(state.lastMove.bridge.baseTileId,'B');assert.equal(state.lastEvents.filter(e=>e.type==='bridge_built').length,1);
state=applyMove(state,{x:0,y:2,rotation:2,meeple:null});
assert.equal(state.players[0].score,5);assert.equal(state.players[0].meeplesLeft,7);assert.equal(getFeatureInfo(state,{x:0,y:1,segmentId:'bridge'}).points,5);
// Existing tile overlay in C2 is atomic and does not change physical inventory.
state=fresh('classic-2.1');state.board={'0,0':p(0,0,'B')};state.currentTileId='A';state.deck=['A','A'];
m=getValidPlacements(state).find(p=>p.x===0&&p.y===1&&p.rotation===2&&p.bridge?.x===0&&p.bridge?.y===0&&p.bridge?.axis==='NS');assert.ok(m);
const move2={...m,meeple:{type:'road',segmentId:'r1'}};
const prev=previewMove(state,move2);state=applyMove(state,move2);assert.deepEqual(prev.board,state.board);assert.equal(state.players[0].bridgesLeft,2);
assert.equal(state.board['0,0'].tileId,'B~bridge-NS');
assert.equal(getRemainingTiles(state).B,3);assert.ok(!Object.hasOwn(getRemainingTiles(state),'B~bridge-NS'));
assert.equal(getFeatureInfo(state,{x:0,y:0,segmentId:'bridge'}).points,2);
state=applyMove(state,{x:0,y:-1,rotation:0,meeple:null});assert.equal(state.players[0].score,3);
// Publisher FAQ: existing modern builder is triggered by extending road with bridge.
state=createOfficialBaseGame({edition:'modern-2025',expansions:['traders-builders'],experimentalBridgeOnly:true,seed:1});
state.board={'0,0':p(0,0,'A',0,{playerId:'p1',type:'road',segmentId:'r1'})};state.board['0,0'].special={type:'builder',playerId:'p1',segmentId:'r1'};state.players[0].meeplesLeft--;state.players[0].builderLeft=0;
state.currentTileId='B';state.deck=['A','A'];
m=getValidPlacements(state).find(p=>p.x===0&&p.y===1&&p.rotation===0&&p.bridge?.axis==='NS');
assert.ok(m);assert.ok(!getValidMeepleSpots(state,m).some(s=>s.segmentId==='bridge'));state=applyMove(state,{...m,meeple:null});
assert.equal(state.bonusTurn,true);assert.equal(state.currentPlayerIndex,0);assert.equal(state.players[0].builderLeft,1);
assert.ok(state.lastEvents.some(e=>e.type==='builder_triggered'));
// Public state, replay, supply and deck accounting through complete seeded games.
let games=0,bridges=0;
for(const edition of ['classic-2.1','modern-2025'])for(const players of [2,3,4,5])for(const mask of [0,1,2,3]){
 const expansions=['abbot','traders-builders'].filter((_,i)=>mask&(1<<i));
 const random=seededRandom(edition+players+mask),names=Array.from({length:players},(_,i)=>({name:'P'+i}));
 let session=createOfficialSession({edition,experimentalBridgeOnly:true,expansions,players:names,seed:edition+players+mask});
 const initial=publicOfficialState(session);assert.equal(Object.keys(initial.publicUnseenLand).some(k=>k.includes('~bridge')),false);
 for(let turn=0;session.state.phase==='playing'&&turn<120;turn++){
  const s=session.state,id=s.players[s.currentPlayerIndex].id,choices=getValidPlacements(s);
  assert.ok(choices.length);const options=choices.filter(p=>p.bridge),pool=options.length?options:choices;
  const pick=pool[Math.floor(random()*pool.length)],spots=getValidMeepleSpots(s,pick);
  const road=spots.find(p=>p.segmentId==='bridge');
  const meeple=road??(spots.length&&random()<0.45?spots[Math.floor(random()*spots.length)]:null);
  const count0=s.buildings.bridges.length;
  session=submitOfficialMove(session,id,{...pick,meeple});
  const now=session.state;
  if(pick.bridge){assert.equal(now.buildings.bridges.length,count0+1);bridges++;}
  else assert.equal(now.buildings.bridges.length,count0);
  assert.ok(Object.values(getRemainingTiles(now)).every(n=>Number.isSafeInteger(n)&&n>=0));
  const view=publicOfficialState(session,id);assert.ok(view.buildings);
  if(now.phase==='playing')assert.equal(sampleOfficialLand(view,turn).deck.length,now.deck.length);
  const defs=tileDefinitions(now);
  assert.ok(Object.values(now.board).every(c=>defs.has(c.tileId)));
 }
 assert.equal(session.state.phase,'finished');
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);
 assert.ok(session.state.buildings.bridges.length);
 games++;
}
assert.throws(()=>offlineProfile({edition:'classic-2.1',expansions:[],playerCount:2,experimentalBridgeOnly:true}));
assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['river'],experimentalBridgeOnly:true}));
assert.throws(()=>applyMove(createOfficialBaseGame({edition:'modern-2025'}),{x:0,y:1,rotation:0,bridge:{x:0,y:1,axis:'NS'}}));
console.log(games+' complete sandbox games/replays, '+bridges+' actual bridges, physical inventory and public sample conservation; #8 profile not admitted.');

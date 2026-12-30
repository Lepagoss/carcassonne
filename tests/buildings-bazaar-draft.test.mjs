import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,applyOfficialBazaarDecision,getValidPlacements} from '../src/engine/index.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {enumerateBuildingsBazaarDraftProfiles,offlineProfile,profileDigest} from '../src/engine/official-profile.js';
import {seededRandom} from '../src/engine/deck.js';
const p=(x,y,tileId,rotation=0)=>({x,y,tileId,rotation,meeple:null});
const selection={edition:'classic-2.1',expansions:['bridges-castles-bazaars'],experimentalBuildings:true,classicBazaarMode:'draft',seed:1};
let s=createOfficialBaseGame({...selection,players:[{name:'a'},{name:'b'},{name:'c'}]});s.board={'0,0':p(0,0,'B')};s.currentTileId='CBA';s.deck=['E','B','A','B','A'];s=applyMove(s,{x:0,y:1,rotation:0});
assert.equal(s.bazaar.pending.kind,'draft');assert.equal(s.bazaar.pending.actorId,'p2');assert.throws(()=>applyOfficialBazaarDecision(s,'p2',{cardId:0,bid:0}));
for(const id of ['p2','p3','p1']){
 assert.equal(s.bazaar.pending.actorId,id);const previous=s.players.map(p=>p.score),choice=s.bazaar.pending.options[0];
 s=applyOfficialBazaarDecision(s,id,{cardId:choice.cardId});
 assert.equal(s.currentTileId,choice.tileId);assert.equal(s.players[s.currentPlayerIndex].id,id);assert.deepEqual(s.players.map(p=>p.score),previous);assert.equal(s.bazaar.pending,null);
 s=applyMove(s,getValidPlacements(s).find(q=>!q.bridge));
}
assert.equal(s.bazaar,undefined);assert.equal(s.players[s.currentPlayerIndex].id,'p2');
assert.equal((await profileDigest({...selection,playerCount:2}))===(await profileDigest({...selection,classicBazaarMode:'auction',playerCount:2})),false);
assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['castles-bridges'],experimentalBuildings:true,classicBazaarMode:'draft'}));
// Base-only full matches: choose and place the selected public card before
// the next player chooses, conserving the hidden deck and replay history.
for(const players of [2,3,4,5]){
 const rand=seededRandom('draft'+players),choose=x=>x[Math.floor(rand()*x.length)];
 let session=createOfficialSession({...selection,players:Array.from({length:players},(_,i)=>({name:'P'+i})),seed:players});
 while(session.state.phase==='playing'){
  const st=session.state,view=publicOfficialState(session);assert.equal(sampleOfficialLand(view,players).deck.length,st.deck.length);
  const a=st.buildings.pending?{castleAction:st.buildings.pending.kind==='classic-castle'?{build:true}:{featureKey:st.buildings.pending.options[0].key}}:st.bazaar?.pending?{bazaarAction:{cardId:choose(st.bazaar.pending.options).cardId}}:choose(getValidPlacements(st));
  session=submitOfficialMove(session,view.decisionActorId,a);
 }
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);
}
assert.equal(enumerateBuildingsBazaarDraftProfiles().length,576);
console.log('Official German no-bidding Bazaar variant: immediate sequential draft, no score transfers, four complete base matches and exact replays.');

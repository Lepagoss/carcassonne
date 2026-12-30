import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,applyOfficialClassicCastleDecision,applyOfficialBazaarDecision,getValidPlacements,getValidMeepleSpots,getValidSpecialSpots,getRemainingTiles,getScores,previewMove} from '../src/engine/index.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {offlineProfile} from '../src/engine/official-profile.js';
import {seededRandom} from '../src/engine/deck.js';
import {followersAt} from '../src/engine/pieces.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=(extra=[],players=2)=>createOfficialBaseGame({edition:'classic-2.1',expansions:['bridges-castles-bazaars',...extra],experimentalBuildings:true,seed:1,players:Array.from({length:players},(_,i)=>({name:'P'+i}))});
let s=fresh();s.board={'0,0':p(0,0,'E',0,{playerId:'p2',type:'city',segmentId:'c1'})};s.players[1].meeplesLeft--;s.currentTileId='E';s.deck=['B','A','A'];
let m={x:0,y:-1,rotation:2},t=applyMove(s,m);assert.equal(t.buildings.pending.actorId,'p2');assert.equal(t.currentTileId,null);assert.throws(()=>applyOfficialClassicCastleDecision(t,'p1',{build:true}));
let declined=applyOfficialClassicCastleDecision(t,'p2',{build:false});assert.equal(declined.players[1].score,4);assert.equal(declined.players[1].meeplesLeft,7);
s=applyOfficialClassicCastleDecision(t,'p2',{build:true});assert.equal(s.players[1].score,0);assert.equal(s.players[1].meeplesLeft,6);assert.equal(s.players[1].castlesLeft,2);
assert.equal(s.buildings.castles.length,1);assert.equal(s.board['0,0'].meeple,null);
// Later unclaimed road in the fief pays the castle; its city underneath is not
// a normal scored feature. Farmer's connected field counts the castle as 4.
s.board['1,-1']=p(1,-1,'A');s.board['-1,0']=p(-1,0,'B',0,{playerId:'p1',type:'field',segmentId:'f1'});s.players[0].meeplesLeft--;
s.currentTileId='A';s.deck=['B'];assert.equal(getScores(s).byPlayer.p1.pending.fields,4);
s=applyMove(s,{x:1,y:0,rotation:2});assert.equal(s.players[1].score,2);assert.equal(s.players[1].meeplesLeft,7);
// Explicit owner choice for two simultaneously closed roads in a fief.
s=applyOfficialClassicCastleDecision(t,'p2',{build:true});s.board['1,-2']=p(1,-2,'A');s.board['1,0']=p(1,0,'A',2);s.currentTileId='CBC';s.deck=['B'];
s=applyMove(s,{x:1,y:-1,rotation:0});assert.equal(s.buildings.pending.kind,'classic-castle-score');assert.equal(s.buildings.pending.actorId,'p2');assert.equal(s.buildings.pending.options.length,2);
s=applyOfficialClassicCastleDecision(s,'p2',{featureKey:s.buildings.pending.options[0].key});assert.equal(s.players[1].score,2);
assert.equal(s.buildings.castles[0].figure,null);
// Auction triggers after scoring, preview cannot reveal future cards. First
// award is sold to host, but German rule placement begins at next seat.
s=fresh([],3);s.board={'0,0':p(0,0,'B')};s.currentTileId='CBA';s.deck=['A','E','B','B','A'];
m={x:0,y:1,rotation:0};const preview=previewMove(s,m);assert.ok(preview.events.some(e=>e.type==='bazaar_pending'));assert.ok(!preview.events.some(e=>e.type==='bazaar_started'));
s=applyMove(s,m);assert.equal(s.bazaar.pending.actorId,'p2');assert.equal(s.bazaar.cards.length,3);assert.equal(s.deck.length,2);
s=applyOfficialBazaarDecision(s,'p2',{cardId:0,bid:0});s=applyOfficialBazaarDecision(s,'p3',{bid:null});s=applyOfficialBazaarDecision(s,'p1',{bid:3});s=applyOfficialBazaarDecision(s,'p2',{buy:false});
assert.equal(s.bazaar.pending.actorId,'p3');s=applyOfficialBazaarDecision(s,'p3',{cardId:1,bid:0});s=applyOfficialBazaarDecision(s,'p2',{bid:null});
assert.equal(s.bazaar.ready,true);assert.equal(s.players[s.currentPlayerIndex].id,'p2');assert.equal(s.bazaar.awards[0].playerId,'p1');assert.equal(s.players[0].score,-3);assert.equal(s.players[1].score,3);
for(const expected of ['p2','p3','p1']){assert.equal(s.players[s.currentPlayerIndex].id,expected);m=getValidPlacements(s).find(p=>!p.bridge);assert.ok(m);s=applyMove(s,m);}
assert.equal(s.bazaar,undefined);assert.equal(s.players[s.currentPlayerIndex].id,'p2');
// Host builder is preserved across the entire auction, then receives the
// deferred continuation before normal play resumes.
s=fresh(['traders-builders']);s.board={'0,0':p(0,0,'A',0,{playerId:'p1',type:'road',segmentId:'r1'})};s.board['0,0'].special={type:'builder',playerId:'p1',segmentId:'r1'};s.players[0].meeplesLeft--;s.players[0].builderLeft=0;s.currentTileId='CBC';s.deck=['B','E','A','B'];
s=applyMove(s,{x:0,y:1,rotation:0});assert.equal(s.bazaar.hostBonus,true);
s=applyOfficialBazaarDecision(s,'p2',{cardId:0,bid:0});s=applyOfficialBazaarDecision(s,'p1',{bid:null});
assert.equal(s.players[s.currentPlayerIndex].id,'p2');
for(const id of ['p2','p1']){assert.equal(s.players[s.currentPlayerIndex].id,id);s=applyMove(s,getValidPlacements(s).find(p=>!p.bridge));}
assert.equal(s.bazaar,undefined);assert.equal(s.players[s.currentPlayerIndex].id,'p1');assert.equal(s.bonusTurn,true);s=applyMove(s,getValidPlacements(s).find(p=>!p.bridge));assert.equal(s.players[s.currentPlayerIndex].id,'p2');
s=fresh();s.board={'0,0':p(0,0,'X')};s.currentTileId='B';s.deck=['X'];assert.ok(getValidPlacements(s).every(p=>p.bridge));
const n=s.turnNumber;let discard=applyMove(s,{discardBridgeOnly:true});assert.equal(discard.turnNumber,n);assert.equal(discard.currentPlayerIndex,0);assert.equal(discard.currentTileId,'X');assert.ok(discard.discardedTiles.includes('B'));assert.equal(discard.players[0].bridgesLeft,3);
assert.throws(()=>applyMove(discard,{discardBridgeOnly:true}));
assert.equal(offlineProfile({edition:'classic-2.1',expansions:['bridges-castles-bazaars'],playerCount:2,experimentalBuildings:true}).trainingEligible,false);
let games=0,bridges=0,castles=0,auctions=0,bids=0,castlePays=0,bonusInAuction=0;
for(const players of (process.env.BUILDINGS_INNS?[2,3,4,5,6]:[2,3,4,5]))for(const mask of [0,1,2,3]){
 if(process.env.BUILDINGS_LIMIT&&games>=Number(process.env.BUILDINGS_LIMIT))continue;
 const expansions=['bridges-castles-bazaars',...['abbot','traders-builders'].filter((_,i)=>mask&(1<<i)),...(process.env.BUILDINGS_INNS?['inns-cathedrals']:[]),...(process.env.BUILDINGS_RIVER?['river']:[])],seed='CB'+players+mask,random=seededRandom(seed),names=Array.from({length:players},(_,i)=>({name:'P'+i}));
 let session=createOfficialSession({edition:'classic-2.1',experimentalBuildings:true,expansions,players:names,seed,...(process.env.BUILDINGS_DRAFT?{classicBazaarMode:'draft'}:{})});
 for(let step=0;session.state.phase==='playing'&&step<1000;step++){
  const z=session.state;
  if(z.buildings.pending){
   const q=z.buildings.pending,id=q.actorId,action=q.kind==='classic-castle'?{build:true}:{featureKey:q.options.reduce((best,p)=>p.points>best.points?p:best).key};
   session=submitOfficialMove(session,id,{castleAction:action});if(action.build)castles++;
  }else if(z.bazaar?.pending){
   const q=z.bazaar.pending,id=q.actorId;let action;
   if(q.kind==='draft')action={cardId:q.options[Math.floor(random()*q.options.length)].cardId};
   else if(q.kind==='choose')action={cardId:q.options[Math.floor(random()*q.options.length)].cardId,bid:Math.floor(random()*3)};
   else if(q.kind==='bid'){action={bid:random()<0.45?q.bid+1:null};bids++;}
   else action={buy:random()<0.55};
   session=submitOfficialMove(session,id,{bazaarAction:action});
  }else{
   const id=z.players[z.currentPlayerIndex].id,choices=getValidPlacements(z);assert.ok(choices.length,'no choices');
   const options=choices.filter(p=>p.bridge),pool=options.length&&random()<0.5?options:choices,pick=pool[Math.floor(random()*pool.length)],spots=getValidMeepleSpots(z,pick);
   const city=spots.find(p=>p.type==='city'),meeple=city&&random()<0.6?city:spots.length&&random()<0.45?spots[Math.floor(random()*spots.length)]:null;
   const move={...pick,meeple};
   if(!meeple&&expansions.includes('traders-builders')){const special=getValidSpecialSpots(z,move);if(special.length&&random()<0.7)move.special=special.find(p=>p.type==='builder')??special[0];}
   session=submitOfficialMove(session,id,move);if(pick.bridge)bridges++;
   if(!z.bazaar&&session.state.bazaar)auctions++;
   if(z.bazaar?.active?.mode!=='bonus'&&session.state.bazaar?.active?.mode==='bonus')bonusInAuction++;
  }
  const now=session.state;
  if(now.lastEvents.some(e=>e.type==='classic_castle_scored'))castlePays++;
  for(const player of now.players){const pieces=Object.values(now.board).flatMap(followersAt).filter(p=>p.playerId===player.id&&!p.piece).length,castled=now.buildings.castles.filter(c=>c.figure?.playerId===player.id&&!c.figure.piece).length;assert.equal(player.meeplesLeft+pieces+castled,7);if(expansions.includes("inns-cathedrals"))assert.equal(player.bigLeft+Object.values(now.board).flatMap(followersAt).filter(p=>p.playerId===player.id&&p.piece==="big").length+now.buildings.castles.filter(c=>c.figure?.playerId===player.id&&c.figure.piece==="big").length,1);}
  const initialSupply=players<=4?3:2;
  for(const player of now.players){assert.equal(player.bridgesLeft+now.buildings.bridges.filter(b=>b.playerId===player.id).length,initialSupply);assert.equal(player.castlesLeft+now.buildings.castles.filter(c=>c.ownerId===player.id).length,initialSupply);}
  assert.ok(Object.values(getRemainingTiles(now)).every(n=>Number.isSafeInteger(n)&&n>=0),seed+' inventory step '+step);
  const view=publicOfficialState(session);assert.equal(view.decisionActorId,now.buildings.pending?.actorId??now.bazaar?.pending?.actorId??now.players[now.currentPlayerIndex].id);
  if(now.phase==='playing')assert.equal(sampleOfficialLand(view,step).deck.length,now.deck.length);
 }
 if(process.env.BUILDINGS_RIVER)assert.equal(session.state.river.tip,null);assert.equal(session.state.phase,'finished',seed);assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);games++;
}
if(!process.env.BUILDINGS_LIMIT)assert.ok(bridges>0&&castles>0&&auctions>0&&(bids>0||process.env.BUILDINGS_DRAFT)&&castlePays>0);
console.log(games+' classic #8 games/replays, '+bridges+' bridges, '+castles+' castles, '+auctions+' auctions, '+bids+' bids, '+castlePays+' castle payout observations, '+bonusInAuction+' auctioned builder continuations; standard profiles only.');

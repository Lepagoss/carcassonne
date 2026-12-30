import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getOfficialSheepOptions,applyMove,applyOfficialSheepFollower} from '../src/engine/index.js';
import {inspectFeatures} from '../src/engine/scoring.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
let s=createOfficialBaseGame({edition:'modern-2025',expansions:['sheep-shepherds','river','inns-cathedrals'],experimentalSheep:true,seed:1,players:Array.from({length:6},(_,i)=>({name:'P'+i}))});
assert.equal([...s.river.deck,s.currentTileId,...Object.values(s.board).map(c=>c.tileId)].filter(id=>id==='MSHR').length,1);
let saw=false;
while(s.river.tip){
 const actor=s.players[s.currentPlayerIndex].id,old=s.currentTileId,placement=getValidPlacements(s)[0];assert.ok(placement);
 const staged=applyMove(s,placement);assert.ok(staged.sheep.stage.riverBefore.tip);const opts=getOfficialSheepOptions(staged);assert.equal(opts.actorId,actor);assert.equal(opts.kind,'follower');
 if(old==='MSHR'){saw=true;assert.ok(opts.meeples.some(m=>m.type==='monastery'&&m.piece==='big'));assert.ok(opts.shepherds.length);}
 s=applyOfficialSheepFollower(staged,actor,{});
}
assert.equal(saw,true);assert.equal(Object.values(s.board).filter(c=>c.tileId==='MSHR').length,1);
s=createOfficialBaseGame({edition:'classic-2.1',expansions:['hills-sheep','inns-cathedrals'],experimentalSheep:true,seed:1});
s.board={'0,0':p(0,0,'CSHA',0,{playerId:'p1',type:'field',segmentId:'f1',piece:'big'}),'1,0':p(1,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'}),'2,0':p(2,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'})};s.players[0].bigLeft=0;s.players[1].meeplesLeft-=2;
const field=[...inspectFeatures(s)].find(f=>f.type==='field'&&f.followers.length===3);assert.ok(field);assert.deepEqual(field.playerIds,['p1']);
console.log('Modern geese River bend drawn/placed exactly once and six-player big meeple options; classic big follower hill tie.');

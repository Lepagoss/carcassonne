import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getOfficialSheepOptions,applyOfficialSheepFollower} from '../src/engine/index.js';
import {specialsAt} from '../src/engine/pieces.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
function fresh(edition){const s=createOfficialBaseGame({edition,expansions:[edition==='classic-2.1'?'hills-sheep':'sheep-shepherds','traders-builders'],experimentalSheep:true,seed:1});s.board={'0,0':p(0,0,'B')};s.currentTileId='B';s.deck=['B','B'];return s;}
let s=fresh('modern-2025');s=applyMove(s,{x:1,y:0,rotation:0});let o=getOfficialSheepOptions(s);
assert.ok(o.shepherds.length);assert.throws(()=>applyOfficialSheepFollower(s,'p1',{shepherd:o.shepherds[0],special:{type:'pig',segmentId:'f1'}}));
let m=o.meeples.find(m=>m.type==='field'),pig=o.specialsByMeeple.find(q=>q.meeple.type===m.type&&q.meeple.segmentId===m.segmentId).options.find(p=>p.type==='pig');assert.ok(pig);
s=applyOfficialSheepFollower(s,'p1',{meeple:m,special:pig});assert.equal(s.players[0].pigLeft,0);assert.equal(s.sheep.shepherds.length,0);assert.equal(specialsAt(s.board['1,0'])[0].type,'pig');
s=fresh('classic-2.1');s.board['0,0'].meeple={playerId:'p1',type:'field',segmentId:'f1'};s.players[0].meeplesLeft--;
s.sheep.shepherds=[{id:'shepherd-1',playerId:'p2',x:0,y:0,segmentId:'f1',tokens:[],createdTurn:0}];s.players[1].shepherdLeft=0;
s=applyMove(s,{x:1,y:0,rotation:0});o=getOfficialSheepOptions(s);assert.equal(o.shepherds.length,0);pig=o.specials.find(p=>p.type==='pig');assert.ok(pig);s=applyOfficialSheepFollower(s,'p1',{special:pig});assert.equal(s.players[0].pigLeft,0);assert.equal(s.sheep.shepherds.length,1);assert.equal(specialsAt(s.board['1,0'])[0].type,'pig');
console.log('Modern pig only with normal/big farmer, never shepherd; classic existing farmer pig coexists with another shepherd.');

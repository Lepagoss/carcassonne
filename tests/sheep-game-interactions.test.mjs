import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getOfficialSheepOptions,applyOfficialSheepFollower,getScores} from '../src/engine/index.js';
import {scoreCompleted} from '../src/engine/scoring.js';
import {coverHill} from '../src/engine/sheep-rules.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=edition=>createOfficialBaseGame({edition,expansions:[edition==='classic-2.1'?'hills-sheep':'sheep-shepherds','abbot'],experimentalSheep:true,seed:1});
for(const edition of ['classic-2.1','modern-2025']){
 const classic=edition==='classic-2.1',s=fresh(edition);s.board={'0,0':p(0,0,'B',0,{playerId:'p1',type:'monastery',segmentId:'monastery',piece:'abbot'})};
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)if(x||y)s.board[x+','+y]=p(x,y,'B');
 s.board['-1,-1']=p(-1,-1,classic?'CSHM':'MSHM');s.board['-1,0']=p(-1,0,classic?'CSHK':'MSHD',3);s.players[0].abbotLeft=0;
 scoreCompleted(s);assert.equal(s.players[0].score,15);assert.equal(s.players[0].abbotLeft,1);
}
let s=fresh('classic-2.1');s.deck=[];const naked=coverHill(s,'CSHA');assert.equal(naked.sheep.coveredHillCards.length,s.sheep.coveredHillCards.length);assert.equal(naked.lastEvents.at(-1).type,'hill_without_cover');
// Actual modern recall includes nearby vineyard, classic recall excludes it.
for(const edition of ['classic-2.1','modern-2025']){
 const classic=edition==='classic-2.1';s=fresh(edition);s.board={'0,0':p(0,0,'B',0,{playerId:'p1',type:'monastery',segmentId:'monastery',piece:'abbot'}),'-1,0':p(-1,0,classic?'CSHK':'MSHD',0)};s.players[0].abbotLeft=0;s.currentTileId='B';s.deck=['B'];
 s=applyMove(s,{x:1,y:0,rotation:0});assert.equal(getOfficialSheepOptions(s).recallAbbot,true);
 s=applyOfficialSheepFollower(s,'p1',{recallAbbot:true});assert.equal(s.players[0].score,classic?3:6);
}
console.log('Authoritative vineyard completion and early recall, last uncovered hill, edition differences.');

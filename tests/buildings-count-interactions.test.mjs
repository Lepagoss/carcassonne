import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,applyOfficialClassicCastleDecision,getOfficialCountOptions,applyOfficialCountDecision} from '../src/engine/index.js';
import {kingRobberBonus} from '../src/engine/count-rules.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
function fresh(countCity=false){
 const s=createOfficialBaseGame({edition:'classic-2.1',expansions:['bridges-castles-bazaars','count-king-robber'],classicSixMode:'king-robber',experimentalBuildings:true,seed:1,...(countCity?{classicStart:'count-city',experimentalClassicCountCity:true}:{})});
 s.board={'0,0':p(0,0,'E',0,{playerId:'p2',type:'city',segmentId:'c1'})};
 s.players[1].meeplesLeft--;s.currentTileId='E';s.deck=['B','A','A'];return s;
}
let s=fresh(),t=applyMove(s,{x:0,y:-1,rotation:2});
assert.equal(t.buildings.pending.kind,'classic-castle');assert.equal(t.count.king,null);
let declined=applyOfficialClassicCastleDecision(t,'p2',{build:false});
assert.equal(declined.count.king.playerId,'p1');assert.equal(declined.count.king.size,2);
assert.equal(kingRobberBonus(declined,'p1').king,1);
let built=applyOfficialClassicCastleDecision(t,'p2',{build:true});
assert.equal(built.count.king,null);assert.equal(built.buildings.castles.length,1);
built.count.king={playerId:'p1',size:5,anchor:{x:4,y:4,segmentId:'c1'}};
assert.equal(kingRobberBonus(built,'p1').king,0);
// Count district release can add a rival occupant before the conversion.
// The resulting shared city is scored normally and cannot become a castle.
s=fresh(true);s.count.location='blacksmith';s.count.districts.castle=[{uid:'count-1',playerId:'p1'}];s.players[0].meeplesLeft--;
t=applyMove(s,{x:0,y:-1,rotation:2});let q=getOfficialCountOptions(t);
assert.equal(q.kind,'release');assert.equal(q.actorId,'p1');assert.equal(t.buildings.pending,undefined);
t=applyOfficialCountDecision(t,'p1',{kind:'release',choices:[{uid:'count-1',target:q.targets[0]}]});
assert.equal(t.buildings.castles.length,0);assert.equal(t.players[0].score,4);assert.equal(t.players[1].score,4);
assert.equal(t.count.king.playerId,'p1');assert.equal(t.players[0].meeplesLeft,7);
console.log('King excludes converted castles; ordinary declined city records; Count release precedes conversion.');

import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getValidPlacements,getOfficialTowerOptions,applyOfficialTowerGrowth} from '../src/engine/index.js';
import {publicObservation} from '../src/engine/official-observation.js';
const opts={edition:'modern-2025',expansions:['jousts-crests','towers-thieves'],experimentalJousts:true,experimentalTowerSupply:true,seed:1};
function fixture(){
 let s=createOfficialBaseGame(opts);
 s.currentTileId='B';s.deck=['MTWE'];s.towerDeck=['MTWA','MTWB'];s.joust.stacks[s.joust.stackIndex].landRemaining=1;s.joust.awarded=[{playerId:'p2',tileId:'MJCI',emblem:5}];return s;
}
let s=fixture(),next=applyMove(s,{...getValidPlacements(s)[0],meeple:null});
assert.equal(next.tower.stolen.tileId,'MTWE');assert.equal(next.joust.stacks[next.joust.stackIndex].landRemaining,0);assert.equal(next.joust.heldLand,'MTWB');assert.equal(next.joust.heldFromTower,true);assert.equal(next.towerDeck.length,1);assert.equal(next.joust.prizeActive.playerId,'p2');assert.equal(next.currentTileId,'MJCI');
const publicView=publicObservation(next),actorView=publicObservation(next,'p2');
assert.equal(publicView.joust.heldLand,undefined);assert.equal(actorView.joust.heldLand,'MTWB');assert.equal(publicView.knownLandDeckLength,0);assert.equal(publicView.knownTowerDeckLength,2);assert.equal(actorView.knownTowerDeckLength,1);
const place=getValidPlacements(next)[0];assert.equal(getOfficialTowerOptions(next,place).watchmen.length,0);next=applyMove(next,{...place,meeple:null});assert.equal(next.currentTileId,'MTWB');assert.equal(next.joust.heldFromTower,undefined);
s=fixture();
const foundation=(x,tileId,meeple=null)=>({x,y:15,tileId,rotation:0,meeple,towerFoundation:true,towerHeight:1});
s.board['10,15']=foundation(10,'MTWA',{playerId:'p1',type:'tower',segmentId:'tower',uid:'guard'});
s.board['12,15']=foundation(12,'MTWB');s.board['14,15']=foundation(14,'MTWC');s.tower.floorsLeft=1;s.players[0].meeplesLeft--;
next=applyMove(s,{...getValidPlacements(s).find(p=>Math.abs(p.x)<5&&Math.abs(p.y)<5),meeple:null});
assert.equal(next.tower.pending.kind,'tower-growth');assert.equal(next.joust.prizeActive,undefined);assert.equal(next.joust.heldLand,'MTWE');assert.equal(next.tower.pending.count,1);assert.equal(next.currentTileId,null);
next=applyOfficialTowerGrowth(next,'p2',[{x:12,y:15}]);
assert.equal(next.board['12,15'].towerHeight,2);assert.equal(next.board['14,15'].towerHeight,1);assert.equal(next.players[0].score,2);assert.equal(next.players[0].meeplesLeft,7);assert.equal(next.tower.stolen,null);assert.equal(next.joust.heldLand,'MTWE');assert.equal(next.joust.prizeActive.playerId,'p2');
console.log('Modern Joust + Tower: thief BEFORE prize, private tower replacement, no watchman on prize, limited growth and guard payoff before prize.');

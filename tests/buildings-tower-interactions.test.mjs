import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getOfficialTowerOptions,getOfficialBuildingOptions,applyMove,applyOfficialRansom,applyOfficialBazaarDecision} from '../src/engine/index.js';
import {classicCaptureOptions,applyClassicTowerFloor,ransomOptions,ransomPrisoner} from '../src/engine/tower-rules.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=(edition,extra=[])=>createOfficialBaseGame({edition,expansions:[...(edition==='classic-2.1'?['bridges-castles-bazaars','tower']:['castles-bridges','towers-thieves']),...extra],experimentalBuildings:true,experimentalTowerSupply:true,seed:1});
let s=fresh('classic-2.1');s.board={'0,0':{...p(0,0,'CTWJ'),towerFoundation:true,towerHeight:1},'0,1':p(0,1,'B~bridge-EW',0,{playerId:'p2',type:'road',segmentId:'bridge'}),'1,0':p(1,0,'E'),'1,-1':p(1,-1,'E',2)};
s.players[1].meeplesLeft-=2;s.players[1].castlesLeft--;s.buildings.castles=[{id:'castle-1',cells:[{x:1,y:0,segmentId:'c1'},{x:1,y:-1,segmentId:'c1'}],ownerId:'p2',figure:{playerId:'p2',type:'city',segmentId:'c1'},createdTurn:0}];
const captures=classicCaptureOptions(s,{x:0,y:0});assert.equal(captures.length,1);assert.equal(captures[0].segmentId,'bridge');
s=applyClassicTowerFloor(s,{x:0,y:0},captures[0]);assert.equal(s.tower.prisoners.length,1);assert.equal(s.buildings.castles[0].figure.playerId,'p2');
// New tower foundation under bridge; physical overlay retains tower marker.
s=fresh('classic-2.1');s.board={'0,0':p(0,0,'A')};s.currentTileId='CTWJ';s.deck=['B'];let m=getValidPlacements(s).find(p=>p.x===0&&p.y===1&&p.rotation===0&&p.bridge?.axis==='NS'&&p.bridge?.y===1);assert.ok(m);
assert.ok(getOfficialTowerOptions(s,m).floors.some(p=>p.x===0&&p.y===1));s=applyMove(s,{...m,towerAction:{kind:'floor',x:0,y:1}});
assert.equal(s.board['0,1'].tileId,'CTWJ~bridge-NS');assert.equal(s.board['0,1'].towerHeight,1);
// End-of-turn ransom choice never bypasses the Bazaar.
s=fresh('classic-2.1');s.board={'0,0':p(0,0,'B')};s.currentTileId='CBA';s.deck=['A','B','B'];s.players[0].score=4;s.players[0].meeplesLeft--;
s.tower.prisoners=[{id:1,captorId:'p2',ownerId:'p1',piece:'normal'}];s.tower.nextPrisonerId=2;
s=applyMove(s,{x:0,y:1,rotation:0});assert.ok(s.pendingRansom);assert.equal(s.bazaar,undefined);
s=applyOfficialRansom(s,'p1',1);assert.equal(s.players[0].score,1);assert.equal(s.players[0].meeplesLeft,7);assert.ok(s.bazaar.pending);
// Deferred host builder keeps original once-per-turn ransom allowance even
// after the other normal auctioned turns.
s=fresh('classic-2.1',['traders-builders']);s.board={'0,0':p(0,0,'A',0,{playerId:'p1',type:'road',segmentId:'r1'})};s.board['0,0'].special={type:'builder',playerId:'p1',segmentId:'r1'};s.players[0].meeplesLeft-=3;s.players[0].builderLeft=0;s.players[0].score=12;s.tower.prisoners=[{id:1,captorId:'p2',ownerId:'p1',piece:'normal'},{id:2,captorId:'p2',ownerId:'p1',piece:'normal'}];s.tower.nextPrisonerId=3;s.currentTileId='CBC';s.deck=['B','E','A','B'];
s=ransomPrisoner(s,1);s=applyMove(s,{x:0,y:1,rotation:0});assert.ok(s.bazaar.hostBonus&&s.bazaar.hostRansomPaid);
s=applyOfficialBazaarDecision(s,'p2',{cardId:0,bid:0});s=applyOfficialBazaarDecision(s,'p1',{bid:null});
for(const id of ['p2','p1']){assert.equal(s.players[s.currentPlayerIndex].id,id);s=applyMove(s,getValidPlacements(s).find(p=>!p.bridge));if(s.pendingRansom)s=applyOfficialRansom(s,id,null);}
assert.equal(s.bazaar,undefined);assert.equal(s.players[s.currentPlayerIndex].id,'p1');assert.equal(s.bonusTurn,true);assert.deepEqual(ransomOptions(s),[]);
assert.equal(s.tower.prisoners.length,1);
// 2025 castle conversion is a building action, and a watchman can be placed
// normally on the same turn after the existing knight becomes a maiden.
s=fresh('modern-2025');s.board={'0,0':p(0,0,'E',0,{playerId:'p2',type:'city',segmentId:'c1'}),'1,-1':{...p(1,-1,'B'),towerFoundation:true,towerHeight:1}};s.players[1].meeplesLeft--;s.currentTileId='E';s.deck=['B'];
m={x:0,y:-1,rotation:2};const castle=getOfficialBuildingOptions(s,m).castles[0];assert.ok(castle);
assert.ok(getOfficialTowerOptions(s,m).watchmen.some(p=>p.x===1&&p.y===-1));s=applyMove(s,{...m,building:{kind:'castle',target:castle.cells[0]},towerAction:{kind:'watch',x:1,y:-1}});
assert.equal(s.buildings.castles[0].figure.playerId,'p2');assert.equal(s.board['1,-1'].meeple.type,'tower');assert.equal(s.players[0].meeplesLeft,6);assert.equal(s.players[1].meeplesLeft,6);
console.log('Tower interaction: castle custody protected, bridge traveler capturable, tower plus bridge, ransom before Bazaar, deferred builder ransom rights, modern castle plus watchman.');

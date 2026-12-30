import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getClassicFantasyOptions,getValidPlacements,getOfficialBuildingOptions,applyOfficialDragonDecision,applyOfficialBazaarDecision} from '../src/engine/index.js';
import {assignFairy,classicFairyStartBonus,beginModernMovement,remotePortalOptions} from '../src/engine/dragon-rules.js';
import {buildCastle,buildModernBarn,modernBarnOptions,scoreClassicCastles,castleOptions} from '../src/engine/buildings-rules.js';
import {startBazaar,shouldStartBazaar} from '../src/engine/bazaar-stage.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=edition=>createOfficialBaseGame({edition,expansions:edition==='classic-2.1'?['bridges-castles-bazaars','princess-dragon']:['castles-bridges','dragon-fairy'],experimentalBuildings:true,seed:1});
let s=fresh('classic-2.1');s.board={'0,0':p(0,0,'E',0,{playerId:'p1',type:'city',segmentId:'c1'}),'0,-1':p(0,-1,'E',2)};s.players[0].meeplesLeft--;
let o=castleOptions(s,{x:0,y:-1});s=buildCastle(s,{x:0,y:-1},o[0].cells[0],undefined,{actorId:'p1'});const id=s.buildings.castles[0].id;
s=assignFairy(s,'p1',{castleId:id},{eligible:true});s.turnNumber++;s=classicFairyStartBonus(s);assert.equal(s.players[0].score,1);s=classicFairyStartBonus(s);assert.equal(s.players[0].score,1);
s.currentTileId='B';assert.ok(getClassicFantasyOptions(s,getValidPlacements(s).find(p=>!p.bridge)).fairy.some(f=>f.castleId===id));
s=scoreClassicCastles(s,[{points:4,cells:[{x:1,y:0,segmentId:'r1'}]}]);assert.equal(s.players[0].score,8);assert.equal(s.players[0].meeplesLeft,7);assert.equal(s.fantasy.fairy,null);
// The auction must never offer prematurely revealed dragon cards before any volcano.
s=fresh('classic-2.1');s.currentTileId=null;s.board={'0,0':p(0,0,'B')};const dragon=[...tileDefinitions(s).values()].find(t=>t.symbol==='dragon').id;s.deck=['E','B',dragon,'A'];s.deferredDragonTiles=[];
assert.ok(shouldStartBazaar(s,{bazaar:true}));s=startBazaar(s);assert.equal(s.bazaar.cards.length,2);assert.ok(s.bazaar.cards.every(c=>c.tileId!==dragon));assert.deepEqual(s.deferredDragonTiles,[dragon]);
// Deferred host builder continuation must use the classic dragon draw, not
// generic land draw: skip a still-unactivated dragon after auction awards.
s=createOfficialBaseGame({edition:'classic-2.1',expansions:['bridges-castles-bazaars','princess-dragon','traders-builders'],experimentalBuildings:true,seed:1});
s.board={'0,0':p(0,0,'A',0,{playerId:'p1',type:'road',segmentId:'r1'})};s.board['0,0'].special={type:'builder',playerId:'p1',segmentId:'r1'};s.players[0].meeplesLeft--;s.players[0].builderLeft=0;
s.currentTileId='CBC';s.deck=['E','B',dragon,'A','B'];s.deferredDragonTiles=[];s.fantasy.dragon=null;
s=applyMove(s,{x:0,y:1,rotation:0});assert.equal(s.bazaar.hostBonus,true);
s=applyOfficialBazaarDecision(s,'p2',{cardId:0,bid:0});s=applyOfficialBazaarDecision(s,'p1',{bid:null});
for(const player of ['p2','p1']){assert.equal(s.players[s.currentPlayerIndex].id,player);s=applyMove(s,getValidPlacements(s).find(p=>!p.bridge));}
assert.equal(s.bazaar,undefined);assert.equal(s.players[s.currentPlayerIndex].id,'p1');assert.equal(s.bonusTurn,true);assert.ok(s.deferredDragonTiles.includes(dragon));assert.notEqual(s.currentTileId,dragon);
// Modern barn farmer is physically sheltered; a normal meeple on its cell
// is still removed by a dragon passing along its path.
s=fresh('modern-2025');s.board={'-1,0':p(-1,0,'B'),'0,0':p(0,0,'B',0,{playerId:'p1',type:'field',segmentId:'f1'}),'1,0':p(1,0,'B'),'0,1':p(0,1,'B'),'1,1':p(1,1,'B')};
s.players[0].meeplesLeft--;o=modernBarnOptions(s,{x:1,y:1});s=buildModernBarn(s,{x:1,y:1},o[0],o[0].farmers[0]);
assert.throws(()=>assignFairy(s,'p1',{x:0,y:0,segmentId:'f1'},{eligible:true}));
s.board['1,0'].meeple={playerId:'p2',type:'field',segmentId:'f1'};s.players[1].meeplesLeft--;s.fantasy.dragon={x:-1,y:0,heading:'E'};s=beginModernMovement(s);
assert.ok(s.board['0,0'].meeple.barnId);assert.equal(s.board['1,0'].meeple,null);assert.equal(s.players[0].meeplesLeft,6);assert.equal(s.players[1].meeplesLeft,7);
console.log('Dragon interaction: classical castle fairy starts/payout, pre-volcano Bazaar deferral, modern barn farmer protected and fairy target rejected.');

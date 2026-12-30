import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getValidPlacements,getOfficialSheepOptions,applyOfficialSheepFollower,applyOfficialBazaarDecision} from '../src/engine/index.js';
import {startBazaar} from '../src/engine/bazaar-stage.js';
const fresh=(edition)=>createOfficialBaseGame({edition,expansions:edition==='classic-2.1'?['hills-sheep','bridges-castles-bazaars']:['sheep-shepherds','castles-bridges'],experimentalSheep:true,experimentalBuildings:true,classicBazaarMode:edition==='classic-2.1'?'draft':'auction',seed:1});
let s=fresh('classic-2.1');s.currentTileId=null;s.deck=['B','A','CSHA','B'];s=startBazaar(s);const p=s.bazaar.pending.actorId,award=s.bazaar.pending.options.find(q=>q.tileId==='CSHA');assert.ok(award);const before=s.deck.length;s=applyOfficialBazaarDecision(s,p,{cardId:award.cardId});assert.equal(s.currentTileId,'CSHA');assert.equal(s.deck.length,before);assert.equal(s.sheep.coveredHillCards.length,0);
s=applyMove(s,getValidPlacements(s)[0]);assert.equal(s.sheep.coveredHillCards.length,0);s=applyOfficialSheepFollower(s,p,{});assert.equal(s.sheep.coveredHillCards.length,1);assert.equal(s.deck.length,before-1);
for(const edition of ['classic-2.1','modern-2025']){
 s=fresh(edition);s.currentTileId='B';s.deck=['B','B','B'];const bridge=getValidPlacements(s).find(q=>q.bridge);assert.ok(bridge);
 const initial=edition==='classic-2.1'?s.players[0].bridgesLeft:s.buildings.bridgesLeft;s=applyMove(s,bridge);const o=getOfficialSheepOptions(s);assert.ok(o);s=applyOfficialSheepFollower(s,'p1',{});const after=edition==='classic-2.1'?s.players[0].bridgesLeft:s.buildings.bridgesLeft;assert.equal(after,initial-1);assert.equal(s.buildings.bridges.length,1);assert.ok(s.lastEvents.some(e=>e.type==='bridge_built'));
}
console.log('Bazaar hill uses hidden ordinary land only on its staged placement, bridge supply consumed once.');

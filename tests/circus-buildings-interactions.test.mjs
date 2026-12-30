import assert from 'node:assert/strict';
import {createOfficialBaseGame} from '../src/engine/index.js';
import {bridgePlacementOptions} from '../src/engine/bridge-overlay.js';
import {acrobatPlacementOptions,circusAudience} from '../src/engine/circus-rules.js';
import {castleOptions,buildCastle,scoreClassicCastles} from '../src/engine/buildings-rules.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const fresh=edition=>createOfficialBaseGame({edition,expansions:edition==='classic-2.1'?['under-big-top','bridges-castles-bazaars']:['circus-artists','castles-bridges'],experimentalCircus:true,experimentalBuildings:true,seed:1});
let s=fresh('classic-2.1');s.board={'0,0':{x:0,y:0,tileId:'CCIRA',rotation:0,meeple:null}};s.currentTileId='B';
const p={x:1,y:0,rotation:0};assert.ok(bridgePlacementOptions(s,p,tileDefinitions(s)).some(o=>o.x===0&&o.y===0));
s.circus.acrobats.push({x:0,y:0,uid:'a',playerId:'p1',placedTurn:0});s.players[0].meeplesLeft--;assert.ok(!bridgePlacementOptions(s,p,tileDefinitions(s)).some(o=>o.x===0&&o.y===0));
for(const edition of ['classic-2.1','modern-2025']){s=fresh(edition);const id=edition==='classic-2.1'?'CCIRA':'MCIRA';s.board={'0,0':{x:0,y:0,tileId:id+'~bridge-NS',rotation:0,meeple:null}};s.buildings.bridges=[{x:0,y:0,axis:'NS'}];assert.equal(acrobatPlacementOptions(s,[p],'p1').length,edition==='classic-2.1'?0:1);}
s=fresh('classic-2.1');s.board={'0,0':{x:0,y:0,tileId:'E',rotation:0,meeple:{playerId:'p1',type:'city',segmentId:'c1',piece:'ringmaster'}},'0,-1':{x:0,y:-1,tileId:'E',rotation:2,meeple:null}};s.players[0].ringmasterLeft=0;
const opts=castleOptions(s,{x:0,y:-1});assert.equal(opts.length,1);s=buildCastle(s,{x:0,y:-1},opts[0].cells[0]);assert.equal(s.buildings.castles[0].figure.piece,'ringmaster');assert.equal(s.players[0].ringmasterLeft,0);
assert.equal(circusAudience(s,{x:0,y:0}).p1,1);s.turnNumber++;s=scoreClassicCastles(s,[{points:4,cells:[{x:1,y:0}]}]);assert.equal(s.players[0].score,4);assert.equal(s.players[0].ringmasterLeft,1);
console.log('Classic bridge cannot cross an occupied acrobat site; modern may coexist; classic ringmaster castle custody verified.');

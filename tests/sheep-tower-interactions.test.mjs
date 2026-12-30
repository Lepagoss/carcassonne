import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getOfficialSheepOptions,applyOfficialSheepFollower,getValidPlacements} from '../src/engine/index.js';
import {classicCaptureOptions,applyClassicTowerFloor} from '../src/engine/tower-rules.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
function fresh(edition){const classic=edition==='classic-2.1',s=createOfficialBaseGame({edition,expansions:[classic?'hills-sheep':'sheep-shepherds',classic?'tower':'towers-thieves'],experimentalSheep:true,experimentalTowerSupply:!classic,seed:1});s.board={'0,0':p(0,0,'B'),'1,0':p(1,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'})};s.board['0,0'].towerFoundation=true;s.board['0,0'].towerHeight=1;s.sheep.shepherds=[{id:'one',playerId:'p2',x:1,y:0,segmentId:'f1',tokens:[2],createdTurn:0}];s.players[1].shepherdLeft=0;s.players[1].meeplesLeft=6;s.sheep.bag.splice(s.sheep.bag.indexOf(2),1);return s;}
let s=fresh('classic-2.1'),choices=classicCaptureOptions(s,{x:0,y:0});assert.equal(choices.length,1);assert.equal(choices[0].type,'field');s=applyClassicTowerFloor(s,{x:0,y:0},choices[0]);assert.equal(s.tower.prisoners.length,1);assert.equal(s.board['1,0'].meeple,null);assert.equal(s.sheep.shepherds.length,1);assert.deepEqual(s.sheep.shepherds[0].tokens,[2]);
s=fresh('modern-2025');s.currentTileId='B';s.deck=['B'];const placement=getValidPlacements(s).find(q=>q.x===0&&q.y===-1);assert.ok(placement);s=applyMove(s,placement);let opts=getOfficialSheepOptions(s);assert.ok(opts.tower.watchmen.length);assert.equal(opts.shepherds.length,0); // Connected field already holds a shepherd.
assert.throws(()=>applyOfficialSheepFollower(s,'p1',{towerAction:{kind:'watch',...opts.tower.watchmen[0]},shepherd:{x:0,y:-1,segmentId:'f1'}}));
s=applyOfficialSheepFollower(s,'p1',{towerAction:{kind:'watch',...opts.tower.watchmen[0]}});assert.equal(s.board['0,0'].meeple.type,'tower');assert.equal(s.sheep.shepherds.length,1);
console.log('Classic tower captures only farmer, never shepherd or its tokens; modern watch cannot be combined with shepherd deployment.');

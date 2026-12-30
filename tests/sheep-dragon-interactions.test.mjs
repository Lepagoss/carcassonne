import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getOfficialSheepOptions,applyOfficialSheepFollower,getValidPlacements} from '../src/engine/index.js';
import {assignFairy,beginModernMovement,beginClassicMovement,applyDragonDecision,orientationOptions,fairyFinalBonus} from '../src/engine/dragon-rules.js';
import {herdFlock,FLOCK_INVENTORY} from '../src/engine/sheep-rules.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
function fresh(edition){const classic=edition==='classic-2.1',s=createOfficialBaseGame({edition,expansions:[classic?'hills-sheep':'sheep-shepherds',classic?'princess-dragon':'dragon-fairy'],experimentalSheep:true,seed:1});s.board={'-1,0':p(-1,0,'B'),'0,0':p(0,0,'B'),'0,1':p(0,1,'B')};s.sheep.shepherds=[{id:'one',playerId:'p1',x:0,y:0,segmentId:'f1',tokens:[2],createdTurn:0},{id:'two',playerId:'p2',x:0,y:1,segmentId:'f1',tokens:[3],createdTurn:0}];s.players.forEach(p=>p.shepherdLeft=0);for(const token of [2,3])s.sheep.bag.splice(s.sheep.bag.indexOf(token),1);s.fantasy.dragon={x:-1,y:0,...(!classic?{heading:'E'}:{})};return s;}
function conserve(s){assert.deepEqual([...s.sheep.bag,...s.sheep.shepherds.flatMap(h=>h.tokens)].sort((a,b)=>a-b),FLOCK_INVENTORY.slice().sort((a,b)=>a-b));}
let s=fresh('classic-2.1');assert.throws(()=>assignFairy(s,'p1',{x:0,y:0,shepherdId:'one'},{eligible:true}));s=beginClassicMovement(s);s=applyDragonDecision(s,'p1','E');assert.deepEqual(s.sheep.shepherds.map(h=>h.id),['two']);assert.deepEqual(s.sheep.shepherds[0].tokens,[3]);conserve(s);
s=fresh('modern-2025');assert.deepEqual(orientationOptions(s),['E']);let lost=beginModernMovement(s);assert.deepEqual(lost.sheep.shepherds.map(h=>h.id),['two']);assert.deepEqual(lost.sheep.shepherds[0].tokens,[3]);conserve(lost);
s.board['0,0'].meeple={playerId:'p2',type:'field',segmentId:'f1'};s.players[1].meeplesLeft--;
s=assignFairy(s,'p1',{x:0,y:0,shepherdId:'one'},{eligible:true});assert.equal(fairyFinalBonus(s,'p1'),3);
s=beginModernMovement(s);assert.equal(s.fantasy.heldBy,'p1');assert.equal(s.fantasy.dragon,null);assert.equal(s.fantasy.pending,null);assert.equal(s.board['0,0'].meeple,null);assert.equal(s.sheep.shepherds.length,2);
const herded=herdFlock(s,'one','p1');assert.deepEqual(herded.players.map(p=>p.score),[5,5]);assert.equal(herded.fantasy.fairy,null);assert.equal(fairyFinalBonus(herded,'p1'),0);conserve(herded);
// Modern portal shepherd can enter an existing farmer field, but ordinary
// portal farmers cannot enter a field with a shepherd.
s=fresh('modern-2025');s.sheep.shepherds=[];s.players.forEach(p=>p.shepherdLeft=1);s.sheep.bag=[...FLOCK_INVENTORY];s.fantasy.dragon=null;
s.board={'0,0':p(0,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'})};s.players[1].meeplesLeft=6;
s.currentTileId=[...tileDefinitions(s).values()].find(t=>t.symbol==='portal').id;s.deck=['B'];const placement=getValidPlacements(s)[0];assert.ok(placement);
s=applyMove(s,placement);const opts=getOfficialSheepOptions(s),target=opts.portalShepherds.find(h=>h.x===0&&h.y===0);assert.ok(target);s.sheep.bag.sort((a,b)=>a-b);s=applyOfficialSheepFollower(s,'p1',{portalShepherd:target});assert.ok(s.sheep.shepherds.some(h=>h.x===0&&h.y===0));assert.equal(s.lastMove.portalShepherd,true);conserve(s);
console.log('Classic and modern dragon removes only shepherd on visited tile; modern fairy repels, protects own flock, no herd fairy bonus, final fairy bonus, portal into farmer field.');

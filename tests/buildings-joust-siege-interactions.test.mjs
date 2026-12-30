import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getOfficialBuildingOptions,getOfficialJoustNominationOptions,applyMove} from '../src/engine/index.js';
import {buildModernBarn,modernBarnOptions} from '../src/engine/buildings-rules.js';
import {bridgeVariantsFor} from '../src/engine/bridge-overlay.js';
import {MODERN_JOUSTS_PRIZES} from '../data/tiles-jousts.js';
import {beginSiegeDraw,removeSiegeVictim} from '../src/engine/siege-rules.js';
import {reconcileJoustNominations,joustNominationOptions} from '../src/engine/joust-protocol.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=expansion=>createOfficialBaseGame({edition:'modern-2025',expansions:['castles-bridges',expansion],experimentalBuildings:true,experimentalJousts:expansion==='jousts-crests',experimentalSiege:expansion==='sieges-defenders',seed:1});
let s=fresh('jousts-crests');
s.board={'0,0':p(0,0,'A',0,{playerId:'p1',type:'road',segmentId:'r1',uid:'r'})};s.players[0].meeplesLeft--;s.currentTileId='B';s.joust.stacks[s.joust.stackIndex].landRemaining=s.deck.length;
const move=getValidPlacements(s).find(q=>q.x===0&&q.y===1&&q.rotation===0&&q.bridge?.axis==='NS');assert.ok(move);
const nomination=getOfficialJoustNominationOptions(s,move,'p1').find(q=>q.uid==='r');assert.ok(nomination);
let next=applyMove(s,{...move,joustNomination:{...nomination,emblem:5}});assert.equal(next.buildings.bridges.length,1);assert.equal(next.joust.nominations[0].emblem,5);
assert.ok(next.board['0,1'].tileId.includes('~bridge-'));
// A barn returns the farmer's existing nomination and cannot be re-nominated.
s=fresh('jousts-crests');s.board={'0,0':p(0,0,'B',0,{playerId:'p1',type:'field',segmentId:'f1',uid:'f'}),'0,1':p(0,1,'B'),'1,0':p(1,0,'B'),'1,1':p(1,1,'B')};s.players[0].meeplesLeft--;
s.joust.nominations=[{playerId:'p1',type:'field',x:0,y:0,segmentId:'f1',uid:'f',emblem:5}];s.joust.emblemsByPlayer.p1=[0,1,2,3];
const barn=modernBarnOptions(s,{x:1,y:1}).find(b=>b.x===1&&b.y===1);assert.ok(barn);
next=buildModernBarn(s,{x:1,y:1},barn,barn.farmers[0]);
assert.deepEqual(next.joust.emblemsByPlayer.p1,[0,1,2,3,5]);assert.equal(next.joust.nominations.length,0);
const extended=structuredClone(next);extended.board['0,-1']=p(0,-1,'B');extended.turnNumber++;
assert.ok(!joustNominationOptions(next,extended,{x:0,y:-1},'p1').some(q=>q.uid==='f'));
extended.joust.nominations=[{playerId:'p1',type:'field',x:0,y:0,segmentId:'f1',uid:'f',emblem:3}];extended.joust.emblemsByPlayer.p1=[0,1,2,5];
assert.equal(reconcileJoustNominations(extended).joust.nominations.length,0);
// All actual prize cards lack opposite field edges. Their placing provides no
// legal bridge geometry, and the FAQ prohibits castle or barn building by prize.
assert.equal(bridgeVariantsFor(MODERN_JOUSTS_PRIZES).length,0);
s=fresh('jousts-crests');s.joust.prizeActive={playerId:'p1',final:false};s.currentTileId=MODERN_JOUSTS_PRIZES[0].id;
const prize=getValidPlacements(s)[0];assert.ok(prize);assert.deepEqual(getOfficialBuildingOptions(s,prize),{castles:[],barns:[],redeemMaidens:[]});
assert.throws(()=>applyMove(s,{...prize,building:{kind:'castle',target:{x:0,y:0,segmentId:'c1'}}}),/INVALID_JOUST_PRIZE_MOVE/);
// Siege removes a road traveler on the bridge, not a maiden in castle custody.
s=fresh('sieges-defenders');s.board={'0,0':p(0,0,'B~bridge-NS',0,{playerId:'p1',type:'road',segmentId:'bridge',uid:'t'}),'1,0':p(1,0,'E')};s.players[0].meeplesLeft-=2;
s.buildings.castles=[{id:'castle-1',cells:[{x:1,y:0,segmentId:'c1'},{x:1,y:-1,segmentId:'c1'}],figure:{playerId:'p1',type:'city',segmentId:'maiden'},ownerId:'p1'}];
s.siege.posts.traveler.catapult=true;next=beginSiegeDraw(s,['traveler']);assert.equal(next.siege.pending.actorId,'p1');assert.equal(next.siege.pending.options.length,1);assert.equal(next.siege.pending.options[0].segmentId,'bridge');
next=removeSiegeVictim(next,'p1',next.siege.pending.options[0]);assert.equal(next.board['0,0'].meeple,null);assert.equal(next.buildings.castles[0].figure.playerId,'p1');
next.siege.posts.knight.catapult=true;next=beginSiegeDraw(next,['knight']);assert.equal(next.siege.pending,null);assert.equal(next.buildings.castles[0].figure.playerId,'p1');
console.log('FAQ: bridge traveler may be nominated and removed by siege; barn returns emblem and cannot be nominated; prize no building; protected maiden.');

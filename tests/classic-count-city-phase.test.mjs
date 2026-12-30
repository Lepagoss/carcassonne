import assert from 'node:assert/strict';
import {createOfficialBaseGame,getOfficialCountOptions,applyMove,applyOfficialCountDecision,getValidPlacements,previewMove} from '../src/engine/index.js';
import {createOfficialSession,submitOfficialMove,publicOfficialState} from '../src/engine/official-session.js';
import {placeCountFigure} from '../src/engine/count-rules.js';
import {remotePortalOptions,beginClassicMovement,dragonDecision} from '../src/engine/dragon-rules.js';
import {classicCaptureOptions} from '../src/engine/tower-rules.js';
import {getRemainingTiles} from '../src/engine/analytics.js';
import {offlineProfile} from '../src/engine/official-profile.js';
const opts={edition:'classic-2.1',expansions:['count-king-robber'],classicSixMode:'king-robber',classicStart:'count-city',experimentalClassicCountCity:true,seed:1};
const setup=(modules=[])=>createOfficialBaseGame({...opts,expansions:[...opts.expansions,...modules]});
assert.throws(()=>createOfficialBaseGame({...opts,experimentalClassicCountCity:false}),RangeError);
assert.throws(()=>offlineProfile({...opts,playerCount:2,experimentalClassicCountCity:false}),RangeError);
const plain=createOfficialBaseGame({...opts,classicCountFlags:false});assert.equal(plain.count.cityEnabled,false);assert.equal(Object.keys(plain.board).length,12);assert.ok(Object.values(plain.board).every(c=>!c.setupFlags));
assert.equal(getRemainingTiles(plain).D,3-(plain.currentTileId==='D'?1:0));assert.ok(getValidPlacements(plain).length);
const close={x:0,y:3,rotation:0,meeple:null};
const fixture=()=>{const s=setup(['inns-cathedrals']);s.currentTileId='E';s.deck=['B'];s.lastEvents=[];return s;};
let s=fixture();s.board['0,2'].meeple={playerId:'p2',type:'city',segmentId:'stub'};s.players[1].meeplesLeft--;
let next=applyMove(s,close);let o=getOfficialCountOptions(next);assert.equal(o.kind,'entry');assert.equal(o.actorId,'p1');assert.equal(next.players[1].score,4);assert.equal(next.players[0].score,0);assert.equal(next.count.king.playerId,'p1');assert.equal(next.currentTileId,null);
assert.equal(getValidPlacements(next).length,0);assert.throws(()=>applyMove(next,close));assert.throws(()=>applyOfficialCountDecision(next,'p2',{kind:'entry',choice:null}));
next=applyOfficialCountDecision(next,'p1',{kind:'entry',choice:{district:'market',moveCountTo:'blacksmith'}});assert.equal(next.count.districts.market.length,1);assert.equal(next.players[0].meeplesLeft,6);assert.equal(next.count.location,'blacksmith');assert.equal(next.currentPlayerIndex,1);assert.equal(next.currentTileId,'B');
// Transfer several normal/big figures onto the same segment, including an
// occupied exterior setup segment. UIDs keep all custody and tie scores exact.
s=fixture();s.count.location='market';s.turnNumber=3;
s=placeCountFigure(s,'p1',{district:'castle'},[{playerId:'p2',points:4,completedFeature:true}]);s.turnNumber++;s=placeCountFigure(s,'p1',{district:'castle'},[{playerId:'p2',points:4,completedFeature:true}]);s.turnNumber++;s=placeCountFigure(s,'p2',{district:'castle',piece:'big'},[{playerId:'p1',points:4,completedFeature:true}]);s.turnNumber++;
const preview=previewMove(s,close);assert.equal(preview.count.pending.kind,'score-plan');next=applyMove(s,close);o=getOfficialCountOptions(next);assert.equal(o.kind,'release');assert.equal(o.actorId,'p2');assert.equal(o.figures.length,1);const target=o.targets.find(t=>t.segmentId==='stub');assert.ok(target);
assert.throws(()=>applyOfficialCountDecision(next,'p2',{kind:'release',choices:[{uid:'bogus',target}]}));next=applyOfficialCountDecision(next,'p2',{kind:'release',choices:[{uid:o.figures[0].uid,target}]});o=getOfficialCountOptions(next);assert.equal(o.actorId,'p1');assert.equal(o.figures.length,2);
next=applyOfficialCountDecision(next,'p1',{kind:'release',choices:o.figures.map(f=>({uid:f.uid,target}))});assert.equal(next.players[0].score,4);assert.equal(next.players[1].score,4);assert.equal(next.players[0].meeplesLeft,7);assert.equal(next.players[1].bigLeft,1);assert.equal(next.count.districts.castle.length,0);assert.equal(next.board['0,2'].meeple,null);assert.equal(getOfficialCountOptions(next),null);
// Market after the last normal tile: left player first, mandatory single
// releases; the central closed city contributes to eligible outer fields.
s=fixture();s.count.location='castle';s.turnNumber=3;s.deck=[];s.currentTileId='B';s=placeCountFigure(s,'p1',{district:'market'},[{playerId:'p2',points:4,completedFeature:true}]);s.turnNumber++;s=placeCountFigure(s,'p2',{district:'market'},[{playerId:'p1',points:4,completedFeature:true}]);s.turnNumber++;
next=applyMove(s,{x:1,y:3,rotation:0,meeple:null});o=getOfficialCountOptions(next);assert.equal(o.kind,'market-release');assert.equal(o.actorId,'p2');const farm=o.targets.find(t=>t.segmentId==='west');assert.ok(farm);next=applyOfficialCountDecision(next,'p2',{kind:'market-release',choice:{uid:o.figures[0].uid,target:farm}});o=getOfficialCountOptions(next);assert.equal(o.actorId,'p1');next=applyOfficialCountDecision(next,'p1',{kind:'market-release',choice:{uid:o.figures[0].uid,target:farm}});assert.equal(next.phase,'finished');assert.equal(next.players[0].score,3);assert.equal(next.players[1].score,3);
// Outer terrain of the giant setup tile is eligible for a portal; the Count
// and district reserves inside the city never become board targets.
s=setup(['princess-dragon','tower']);const portal=remotePortalOptions(s);assert.ok(portal.some(t=>t.segmentId==='north'));assert.ok(!portal.some(t=>t.segmentId==='core'));
s.fantasy.dragon={x:0,y:1};let dragon=beginClassicMovement(s);assert.ok(!dragonDecision(dragon).options.includes('E'));assert.ok(dragonDecision(dragon).options.includes('N'));
s.board['0,2'].meeple={playerId:'p2',type:'field',segmentId:'west'};s.board['-1,2']={x:-1,y:2,tileId:'B',rotation:0,towerFoundation:true,towerHeight:1,meeple:null};assert.ok(classicCaptureOptions(s,{x:-1,y:2}).some(o=>o.segmentId==='west'));
console.log('Count authoritative phases: opponent score entry, blocked turn/actor, multi-figure tie, market final, flagless setup, exterior portal/dragon/tower.');

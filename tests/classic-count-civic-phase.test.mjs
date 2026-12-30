import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getOfficialCivicOptions,getOfficialCountOptions,applyOfficialCountDecision} from '../src/engine/index.js';
import {placeCountFigure} from '../src/engine/count-rules.js';
import {getFeatureInfo} from '../src/engine/preview.js';
import {applyOfficialCivicTransfer} from '../src/engine/game.js';
const opts={edition:'classic-2.1',expansions:['count-king-robber','abbey-mayor','inns-cathedrals','abbot','traders-builders'],classicSixMode:'king-robber',classicStart:'count-city',experimentalClassicCountCity:true,experimentalClassicAbbeyEnd:true,seed:1};
const cell=(x,y,tileId='B',rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const setup=()=>{const s=createOfficialBaseGame(opts);s.civic.pending=null;s.currentTileId='B';s.deck=['E'];s.lastEvents=[];s.count.location='castle';s.turnNumber=3;return s;};
let s=setup();s.board['10,10']=cell(10,10,'B',0,{type:'field',segmentId:'f1',playerId:'p2'});s.players[1].meeplesLeft--;s.board['11,10']=cell(11,10);s.board['10,11']=cell(10,11);s.board['12,10']=cell(12,10,'E');s.board['12,9']=cell(12,9,'E',2);
s=placeCountFigure(s,'p2',{district:'market'},[{playerId:'p1',points:4,completedFeature:true}]);s.turnNumber++;
const move={x:11,y:11,rotation:0,meeple:null,barn:{x:11,y:11}};assert.ok(getOfficialCivicOptions(s,move).barns.some(p=>p.x===11&&p.y===11));
let next=applyMove(s,move),o=getOfficialCountOptions(next);assert.equal(o.kind,'release');assert.equal(o.role,'field');assert.equal(o.actorId,'p2');assert.equal(o.figures.length,1);
next=applyOfficialCountDecision(next,'p2',{kind:'release',choices:[{uid:o.figures[0].uid,target:o.targets.find(t=>t.x===10&&t.y===10)}]});
o=getOfficialCountOptions(next);assert.equal(o.kind,'entry');assert.equal(o.actorId,'p1');assert.equal(next.players[1].score,3);assert.equal(next.players[1].meeplesLeft,7);assert.equal(next.players[0].score,0);assert.equal(next.civic.barns.length,1);
next=applyOfficialCountDecision(next,'p1',{kind:'entry',choice:{district:'castle',piece:'mayor',moveCountTo:'blacksmith'}});assert.equal(next.players[0].mayorLeft,0);
// Count wagon leaves blacksmith to a newly closed road, then receives the
// existing wagon continuation decision. Mayor leaves castle and counts shields.
s=setup();s.count.location='market';s.currentTileId='A';s=placeCountFigure(s,'p2',{district:'blacksmith',piece:'wagon'},[{playerId:'p1',points:4,completedFeature:true}]);s.turnNumber++;
s.board['10,10']=cell(10,10,'A',0);s.board['11,10']=cell(11,10,'E');
next=applyMove(s,{x:10,y:11,rotation:2,meeple:null});o=getOfficialCountOptions(next);assert.equal(o.kind,'release');assert.equal(o.role,'road');next=applyOfficialCountDecision(next,'p2',{kind:'release',choices:[{uid:o.figures[0].uid,target:o.targets.find(t=>t.x===10&&t.y===10)}]});
assert.equal(next.civic.pending.kind,'transfer');assert.equal(next.civic.pending.piece.piece,'wagon');assert.equal(next.players[1].wagonLeft,0);next=applyOfficialCivicTransfer(next,'p2',null);assert.equal(next.players[1].wagonLeft,1);
s=setup();s.count.location='market';s.currentTileId='E';s=placeCountFigure(s,'p2',{district:'castle',piece:'mayor'},[{playerId:'p1',points:4,completedFeature:true}]);s.turnNumber++;
// A three-cell city with one pennant gives the mayor strength one and 8 points.
s.board['10,10']=cell(10,10,'F');s.board['9,10']=cell(9,10,'E',1);next=applyMove(s,{x:11,y:10,rotation:3,meeple:null});o=getOfficialCountOptions(next);assert.equal(o.role,'city');next=applyOfficialCountDecision(next,'p2',{kind:'release',choices:[{uid:o.figures[0].uid,target:o.targets[0]}]});assert.equal(next.players[1].score,8);assert.equal(next.players[1].mayorLeft,1);
// Last turn market release into a barn field is scored at one point per city
// and immediately returned; the barn receives its regular four points at final.
s=setup();s.currentTileId='B';s.deck=[];s.players.forEach(p=>{p.abbeyLeft=0;});s.board['10,10']=cell(10,10);s.board['11,10']=cell(11,10);s.board['10,11']=cell(10,11);s.board['11,11']=cell(11,11);s.board['12,10']=cell(12,10,'E');s.board['12,9']=cell(12,9,'E',2);s.civic.barns=[{x:11,y:11,playerId:'p1',anchor:{x:10,y:10,segmentId:'f1'}}];s.players[0].barnLeft=0;
s=placeCountFigure(s,'p2',{district:'market'},[{playerId:'p1',points:3,completedFeature:true}]);s.turnNumber++;
next=applyMove(s,{x:9,y:10,rotation:0,meeple:null});o=getOfficialCountOptions(next);assert.equal(o.kind,'market-release');next=applyOfficialCountDecision(next,'p2',{kind:'market-release',choice:{uid:o.figures[0].uid,target:o.targets.find(t=>t.x===10&&t.y===10)}});assert.equal(next.phase,'finished');assert.equal(next.players[1].score,1);assert.equal(next.players[1].meeplesLeft,7);assert.equal(next.players[0].score,4);
console.log('Count + Abbey/Barn: triggered market release, majority, Count entry, Mayor/Wagon district supply/transfer, final barn market score.');

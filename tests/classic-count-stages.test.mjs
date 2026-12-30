import assert from 'node:assert/strict';
import {CLASSIC_COUNT_DEFINITIONS,classicCountBoard} from '../data/count-city-graph.js';
import {BASE_TILES} from '../data/tiles-base.js';
import {initCountState,placeCountFigure,returnCountScored} from '../src/engine/count-rules.js';
import {newCountCompletedFeatures,beginCountScoringPlan,countScoreOptions,selectCountScoreFeature,submitCountScoreRelease,advanceCountScoringPlan,beginCountMarket,countMarketOptions,submitCountMarketRelease,finishCountMarket} from '../src/engine/count-stages.js';
const defs=new Map([...BASE_TILES,...CLASSIC_COUNT_DEFINITIONS].map(t=>[t.id,t]));
const setup=()=>initCountState({board:classicCountBoard(),players:[{id:'p1',meeplesLeft:7,bigLeft:1},{id:'p2',meeplesLeft:7,bigLeft:1}],turnNumber:1,lastEvents:[]},{cityEnabled:true});
let before=setup();before=placeCountFigure(before,'p2',{district:'castle',piece:'big'},[{playerId:'p1',points:4,completedFeature:true}],{moveCountTo:'cathedral'});
let after=structuredClone(before);after.board['0,3']={x:0,y:3,rotation:0,tileId:'E',meeple:null};
const completion=newCountCompletedFeatures(before,after,defs);assert.equal(completion.length,1);assert.equal(completion[0].role,'city');assert.equal(completion[0].targets.length,2);assert.ok(completion[0].targets.some(t=>t.x===0&&t.y===3&&t.segmentId==='c1'));
let s=beginCountScoringPlan(before,after,'p1',defs);let o=countScoreOptions(s);assert.equal(o.actorId,'p2');assert.equal(o.figures.length,1);assert.throws(()=>submitCountScoreRelease(s,'p1',[]),{code:'COUNT_INVALID_SCORING_CHOICE'});
const choice={uid:o.figures[0].uid,target:o.targets[0]};assert.throws(()=>submitCountScoreRelease(s,'p2',[{...choice,target:{x:0,y:2,segmentId:'core'}}]),{code:'COUNT_INVALID_SCORING_CHOICE'});
s=submitCountScoreRelease(s,'p2',[choice]);assert.equal(s.players[1].bigLeft,0);assert.equal(s.count.districts.castle.length,0);assert.equal(countScoreOptions(s).actorId,'p1');s=submitCountScoreRelease(s,'p1',[]);o=countScoreOptions(s);assert.equal(o.kind,'ready');assert.equal(o.released.length,1);assert.equal(o.released[0].piece,'big');assert.throws(()=>advanceCountScoringPlan(s),{code:"COUNT_INVALID_SCORING_CHOICE"});s=returnCountScored(s,o.released);s=advanceCountScoringPlan(s,o.released.map(r=>r.uid));assert.equal(countScoreOptions(s).kind,'done');s=advanceCountScoringPlan(s);assert.equal(s.count.pending,null);assert.equal(s.players[1].bigLeft,1);
// Multiple market figures release one at a time; the left player goes first.
s.count.location='castle';s.turnNumber++;s=placeCountFigure(s,'p1',{district:'market'},[{playerId:'p2',points:3,completedFeature:true}]);s.turnNumber++;s=placeCountFigure(s,'p2',{district:'market'},[{playerId:'p1',points:3,completedFeature:true}]);s.turnNumber++;s=placeCountFigure(s,'p2',{district:'market'},[{playerId:'p1',points:3,completedFeature:true}]);
s=beginCountMarket(s,'p1',defs);const order=[];while(countMarketOptions(s).kind==='market-release'){o=countMarketOptions(s);order.push(o.actorId);assert.ok(o.targets.some(p=>s.board[p.x+','+p.y].setup));assert.ok(o.targets.every(p=>p.segmentId!=='core'));const out=submitCountMarketRelease(s,o.actorId,{uid:o.figures[0].uid,target:o.targets[0]});s=out.state;assert.equal(out.figure.type,'field');}assert.deepEqual(order,['p2','p1','p2']);s=finishCountMarket(s);assert.equal(s.count.districts.market.length,0);
let blocked=setup();blocked.count.location='market';blocked=placeCountFigure(blocked,'p2',{district:'market'},[{playerId:'p1',points:2,completedFeature:true}]);blocked=beginCountMarket(blocked,'p1',defs);assert.equal(countMarketOptions(blocked).kind,'done');assert.equal(finishCountMarket(blocked).count.districts.market.length,1);
console.log('Count staged protocol: completion without claimant, reserved UID/target validation, clockwise release, explicit ready feature, final market circulation and block checked.');

// Multiple newly completed features require an explicit ordering choice.
let a=setup(),b=structuredClone(a);b.board['0,3']={x:0,y:3,rotation:0,tileId:'E',meeple:null};b.board['4,2']={x:4,y:2,rotation:3,tileId:'E',meeple:null};
let plan=beginCountScoringPlan(a,b,'p1',defs),opts=countScoreOptions(plan);assert.equal(opts.kind,'feature-order');assert.equal(opts.options.length,2);assert.throws(()=>selectCountScoreFeature(plan,'p2',opts.options[0].key),{code:'COUNT_INVALID_SCORING_CHOICE'});plan=selectCountScoreFeature(plan,'p1',opts.options[1].key);assert.equal(countScoreOptions(plan).kind,'release');

// Shrine release uses cathedral and the same follower token as the monastery API.
import {CLASSIC_CULTISTS} from '../data/tiles-count.js';
const shrineDefs=new Map([...defs,...CLASSIC_CULTISTS.map(t=>[t.id,t])]);let shrine=setup();shrine.board={};shrine.count.location='castle';
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)if(x||y)if(x!==1||y!==1)shrine.board[x+','+y]={x,y,rotation:0,tileId:'B',meeple:null};
shrine.board['0,0']={x:0,y:0,rotation:0,tileId:'CUE',meeple:null};shrine.players[1].abbotLeft=1;shrine=placeCountFigure(shrine,'p2',{district:'cathedral',piece:'abbot'},[{playerId:'p1',points:4,completedFeature:true}]);let complete=structuredClone(shrine);complete.board['1,1']={x:1,y:1,rotation:0,tileId:'B',meeple:null};
let p=beginCountScoringPlan(shrine,complete,'p1',shrineDefs);let v=countScoreOptions(p);assert.equal(v.role,'shrine');p=submitCountScoreRelease(p,'p2',[{uid:v.figures[0].uid,target:v.targets[0]}]);p=submitCountScoreRelease(p,'p1',[]);assert.equal(countScoreOptions(p).released[0].type,'monastery');

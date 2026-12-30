import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getValidMeepleSpots,applyMove,getScores} from '../src/engine/index.js';
import {scoreCompleted,finishGame} from '../src/engine/scoring.js';
import {currentShrineChallenges,validShrineAdjacency} from '../src/engine/count-rules.js';
import {remotePortalOptions} from '../src/engine/dragon-rules.js';
import {wagonDestinations,personalTileOptions} from '../src/engine/civic-rules.js';
import {tileDefinition} from '../src/engine/tile-registry.js';
const base=()=>createOfficialBaseGame({edition:'classic-2.1',expansions:['count-king-robber','inns-cathedrals','abbot','abbey-mayor','princess-dragon'],classicSixMode:'cultists',experimentalClassicAbbeyEnd:true,seed:1});
const cell=(x,y,id='B',meeple=null)=>({x,y,tileId:id,rotation:0,meeple});
const monk=(playerId,piece)=>({type:'monastery',segmentId:'monastery',playerId,...(piece?{piece}:{})});
const state=base();state.civic.pending=null;state.currentTileId='CUE';state.board={'-1,0':cell(-1,0),'1,0':cell(1,0)};
assert.equal(validShrineAdjacency(state,{x:0,y:0},tileDefinition(state,'CUE')),false);
assert.ok(!getValidPlacements(state).some(p=>p.x===0&&p.y===0));
state.board={'0,0':cell(0,0,'CUE'),'2,0':cell(2,0,'CUE'),'1,-1':cell(1,-1),'1,1':cell(1,1)};
assert.ok(!personalTileOptions(state).some(p=>p.x===1&&p.y===0));
state.board={'0,0':cell(0,0,'B')};
const spots=getValidMeepleSpots(state,{x:1,y:0,rotation:0}).filter(s=>s.type==='monastery');
assert.deepEqual(new Set(spots.map(s=>s.piece)),new Set([undefined,'big','abbot','wagon']));
let placed=applyMove(state,{x:1,y:0,rotation:0,meeple:{type:'monastery',segmentId:'monastery',piece:'abbot'}});
assert.equal(placed.board['1,0'].meeple.piece,'abbot');assert.equal(placed.players[0].abbotLeft,0);
const fixture=(both=false,loser='wagon',same=false)=>{
 const s=base();s.civic.pending=null;s.currentTileId='CUE';s.lastEvents=[];s.board={};
 for(let x=-1;x<=(both?2:1);x++)for(let y=-1;y<=1;y++)s.board[x+','+y]=cell(x,y,'B');
 s.board['0,0']=cell(0,0,'B',monk('p1'));
 s.board['1,0']=cell(1,0,'CUE',monk(same?'p1':'p2',loser));
 s.players[0].meeplesLeft--;s.players[same?0:1][loser?loser+'Left':'meeplesLeft']--;
 return s;
};
let a=fixture();assert.equal(currentShrineChallenges(a).length,1);a.fantasy.fairy={x:1,y:0,...monk('p2','wagon')};
scoreCompleted(a);assert.equal(a.players[0].score,9);assert.equal(a.players[1].score,0);assert.equal(a.players[1].wagonLeft,1);assert.equal(a.civic.transfers.length,0);assert.deepEqual(a.fantasy.fairy,{x:1,y:0});assert.equal(a.board['1,0'].meeple,null);assert.equal(a.lastEvents.find(e=>e.type==='shrine_challenge_resolved').result,'monastery');
assert.ok(remotePortalOptions(a).some(p=>p.x===1&&p.y===0&&p.type==='monastery'));assert.ok(wagonDestinations(a,{x:0,y:0}).some(p=>p.x===1&&p.y===0&&p.type==='monastery'));
let tie=fixture(true,'big');scoreCompleted(tie);assert.equal(tie.players[0].score,9);assert.equal(tie.players[1].score,9);assert.equal(tie.players[1].bigLeft,1);assert.equal(tie.lastEvents.find(e=>e.type==='shrine_challenge_resolved').result,'tie');
let own=fixture(false,'abbot',true);scoreCompleted(own);assert.equal(own.players[0].score,9);assert.equal(own.players[0].abbotLeft,1);assert.equal(own.players[0].meeplesLeft,7);
let remaining=fixture(false,'abbot');delete remaining.board['-1,-1'];assert.equal(currentShrineChallenges(remaining).length,1);assert.equal(getScores(remaining).byPlayer.p1.pending.monasteries,8);assert.equal(getScores(remaining).byPlayer.p2.pending.monasteries,6);finishGame(remaining);assert.equal(remaining.players[0].score,8);assert.equal(remaining.players[1].score,6);
let unoccupied=fixture();unoccupied.board['1,0'].meeple=null;unoccupied.players[1].wagonLeft++;scoreCompleted(unoccupied);assert.equal(unoccupied.lastEvents.some(e=>e.type==='shrine_challenge_resolved'),false);
console.log('Cultists: adjacency and Abbey placement, 4 piece choices, losing wagon/fairy, tie, own challenge, reoccupation, unresolved final and vacant shrine checked.');

// An abbot deliberately returned before completion cancels the occupied pair.
let recall=fixture(false,'abbot');delete recall.board['-1,-1'];recall.deck=['B'];recall.currentTileId='CUE';recall.currentPlayerIndex=1;
const move=getValidPlacements(recall).find(p=>Math.abs(p.x-1)>1||Math.abs(p.y)>1);
if(move){recall=applyMove(recall,{...move,meeple:null,recallAbbot:true});assert.equal(recall.players[1].abbotLeft,1);assert.equal(currentShrineChallenges(recall).length,0);}

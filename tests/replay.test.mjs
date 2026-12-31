import {replayTrial,practiceGoals,checkGoal} from '../src/ui/replay-sandbox.js';
import assert from 'node:assert/strict';
import {getPublicState,getScores} from "../src/engine/index.js";
import {scoreSeries} from "../src/ui/replay-chart.js";
import {make,exported,history} from "./replay-fixture.mjs";
import {finishAfk} from '../online/gameplay.mjs';
import {buildReplayFrames} from '../src/ui/replay.js';
for(let n=2;n<=5;n++){
  const {s,snapshots,penalties}=make(n*11,n),room={session:s,turnPenalties:penalties},final=exported(room),rows=history(room);
  const original=JSON.stringify(final),frames=buildReplayFrames(final,rows);
  assert.equal(frames.length,s.revision+1);assert.equal(JSON.stringify(final),original);
  const series=scoreSeries(frames);
  let previousPenalties=Object.fromEntries(final.players.map(p=>[p.id,0]));
  for(let i=0;i<frames.length;i++){
    const f=frames[i],expected=snapshots[i];
    assert.deepEqual(f.board,expected.board);assert.deepEqual(f.players,expected.players);
    assert.equal(f.revision,i);assert.equal(f.phase,expected.phase);assert.ok(!('deck' in f)&&!('currentTileId' in f));
    if(i>0)previousPenalties[rows[i-1].playerId]+=penalties[i-1];
    assert.deepEqual(f.timePenalties,previousPenalties);
    const report=getScores(expected).byPlayer;
    if(i){
      const trial=replayTrial(frames[i-1],f.lastMove);
      for(const [j,p] of expected.players.entries()){
        assert.equal(trial.baseline[j].completed,expected.finalBreakdown?.[p.id]?.completed ?? p.score);
        assert.equal(trial.baseline[j].total,report[p.id].total);
      }
    }
    for(const [j,p] of expected.players.entries()){
      const point=series[i][j];
      assert.equal(point.confirmed,p.score-previousPenalties[p.id]);
      assert.equal(point.total,report[p.id].total-previousPenalties[p.id]);
      assert.equal(point.totalGap,Math.max(...series[i].map(v=>v.total))-point.total);
      assert.equal(point.gap,Math.max(...series[i].map(v=>v.confirmed))-point.confirmed);
    }
  }
  assert.deepEqual(frames.at(-1).winnerIds,final.winnerIds);
  assert.throws(()=>buildReplayFrames(final,rows.slice(1)),/INCOMPLETE/);
  const tampered=structuredClone(rows);tampered[0].events.find(e=>e.type==='tile_placed').tileId=tampered[0].events.find(e=>e.type==='tile_placed').tileId==='A'?'B':'A';
  assert.throws(()=>buildReplayFrames(final,tampered),/INCOMPLETE/);
}
for(const moves of [0,5]){
  const {s,snapshots}=make(23,3,moves);
  const room=finishAfk({session:s,seats:['a','b','c'],createdAt:0,updated:0,timerSeconds:30,afkForfeitEnabled:true,afkGraceSeconds:60},90_000);
  const frames=buildReplayFrames(exported(room),history(room));
  assert.deepEqual(scoreSeries(frames).at(-1).map(p=>p.total),scoreSeries(frames)[moves].map(p=>p.total));
  assert.equal(frames.length,moves+2);assert.equal(frames[moves].phase,'playing');
  assert.equal(frames.at(-1).phase,'finished');assert.equal(frames.at(-1).revision,moves);
  assert.deepEqual(frames.at(-1).board,snapshots.at(-1).board);
  assert.deepEqual(frames.at(-1).winnerIds,room.session.state.winnerIds);
  assert.throws(()=>buildReplayFrames(getPublicState(s),history(room)),/INCOMPLETE/);
}
console.log('Replay OK: 2–5 player histories, board, meeple placement/returns, scoring, penalties, malformed journal and AFK terminal frame.');

{
  const {scoringMoments} = await import('../src/ui/replay-review.js');
  const players = [{id:'a',name:'Аня'}, {id:'b',name:'Борис'}];
  const events = [
    {type:'feature_scored',featureType:'city',playerIds:['a','b'],points:8},
    {type:'feature_scored',featureType:'road',playerIds:['b'],points:3},
    {type:'feature_scored',featureType:'road',playerIds:[],points:2},
  ];
  const rows = [
    {revision:0,events:[{type:'time_penalty',playerId:'a',points:2}]},
    {revision:1,events},
  ];
  assert.deepEqual([...scoringMoments(players,rows)], [
    [2,['Город · Аня, Борис +8 каждому','Дорога · Борис +3']],
  ]);
}

{
  const {keyMoments} = await import('../src/ui/replay-moments.js');
  const players = [{id:'a',name:'Аня',score:0},{id:'b',name:'Борис',score:0}];
  const frame = (revision,a,b) => ({revision,timePenalties:{a:0,b:0},
    players:[{...players[0],score:a},{...players[1],score:b}]});
  const frames = [frame(0,0,0),frame(1,8,0),frame(2,8,8),
    {...frame(2,8,11),phase:'finished',technicalResult:{},finalBreakdown:{
      a:{completed:8,fields:0},b:{completed:8,fields:3}}}];
  const history = ['a','b'].map(id=>({events:[{type:'feature_scored',playerIds:[id],featureType:'city',points:8}]}));
  assert.deepEqual(keyMoments(frames,history).map(r=>r.index),[1,1,2,2,3,3,3]);
  assert.deepEqual(keyMoments(frames,history,'b','city').map(r=>r.index),[2]);
  assert.deepEqual(keyMoments(frames,history,'a','field'),[]);
  assert.match(keyMoments(frames,history,'b','field')[0].label,/Технический итог.*Поле \+3/);
}

{
  const room={session:make(22,2).s};
  const frames=buildReplayFrames(exported(room),history(room));
  const copy=structuredClone(frames);
  const trial=replayTrial(frames[23],frames[24].lastMove);
  assert.deepEqual(trial.evaluate(0,null)[0],{completed:0,total:19});
  assert.deepEqual(trial.baseline[0],{completed:8,total:24});
  assert.throws(()=>trial.evaluate(0,{type:'city',segmentId:'invalid'}));
  const first=replayTrial(frames[0],frames[1].lastMove);
  for(const p of first.spots(0)) first.evaluate(0,p);
  assert.deepEqual(frames,copy);
}

{
  const room={session:make(22,2).s};
  const frames=buildReplayFrames(exported(room),history(room));
  const original=structuredClone(frames);
  assert.deepEqual(practiceGoals(frames),[{index:71,target:8}]);
  const wrong=structuredClone(frames);
  wrong[71].lastMove.x=999;
  assert.deepEqual(practiceGoals(wrong),[]);
  wrong[71].lastMove=frames[71].lastMove;
  wrong[71].finalBreakdown.p1.completed++;
  assert.deepEqual(practiceGoals(wrong),[]);
  assert.deepEqual(practiceGoals(frames.slice(0,71)),[]);
  const before=frames[70], trial=replayTrial(before,frames[71].lastMove);
  assert.equal(trial.original,12);
  for(const index of [10,11,12]){
    assert.equal(checkGoal(before,trial.evaluate(index,null),8).solved,true);
  }
  const miss=trial.evaluate(0,null);
  assert.ok(miss[before.currentPlayerIndex].total>=8);
  assert.deepEqual(checkGoal(before,miss,8),{gained:0,solved:false});
  assert.deepEqual(frames,original);
}

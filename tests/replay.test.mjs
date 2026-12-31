import assert from 'node:assert/strict';
import {createSession,submitCommand,getPublicState,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js';
import {finishAfk,adjustedResults} from '../online/gameplay.mjs';
import {buildReplayFrames} from '../src/ui/replay.js';
function make(seed,n,stop=Infinity){
  let s=createSession({players:Array.from({length:n},(_,i)=>({name:'P'+i})),seed});
  const snapshots=[getPublicState(s)],penalties=[];
  while(s.state.phase==='playing'&&s.revision<stop){
    const places=getValidPlacements(s.state),p=places[(s.revision*7+seed)%places.length],spots=getValidMeepleSpots(s.state,p);
    const move={...p,meeple:spots.length&&s.revision%3!==0?spots[0]:null};
    s=submitCommand(s,s.state.players[s.state.currentPlayerIndex].id,{type:'move',revision:s.revision,id:'test-'+s.revision,move});
    penalties.push(s.revision%9===0?2:0);snapshots.push(getPublicState(s));
  }
  return {s,snapshots,penalties};
}
function exported(room){
  return {...getPublicState(room.session),...adjustedResults(room),technicalResult:room.forfeit||null};
}
function history(room){return room.session.history.map(({revision,playerId,move,events})=>({revision,playerId,move,events:[...events,...(room.turnPenalties?.[revision]?[{type:'time_penalty',playerId,points:room.turnPenalties[revision]}]:[])]}));}
for(let n=2;n<=5;n++){
  const {s,snapshots,penalties}=make(n*11,n),room={session:s,turnPenalties:penalties},final=exported(room),rows=history(room);
  const original=JSON.stringify(final),frames=buildReplayFrames(final,rows);
  assert.equal(frames.length,s.revision+1);assert.equal(JSON.stringify(final),original);
  let previousPenalties=Object.fromEntries(final.players.map(p=>[p.id,0]));
  for(let i=0;i<frames.length;i++){
    const f=frames[i],expected=snapshots[i];
    assert.deepEqual(f.board,expected.board);assert.deepEqual(f.players,expected.players);
    assert.equal(f.revision,i);assert.equal(f.phase,expected.phase);assert.ok(!('deck' in f)&&!('currentTileId' in f));
    if(i>0)previousPenalties[rows[i-1].playerId]+=penalties[i-1];
    assert.deepEqual(f.timePenalties,previousPenalties);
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

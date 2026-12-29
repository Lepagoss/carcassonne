import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getValidPlacements } from '../src/engine/index.js';
const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'carc-ux-test-'));
let child;
const base='http://127.0.0.1:18085';
async function start(){
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18085',ROOM_DIR:scratch},stdio:'inherit'});
  for(let i=0;i<50;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
  throw Error('server failed');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}}
async function req(p,method='GET',data,token){
  const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{} )},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:res.status===204?await res.text():await res.json()};
}
try{
  await start();
  const players=[{name:'Дима'},{name:'Паша'}];
  const a=await req('/api/rooms','POST',{players,timerSeconds:90,showTileCounts:true});assert.equal(a.status,201);
  const {room,tokens,snapshot:s}=a.value,endpoint='/api/rooms/'+room;
  assert.equal(s.showTileCounts,true);
  const normal=await req('/api/rooms','POST',{players});assert.equal(normal.value.snapshot.showTileCounts,false);
  assert.equal((await req('/api/rooms','POST',{players,showTileCounts:'true'})).status,400);
  assert.equal(Object.values(s.remaining).reduce((a,b)=>a+b,0),70);
  assert.ok(!('deck' in s)&&!('matchStats' in s));
  assert.equal((await req(endpoint+'/rematch','POST',{},tokens[0])).value.error,'MATCH_NOT_FINISHED');
  let state=s;
  while(state.phase==='playing'){
    const r=await req(endpoint+'/move','POST',{type:'move',revision:state.revision,id:'ux-move-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}},tokens[state.currentPlayerIndex]);
    assert.equal(r.status,200);assert.equal(r.value.historyDelta.length,1);assert.equal(r.value.historyFrom,state.revision);
    assert.ok(!('id' in r.value.historyDelta[0]));
    state=r.value;
  }
  const whole=(await req(endpoint,'GET',undefined,tokens[1])).value;
  assert.equal(whole.historyDelta.length,state.revision);
  assert.ok(whole.matchStats);
  assert.equal(Object.values(whole.matchStats).reduce((n,p)=>n+p.turns,0),state.revision);
  for(const p of whole.players){const stats=whole.matchStats[p.id];assert.equal(Object.values(stats.byType).reduce((x,y)=>x+y,0),p.score);}
  assert.equal(whole.historyFrom,0);
  assert.equal(whole.historyDelta.at(-1).events.at(-1).type,'game_finished');
  const late=(await req(endpoint+'?since='+String(state.revision-2),'GET',undefined,tokens[1])).value;
  assert.equal(late.historyDelta.length,2);
  assert.equal((await req(endpoint+'/rematch','POST',{})).status,401);
  const first=(await req(endpoint+'/rematch','POST',{},tokens[0])).value;
  assert.notEqual(first.room,room);assert.notEqual(first.token,tokens[0]);
  assert.deepEqual(first.snapshot.waitingForPlayers,['p2']);assert.equal(first.snapshot.showTileCounts,true);
  assert.equal(first.snapshot.startedAt,null);
  assert.equal(first.snapshot.turnDeadlineAt,null);
  const nextEndpoint='/api/rooms/'+first.room;
  assert.equal((await req(nextEndpoint,'GET',undefined,tokens[0])).status,401);
  const before=await req(nextEndpoint+'/move','POST',{type:'move',revision:0,id:'before',move:{...getValidPlacements(first.snapshot)[0],meeple:null}},first.token);
  assert.equal(before.value.error,'WAITING_FOR_PLAYERS');
  await stop();await start();
  const retry=(await req(endpoint+'/rematch','POST',{},tokens[0])).value;
  assert.equal(retry.room,first.room);assert.equal(retry.token,first.token);
  const second=(await req(endpoint+'/rematch','POST',{},tokens[1])).value;
  assert.equal(second.room,first.room);assert.notEqual(second.token,first.token);
  assert.deepEqual(second.snapshot.waitingForPlayers,[]);
  assert.equal(second.snapshot.actor,'p2');assert.ok(Number.isFinite(second.snapshot.startedAt));
  assert.equal(second.snapshot.turnDeadlineAt-second.snapshot.startedAt,90_000);
  const ready=(await req(nextEndpoint,'GET',undefined,first.token)).value;
  assert.deepEqual(ready.waitingForPlayers,[]);
  const accepted=await req(nextEndpoint+'/move','POST',{type:'move',revision:0,id:'after',move:{...getValidPlacements(ready)[0],meeple:null}},first.token);
  assert.equal(accepted.status,200);assert.equal(accepted.value.revision,1);
  const old=await req(endpoint,'GET',undefined,tokens[0]);assert.equal(old.value.phase,'finished');
  const disk=await fs.readFile(path.join(scratch,first.room+'.json'),'utf8');
  assert.ok(!disk.includes(first.token)&&!disk.includes(second.token));
  console.log('UX OK: full game results, full/delta journal, auth, rematch lobby, unique seat tokens, retry/restart, waiting, timer starts on readiness');
}finally{await stop();await fs.rm(scratch,{recursive:true,force:true})}

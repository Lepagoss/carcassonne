import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {getValidPlacements} from '../src/engine/index.js';
import {latePenalty,adjustedResults,RoomChat} from './gameplay.mjs';

const demo={timePenaltyEnabled:true,timerSeconds:30,updated:1000,createdAt:1000};
assert.equal(latePenalty(demo,31000),0);
assert.equal(latePenalty(demo,31001),1);
assert.equal(latePenalty(demo,61000),1);
assert.equal(latePenalty(demo,61001),2);
assert.equal(latePenalty(demo,1e9),5);
assert.equal(latePenalty({...demo,timePenaltyEnabled:false},1e9),0);
const winner=adjustedResults({session:{state:{phase:'finished',players:[{id:'p1',score:20},{id:'p2',score:18}]},history:[{revision:0,playerId:'p1'}]},turnPenalties:[3]});
assert.deepEqual(winner,{effectiveScores:{p1:17,p2:18},timePenalties:{p1:3,p2:0},winnerIds:['p2']});
let t=0;const memory=new RoomChat({now:()=>t,maxMessages:2,ttl:100});
const player={id:'p1',name:'A'};const empty=memory.cursor('r');
memory.send('r',player,'👋');const old=memory.cursor('r');memory.send('r',player,'ok');memory.send('r',player,'👍');
assert.equal(memory.snapshot('r',old).messages.length,2);
assert.equal(memory.snapshot('r',empty).reset,true);assert.equal(memory.snapshot('r','0').messages[0].text,'ok');
t=200;memory.clean();assert.equal(memory.snapshot('r',old).messages.length,0);
assert.throws(()=>memory.send('r',player,'x'.repeat(301)),/INVALID_CHAT/);

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-gameplay-')),base='http://127.0.0.1:18123';let child;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18123',HOST:'127.0.0.1',ROOM_DIR:dir,AUTH_MODE:'disabled'},stdio:'inherit'});
  for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await sleep(100)}throw Error('server not started');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}}
async function req(p,method='GET',data,token){
  const res=await fetch(base+p,{method,signal:AbortSignal.timeout(10500),headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:res.status===204?null:await res.json()};
}
try{
  await start();
  const players=[{name:'Дима'},{name:'Паша'}];
  assert.equal((await req('/api/rooms','POST',{players,timePenaltyEnabled:true})).status,400);
  const a=await req('/api/rooms','POST',{players,timerSeconds:30,requireReady:true,chatEnabled:true,timePenaltyEnabled:true});
  assert.equal(a.status,201);const {room,tokens,snapshot:s}=a.value,endpoint='/api/rooms/'+room;
  assert.equal(s.startedAt,null);assert.equal(s.turnDeadlineAt,null);assert.deepEqual(s.waitingForPlayers,['p1','p2']);
  const move={type:'move',revision:0,id:'manual',move:{...getValidPlacements(s)[0],meeple:null}};
  assert.equal((await req(endpoint+'/move','POST',move,tokens[0])).value.error,'WAITING_FOR_PLAYERS');
  assert.equal((await req(endpoint+'/ready','POST',{ready:true})).status,401);
  const first=await req(endpoint+'/ready','POST',{ready:true},tokens[0]);assert.deepEqual(first.value.waitingForPlayers,['p2']);
  assert.equal((await req(endpoint+'/ready','POST',{ready:false},tokens[0])).value.waitingForPlayers.length,2);
  assert.equal((await req(endpoint+'/ready','POST',{ready:true},tokens[0])).status,200);
  const ready=await req(endpoint+'/ready','POST',{ready:true},tokens[1]);
  assert.deepEqual(ready.value.waitingForPlayers,[]);assert.equal(ready.value.turnDeadlineAt-ready.value.startedAt,30000);
  assert.equal((await req(endpoint+'/ready','POST',{ready:false},tokens[0])).status,409);
  const emptyChat=(await req(endpoint+'?chat=0','GET',undefined,tokens[0])).value.chat.cursor;
  const waiting=req(endpoint+'?since=0&wait=1&chat='+emptyChat,'GET',undefined,tokens[1]);
  await sleep(100);
  const message=await req(endpoint+'/chat','POST',{text:'Привет 👋 <b>текст</b>',cursor:emptyChat},tokens[0]);assert.equal(message.status,200);
  assert.equal(message.value.chat.messages[0].name,'Дима');
  const received=await waiting;assert.equal(received.status,200);assert.equal(received.value.revision,0);assert.equal(received.value.chat.messages[0].text,'Привет 👋 <b>текст</b>');
  assert.equal((await req(endpoint+'/chat','POST',{text:'test'},undefined)).status,401);
  assert.equal((await req(endpoint+'/chat','POST',{text:'x'.repeat(301)},tokens[0])).status,400);
  const secondRoom=await req('/api/rooms','POST',{players});
  assert.equal((await req('/api/rooms/'+secondRoom.value.room+'?chat=0','GET',undefined,secondRoom.value.tokens[0])).value.chat,undefined);
  assert.equal((await req('/api/rooms/'+secondRoom.value.room+'/chat','POST',{text:'no'},secondRoom.value.tokens[0])).status,409);
  await stop();
  const file=path.join(dir,room+'.json'),raw=JSON.parse(await fs.readFile(file,'utf8'));
  raw.updated=Date.now()-96000;raw.createdAt=raw.updated;await fs.writeFile(file,JSON.stringify(raw));
  await start();
  const afterRestart=(await req(endpoint+'?chat='+message.value.chat.cursor,'GET',undefined,tokens[0])).value;
  assert.equal(afterRestart.revision,0,'no automatic moves even when expired');assert.deepEqual(afterRestart.chat.messages,[]);assert.equal(afterRestart.chat.reset,true);
  const late=await req(endpoint+'/move','POST',move,tokens[0]);assert.equal(late.status,200);assert.equal(late.value.timePenalties.p1,3);
  assert.equal(late.value.effectiveScores.p1,late.value.players[0].score-3);
  assert.ok(late.value.historyDelta[0].events.some(e=>e.type==='time_penalty'&&e.points===3));
  assert.equal((await req(endpoint+'/move','POST',move,tokens[0])).value.timePenalties.p1,3,'retry is idempotent');
  let state=late.value;
  while(state.phase==='playing'){
    const actor=state.currentPlayerIndex;
    const r=await req(endpoint+'/move','POST',{type:'move',revision:state.revision,id:'manual-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}},tokens[actor]);
    assert.equal(r.status,200);state=r.value;
  }
  assert.equal(state.timePenalties.p1,3);assert.equal(state.timePenalties.p2,0);
  assert.equal(state.effectiveScores.p1,state.players[0].score-3);
  const best=Math.max(...Object.values(state.effectiveScores));assert.deepEqual(state.winnerIds,state.players.filter(p=>state.effectiveScores[p.id]===best).map(p=>p.id));
  const rematch=await req(endpoint+'/rematch','POST',{},tokens[0]);assert.equal(rematch.status,200);
  assert.equal(rematch.value.snapshot.requireReady,true);assert.equal(rematch.value.snapshot.timePenaltyEnabled,true);assert.equal(rematch.value.snapshot.chatEnabled,true);assert.equal(rematch.value.snapshot.timePenalties.p1,0);
  console.log('Gameplay OK: optional 30s timer, explicit readiness, no auto actions, authorized private chat/emoji, restart reset, exact and idempotent penalty, adjusted winners and rematch');
}finally{await stop();await fs.rm(dir,{recursive:true,force:true});}

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getValidPlacements } from '../src/engine/index.js';
import { pollDelay, secondsRemaining, elapsedSeconds, formatDuration } from '../src/ui/poll-policy.js';
const visible={hasRoom:true,visible:true,connected:true,finished:false,myTurn:false,failures:0};
assert.equal(pollDelay(visible),1200);
assert.equal(pollDelay({...visible,myTurn:true}),6000);
for(const patch of [{visible:false},{hasRoom:false},{finished:true},{connected:false}])assert.equal(pollDelay({...visible,...patch}),null);
assert.equal(pollDelay({...visible,failures:1}),2000);
assert.equal(pollDelay({...visible,failures:10}),30000);
assert.equal(secondsRemaining(10000,9200),1);assert.equal(secondsRemaining(10000,10100),0);
assert.equal(elapsedSeconds(10000,100,5100),15);
assert.equal(elapsedSeconds(10000,100,5100,true),10);
assert.equal(formatDuration(3661),'1:01:01');
const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'carc-economy-test-'));
let child;
const base='http://127.0.0.1:18086';
async function start(args=[]){
  child=spawn(process.execPath,[...args,'online/server.mjs'],{env:{...process.env,PORT:'18086',HOST:'127.0.0.1',AUTH_MODE:'disabled',ROOM_DIR:scratch},stdio:'inherit'});
  for(let i=0;i<50;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
  throw Error('server failed');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}}
async function req(p,method='GET',data,token){
  const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:res.status===204?await res.text():await res.json(),headers:res.headers};
}
try{
  await start();
  const players=[{name:'Дима'},{name:'Паша'}];
  assert.equal((await req('/api/rooms','POST',{players,timerSeconds:61})).status,400);
  const a=await req('/api/rooms','POST',{players,timerSeconds:90});assert.equal(a.status,201);
  const {room,tokens,snapshot:s}=a.value,endpoint='/api/rooms/'+room;
  assert.equal(s.timerSeconds,90);
  assert.equal(s.turnDeadlineAt-s.startedAt,90_000);
  assert.equal(s.startedAt,s.updated);
  assert.equal(s.finishedAt,null);
  assert.equal((await req(endpoint+'?since=0','GET',undefined,tokens[0])).status,204);
  assert.equal((await req(endpoint+'?since=0')).status,401);
  assert.equal((await req(endpoint+'?since=x','GET',undefined,tokens[0])).status,400);
  await new Promise(r=>setTimeout(r,20));
  const move={type:'move',revision:0,id:'timer-move',move:{...getValidPlacements(s)[0],meeple:null}};
  // Block staging even under privileged CI users, without touching the committed file.
  const file=path.join(scratch,room+'.json'),temp=file+'.tmp';
  const original=await fs.readFile(file,'utf8');
  await fs.mkdir(temp);
  const failed=await req(endpoint+'/move','POST',move,tokens[0]);
  assert.equal(failed.status,500);
  assert.deepEqual(failed.value,{error:'SERVER_ERROR'});
  assert.equal(await fs.readFile(file,'utf8'),original);
  const observer=(await req(endpoint,'GET',undefined,tokens[1])).value;
  assert.equal(observer.revision,0);
  assert.deepEqual(observer.historyDelta,[]);
  assert.equal(observer.turnDeadlineAt,s.turnDeadlineAt);

  // Simulate an interrupted write left behind before rename.
  await stop();
  await fs.rename(temp,temp+'.blocked');
  await fs.writeFile(temp,'{"session":',{flag:'wx'});
  await start();
  assert.equal((await req(endpoint,'GET',undefined,tokens[1])).value.revision,0);
  const next=await req(endpoint+'/move','POST',move,tokens[0]);assert.equal(next.status,200);
  assert.equal(next.value.startedAt,s.startedAt);
  assert.ok(next.value.turnDeadlineAt>s.turnDeadlineAt);
  const retry=await req(endpoint+'/move','POST',move,tokens[0]);assert.equal(retry.value.turnDeadlineAt,next.value.turnDeadlineAt);
  assert.equal((await req(endpoint+'?since=0','GET',undefined,tokens[1])).value.revision,1);
  assert.equal((await req(endpoint+'?since=1','GET',undefined,tokens[1])).status,204);
  await stop();await start();
  const restored=(await req(endpoint,'GET',undefined,tokens[1])).value;
  assert.equal(restored.startedAt,s.startedAt);
  assert.equal(restored.turnDeadlineAt,next.value.turnDeadlineAt);
  const committed=await fs.readFile(file,'utf8');
  assert.equal(JSON.parse(committed).session.history.length,1);
  const replay=await req(endpoint+'/move','POST',move,tokens[0]);
  assert.equal(replay.status,200);
  assert.equal(replay.value.revision,1);
  assert.equal(replay.value.turnDeadlineAt,next.value.turnDeadlineAt);
  assert.equal(await fs.readFile(file,'utf8'),committed);
  let final=restored;
  while(final.phase==='playing'){
    const r=await req(endpoint+'/move','POST',{type:'move',revision:final.revision,id:'finish-'+final.revision,move:{...getValidPlacements(final)[0],meeple:null}},tokens[final.currentPlayerIndex]);
    assert.equal(r.status,200);final=r.value;
  }
  assert.equal(final.startedAt,s.startedAt);
  assert.equal(final.turnDeadlineAt,null);
  assert.ok(final.finishedAt>=s.startedAt);
  const b=await req('/api/rooms','POST',{players});assert.equal(b.value.snapshot.timerSeconds,0);
  assert.equal(b.value.snapshot.turnDeadlineAt,null);
  assert.ok(Number.isFinite(b.value.snapshot.startedAt));
  // Recovery without a server restart, including two overlapping retries.
  const route='/api/rooms/'+b.value.room+'/move';
  const blocked=path.join(scratch,b.value.room+'.json.tmp');
  const command={type:'move',revision:0,id:'live-retry',move:{...getValidPlacements(b.value.snapshot)[0],meeple:null}};
  const send=()=>req(route,'POST',command,b.value.tokens[0]);
  await fs.mkdir(blocked);
  assert.equal((await send()).status,500);
  await fs.rename(blocked,blocked+'.resolved');
  for(const result of await Promise.all([send(),send()])){
    assert.equal(result.status,200);
    assert.equal(result.value.revision,1);
  }
  const saved=JSON.parse(await fs.readFile(path.join(scratch,b.value.room+'.json'),'utf8'));
  assert.equal(saved.session.history.length,1);
  // Only this child imports the shim. Fail the first rename, exit after the second.
  await stop();
  const shim=path.join(scratch,'rename-fault.mjs');
  const target=path.join(scratch,b.value.room+'.json');
  await fs.writeFile(shim,`
    import fs from 'node:fs';
    const rename=fs.renameSync;
    let first=true;
    fs.renameSync=(from,to)=>{
      if(to!==${JSON.stringify(target)})return rename(from,to);
      if(first){
        first=false;
        throw Object.assign(new Error('synthetic rename failure'),{code:'EIO'});
      }
      rename(from,to);
      process.exit(73);
    };
  `);
  await start(['--import',shim]);
  const prior=await fs.readFile(target,'utf8');
  const view=(await req('/api/rooms/'+b.value.room,'GET',undefined,b.value.tokens[1])).value;
  const second={type:'move',revision:1,id:'lost-response',move:{...getValidPlacements(view)[0],meeple:null}};
  const submit=()=>req(route,'POST',second,b.value.tokens[1]);
  assert.equal((await submit()).status,500);
  assert.equal(JSON.parse(await fs.readFile(target+'.tmp','utf8')).session.revision,2);
  assert.equal(await fs.readFile(target,'utf8'),prior);
  assert.equal((await req('/api/rooms/'+b.value.room,'GET',undefined,b.value.tokens[0])).value.revision,1);
  const exit=new Promise(resolve=>child.once('exit',resolve));
  await assert.rejects(submit(),TypeError);
  assert.equal(await exit,73);
  const published=await fs.readFile(target,'utf8');
  assert.equal(JSON.parse(published).session.history.length,2);
  await start();
  const recovered=await submit();
  assert.equal(recovered.status,200);
  assert.equal(recovered.value.revision,2);
  assert.equal(await fs.readFile(target,'utf8'),published);
  console.log('Economy OK: paused polling, backoff, unchanged revision, authorization, elapsed/turn time, idempotency, restart and no-timer compatibility');
}finally{await stop();await fs.rm(scratch,{recursive:true,force:true})}

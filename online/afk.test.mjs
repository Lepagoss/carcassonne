import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createSession} from '../src/engine/index.js';
import {forfeitDeadline,finishAfk,adjustedResults,forfeitRanking,gameOptions} from './gameplay.mjs';
import {ratingChanges} from './rating.mjs';
const demo={session:createSession({players:[{name:'A'},{name:'B'},{name:'C'}],seed:123}),seats:['a','b','c'],createdAt:1000,updated:1000,timerSeconds:30,afkForfeitEnabled:true,afkGraceSeconds:60};
assert.equal(forfeitDeadline(demo),91000);
assert.equal(finishAfk(demo,90999),demo);
const ended=finishAfk(demo,91000);
assert.equal(ended.session.revision,0);assert.deepEqual(ended.session.state.board,demo.session.state.board);assert.equal(ended.forfeit.offenderId,'p1');
assert.deepEqual(adjustedResults(ended).winnerIds,['p2','p3']);assert.deepEqual(ended.session.state.winnerIds,['p2','p3']);
assert.deepEqual(forfeitRanking(ended),{p1:0,p2:1,p3:1});
assert.deepEqual(ratingChanges(Object.entries(forfeitRanking(ended)).map(([id,score])=>({id,score,rating:1000}))),{p1:-16,p2:8,p3:8});
assert.throws(()=>gameOptions({afkForfeitEnabled:true},0,3),/PENALTY_REQUIRES_TIMER/);
assert.throws(()=>gameOptions({afkForfeitEnabled:true,timePenaltyEnabled:true},30,3),/CHOOSE_ONE_SANCTION/);
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-afk-test-')),outbox=path.join(dir,'outbox.json'),base='http://127.0.0.1:18125';let child;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18125',HOST:'127.0.0.1',ROOM_DIR:dir,NODE_ENV:'test',AUTH_MODE:'test',AUTH_TEST_OUTBOX:outbox,AUTH_PUBLIC_ORIGIN:base},stdio:'inherit'});
  for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await sleep(100)}throw Error('server not started');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}}
async function req(p,method='GET',data,{token,cookie}={}){
  const res=await fetch(base+p,{method,signal:AbortSignal.timeout(10500),headers:{Origin:base,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(cookie?{Cookie:cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:res.status===204?null:await res.json(),headers:res.headers};
}
async function signup(name){
  assert.equal((await req('/api/auth/start','POST',{email:name+'@example.invalid'})).status,202);
  const mail=JSON.parse(await fs.readFile(outbox,'utf8'));
  const r=await req('/api/auth/verify','POST',{token:mail.link.split('#verify=')[1]});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];
}
try{
  await start();
  const cookies=[];for(const name of ['a','b','c'])cookies.push(await signup(name));
  const created=await req('/api/rooms','POST',{players:[{name:'A'},{name:'B'},{name:'C'}],timerSeconds:30,afkForfeitEnabled:true,afkGraceSeconds:60},{cookie:cookies[0]});
  assert.equal(created.status,201);
  const {room,tokens,snapshot:s}=created.value,endpoint='/api/rooms/'+room;
  assert.equal(s.afkDeadlineAt-s.turnDeadlineAt,60000);
  for(let i=1;i<3;i++)assert.equal((await req(endpoint+'/claim','POST',{}, {cookie:cookies[i],token:tokens[i]})).status,200);
  await stop();
  const file=path.join(dir,room+'.json'),raw=JSON.parse(await fs.readFile(file,'utf8'));
  raw.updated=Date.now()-87500;raw.createdAt=raw.updated;
  await fs.writeFile(file,JSON.stringify(raw));
  await start();
  const active=await req(endpoint,'GET',undefined,{cookie:cookies[1]});assert.equal(active.value.phase,'playing');
  const final=await req(endpoint+'?since=0&wait=1','GET',undefined,{cookie:cookies[1]});
  assert.equal(final.status,200);assert.equal(final.value.phase,'finished');assert.equal(final.value.revision,0);
  assert.deepEqual(final.value.board,active.value.board);assert.equal(final.value.technicalResult.offenderId,'p1');assert.deepEqual(final.value.winnerIds,['p2','p3']);
  for(let i=0;i<3;i++){
    const p=(await req('/api/auth/me','GET',undefined,{cookie:cookies[i]})).value.account;
    assert.equal(p.afkWarnings,i===0?1:0);assert.equal(p.wins,i===0?0:1);assert.equal(p.rating,1000);assert.equal(p.xp,0);
  }
  await stop();await start();
  assert.equal((await req(endpoint,'GET',undefined,{cookie:cookies[2]})).value.technicalResult.offenderId,'p1');
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:cookies[0]})).value.account.afkWarnings,1);
  console.log('AFK OK: warning grace, same-revision terminal snapshot and wake-up, no fabricated tile, tied winners, once-only account warning, no casual rating/XP farming and restart');
}finally{await stop();await fs.rm(dir,{recursive:true,force:true});}

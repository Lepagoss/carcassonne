import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {getValidPlacements} from '../src/engine/index.js';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-auth-test-'));
const outbox=path.join(dir,'outbox.json'),base='http://127.0.0.1:18083',adminKey='synthetic-test-secret-0123456789-abcdefghijk';
let child;
async function start(mode='test'){
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18083',HOST:'127.0.0.1',ROOM_DIR:dir,NODE_ENV:'test',AUTH_MODE:mode,AUTH_TEST_OUTBOX:outbox,
    AUTH_PUBLIC_ORIGIN:base,AUTH_ADMIN_EMAILS:'admin@example.invalid',AUTH_ADMIN_KEY:adminKey},stdio:'inherit'});
  for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
  throw Error('server failed');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}}
async function req(p,method='GET',data,{cookie,token,origin=base,headers={}}={}){
  const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{}),...(token?{Authorization:'Bearer '+token}:{}),...headers},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:res.status===204?null:await res.json(),headers:res.headers};
}
async function signup(email){
  assert.equal((await req('/api/auth/start','POST',{email})).status,202);
  const out=JSON.parse(await fs.readFile(outbox,'utf8'));assert.equal(out.email,email);
  const token=new URL(out.link).hash.slice('#verify='.length);assert.match(token,/^[a-f0-9]{64}$/);
  const v=await req('/api/auth/verify','POST',{token});assert.equal(v.status,200);
  assert.match(v.headers.get('set-cookie'),/HttpOnly/);
  const cookie=v.headers.get('set-cookie').split(';')[0];
  assert.equal((await req('/api/auth/verify','POST',{token})).status,400);
  return {cookie,user:v.value.account};
}
try{
  await start('disabled');
  assert.deepEqual((await req('/api/auth/me')).value,{enabled:false,emailEnabled:false,telegramEnabled:false,account:null});
  assert.equal((await req('/api/auth/start','POST',{email:'admin@example.invalid'})).status,503);
  await stop();await start();
  assert.equal((await req('/api/auth/start','POST',{email:'admin@example.invalid'},{origin:'https://evil.invalid'})).status,403);
  const admin=await signup('admin@example.invalid'), player=await signup('player@example.invalid');
  assert.ok(admin.user.isAdmin);assert.equal(player.user.isAdmin,false);
  assert.ok(!('email' in admin.user));
  assert.equal((await req('/api/auth/profile','POST',{name:'Дима'},{cookie:admin.cookie})).value.account.name,'Дима');
  assert.equal((await req('/api/admin/metrics','POST',{}, {cookie:player.cookie,headers:{'X-Admin-Key':adminKey}})).status,403);
  assert.equal((await req('/api/admin/metrics','POST',{}, {cookie:admin.cookie,headers:{'X-Admin-Key':'wrong'}})).status,403);
  assert.equal((await req('/api/admin/metrics','POST',{}, {cookie:admin.cookie,headers:{'X-Admin-Key':adminKey}})).value.accounts,2);
  const result=await req('/api/rooms','POST',{players:[{name:'Дима'},{name:'Паша'}]},{cookie:admin.cookie});
  assert.equal(result.status,201);const {room,tokens,snapshot:s}=result.value,endpoint='/api/rooms/'+room;
  assert.ok(!('accountIds' in s));
  assert.equal((await req(endpoint+'/claim','POST',{}, {token:tokens[1],cookie:admin.cookie})).status,409);
  assert.equal((await req(endpoint+'/claim','POST',{}, {token:tokens[1],cookie:player.cookie})).status,200);
  assert.equal((await req('/api/account/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.length,1);
  assert.equal((await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.length,0);
  const publicCreated=await req('/api/public/create','POST',{title:'Открытая тестовая',capacity:2,timerSeconds:60,showTileCounts:false},{cookie:admin.cookie});
  assert.equal(publicCreated.status,201);const publ=publicCreated.value, pubEndpoint='/api/rooms/'+publ.room;
  assert.equal(publ.snapshot.startedAt,null);assert.deepEqual(publ.snapshot.waitingForPlayers,['p2']);
  const list=(await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms;
  assert.equal(list.length,1);assert.equal(list[0].id,publ.room);assert.ok(!('token' in list[0]));
  assert.equal((await req('/api/public/join','POST',{room},{cookie:player.cookie})).status,404);
  await stop();await start();
  assert.equal((await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.length,1);
  const joined=await req('/api/public/join','POST',{room:publ.room},{cookie:player.cookie});
  assert.equal(joined.status,200);assert.equal(joined.value.snapshot.actor,'p2');assert.deepEqual(joined.value.snapshot.waitingForPlayers,[]);
  assert.equal(joined.value.snapshot.turnDeadlineAt-joined.value.snapshot.startedAt,60000);
  assert.equal((await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.length,0);
  assert.equal((await req(pubEndpoint,'GET',undefined,{token:publ.token,cookie:admin.cookie})).value.waitingForPlayers.length,0);
  let state=s;
  while(state.phase==='playing'){
    const r=await req(endpoint+'/move','POST',{type:'move',revision:state.revision,id:'acc-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}},{token:tokens[state.currentPlayerIndex],cookie:[admin.cookie,player.cookie][state.currentPlayerIndex]});
    assert.equal(r.status,200);state=r.value;
  }
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.matches,1);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.xp,10);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.rating,1000);
  assert.equal((await req(endpoint,'GET',undefined,{token:tokens[1]})).status,401);
  assert.equal((await req(endpoint,'GET',undefined,{token:tokens[1],cookie:admin.cookie})).status,401);
  const before=await req(endpoint,'GET',undefined,{token:tokens[1],cookie:player.cookie});assert.equal(before.value.phase,'finished');
  await stop();await start();
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.matches,1);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.xp,10);
  const rejoin=await req('/api/account/rejoin','POST',{room},{cookie:player.cookie});
  assert.equal(rejoin.status,200);assert.notEqual(rejoin.value.token,tokens[1]);
  assert.equal((await req(endpoint,'GET',undefined,{token:tokens[1]})).status,401);
  assert.equal((await req(endpoint,'GET',undefined,{token:rejoin.value.token,cookie:player.cookie})).value.phase,'finished');
  assert.equal((await req('/api/auth/logout','POST',{}, {cookie:player.cookie})).status,200);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:player.cookie})).value.account,null);
  const second=await signup('admin@example.invalid');assert.equal(second.user.id,admin.user.id);
  assert.equal((await req('/api/auth/logout-all','POST',{}, {cookie:second.cookie})).status,200);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account,null);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:second.cookie})).value.account,null);
  console.log('Accounts OK: disabled-by-default, CSRF, one-time email link, separate identities, admin authorization, account-bound room, private XP once, recovery/token rotation and logout');
}finally{await stop();await fs.rm(dir,{recursive:true,force:true})}

import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createAccounts} from './accounts.mjs';
import {getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-ranked-test-'));
const outbox=path.join(dir,'outbox.json'),base='http://127.0.0.1:18291';
const env={...process.env,PORT:'18291',HOST:'127.0.0.1',ROOM_DIR:dir,NODE_ENV:'test',AUTH_MODE:'test',AUTH_TEST_OUTBOX:outbox,AUTH_PUBLIC_ORIGIN:base};
let child;
async function start(){child=spawn(process.execPath,['online/server.mjs'],{env,stdio:'inherit'});for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,75));}throw Error('server failed');}
async function stop(){if(child?.exitCode===null&&child.signalCode===null){const p=child;const done=new Promise(r=>p.once('exit',r));p.kill();await done;}child=null;}
async function req(p,method='GET',data,{cookie,token,origin=base}={}){const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});return {status:res.status,value:res.status===204?null:await res.json()};}
async function signup(email){assert.equal((await req('/api/auth/start','POST',{email})).status,202);const out=JSON.parse(await fs.readFile(outbox,'utf8'));const token=new URL(out.link).hash.slice('#verify='.length);const res=await fetch(base+'/api/auth/verify',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({token})});assert.equal(res.status,200);return {cookie:res.headers.get('set-cookie').split(';')[0],user:(await res.json()).account};}
try{
 await start();const a=await signup('a@example.invalid'),b=await signup('b@example.invalid');
 const setup={ranked:true,players:[{name:'not account'},{name:'invite'}],timerSeconds:0};
 assert.equal((await req('/api/rooms','POST',setup)).status,401);
 const bad=await req('/api/rooms','POST',{...setup,ranked:'true'},{cookie:a.cookie});assert.equal(bad.status,400);
 const made=await req('/api/rooms','POST',setup,{cookie:a.cookie});
 assert.equal(made.status,201,JSON.stringify(made.value));const {room,tokens,snapshot}=made.value,endpoint='/api/rooms/'+room;
 assert.equal(snapshot.ranked,true);assert.equal(snapshot.requireReady,true);assert.equal(snapshot.players[0].name,a.user.name);
 assert.equal((await req(endpoint+'/ready','POST',{ready:true},{token:tokens[1]})).status,401);
 assert.equal((await req(endpoint+'/claim','POST',{}, {token:tokens[1],cookie:a.cookie})).status,409);
 assert.equal((await req(endpoint+'/claim','POST',{}, {token:tokens[1],cookie:b.cookie})).status,200);
 assert.equal((await req(endpoint+'/ready','POST',{ready:true},{cookie:a.cookie})).status,200);
 const started=await req(endpoint+'/ready','POST',{ready:true},{cookie:b.cookie});assert.equal(started.status,200);
 assert.deepEqual(started.value.waitingForPlayers,[]);assert.equal(started.value.players[1].name,b.user.name);
 let s=started.value;
 while(s.phase==='playing'){
  const i=s.currentPlayerIndex;const placement=getValidPlacements(s)[0];const spots=getValidMeepleSpots(s,placement);
  const move={...placement,meeple:i===0&&spots.length?spots[0]:null};
  const r=await req(endpoint+'/move','POST',{type:'move',revision:s.revision,id:'ranked-'+s.revision,move},{cookie:[a.cookie,b.cookie][i]});assert.equal(r.status,200,JSON.stringify(r.value));s=r.value;
 }
 assert.equal(s.ratingOutcome.status,'rated');assert.equal(s.ratingOutcome.players.p1.delta,16);assert.equal(s.ratingOutcome.players.p2.delta,-16);
 assert.equal(s.seatInfo[0].rating,1016);assert.equal(s.seatInfo[1].rating,984);
 assert.equal((await req('/api/auth/me','GET',undefined,{cookie:a.cookie})).value.account.recentMatches[0].ratingDelta,16);
 for(const [cookie,delta] of [[a.cookie,16],[b.cookie,-16]]){
  const page=await req("/api/account/matches?limit=1","GET",undefined,{cookie});
  assert.equal(page.status,200);
  const [result]=page.value.matches;
  assert.equal(result.ratingDelta,delta);
  assert.equal(result.ratingAfter,1000+delta);
  assert.equal(result.replayAvailable,true);
 }
 await stop();await start();const final=(await req(endpoint,'GET',undefined,{cookie:a.cookie})).value;assert.deepEqual(final.ratingOutcome,s.ratingOutcome);
 assert.equal((await req('/api/auth/me','GET',undefined,{cookie:a.cookie})).value.account.rating,1016);
 const pub=await req('/api/public/create','POST',{title:'Ranked',capacity:2,ranked:true},{cookie:a.cookie});assert.equal(pub.status,201);assert.equal(pub.value.snapshot.requireReady,true);assert.equal(pub.value.snapshot.ranked,true);
 const publicList=await req('/api/public/rooms','GET',undefined,{cookie:b.cookie});assert.equal(publicList.value.rooms.find(x=>x.id===pub.value.room).ranked,true);
 await stop();
 // Test durable idempotency, same-pair cap, friendly and early AFK exclusion,
 // and signed negative penalty totals without needing to play five more full matches.
 const accounts=createAccounts(dir,env),ids=[a.user.id,b.user.id],players=[{id:'p1',score:40},{id:'p2',score:0}];
 function fixture(n,extra={}){return {id:'rankfixture'+n,ranked:true,requireReady:true,readySeats:[true,true],accountIds:ids,accountClaimRev:[0,0],updated:Date.now(),session:{revision:71,history:[],state:{players,phase:'finished'}},...extra};}
 for(let i=1;i<=4;i++){const f=fixture(i);accounts.recordFinished(f);accounts.recordFinished(f);assert.equal(accounts.ratingOutcome(f).status,'rated');}
 const cap=fixture(5);accounts.recordFinished(cap);assert.equal(accounts.ratingOutcome(cap).status,'pair_limit');
 const friendly=fixture(6,{ranked:false});accounts.recordFinished(friendly);assert.equal(accounts.ratingOutcome(friendly),null);
 const early=fixture(7,{forfeit:{offenderId:'p1'},session:{revision:2,history:[],state:{players,phase:'finished'}}});accounts.recordFinished(early);assert.equal(accounts.ratingOutcome(early).status,'early_afk');
 const negative=fixture(8,{updated:Date.now()+86400_000,turnPenalties:[0,5],session:{revision:71,history:[{revision:1,playerId:'p1'}],state:{players:[{id:'p1',score:0},{id:'p2',score:0}],phase:'finished'}}});accounts.recordFinished(negative);assert.equal(accounts.ratingOutcome(negative).status,'rated');assert.ok(accounts.ratingOutcome(negative).players.p1.delta<0);
 const late=fixture(9,{updated:Date.now()+86400_000,forfeit:{offenderId:'p1'},session:{revision:20,history:[],state:{players,phase:'finished'}}});accounts.recordFinished(late);assert.equal(accounts.ratingOutcome(late).status,'rated');assert.ok(accounts.ratingOutcome(late).players.p1.delta<0);
 const db=new DatabaseSync(path.join(dir,'accounts.sqlite'));assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rating_results').get().n,14);assert.equal(db.prepare('SELECT SUM(rating) AS n FROM users').get().n,2000);db.close();
 console.log('Ranked private/public opt-in, account ownership, completed match Elo +16/-16, restart idempotency, pair cap and AFK exclusion PASS');
}finally{await stop();await fs.rm(dir,{recursive:true,force:true});}

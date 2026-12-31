import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {getValidPlacements} from '../src/engine/index.js';
import {DatabaseSync} from 'node:sqlite';
import {createAccounts} from './accounts.mjs';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-auth-test-'));
const outbox=path.join(dir,'outbox.json'),base='http://127.0.0.1:18083',adminKey=randomBytes(32).toString('hex');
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
  assert.match(v.headers.get('set-cookie'),/HttpOnly/);assert.match(v.headers.get('set-cookie'),/Max-Age=2592000/);
  const cookie=v.headers.get('set-cookie').split(';')[0];
  assert.equal((await req('/api/auth/verify','POST',{token})).status,400);
  return {cookie,user:v.value.account};
}
try{
  // Migrate old accounts without losing custom names or incorrectly completing onboarding.
  const legacy=await fs.mkdtemp(path.join(os.tmpdir(),'carc-profile-migration-'));
  try{
    const db=new DatabaseSync(path.join(legacy,'accounts.sqlite'));
    db.exec("CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE,telegram_sub TEXT UNIQUE,name TEXT NOT NULL,created INTEGER NOT NULL,rating INTEGER NOT NULL,CHECK(email IS NOT NULL OR telegram_sub IS NOT NULL)); INSERT INTO users VALUES('abcde000000000000000000000000000','old@example.invalid',NULL,'Игрок ABCDE',1,1000),('12345000000000000000000000000000',NULL,'123','Старый ник',1,1000);");db.close();
    const oldDb=new DatabaseSync(path.join(legacy,'accounts.sqlite'));
    oldDb.exec(`CREATE TABLE match_results(room TEXT,user_id TEXT,score INTEGER,won INTEGER,finished INTEGER,xp INTEGER,PRIMARY KEY(room,user_id));
      INSERT INTO match_results VALUES('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','12345000000000000000000000000000',-3,1,123,0);`);
    const legacyIssued=Date.now()-3*86400_000,legacyToken='a'.repeat(64),legacyDigest=createHash('sha256').update(legacyToken).digest('hex');
    oldDb.exec('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL)');
    oldDb.prepare('INSERT INTO sessions VALUES(?,?,?)').run(legacyDigest,'12345000000000000000000000000000',legacyIssued+30*86400_000);oldDb.close();
    const env={AUTH_MODE:'test',NODE_ENV:'test',HOST:'127.0.0.1',AUTH_TEST_OUTBOX:path.join(legacy,'outbox.json'),AUTH_PUBLIC_ORIGIN:base};
    const migratedAccounts=createAccounts(legacy,env);createAccounts(legacy,env);
    const oldPage=migratedAccounts.matches('12345000000000000000000000000000',new URLSearchParams());
    assert.deepEqual(oldPage.matches,[{room:'a'.repeat(32),score:-3,won:true,finished:123,xp:0}]);
    const legacyReq={headers:{cookie:'carc_test_session='+legacyToken}};
    assert.equal(migratedAccounts.user(legacyReq).name,'Старый ник');
    assert.match(migratedAccounts.renew(legacyReq),/Max-Age=2592000/);
    const migrated=new DatabaseSync(path.join(legacy,'accounts.sqlite'));
    assert.deepEqual(migrated.prepare('SELECT name,profile_configured FROM users ORDER BY id').all().map(row=>[row.name,row.profile_configured]),[['Старый ник',1],['Игрок ABCDE',0]]);assert.equal(migrated.prepare('SELECT authenticated_at FROM session_issued WHERE token_hash=?').get(legacyDigest).authenticated_at,legacyIssued);migrated.close();
  }finally{await fs.rm(legacy,{recursive:true,force:true});}
  await start('disabled');
  assert.deepEqual((await req('/api/auth/me')).value,{enabled:false,emailEnabled:false,telegramEnabled:false,account:null});
  assert.equal((await req('/api/auth/start','POST',{email:'admin@example.invalid'})).status,503);
  await stop();await start();
  assert.equal((await req('/api/auth/start','POST',{email:'admin@example.invalid'},{origin:'https://evil.invalid'})).status,403);
  const history=(cookie,query='')=>req('/api/account/matches'+query,'GET',undefined,{cookie});
  assert.equal((await history()).status,401);
  const admin=await signup('admin@example.invalid'), player=await signup('player@example.invalid');
  assert.deepEqual((await history(admin.cookie)).value,{matches:[],nextCursor:null});
  // Simulate an existing session last renewed two days ago, without waiting days.
  const day=86400_000, now=Date.now(), digest=createHash('sha256').update(admin.cookie.split('=')[1]).digest('hex');
  const db=new DatabaseSync(path.join(dir,'accounts.sqlite'));
  db.prepare('UPDATE sessions SET expires=? WHERE token_hash=?').run(now+28*day,digest);
  db.prepare('UPDATE session_issued SET authenticated_at=? WHERE token_hash=?').run(now-2*day,digest);
  const oldExpiry=db.prepare('SELECT expires FROM sessions WHERE token_hash=?').get(digest).expires;
  const cross=await req('/api/auth/me','GET',undefined,{cookie:admin.cookie,headers:{'Sec-Fetch-Site':'cross-site'}});
  assert.equal(cross.headers.get('set-cookie'),null);
  assert.equal(db.prepare('SELECT expires FROM sessions WHERE token_hash=?').get(digest).expires,oldExpiry);
  const renewed=await req('/api/auth/me','GET',undefined,{cookie:admin.cookie});
  assert.equal(renewed.value.account.id,admin.user.id);
  assert.ok(renewed.headers.get('set-cookie')?.startsWith(admin.cookie+';'));
  assert.match(renewed.headers.get('set-cookie'),/Max-Age=2592000/);
  const updatedExpiry=db.prepare('SELECT expires FROM sessions WHERE token_hash=?').get(digest).expires;
  assert.ok(updatedExpiry>=now+30*day);
  assert.equal(db.prepare('SELECT authenticated_at FROM session_issued WHERE token_hash=?').get(digest).authenticated_at,now-2*day);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).headers.get('set-cookie'),null);
  db.close();
  assert.ok(admin.user.isAdmin);assert.equal(player.user.isAdmin,false);assert.equal(admin.user.profileConfigured,false);
  assert.ok(!('email' in admin.user));
  const named=(await req('/api/auth/profile','POST',{name:'Дима'},{cookie:admin.cookie})).value.account;assert.equal(named.name,'Дима');assert.equal(named.profileConfigured,true);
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
  assert.deepEqual(list[0].participants,[{name:'Дима',rating:1000,status:'account',ready:null}]);
  assert.ok(!JSON.stringify(list[0]).includes(admin.user.id));assert.ok(!JSON.stringify(list[0]).includes('example.invalid'));
  assert.equal((await req('/api/public/join','POST',{room},{cookie:player.cookie})).status,404);
  await stop();await start();
  assert.equal((await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.length,1);
  const joined=await req('/api/public/join','POST',{room:publ.room},{cookie:player.cookie});
  assert.equal(joined.status,200);assert.equal(joined.value.snapshot.actor,'p2');assert.deepEqual(joined.value.snapshot.waitingForPlayers,[]);
  assert.equal(joined.value.snapshot.turnDeadlineAt-joined.value.snapshot.startedAt,60000);
  assert.equal((await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.length,0);
  assert.equal((await req(pubEndpoint,'GET',undefined,{token:publ.token,cookie:admin.cookie})).value.waitingForPlayers.length,0);
  const readyCreated=await req('/api/public/create','POST',{title:'С готовностью',capacity:2,timerSeconds:30,requireReady:true,chatEnabled:true,timePenaltyEnabled:true},{cookie:admin.cookie});
  assert.equal(readyCreated.status,201);
  const readyRoom=readyCreated.value,readyEndpoint='/api/rooms/'+readyRoom.room;
  const readyJoined=await req('/api/public/join','POST',{room:readyRoom.room},{cookie:player.cookie});
  assert.deepEqual(readyJoined.value.snapshot.waitingForPlayers,['p1','p2']);
  assert.deepEqual(readyJoined.value.snapshot.seatInfo.map(p=>[p.rating,p.status,p.ready]),[[1000,'account',false],[1000,'account',false]]);
  assert.equal(readyJoined.value.snapshot.startedAt,null);
  assert.equal((await req(readyEndpoint+'/ready','POST',{ready:true},{token:readyRoom.token,cookie:player.cookie})).status,401);
  assert.equal((await req(readyEndpoint+'/ready','POST',{ready:true},{token:readyRoom.token,cookie:admin.cookie})).status,200);
  const readyStart=await req(readyEndpoint+'/ready','POST',{ready:true},{token:readyJoined.value.token,cookie:player.cookie});
  assert.deepEqual(readyStart.value.waitingForPlayers,[]);assert.equal(readyStart.value.turnDeadlineAt-readyStart.value.startedAt,30000);
  assert.equal((await req(readyEndpoint+'/chat','POST',{text:'👋'},{token:readyJoined.value.token,cookie:player.cookie})).status,200);
  // The same verified account can recover its seat on a second device without rotating the original credential.
  const secondDevice=await signup('admin@example.invalid');
  assert.equal(secondDevice.user.id,admin.user.id);assert.equal(secondDevice.user.profileConfigured,true);assert.equal(secondDevice.user.name,'Дима');
  const resumed=await req('/api/account/rejoin','POST',{room:readyRoom.room,mode:'account'},{cookie:secondDevice.cookie});
  assert.equal(resumed.value.accountSeat,true);assert.equal(resumed.value.actor,'p1');assert.ok(!resumed.value.token);
  const view1=await req(readyEndpoint,'GET',undefined,{cookie:admin.cookie});
  const view2=await req(readyEndpoint,'GET',undefined,{cookie:secondDevice.cookie});
  assert.equal(view1.value.actor,'p1');assert.equal(view2.value.actor,'p1');assert.equal(view1.value.turnDeadlineAt,view2.value.turnDeadlineAt);
  assert.equal((await req(readyEndpoint,'GET',undefined,{cookie:admin.cookie,token:readyRoom.token})).status,200);
  assert.equal((await req(readyEndpoint,'GET',undefined,{cookie:admin.cookie,token:readyJoined.value.token})).status,401);
  const input={type:'move',revision:0,id:'device-a',move:{...getValidPlacements(view1.value)[0],meeple:null}};
  const race=await Promise.all([req(readyEndpoint+'/move','POST',input,{cookie:admin.cookie}),req(readyEndpoint+'/move','POST',{...input,id:'device-b'},{cookie:secondDevice.cookie})]);
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  const won=race.findIndex(r=>r.status===200);
  assert.equal((await req(readyEndpoint+'/move','POST',won===0?input:{...input,id:'device-b'},{cookie:won===0?admin.cookie:secondDevice.cookie})).status,200);
  const measured=await req('/api/admin/metrics','POST',{}, {cookie:admin.cookie,headers:{'X-Admin-Key':adminKey}});
  assert.equal(measured.status,200);assert.equal(measured.value.moveLatencyMs.count,1);
  assert.ok(measured.value.moveLatencyMs.p95>=0);assert.ok(measured.value.eventLoopBusyPct>=0&&measured.value.eventLoopBusyPct<=100);
  assert.ok(measured.value.clientErrors>=1);assert.ok(measured.value.recentRooms>=1);
  assert.ok(!JSON.stringify(measured.value).includes(readyRoom.room));
  // Public withdrawal uses account identity, even on a different device.
  const leave=(id,lobbyRevision,cookie,extra={})=>req('/api/public/leave','POST',{room:id,lobbyRevision},{cookie,...extra});
  assert.equal((await leave(room,0,admin.cookie)).status,404);
  assert.equal((await leave(publ.room,1,admin.cookie)).value.error,'MATCH_STARTED');
  assert.equal((await leave(readyRoom.room,0,player.cookie)).value.error,'MATCH_STARTED');
  await stop();await start();
  const solo=(await req('/api/public/create','POST',{capacity:2,title:'Solo'},{cookie:admin.cookie})).value;
  assert.equal((await leave(solo.room,0,admin.cookie)).value.left,true);
  const vacant=(await req('/api/public/rooms','GET',undefined,{cookie:player.cookie})).value.rooms.find(x=>x.id===solo.room);
  assert.equal(vacant.players,0);
  const replacement=await req('/api/public/join','POST',{room:solo.room},{cookie:player.cookie});
  assert.equal(replacement.value.snapshot.actor,'p1');
  assert.equal((await leave(solo.room,0,admin.cookie)).value.left,false);
  assert.equal((await req('/api/rooms/'+solo.room,'GET',undefined,{cookie:player.cookie})).value.actor,'p1');
  const lobby=(await req('/api/public/create','POST',{capacity:2,title:'Leave',requireReady:true,
    timerSeconds:30,afkForfeitEnabled:true,chatEnabled:true},{cookie:admin.cookie})).value;
  const id=lobby.room,route='/api/rooms/'+id;
  const join=cookie=>req('/api/public/join','POST',{room:id},{cookie});
  const ready=cookie=>req(route+'/ready','POST',{ready:true},{cookie});
  const view=cookie=>req(route,'GET',undefined,{cookie});
  assert.equal((await leave(id,0,undefined,{token:lobby.token})).status,401);
  assert.equal((await leave(id,0,admin.cookie,{origin:'https://example.invalid'})).status,403);
  assert.equal((await req('/api/public/leave','POST',{room:id,lobbyRevision:0,actor:'p1'},{cookie:player.cookie})).status,400);
  assert.equal((await leave(id,0,player.cookie)).value.left,false);
  assert.equal((await join(player.cookie)).status,200);
  const pending=(await ready(admin.cookie)).value;
  await req(route+'/chat','POST',{text:'before'},{cookie:admin.cookie});
  const exits=await Promise.all([admin,secondDevice].map(u=>leave(id,pending.lobbyRevision,u.cookie)));
  assert.deepEqual(exits.map(x=>x.value.left).sort(),[false,true]);
  const open=(await view(player.cookie)).value;
  assert.equal(open.lobbyRevision,pending.lobbyRevision+1);
  assert.equal(open.updated,pending.updated);
  assert.equal(open.afkDeadlineAt,null);
  assert.deepEqual(open.readySeats,[false,false]);
  assert.equal(open.seatInfo[0].status,'open');
  assert.equal(open.seatInfo[0].rating,null);
  assert.equal((await view(admin.cookie)).status,401);
  assert.equal((await req(route+'?chat=0','GET',undefined,{cookie:player.cookie})).value.chat.messages.length,0);
  await stop();await start();
  assert.equal((await view(player.cookie)).value.lobbyRevision,open.lobbyRevision);
  assert.equal((await leave(id,pending.lobbyRevision,admin.cookie)).value.left,false);
  const [joinedAgain,concurrent]=await Promise.all([join(admin.cookie),leave(id,open.lobbyRevision,player.cookie)]);
  assert.equal(joinedAgain.status,200);
  if(concurrent.status===409)assert.equal(concurrent.value.error,'STALE_LOBBY');
  else{
    assert.equal(concurrent.value.left,true);
    assert.equal((await join(player.cookie)).status,200);
  }
  assert.equal((await leave(id,pending.lobbyRevision,secondDevice.cookie)).value.error,'STALE_LOBBY');
  assert.equal((await req(route,'GET',undefined,{cookie:admin.cookie,token:lobby.token})).status,401);
  const last=(await ready(admin.cookie)).value;
  const [startRace,exitRace]=await Promise.all([ready(player.cookie),leave(id,last.lobbyRevision,admin.cookie)]);
  assert.equal(startRace.status,200);
  const after=(await view(player.cookie)).value;
  if(exitRace.status===409){
    assert.equal(exitRace.value.error,'MATCH_STARTED');
    assert.ok(after.startedAt&&after.afkDeadlineAt);
  }else{
    assert.equal(exitRace.value.left,true);
    assert.equal(after.startedAt,null);
    assert.equal(after.afkDeadlineAt,null);
    assert.deepEqual(after.waitingForPlayers,['p1']);
  }
  const sync1=req(readyEndpoint+'?since=1&wait=1','GET',undefined,{cookie:admin.cookie});
  const sync2=req(readyEndpoint+'?since=1&wait=1','GET',undefined,{cookie:secondDevice.cookie});
  await new Promise(r=>setTimeout(r,150));
  const later=(await req(readyEndpoint,'GET',undefined,{cookie:player.cookie})).value;
  const response=await req(readyEndpoint+'/move','POST',{type:'move',revision:1,id:'device-p2',move:{...getValidPlacements(later)[0],meeple:null}},{cookie:player.cookie});
  assert.equal(response.status,200);
  const [delivered1,delivered2]=await Promise.all([sync1,sync2]);assert.equal(delivered1.value.revision,2);assert.equal(delivered2.value.revision,2);
  assert.equal(delivered1.value.turnDeadlineAt,delivered2.value.turnDeadlineAt);
  assert.deepEqual(delivered1.value.board,delivered2.value.board);
  // Interrupt the second insert so the whole result transaction must roll back.
  const faultDb=new DatabaseSync(path.join(dir,'accounts.sqlite'));
  // Polling overlaps the server's commit lock in SQLite rollback-journal mode.
  faultDb.exec('PRAGMA busy_timeout=1000');
  faultDb.exec(`CREATE TRIGGER fail_second BEFORE INSERT ON match_results
    WHEN EXISTS(SELECT 1 FROM match_results WHERE room=NEW.room)
    BEGIN SELECT RAISE(ABORT,'temporary test fault'); END;`);
  let state=s;
  while(state.phase==='playing'){
    const r=await req(endpoint+'/move','POST',{type:'move',revision:state.revision,id:'acc-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}},{token:tokens[state.currentPlayerIndex],cookie:[admin.cookie,player.cookie][state.currentPlayerIndex]});
    assert.equal(r.status,200);state=r.value;
  }
  assert.equal(faultDb.prepare('SELECT COUNT(*) AS n FROM match_results').get().n,0);
  faultDb.exec('DROP TRIGGER fail_second');
  // No room-list request or restart should be needed for reconciliation.
  const deadline=Date.now()+4500;
  const count=faultDb.prepare('SELECT COUNT(*) AS n FROM match_results WHERE room=?');
  while(count.get(room).n===0&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
  assert.equal(count.get(room).n,2);
  faultDb.close();
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.matches,1);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.xp,10);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.rating,1000);
  const profile=(await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account;
  assert.equal(profile.averageScore,state.effectiveScores.p1);assert.equal(profile.bestScore,state.effectiveScores.p1);
  assert.equal(profile.recentMatches.length,1);assert.equal(profile.recentMatches[0].room,room);assert.equal(profile.recentMatches[0].score,state.effectiveScores.p1);
  const ownPlayer=(await req('/api/auth/me','GET',undefined,{cookie:player.cookie})).value.account;
  assert.equal(ownPlayer.averageScore,state.effectiveScores.p2);assert.equal(ownPlayer.recentMatches[0].score,state.effectiveScores.p2);
  assert.equal((await req(endpoint,'GET',undefined,{token:tokens[1]})).status,401);
  assert.equal((await req(endpoint,'GET',undefined,{token:tokens[1],cookie:admin.cookie})).status,401);
  const before=await req(endpoint,'GET',undefined,{token:tokens[1],cookie:player.cookie});assert.equal(before.value.phase,'finished');
  await stop();await start();
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.matches,1);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account.xp,10);
  const firstMatch=await history(admin.cookie);
  assert.equal(firstMatch.headers.get('cache-control'),'no-store');
  assert.deepEqual(firstMatch.value.matches,[{room,finished:state.finishedAt,score:state.effectiveScores.p1,
    won:state.winnerIds.includes('p1'),xp:10,replayAvailable:true}]);
  for(const query of ['?limit=0','?limit=51','?limit=1.5','?limit=2&limit=3','?userId='+player.user.id,'?cursor=','?cursor=bad']){
    assert.equal((await history(admin.cookie,query)).status,400);
  }
  const archiveDb=new DatabaseSync(path.join(dir,'accounts.sqlite'));
  const plan=archiveDb.prepare('EXPLAIN QUERY PLAN SELECT room,finished,score,won,xp FROM match_results WHERE user_id=? AND (finished,room)<(?,?) ORDER BY finished DESC,room DESC LIMIT ?').all(admin.user.id,state.finishedAt,room,21);
  assert.ok(plan.some(row=>row.detail.includes('match_page')));
  assert.ok(!plan.some(row=>row.detail.includes('TEMP B-TREE')));
  const insert=archiveDb.prepare('INSERT INTO match_results VALUES(?,?,?,?,?,?)');
  const ids=Array.from({length:20},()=>randomBytes(16).toString('hex')).sort().reverse();
  for(const id of ids)insert.run(id,admin.user.id,-1,1,state.finishedAt-1,0);
  const firstPage=(await history(admin.cookie)).value;
  assert.equal(firstPage.matches.length,20);
  assert.equal(firstPage.matches[1].replayAvailable,false);
  const query='?cursor='+firstPage.nextCursor;
  assert.equal((await history(undefined,query)).status,401);
  assert.equal((await history(player.cookie,query)).status,400);
  assert.equal((await history(admin.cookie,query+'a')).status,400);
  assert.equal((await history(player.cookie)).value.matches.length,1);
  insert.run(randomBytes(16).toString('hex'),admin.user.id,2,0,state.finishedAt+1,0);
  archiveDb.close();
  await stop();await start();
  const lastPage=(await history(secondDevice.cookie,query)).value;
  assert.deepEqual([...firstPage.matches,...lastPage.matches].map(m=>m.room),[room,...ids]);
  assert.equal(lastPage.nextCursor,null);
  assert.equal((await history(admin.cookie,'?limit=22')).value.nextCursor,null);
  assert.equal((await history(admin.cookie,'?limit=50')).value.matches.length,22);
  assert.ok((await history(admin.cookie,'?limit=1')).value.nextCursor);
  const savedRoom=path.join(dir,room+'.json');
  const originalRoom=await fs.readFile(savedRoom,'utf8');
  // Revalidate both access and content after warming the archived room.
  const available=async()=>(await history(player.cookie)).value.matches[0].replayAvailable;
  assert.equal(await available(),true);
  assert.equal((await history(player.cookie,'')).value.matches[0].room,room);
  const revoked=JSON.parse(originalRoom);
  revoked.accountIds[1]=null;
  await fs.writeFile(savedRoom,JSON.stringify(revoked));
  assert.equal(await available(),false);
  await fs.writeFile(savedRoom,originalRoom);
  assert.equal(await available(),true);
  const changed=JSON.parse(originalRoom);
  changed.session.history[0].playerId='p2';
  const changedRoomJson=JSON.stringify(changed);
  assert.equal(Buffer.byteLength(changedRoomJson),Buffer.byteLength(originalRoom));
  await fs.writeFile(savedRoom,changedRoomJson);
  assert.equal(await available(),false);
  await fs.writeFile(savedRoom,originalRoom);
  assert.equal(await available(),true);
  const expiredRoom=JSON.parse(originalRoom);
  expiredRoom.updated-=15*86400_000;
  await fs.writeFile(savedRoom,JSON.stringify(expiredRoom));
  assert.equal(await available(),false);
  const incomplete=JSON.parse(originalRoom);
  incomplete.session.history.pop();
  await fs.writeFile(savedRoom,JSON.stringify(incomplete));
  assert.equal((await history(player.cookie)).value.matches[0].replayAvailable,false);
  await fs.rename(savedRoom,path.join(dir,room+'.offline'));
  assert.equal((await history(player.cookie)).value.matches[0].replayAvailable,false);
  assert.equal((await req(endpoint,'GET',undefined,{cookie:player.cookie})).status,404);
  await fs.writeFile(savedRoom,originalRoom);
  const rejoin=await req('/api/account/rejoin','POST',{room},{cookie:player.cookie});
  assert.equal(rejoin.status,200);assert.notEqual(rejoin.value.token,tokens[1]);
  assert.equal((await req(endpoint,'GET',undefined,{token:tokens[1]})).status,401);
  assert.equal((await req(endpoint,'GET',undefined,{token:rejoin.value.token,cookie:player.cookie})).value.phase,'finished');
  const offer=(await req(endpoint+'/rematch','POST',{action:'propose'}, {cookie:admin.cookie})).value.offer;
  assert.equal(offer.status,'pending');
  assert.deepEqual((await req(endpoint+'/rematch','GET',undefined,{cookie:secondDevice.cookie})).value.offer,offer);
  assert.equal((await req(endpoint+'/rematch','POST',{action:'claim',id:offer.id},{cookie:admin.cookie})).status,409);
  assert.equal((await req(endpoint+'/rematch','POST',{action:'accept',id:offer.id},{cookie:player.cookie})).value.offer.status,'accepted');
  const accountRematch=await req(endpoint+'/rematch','POST',{action:'claim',id:offer.id}, {cookie:admin.cookie});assert.equal(accountRematch.status,200);
  assert.equal(accountRematch.value.accountSeat,true);
  const ar2=await req(endpoint+'/rematch','POST',{action:'claim',id:offer.id}, {cookie:secondDevice.cookie});assert.equal(ar2.value.room,accountRematch.value.room);assert.equal(ar2.value.accountSeat,true);
  const arPlayer=await req(endpoint+'/rematch','POST',{action:'claim',id:offer.id}, {cookie:player.cookie});assert.equal(arPlayer.value.room,accountRematch.value.room);assert.deepEqual(arPlayer.value.snapshot.waitingForPlayers,[]);
  {
  // Fill the resident limit with persisted, unjoinable public lobbies.
  const lobby=await req('/api/public/create','POST',{title:'Expiry',capacity:2,requireReady:true},{cookie:admin.cookie});
  assert.equal(lobby.status,201);
  const metrics=async()=>(await req('/api/admin/metrics','POST',{}, {cookie:admin.cookie,headers:{'X-Admin-Key':adminKey}})).value;
  const baseline=await metrics();
  await stop();
  const file=path.join(dir,lobby.value.room+'.json');
  const fixture=JSON.parse(await fs.readFile(file,'utf8'));
  fixture.updated=Date.now()-31*60_000;
  const saved=JSON.stringify(fixture);
  await fs.writeFile(file,saved);
  for(let n=baseline.residentRooms;n<150;n++){
    const id=randomBytes(16).toString('hex');
    await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({...fixture,id}),{flag:'wx'});
  }
  await start();
  const createGuest=()=>req('/api/rooms','POST',{players:[{name:'A'},{name:'B'}]});
  assert.equal((await createGuest()).status,201);
  assert.equal((await req('/api/public/join','POST',{room:fixture.id},{cookie:player.cookie})).status,404);
  assert.equal((await req('/api/rooms/'+fixture.id+'/ready','POST',{ready:true},{cookie:admin.cookie})).status,410);
  assert.equal(await fs.readFile(file,'utf8'),saved);
  const capacity=await metrics();
  assert.equal(capacity.residentRooms,151);
  assert.equal(capacity.roomSlotsRemaining,150-baseline.residentRooms);
  assert.equal(capacity.expiredOpenLobbies,151-baseline.residentRooms);
  assert.equal(capacity.savedRoomSlotsRemaining,500-capacity.savedRooms);
  assert.equal((await req(endpoint,'GET',undefined,{cookie:admin.cookie})).value.phase,'finished');
  assert.equal((await req(readyEndpoint,'GET',undefined,{cookie:admin.cookie})).value.revision,2);
  await stop();
  for(let n=capacity.savedRooms;n<500;n++){
    const id=randomBytes(16).toString('hex');
    await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({...fixture,id,updated:Date.now()-15*86400_000}),{flag:'wx'});
  }
  await start();
  assert.equal((await metrics()).savedRoomSlotsRemaining,0);
  assert.equal((await createGuest()).status,503);
  }
  assert.equal((await req('/api/auth/logout','POST',{}, {cookie:player.cookie})).status,200);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:player.cookie})).value.account,null);
  const second=await signup('admin@example.invalid');assert.equal(second.user.id,admin.user.id);
  assert.equal((await req('/api/auth/logout-all','POST',{}, {cookie:second.cookie})).status,200);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:admin.cookie})).value.account,null);
  assert.equal((await req('/api/auth/me','GET',undefined,{cookie:second.cookie})).value.account,null);
  // A device that rejoined by account must lose room access on global logout.
  assert.equal((await req(readyEndpoint,'GET',undefined,{cookie:secondDevice.cookie})).status,401);
  assert.equal((await req('/api/account/rejoin','POST',{room:readyRoom.room,mode:'account'},{cookie:secondDevice.cookie})).status,401);
  const expiring=await signup('expired@example.invalid');
  const expiredDigest=createHash('sha256').update(expiring.cookie.split('=')[1]).digest('hex');
  const expiryDb=new DatabaseSync(path.join(dir,'accounts.sqlite'));
  expiryDb.prepare('UPDATE sessions SET expires=? WHERE token_hash=?').run(Date.now()-1,expiredDigest);
  expiryDb.close();
  const expired=await req('/api/auth/me','GET',undefined,{cookie:expiring.cookie});
  assert.equal(expired.value.account,null);assert.equal(expired.headers.get('set-cookie'),null);
  console.log('Accounts OK: disabled-by-default, CSRF, one-time email link, separate identities, admin authorization, account-bound room, private XP once, recovery/token rotation and logout');
}finally{await stop();await fs.rm(dir,{recursive:true,force:true})}

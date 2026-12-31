import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {getValidPlacements} from '../src/engine/index.js';
const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'carc-rematch-offer-'));
const base='http://127.0.0.1:18087';
let child;
async function start(){
 child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18087',ROOM_DIR:scratch},stdio:'inherit'});
 for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
 throw Error('server failed');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}}
async function req(p,method='GET',data,token){
 const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
 return {status:res.status,value:await res.json()};
}
try{
 await start();
 const initial=await req('/api/rooms','POST',{players:[{name:'Дима'},{name:'Паша'},{name:'Макар'}],timerSeconds:90,requireReady:true,showTileCounts:true});
 assert.equal(initial.status,201);
 const {room,tokens}=initial.value,ep='/api/rooms/'+room;
 const action=(i,data)=>req(ep+'/rematch','POST',data,tokens[i]),check=i=>req(ep+'/rematch','GET',undefined,tokens[i]);
 assert.equal((await action(0,{action:'propose'})).value.error,'MATCH_NOT_FINISHED');
 for(let i=0;i<3;i++)assert.equal((await req(ep+'/ready','POST',{ready:true},tokens[i])).status,200);
 let state=(await req(ep,'GET',undefined,tokens[0])).value;
 while(state.phase==='playing'){
  const r=await req(ep+'/move','POST',{type:'move',revision:state.revision,id:'rematch-move-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}},tokens[state.currentPlayerIndex]);
  assert.equal(r.status,200);state=r.value;
 }
 const oldFinishedAt=state.finishedAt;
 assert.equal((await check(0)).value.offer,null);
 assert.equal((await req(ep+'/rematch','GET')).status,401);
 let offer=(await action(0,{action:'propose'})).value.offer;
 assert.deepEqual(offer.accepted,['p1']);assert.equal(offer.status,'pending');
 assert.deepEqual((await check(1)).value.offer,offer);
 assert.equal((await action(1,{action:'claim',id:offer.id})).value.error,'REMATCH_CONSENT_REQUIRED');
 assert.equal((await action(1,{})).value.error,'REMATCH_CONSENT_REQUIRED');
 assert.equal((await action(1,{action:'cancel',id:offer.id})).status,403);
 assert.equal((await action(1,{action:'accept',id:'stale'})).value.error,'REMATCH_STALE');
 let v=await action(1,{action:'accept',id:offer.id});assert.deepEqual(v.value.offer.accepted,['p1','p2']);assert.equal(v.value.offer.status,'pending');
 assert.equal((await action(1,{action:'accept',id:offer.id})).value.offer.accepted.length,2);
 assert.equal((await action(2,{action:'decline',id:offer.id})).value.offer.status,'declined');
 assert.equal((await check(0)).value.offer.status,'declined');
 assert.equal((await action(0,{action:'claim',id:offer.id})).status,409);
 assert.equal((await req(ep,'GET',undefined,tokens[0])).value.finishedAt,oldFinishedAt);
 assert.equal((await fs.readdir(scratch)).filter(f=>/^[a-f0-9]{32}\.json$/.test(f)).length,1);
 // Cooldown and stale IDs; decline remains unchanged after restart.
 assert.equal((await action(0,{action:'propose'})).status,429);
 await stop();await start();assert.equal((await check(1)).value.offer.status,'declined');
 await new Promise(r=>setTimeout(r,5100));
 const oldId=offer.id;offer=(await action(2,{action:'propose'})).value.offer;assert.notEqual(offer.id,oldId);assert.equal((await action(0,{action:'accept',id:oldId})).status,409);
 // Simulate time passing while stopped; restarting cannot resurrect expired offers.
 await stop();const file=path.join(scratch,room+'.json');const expired=JSON.parse(await fs.readFile(file,'utf8'));
 expired.rematchOffer.expiresAt=Date.now()-1;await fs.writeFile(file,JSON.stringify(expired));await start();
 assert.equal((await check(1)).value.offer.status,'expired');
 assert.equal((await action(1,{action:'accept',id:offer.id})).value.offer.status,'expired');
 assert.equal((await action(1,{action:'claim',id:offer.id})).status,409);
 offer=(await action(2,{action:'propose'})).value.offer;
 assert.equal((await action(2,{action:'cancel',id:offer.id})).value.offer.status,'cancelled');
 await new Promise(r=>setTimeout(r,5100));
 offer=(await action(2,{action:'propose'})).value.offer;
 await action(0,{action:'accept',id:offer.id});
 assert.equal((await action(1,{action:'accept',id:offer.id})).value.offer.status,'accepted');
 // Claim by every player only after unanimous consent, no second ready click.
 const a=(await action(0,{action:'claim',id:offer.id})).value;
 assert.notEqual(a.room,room);assert.deepEqual(a.snapshot.waitingForPlayers,['p2','p3']);
 assert.equal(a.snapshot.startedAt,null);
 await stop();await start();
 const retried=(await action(0,{action:'claim',id:offer.id})).value;
 assert.equal(retried.room,a.room);assert.equal(retried.token,a.token);
 const b=(await action(1,{action:'claim',id:offer.id})).value,c=(await action(2,{action:'claim',id:offer.id})).value;
 assert.equal(a.room,b.room);assert.equal(b.room,c.room);assert.equal(new Set([a.token,b.token,c.token]).size,3);
 assert.deepEqual(c.snapshot.waitingForPlayers,[]);assert.ok(Number.isFinite(c.snapshot.startedAt));
 assert.equal(c.snapshot.turnDeadlineAt-c.snapshot.startedAt,90_000);assert.equal(c.snapshot.showTileCounts,true);
 assert.equal((await req(ep,'GET',undefined,tokens[0])).value.phase,'finished');
 const disk=await fs.readFile(path.join(scratch,a.room+'.json'),'utf8');
 assert.ok([a.token,b.token,c.token].every(t=>!disk.includes(t)));
 assert.equal((await req('/api/rooms/'+a.room,'GET',undefined,tokens[0])).status,401);
 console.log('Rematch consent OK: three-player decline, unchanged old result, cooldown/stale actions, restart, unanimous acceptance, unique credentials and automatically ready child.');
}finally{await stop();await fs.rm(scratch,{recursive:true,force:true})}

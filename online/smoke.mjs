import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getValidPlacements } from '../src/engine/index.js';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-online-test-'));
let child;
const base='http://127.0.0.1:18088';
async function start(){
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18088',ROOM_DIR:dir},stdio:'inherit'});
  for(let i=0;i<50;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
  throw Error('server failed');
}
async function stop(){if(child && child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}}
async function req(p,method='GET',data,token){
  const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:await res.json()};
}
try{
  await start();
  const result=await req('/api/rooms','POST',{players:[{name:'Дима'},{name:'Паша'}]});assert.equal(result.status,201);
  const {room,tokens,snapshot}=result.value;
  const endpoint='/api/rooms/'+room;
  assert.equal((await req(endpoint)).status,401);
  assert.equal((await req(endpoint,'GET',undefined,tokens[0])).value.actor,'p1');
  assert.equal((await req(endpoint,'GET',undefined,tokens[1])).value.actor,'p2');
  assert.ok(!('deck' in snapshot));
  let state=snapshot, n=0;
  let cmd={type:'move',id:'move-0',revision:state.revision,move:{...getValidPlacements(state)[0],meeple:null}};
  assert.equal((await req(endpoint+'/move','POST',cmd,tokens[1])).value.error,'NOT_YOUR_TURN');
  const first=await req(endpoint+'/move','POST',cmd,tokens[0]);assert.equal(first.status,200);
  assert.equal((await req(endpoint+'/move','POST',cmd,tokens[0])).value.revision,1);
  state=first.value;n++;
  await stop();await start();
  assert.equal((await req(endpoint,'GET',undefined,tokens[1])).value.revision,1);
  while(state.phase==='playing'){
    const token=tokens[state.currentPlayerIndex];cmd={type:'move',id:'move-'+n,revision:state.revision,move:{...getValidPlacements(state)[0],meeple:null}};
    const r=await req(endpoint+'/move','POST',cmd,token);assert.equal(r.status,200);state=r.value;n++;
  }
  assert.ok(n>60);
  assert.equal(state.phase,'finished');
  console.log('Online smoke OK: auth, wrong turn, retry, restart, full game',n);
} finally {await stop(); await fs.rm(dir,{recursive:true,force:true});}

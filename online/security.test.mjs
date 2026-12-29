import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { RateLimiter, clientIp } from './security.mjs';
import { getValidPlacements } from '../src/engine/index.js';

let now=0;
const rate=new RateLimiter(2,()=>now);
rate.charge('a',2,100);rate.charge('a',2,100);
assert.throws(()=>rate.charge('a',2,100),{status:429});
rate.charge('b',2,100);
assert.throws(()=>rate.charge('c',2,100),{status:429});
now=101;rate.charge('c',2,100);
const fake={headers:{'x-forwarded-for':'203.0.113.1','x-game-client-ip':'203.0.113.2'},socket:{remoteAddress:'::ffff:127.0.0.1'}};
assert.equal(clientIp(fake,false),'127.0.0.1');
assert.equal(clientIp(fake,true),'203.0.113.2');
assert.throws(()=>clientIp({...fake,headers:{'x-game-client-ip':'203.0.113.1,127.0.0.1'}},true),{status:400});

const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'carc-sec-test-'));
let child;
const base='http://127.0.0.1:18087', players=[{name:'Дима'},{name:'Паша'}];
async function start(env={}) {
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18087',ROOM_DIR:scratch,...env},stdio:'inherit'});
  for(let i=0;i<50;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
  throw Error('server failed');
}
async function stop() {if(child && child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}}
async function req(p,method='GET',data,token,extra={}) {
  const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:await res.json(),headers:res.headers};
}
try {
  await start();
  // Only the intended scripts can execute; private data is never served as static files.
  const page=await fetch(base+'/online.html');
  const html=await page.text(), script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const expected=createHash('sha256').update(script.replace(/\r\n?/g,'\n')).digest('base64');
  const csp=page.headers.get('content-security-policy');
  assert.ok(csp.includes("'sha256-"+expected+"'"));
  assert.ok(!csp.split('script-src ')[1].split(';')[0].includes('unsafe-inline'));
  assert.equal((await req('/online/server.mjs')).status,404);
  assert.equal((await req('/.rooms/anything.json')).status,404);
  assert.equal((await req('/api/rooms','POST',{players},undefined,{Origin:'https://evil.example'})).status,403);
  const a=await req('/api/rooms','POST',{players});assert.equal(a.status,201);
  const {room,tokens,snapshot}=a.value, endpoint='/api/rooms/'+room;
  const b=await req('/api/rooms','POST',{players});assert.equal(b.status,201);
  assert.equal((await req(endpoint,'GET',undefined,b.value.tokens[0])).status,401);
  assert.equal((await req(endpoint,'GET',undefined,tokens[0])).value.actor,'p1');
  assert.ok(!('deck' in snapshot)&&!('seats' in snapshot)&&!('tokens' in snapshot));
  const move={type:'move',revision:0,id:'a',move:{...getValidPlacements(snapshot)[0],meeple:null}};
  assert.equal((await req(endpoint+'/move','POST',{...move,actorId:'p1'},tokens[1])).status,400);
  assert.equal((await req(endpoint+'/move','POST',move,tokens[1])).value.error,'NOT_YOUR_TURN');
  assert.equal((await req(endpoint+'/move','POST',{...move,move:{...move.move,x:99999}},tokens[0])).status,400);
  assert.equal((await req(endpoint+'/move','POST',{...move,move:{...move.move,tileId:'ZZ'}},tokens[0])).status,400);
  const outcomes=await Promise.all([
    req(endpoint+'/move','POST',move,tokens[0]),
    req(endpoint+'/move','POST',{...move,id:'b'},tokens[0])
  ]);
  assert.deepEqual(outcomes.map(x=>x.status).sort(),[200,409]);
  assert.equal((await req(endpoint,'GET',undefined,tokens[1])).value.revision,1);
  // Verified exact same revision is persisted without exposing the deck or raw invitation tokens.
  const disk=await fs.readFile(path.join(scratch,room+'.json'),'utf8');
  assert.ok(!disk.includes(tokens[0])&&!disk.includes(tokens[1]));
  assert.equal((await req(endpoint+'/move','POST',{...move,id:'x'.repeat(9000)},tokens[0])).status,413);
  // Spoofed client headers do not evade the creation quota outside the trusted edge.
  const c=await req('/api/rooms','POST',{players},undefined,{'X-Forwarded-For':'203.0.113.9'});assert.equal(c.status,201);
  const d=await req('/api/rooms','POST',{players},undefined,{'X-Game-Client-IP':'203.0.113.40'});assert.equal(d.status,201);
  const e=await req('/api/rooms','POST',{players},undefined,{'X-Forwarded-For':'203.0.113.20'});assert.equal(e.status,429);assert.equal(e.headers.get('retry-after'),'60');
  await stop();await start({ALLOW_ROOM_CREATION:'false'});
  assert.equal((await req('/api/rooms','POST',{players})).value.error,'CREATION_PAUSED');
  assert.equal((await req(endpoint,'GET',undefined,tokens[1])).value.revision,1);
  console.log('Security OK: quota, untrusted headers, origins, strict commands, bounded body, separate rooms, concurrent moves, token storage, CSP and creation freeze.');
} finally {await stop();await fs.rm(scratch,{recursive:true,force:true})}

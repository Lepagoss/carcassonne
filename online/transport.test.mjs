import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {getValidPlacements,getValidMeepleSpots,createSession,submitCommand} from '../src/engine/index.js';
import {boardPatch,RoomWaiters} from './transport.mjs';
import {EventEmitter} from 'node:events';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-transport-'));
const base='http://127.0.0.1:18122';let child;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function start(extra={}){
  child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18122',HOST:'127.0.0.1',ROOM_DIR:dir,AUTH_MODE:'disabled',...extra},stdio:'inherit'});
  for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await sleep(100);}
  throw Error('server not started');
}
async function stop(){if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}}
async function req(p,method='GET',data,token,signal){
  const res=await fetch(base+p,{method,signal:signal||AbortSignal.timeout(10500),headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:res.status,value:res.status===204?null:await res.json()};
}
const bounded=new RoomWaiters({limit:2,perIp:1,timeoutMs:30});
const one=new EventEmitter(),two=new EventEmitter(),three=new EventEmitter();let wakes=0;
assert.equal(bounded.add('room1','p1','ip1',one,()=>wakes++),true);
assert.equal(bounded.add('room2','p1','ip1',two,()=>wakes++),false);
assert.equal(bounded.add('room2','p1','ip2',two,()=>wakes++),true);
assert.equal(bounded.add('room3','p1','ip3',three,()=>wakes++),false);
one.emit('close');assert.equal(bounded.total,1);
assert.equal(bounded.add('room3','p1','ip1',three,()=>wakes++),true);
await sleep(100);assert.equal(wakes,2);assert.equal(bounded.total,0);assert.equal(bounded.ips.size,0);

let returned=0;
// Compare patch replay against authoritative board at every revision,
// including completion/return of meeples and multiple missed turns.
for(let game=0;game<12;game++){
  let session=createSession({players:[{name:'A'},{name:'B'},{name:'C'}],seed:String(game)}),cached=structuredClone(session.state.board),prior=0;
  while(session.state.phase==='playing'){
    const state=session.state,choices=getValidPlacements(state),placement=choices[(game+state.turnNumber*7)%choices.length],spots=getValidMeepleSpots(state,placement);
    const meeple=spots.length?spots[(state.turnNumber+game)%spots.length]:null;
    session=submitCommand(session,state.players[state.currentPlayerIndex].id,{type:'move',revision:session.revision,id:'p-'+session.revision,move:{...placement,meeple}});
    returned+=session.history.at(-1).events.flatMap(e=>e.returnedMeeples||[]).length;
    if(session.revision%3===0||session.state.phase==='finished'){
      const patch=boardPatch(session,prior);assert.equal(patch.baseRevision,prior);Object.assign(cached,patch.boardPatch);
      assert.deepEqual(cached,session.state.board);prior=session.revision;
    }
  }
}
assert.ok(returned>0,'must exercise returned meeples');
try{
  await start();
  const a=await req('/api/rooms','POST',{players:[{name:'A'},{name:'B'}],timerSeconds:90});
  const {room,tokens,snapshot:s}=a.value,endpoint='/api/rooms/'+room;
  assert.equal((await req(endpoint+'?since=0&wait=1')).status,401);
  let settled=false;const waiting=req(endpoint+'?since=0&wait=1&delta=1','GET',undefined,tokens[1]).then(x=>{settled=true;return x;});
  await sleep(100);assert.equal(settled,false,'opponent request must wait without blocking moves');
  assert.equal((await req(endpoint+'?since=0&wait=1','GET',undefined,tokens[1])).status,204,'only one waiter per seat');
  const begin=performance.now();
  const move={type:'move',revision:0,id:'first',move:{...getValidPlacements(s)[0],meeple:null}};
  const next=await req(endpoint+'/move','POST',move,tokens[0]);assert.equal(next.status,200);
  const remote=await waiting;assert.equal(remote.status,200);assert.equal(remote.value.baseRevision,0);
  assert.ok(performance.now()-begin<2000,'wake on move, not timeout');
  assert.deepEqual({...s.board,...remote.value.boardPatch},next.value.board);
  assert.equal(remote.value.turnDeadlineAt,next.value.turnDeadlineAt);
  assert.ok(remote.value.historyDelta.length===1&&!('board' in remote.value));
  assert.deepEqual((await req(endpoint+'?since=0','GET',undefined,tokens[1])).value.board,next.value.board);
  const c=new AbortController();const abandoned=req(endpoint+'?since=1&wait=1','GET',undefined,tokens[0],c.signal).catch(e=>e);
  await sleep(100);c.abort();await abandoned;await sleep(100);
  let thirdSettled=false;const third=req(endpoint+'?since=1&wait=1','GET',undefined,tokens[0]).then(x=>{thirdSettled=true;return x;});
  await sleep(100);assert.equal(thirdSettled,false,'aborted waiter released');
  const b=await req(endpoint+'/move','POST',{type:'move',revision:1,id:'second',move:{...getValidPlacements(next.value)[0],meeple:null}},tokens[1]);
  assert.equal((await third).value.revision,2);
  let state=b.value;
  while(state.phase==='playing'){
    const r=await req(endpoint+'/move','POST',{type:'move',revision:state.revision,id:'end-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}},tokens[state.currentPlayerIndex]);
    assert.equal(r.status,200);state=r.value;
  }
  assert.equal((await req(endpoint,'GET',undefined,tokens[0])).value.phase,'finished');
  const raw=JSON.parse(await fs.readFile(path.join(dir,room+'.json'),'utf8'));
  await stop();
  // 150 archived completed games should not occupy all 150 active-room slots.
  for(let i=0;i<150;i++){const id=randomBytes(16).toString('hex');await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({...raw,id}));}
  await start();
  assert.equal((await req(endpoint,'GET',undefined,tokens[1])).value.phase,'finished');
  assert.equal((await req('/api/rooms','POST',{players:[{name:'A'},{name:'B'}]})).status,201);
  const rematch=await req(endpoint+'/rematch','POST',{},tokens[0]);assert.equal(rematch.status,200);
  assert.deepEqual(rematch.value.snapshot.waitingForPlayers,['p2']);
  await stop();
  await start({ENABLE_LONG_POLL:'false',ENABLE_BOARD_PATCH:'false',ENABLE_ROOM_ARCHIVE:'false'});
  const saved=await req(endpoint,'GET',undefined,tokens[0]);assert.deepEqual(saved.value.board,state.board);
  const fallback=await req(endpoint+'?since=0&delta=1','GET',undefined,tokens[0]);assert.ok(fallback.value.board);
  console.log('Transport OK: authenticated wake, duplicate/abort, timer equality, complete games with multi-revision patches and returned meeples, 151 archived games, restart, rematch, rollback flags');
}finally{await stop();await fs.rm(dir,{recursive:true,force:true});}

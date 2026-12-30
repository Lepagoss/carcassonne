// Local-only synthetic workload; never targets the deployed service.
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {createSession,submitCommand,getValidPlacements} from '../src/engine/index.js';
import {performance} from 'node:perf_hooks';
const num=Number(process.argv[2]||50), seconds=Number(process.argv[3]||12), transport=process.argv[4]||'poll';
if(!Number.isInteger(num)||num<2||num>100||num%2||!Number.isFinite(seconds)||seconds<5||seconds>30||!['poll','wait'].includes(transport))throw Error('Usage: node online/load-bench.mjs 50 12 poll|wait');
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-load-')),port=18121,base='http://127.0.0.1:'+port;
const rooms=[],stats={requests:0,errors:0,bytes:0,latency:[],moveLatency:[],deliveryLatency:[]};
const hex=n=>randomBytes(n).toString('hex'),hash=x=>createHash('sha256').update(x).digest('hex');
for(let i=0;i<num/2;i++){
  const id=hex(16),tokens=[hex(32),hex(32)];let session=createSession({players:[{name:'A'},{name:'B'}],seed:String(i)});
  for(let n=0;n<36&&session.state.phase==='playing';n++){
    const state=session.state,placements=getValidPlacements(state);
    session=submitCommand(session,state.players[state.currentPlayerIndex].id,{type:'move',revision:session.revision,id:'setup-'+n,move:{...placements[(i+n*7)%placements.length],meeple:null}});
  }
  const room={id,seats:tokens.map(hash),session,timerSeconds:0,createdAt:Date.now(),updated:Date.now()};
  await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify(room));rooms.push({id,tokens,revision:session.revision,turn:session.state.currentPlayerIndex,session,views:[0,1].map(()=>({revision:session.revision,turn:session.state.currentPlayerIndex})),sent:new Map()});
}
const child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',ROOM_DIR:dir,AUTH_MODE:'disabled',TRUST_GAME_PROXY:'1'},stdio:['ignore','ignore','inherit']});
async function proc(){
  try{const [stat,status]=await Promise.all([fs.readFile('/proc/'+child.pid+'/stat','utf8'),fs.readFile('/proc/'+child.pid+'/status','utf8')]);
  const raw=stat.slice(stat.lastIndexOf(')')+2).split(' ');return {cpuTicks:Number(raw[11])+Number(raw[12]),rssKiB:Number(status.match(/VmRSS:\s+(\d+)/)?.[1])};}catch{return {};}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function call(room,i,method='GET',cmd,wait=false){
  const start=performance.now();stats.requests++;
  const url=base+'/api/rooms/'+room.id+(method==='POST'?'/move':'?since='+room.views[i].revision+(transport==='wait'?'&delta=1':'')+(wait?'&wait=1':''));
  try{
    const r=await fetch(url,{method,headers:{'X-Game-Client-IP':'192.0.2.'+(2+rooms.indexOf(room)*2+i),'Content-Type':'application/json','Authorization':'Bearer '+room.tokens[i]},body:cmd?JSON.stringify(cmd):undefined,signal:AbortSignal.timeout(11000)});
    const buf=await r.arrayBuffer();stats.bytes+=buf.byteLength;if(!r.ok){stats.errors++;return;}
    (method==='POST'?stats.moveLatency:stats.latency).push(performance.now()-start);
    const value=buf.byteLength?JSON.parse(Buffer.from(buf).toString()):null;
    if(value&&value.revision>=room.views[i].revision){
      if(method==='GET'&&value.revision>room.views[i].revision&&room.sent.has(value.revision))stats.deliveryLatency.push(performance.now()-room.sent.get(value.revision));
      room.views[i]={revision:value.revision,turn:value.currentPlayerIndex};
    }
    return value;
  }catch{stats.errors++;}
}
try{
  for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await sleep(100);}
  const initial=await proc(),start=performance.now(),end=start+seconds*1000;
  const loops=rooms.flatMap(room=>[0,1].map(async i=>{
    await sleep((rooms.indexOf(room)*37+i*61)%250);
    while(performance.now()<end){
      const waiting=i!==room.views[i].turn;
      await call(room,i,'GET',undefined,transport==='wait'&&waiting);
      if(performance.now()>=end)break;
      await sleep(Math.min(Math.max(0,end-performance.now()),waiting?(transport==='wait'?1200:1200):6000));
    }
  }));
  const moves=(async()=>{
    await sleep(2500);for(let n=0;performance.now()<end-500;n++){
      const room=rooms[n%rooms.length],actor=room.turn,state=room.session.state,cmd={type:'move',revision:room.revision,id:'bench-'+n,move:{...getValidPlacements(state)[0],meeple:null}};
      room.sent.set(room.revision+1,performance.now());
      const r=await call(room,actor,'POST',cmd);if(r){room.session=submitCommand(room.session,state.players[actor].id,cmd);room.revision=r.revision;room.turn=r.currentPlayerIndex;}
      await sleep(750);
    }
  })();
  await Promise.all([...loops,moves]);
  const final=await proc(),pct=(a,p)=>a.length?Number([...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(2)):null;
  console.log(JSON.stringify({users:num,transport,fixtureMoves:36,issueWindowSeconds:seconds,seconds:Number(((performance.now()-start)/1000).toFixed(2)),requests:stats.requests,errors:stats.errors,responseBytes:stats.bytes,cpuTicks:final.cpuTicks-initial.cpuTicks,rssMiB:Math.round(final.rssKiB/1024),moveP95Ms:pct(stats.moveLatency,.95),opponentDeliveryP95Ms:pct(stats.deliveryLatency,.95),shortPollP95Ms:transport==='poll'?pct(stats.latency,.95):null}));
}finally{child.kill();await new Promise(r=>child.once('exit',r));await fs.rm(dir,{recursive:true,force:true});}

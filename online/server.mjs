import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { createSession, submitCommand, getPublicState, getPlayerStats } from '../src/engine/index.js';
import { fail, RateLimiter, clientIp, checkedMove, checkedPlayers, checkedTimer, checkedTileCounts } from './security.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = process.env.ROOM_DIR || path.join(root, '.rooms');
const port = Number(process.env.PORT || 8080);
fs.mkdirSync(dir, {recursive:true, mode:0o700});
const code = n => randomBytes(n).toString('hex');
const hash = s => createHash('sha256').update(s).digest('hex');
const palette = ['#2563eb','#dc2626','#16a34a','#d97706','#9333ea'];
const rooms = new Map(), limit = new RateLimiter();
const sizes=new Map();
const trustedProxy=process.env.TRUST_GAME_PROXY==='1';
const createEnabled=process.env.ALLOW_ROOM_CREATION!=='false';
const maxFileBytes=2*1024*1024, maxTotalBytes=256*1024*1024, maxStoredRooms=500;
let totalBytes=0, inFlight=0;
const ttl = 14 * 86400_000;
const maxRooms = 150;
const store = r => {
  const dst = path.join(dir, r.id+'.json');
  const temp = dst+'.tmp';
  const data=JSON.stringify(r), bytes=Buffer.byteLength(data), prior=sizes.get(r.id)||0;
  if(bytes>maxFileBytes||totalBytes-prior+bytes>maxTotalBytes)fail(503,'STORAGE_CAPACITY');
  fs.writeFileSync(temp,data,{mode:0o600});
  fs.renameSync(temp,dst);
  sizes.set(r.id,bytes);totalBytes+=bytes-prior;
};
for (const name of fs.readdirSync(dir)) {
  if (!/^[a-f0-9]{32}\.json$/.test(name)) continue;
  try {
    const file=path.join(dir,name), id=name.slice(0,-5), info=fs.lstatSync(file);
    if (!info.isFile()) continue;
    sizes.set(id,info.size);totalBytes+=info.size;
    if(info.size>maxFileBytes) {console.error('Oversized saved room; retained but not loaded');continue;}
    const r=JSON.parse(fs.readFileSync(file,'utf8'));
    if(r.id+'.json'===name && Number.isFinite(r.updated) && Array.isArray(r.seats) && r.seats.length>=2 && r.seats.length<=5 && r.seats.every(h=>(typeof h==='string' && /^[a-f0-9]{64}$/.test(h))||(h===null&&typeof r.parentRoom==='string'&&/^[a-f0-9]{32}$/.test(r.parentRoom))) && r.session?.state && Date.now()-r.updated<ttl) rooms.set(r.id,r);
  } catch(e) { console.error('Cannot load room', name, e.message); }
}
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(status===429?{'Retry-After':'60'}:{})});
  res.end(JSON.stringify(data));
}
async function body(req) {
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) fail(415,'JSON_REQUIRED');
  if(req.headers['content-encoding'] && req.headers['content-encoding']!=='identity')fail(415,'CONTENT_ENCODING');
  if(Number(req.headers['content-length']||0)>8192)fail(413,'TOO_LARGE');
  let chunks=[],size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>8192) fail(413,'TOO_LARGE');
    chunks.push(chunk);
  }
  try {return JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {fail(400,'INVALID_JSON');}
}
function clean() {
  const now=Date.now();
  limit.clean(now);
  // Expired games stop consuming memory. Files are retained for recovery, not erased.
  for(const [k,v] of rooms) if(now-v.updated>ttl) rooms.delete(k);
}
setInterval(clean,60000).unref();
function auth(req,r) {
  const tok=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!tok) fail(401,'UNAUTHORIZED');
  const h=Buffer.from(hash(tok),'hex');
  const i=r.seats.findIndex(s=>typeof s==='string'&&timingSafeEqual(Buffer.from(s,'hex'),h));
  if(i<0) fail(401,'UNAUTHORIZED');
  return 'p'+(i+1);
}
function snapshot(r, actor, from=0) {
  const timerSeconds=[60,90,120,180].includes(r.timerSeconds)?r.timerSeconds:0;
  const waitingForPlayers=r.seats.flatMap((h,i)=>h===null?['p'+(i+1)]:[]);
  const start=Math.min(Math.max(0,from),r.session.revision);
  const historyDelta=r.session.history.slice(start).map(({revision,playerId,move,events})=>({revision,playerId,move,
    events:events.filter(e=>e.type!=='tile_returned_to_deck')}));
  return {...getPublicState(r.session),actor,updated:r.updated,timerSeconds,serverTime:Date.now(),
    waitingForPlayers,historyFrom:start,historyDelta,showTileCounts:r.showTileCounts===true,
    ...(r.session.state.phase==='finished'?{matchStats:Object.fromEntries(r.session.state.players.map(p=>[p.id,getPlayerStats(r.session,p.id)]))}:{}),
    startedAt:Number.isFinite(r.createdAt)?r.createdAt:null,
    finishedAt:r.session.state.phase==='finished'?r.updated:null,
    turnDeadlineAt:timerSeconds&&!waitingForPlayers.length&&r.session.state.phase==='playing'?r.updated+1000*timerSeconds:null};
}
function requireRoomCapacity() {
  clean();
  if(rooms.size>=maxRooms||sizes.size>=maxStoredRooms||totalBytes>maxTotalBytes-32*1024*1024)fail(503,'ROOM_CAPACITY');
}
function claimRematch(oldRoom,actor,oldToken,ip) {
  if(oldRoom.session.state.phase!=='finished')fail(409,'MATCH_NOT_FINISHED');
  const index=Number(actor.slice(1))-1;
  let id=oldRoom.rematchId;
  if(!id) {
    if(!createEnabled)fail(503,'CREATION_PAUSED');
    limit.charge('create-ip:'+ip,4);
    limit.charge('create-global',20);
    requireRoomCapacity();
    id=code(16);
    const parent={...oldRoom,rematchId:id};store(parent);rooms.set(parent.id,parent);
  }
  let next=rooms.get(id);
  if(!next) {
    // A mapped persisted room must never be recreated if it has expired or failed to load.
    if(sizes.has(id))fail(410,'REMATCH_UNAVAILABLE');
    if(!createEnabled)fail(503,'CREATION_PAUSED');
    requireRoomCapacity();
    const players=oldRoom.session.state.players.map(({id,name,color})=>({id,name,color}));
    next={id,parentRoom:oldRoom.id,seats:players.map(()=>null),session:createSession({players,seed:code(32)}),
      timerSeconds:oldRoom.timerSeconds||0,showTileCounts:oldRoom.showTileCounts===true,createdAt:null,updated:Date.now()};
    store(next);rooms.set(id,next);
  }
  if(next.parentRoom!==oldRoom.id||Date.now()-next.updated>=ttl)fail(410,'REMATCH_UNAVAILABLE');
  // Derive a new token from the authenticated old token, not from its stored hash.
  // Retries recover exactly the same new credential without storing it in plaintext.
  const token=createHmac('sha256',Buffer.from(oldToken,'hex')).update('carcassonne-rematch-v1:'+id).digest('hex');
  const h=hash(token);
  if(next.seats[index]===null) {
    const seats=[...next.seats];seats[index]=h;
    const ready=seats.every(s=>s!==null), now=Date.now();
    const updated={...next,seats,...(ready?{createdAt:now,updated:now}:{})};
    store(updated);rooms.set(id,updated);next=updated;
  } else if(next.seats[index]!==h)fail(409,'SEAT_ALREADY_CLAIMED');
  return {room:id,token,snapshot:snapshot(next,actor)};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
// Approve only the exact inline scripts shipped in these static HTML files.
const csp=new Map();
for(const name of ['online.html','game.html','index.html']){
  const content=fs.readFileSync(path.join(root,name),'utf8');
  const hashes=Array.from(content.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi),m=>"'sha256-"+createHash('sha256').update(m[1].replace(/\r\n?/g,'\n')).digest('base64')+"'");
  csp.set(name,"default-src 'self'; script-src 'self' "+hashes.join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
}
const server=http.createServer({maxHeaderSize:8192,requestTimeout:12000,headersTimeout:8000,connectionsCheckingInterval:1000},async(req,res)=>{
  let counted=false;
  try {
    if(inFlight>=64)fail(503,'SERVER_BUSY');
    inFlight++;counted=true;
    if(req.url.length>1024)fail(414,'URI_TOO_LONG');
    let url=new URL(req.url,'http://local');
    const p=url.pathname;
    if(p==='/health' && req.method==='GET') return json(res,200,{ok:true});
    const ip=clientIp(req,trustedProxy);
    limit.charge('all:'+ip,600);
    if(p.startsWith('/api/')) {
      limit.charge('global-api',6000);
      if(req.headers.origin) {
        let origin;try{origin=new URL(req.headers.origin);}catch{fail(403,'ORIGIN_DENIED');}
        if(origin.host!==req.headers.host || !['https:','http:'].includes(origin.protocol) || (trustedProxy&&origin.protocol!=='https:'))fail(403,'ORIGIN_DENIED');
      }
      if(req.method!=='GET'&&req.method!=='POST')fail(405,'METHOD_NOT_ALLOWED');
    }
    if(p==='/api/rooms' && req.method==='POST') {
      if(!createEnabled)fail(503,'CREATION_PAUSED');
      limit.charge('create-ip:'+ip,4);
      limit.charge('create-global',20);
      const input=await body(req);
      requireRoomCapacity();
      const players=checkedPlayers(input,palette);
      const timerSeconds=checkedTimer(input);
      const showTileCounts=checkedTileCounts(input);
      const tokens=players.map(()=>code(32));
      const createdAt=Date.now();
      const r={id:code(16),seats:tokens.map(hash),session:createSession({players,seed:code(32)}),timerSeconds,showTileCounts,createdAt,updated:createdAt};
      store(r); rooms.set(r.id,r);
      return json(res,201,{room:r.id,tokens,snapshot:snapshot(r,'p1')});
    }
    const match=p.match(/^\/api\/rooms\/([a-f0-9]{32})(\/move|\/rematch)?$/);
    if(match) {
      limit.charge('room-read:'+ip,420);
      let r=rooms.get(match[1]);
      if(!r || Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
      const actor=auth(req,r);
      limit.charge('seat:'+r.id+':'+actor,120);
      if(req.method==='GET'&&!match[2]){
        const since=url.searchParams.get('since');
        if(since!==null && (!/^\d{1,2}$/.test(since)||Number(since)>71))fail(400,'INVALID_REVISION');
        if(since!==null&&Number(since)===r.session.revision&&!r.seats.includes(null)) {
          res.writeHead(204,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
          return res.end();
        }
        return json(res,200,snapshot(r,actor,since===null?0:Number(since)));
      }
      if(req.method==='POST'&&match[2]==='/rematch'){
        const input=await body(req);
        if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length)fail(400,'INVALID_COMMAND');
        r=rooms.get(match[1]);
        if(!r||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        const checkedActor=auth(req,r);
        return json(res,200,claimRematch(r,checkedActor,req.headers.authorization.slice(7),ip));
      }
      if(req.method==='POST'&&match[2]==='/move') {
        limit.charge('move-ip:'+ip,120);
        limit.charge('move-seat:'+r.id+':'+actor,60);
        const input=checkedMove(await body(req));
        r=rooms.get(match[1]);
        if (!r) fail(404,'ROOM_NOT_FOUND');
        if(Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        if(r.seats.includes(null))fail(409,'WAITING_FOR_PLAYERS');
        const next=submitCommand(r.session,actor,input);
        if(next!==r.session) {
          const updated={...r,session:next,updated:Date.now()};
          store(updated);rooms.set(r.id,updated);
          return json(res,200,snapshot(updated,actor,input.revision));
        }
        return json(res,200,snapshot(r,actor,input.revision));
      }
      fail(405,'METHOD_NOT_ALLOWED');
    }
    if(req.method!=='GET'&&req.method!=='HEAD')fail(405,'METHOD_NOT_ALLOWED');
    const resource=p==='/'?'/online.html':p;
    if(!/^\/(?:online\.html|game\.html|index\.html|(?:src\/(?:ui|engine)|data)\/[a-zA-Z0-9_-]+\.js)$/.test(resource))fail(404,'NOT_FOUND');
    const file=path.join(root,resource);
    if(!fs.existsSync(file))fail(404,'NOT_FOUND');
    res.writeHead(200,{'Content-Type':mime[path.extname(file)],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','Content-Security-Policy':csp.get(path.basename(resource))||"default-src 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
    if(req.method==='HEAD')return res.end();
    fs.createReadStream(file).pipe(res);
  } catch(e) {
    const isEngine=e.name==='EngineError'||e.name==='CommandError';
    if(!isEngine&&!e.status)console.error('Internal error:',e.name, e.code||'UNKNOWN');
    if(!res.headersSent)json(res,e.status|| (isEngine?409:500),{error:isEngine?e.code:e.status?e.message:'SERVER_ERROR'});
    else res.end();
  } finally {if(counted)inFlight--;}
});
server.maxConnections=256;
server.maxRequestsPerSocket=1000;
server.keepAliveTimeout=5000;
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Carcassonne online listening',port));

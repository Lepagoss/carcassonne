import {buildReplayFrames} from '../src/ui/replay.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { RecentMoveLatency } from './metrics.mjs';
import { createSession, submitCommand, getPublicState, getPlayerStats } from '../src/engine/index.js';
import { fail, RateLimiter, clientIp, checkedMove, checkedPlayers, checkedTimer, checkedTileCounts, checkedRoomTitle } from './security.mjs';
import { createAccounts } from './accounts.mjs';
import {RoomWaiters,boardPatch} from './transport.mjs';
import {waitingPlayers,gameOptions,setReady,latePenalty,adjustedResults,RoomChat,forfeitDeadline,finishAfk,forfeitRanking} from './gameplay.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = process.env.ROOM_DIR || path.join(root, '.rooms');
const port = Number(process.env.PORT || 8080);
fs.mkdirSync(dir, {recursive:true, mode:0o700});
const accounts=createAccounts(dir);
let requestCount=0,errors=0,clientErrors=0,rateLimited=0,abortedRequests=0;const metricMinutes=new Map();
const moveLatency=new RecentMoveLatency();
const code = n => randomBytes(n).toString('hex');
const hash = s => createHash('sha256').update(s).digest('hex');
const palette = ['#2563eb','#dc2626','#16a34a','#d97706','#9333ea'];
const rooms = new Map(), archives=new Map(), limit = new RateLimiter();
const waiters=new RoomWaiters(),chat=new RoomChat(),afkTimers=new Map(),startupGrace=new Map();
const sizes=new Map();
const trustedProxy=process.env.TRUST_GAME_PROXY==='1';
const createEnabled=process.env.ALLOW_ROOM_CREATION!=='false';
const maxFileBytes=2*1024*1024, maxTotalBytes=256*1024*1024, maxStoredRooms=500;
let totalBytes=0, inFlight=0;
const ttl = 14 * 86400_000;
const maxRooms = 150, publicLobbyTtl = 30*60_000;
const longPollEnabled=process.env.ENABLE_LONG_POLL!=='false';
const archiveEnabled=process.env.ENABLE_ROOM_ARCHIVE!=='false';
const deltaEnabled=process.env.ENABLE_BOARD_PATCH!=='false';
const store = r => {
  const dst = path.join(dir, r.id+'.json');
  const temp = dst+'.tmp';
  const data=JSON.stringify(r), bytes=Buffer.byteLength(data), prior=sizes.get(r.id)||0;
  if(bytes>maxFileBytes||totalBytes-prior+bytes>maxTotalBytes)fail(503,'STORAGE_CAPACITY');
  fs.writeFileSync(temp,data,{mode:0o600});
  fs.renameSync(temp,dst);
  sizes.set(r.id,bytes);totalBytes+=bytes-prior;
};
function validRoom(r,id){
  return r.id===id&&Number.isFinite(r.updated)&&Array.isArray(r.seats)&&r.seats.length>=2&&r.seats.length<=5&&
    r.seats.every(h=>(typeof h==='string'&&/^[a-f0-9]{64}$/.test(h))||(h===null&&(r.publicLobby===true||(typeof r.parentRoom==='string'&&/^[a-f0-9]{32}$/.test(r.parentRoom)))))&&r.session?.state&&Date.now()-r.updated<ttl;
}
function summary(r){return {id:r.id,players:r.session.state.players.map(p=>p.name),phase:r.session.state.phase,revision:r.session.revision,updated:r.updated,accountIds:r.accountIds||[]};}
function indexRoom(r,notify=true){
  if(archiveEnabled&&r.session.state.phase==='finished'){rooms.delete(r.id);archives.set(r.id,summary(r));}
  else {archives.delete(r.id);rooms.set(r.id,r);}
  scheduleAfk(r,!notify);
  if(notify)waiters.notify(r.id,{defer:true});
}
// Cache only successful validation, never credentials, frames or authorization.
const verifiedReplays=new Map();
function getRoom(id){
  const resident=rooms.get(id);if(resident)return resident;
  if(!archives.has(id))return null;
  try{
    const file=path.join(dir,id+'.json'),info=fs.lstatSync(file);
    if(!info.isFile()||info.size>maxFileBytes)return null;
    const r=JSON.parse(fs.readFileSync(file,'utf8'));
    return validRoom(r,id)&&r.session.state.phase==='finished'?r:null;
  }catch{return null;}
}
function persistRoom(r){store(r);indexRoom(r);}
function actualAfkDeadline(r){
  const deadline=forfeitDeadline(r);if(deadline===null)return null;
  const grace=startupGrace.get(r.id);
  return grace?.revision===r.session.revision?Math.max(deadline,grace.until):deadline;
}
function clearAfk(id){const timer=afkTimers.get(id);if(timer)clearTimeout(timer);afkTimers.delete(id);}
function settleAfk(r,now=Date.now()){
  const next=finishAfk(r,now,actualAfkDeadline(r));
  if(next!==r){persistRoom(next);recordFinished(next);}
  return next;
}
function scheduleAfk(r,loaded=false,retry=0){
  clearAfk(r.id);
  const original=forfeitDeadline(r);
  if(original===null){startupGrace.delete(r.id);return;}
  if(loaded&&original<Date.now())startupGrace.set(r.id,{revision:r.session.revision,until:Date.now()+r.afkGraceSeconds*1000});
  if(startupGrace.has(r.id)&&startupGrace.get(r.id).revision!==r.session.revision)startupGrace.delete(r.id);
  const deadline=actualAfkDeadline(r);
  const timer=setTimeout(()=>{
    afkTimers.delete(r.id);
    const latest=getRoom(r.id);if(!latest||Date.now()-latest.updated>=ttl)return;
    try{const result=settleAfk(latest);if(result===latest)scheduleAfk(latest);}
    catch{console.error('AFK result not persisted; retrying');scheduleAfk(latest,false,5000);}
  },Math.max(retry,deadline-Date.now(),1));timer.unref();afkTimers.set(r.id,timer);
}
// Retry from the committed room. Keep only IDs and one timer per pending result.
const resultRetries=new Map();
const retryDelays=[1000,5000,30000,120000];
function recordFinished(r,attempt=0){
  if(!accounts.enabled||r.session.state.phase!=='finished')return;
  try{
    accounts.recordFinished(r);
    clearTimeout(resultRetries.get(r.id));
    resultRetries.delete(r.id);
  }catch{
    if(!resultRetries.has(r.id))scheduleResultRetry(r.id,attempt);
  }
}
function scheduleResultRetry(id,attempt){
  if(attempt>=retryDelays.length){
    console.error('Account result deferred until room list or restart');
    return;
  }
  if(attempt===0)console.error('Account result recording failed, scheduling retry');
  const timer=setTimeout(()=>{
    resultRetries.delete(id);
    const room=getRoom(id);
    if(room)recordFinished(room,attempt+1);
    else scheduleResultRetry(id,attempt+1);
  },retryDelays[attempt]);
  resultRetries.set(id,timer.unref());
}
for(const name of fs.readdirSync(dir)){
  if(!/^[a-f0-9]{32}\.json$/.test(name))continue;
  try{
    const file=path.join(dir,name),id=name.slice(0,-5), info=fs.lstatSync(file);
    if(!info.isFile())continue;
    sizes.set(id,info.size);totalBytes+=info.size;
    if(info.size>maxFileBytes){console.error('Oversized saved room; retained but not loaded');continue;}
    const r=JSON.parse(fs.readFileSync(file,'utf8'));
    if(validRoom(r,id)){if(accounts.enabled&&r.session.state.phase==='finished')recordFinished(r);indexRoom(r,false);}
  }catch(e){console.error('Cannot load room',name,e.message);}
}
function requireAccount(req){
  if(!accounts.enabled)fail(503,'ACCOUNTS_DISABLED');
  const user=accounts.user(req);if(!user)fail(401,'LOGIN_REQUIRED');return user;
}
function requireAuthOrigin(req){
  if(!accounts.enabled)fail(503,'ACCOUNTS_DISABLED');
  if(req.headers.origin!==accounts.origin)fail(403,'ORIGIN_DENIED');
}
function exactBody(input,keys){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))fail(400,'INVALID_COMMAND');
  return input;
}
function bindAccount(r,actor,user){
  if(r.session.state.phase!=='playing')fail(409,'MATCH_FINISHED');
  const index=Number(actor.slice(1))-1,n=r.seats.length;
  const ids=Array.isArray(r.accountIds)?[...r.accountIds]:Array(n).fill(null);
  const claims=Array.isArray(r.accountClaimRev)?[...r.accountClaimRev]:Array(n).fill(null);
  if(ids[index]===user.id)return r;
  if(r.ranked===true&&(r.session.revision!==0||r.createdAt!==null))fail(409,"MATCH_STARTED");
  if(ids[index]||ids.includes(user.id))fail(409,'ACCOUNT_SEAT_CONFLICT');
  ids[index]=user.id;claims[index]=r.session.revision;
  const state=r.ranked===true?{...r.session.state,players:r.session.state.players.map((p,i)=>i===index?{...p,name:user.name}:p)}:r.session.state;
  const next={...r,session:{...r.session,state},accountIds:ids,accountClaimRev:claims,lobbyRevision:(r.lobbyRevision||0)+1};persistRoom(next);return next;
}
function json(res,status,data,extra={}) {
  res.writeHead(status,{...extra,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(status===429?{'Retry-After':'60'}:{})});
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
  limit.clean(now);chat.clean();
  // Expired games stop consuming memory. Files are retained for recovery, not erased.
  for(const [k,v] of rooms) if(now-v.updated>ttl){rooms.delete(k);clearAfk(k);startupGrace.delete(k);waiters.notify(k);}
  for(const [k,v] of archives)if(now-v.updated>ttl)archives.delete(k);
}
setInterval(clean,60000).unref();
function auth(req,r) {
  const user=accounts.user(req),owned=user&&Array.isArray(r.accountIds)?r.accountIds.indexOf(user.id):-1;
  const header=req.headers.authorization;
  if(header===undefined){
    if(owned<0)fail(401,'UNAUTHORIZED');
    if(req.method!=='GET')requireAuthOrigin(req);
    return 'p'+(owned+1);
  }
  const tok=header?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!tok)fail(401,'UNAUTHORIZED');
  const h=Buffer.from(hash(tok),'hex');
  const i=r.seats.findIndex(s=>typeof s==='string'&&timingSafeEqual(Buffer.from(s,'hex'),h));
  if(i<0)fail(401,'UNAUTHORIZED');
  if(r.accountIds?.[i]&&user?.id!==r.accountIds[i])fail(401,'LOGIN_REQUIRED');
  if(owned>=0&&owned!==i)fail(409,'ACCOUNT_SEAT_CONFLICT');
  return 'p'+(i+1);
}
function seatInfo(r, ratings=accounts.ratingsFor(r.accountIds||[])){
  return r.session.state.players.map((p,i)=>({
    name:p.name,rating:ratings.get(r.accountIds?.[i])??null,
    status:r.seats[i]===null?'open':r.accountIds?.[i]?'account':'invited',
    ready:r.requireReady===true?r.readySeats?.[i]===true:null
  }));
}
function snapshot(r, actor, from=0, delta=false,chatCursor=null) {
  const timerSeconds=[30,60,90,120,180].includes(r.timerSeconds)?r.timerSeconds:0;
  const waitingForPlayers=waitingPlayers(r);
  const start=Math.min(Math.max(0,from),r.session.revision);
  const historyDelta=r.session.history.slice(start).map(({revision,playerId,move,events})=>({revision,playerId,move,
    events:[...events.filter(e=>e.type!=='tile_returned_to_deck'),...(r.turnPenalties?.[revision]?[{type:'time_penalty',playerId,points:r.turnPenalties[revision]}]:[])]}));
  const patch=deltaEnabled&&delta?boardPatch(r.session,from):null;
  const publicState=getPublicState(r.session,{includeBoard:!patch});
  return {...publicState,...(patch||{}),...adjustedResults(r),seatInfo:seatInfo(r),ranked:r.ranked===true,ratingOutcome:accounts.ratingOutcome(r),requireReady:r.requireReady===true,readySeats:r.readySeats||null,lobbyRevision:r.lobbyRevision||0,accountSeatBound:!!r.accountIds?.[Number(actor.slice(1))-1],afkForfeitEnabled:r.afkForfeitEnabled===true,afkGraceSeconds:r.afkGraceSeconds||120,afkDeadlineAt:actualAfkDeadline(r),technicalResult:r.forfeit||null,technicalRanking:forfeitRanking(r),chatEnabled:r.chatEnabled===true,timePenaltyEnabled:r.timePenaltyEnabled===true,
    ...(r.chatEnabled===true&&chatCursor!==null?{chat:chat.snapshot(r.id,chatCursor)}:{}),actor,updated:r.updated,timerSeconds,serverTime:Date.now(),
    waitingForPlayers,historyFrom:start,historyDelta,showTileCounts:r.showTileCounts===true,roomTitle:r.lobbyTitle||"Дружеская партия",publicLobby:r.publicLobby===true,waitingExpired:r.publicLobby===true&&waitingForPlayers.length>0&&Date.now()-r.updated>=publicLobbyTtl,
    ...(r.session.state.phase==='finished'?{matchStats:Object.fromEntries(r.session.state.players.map(p=>[p.id,getPlayerStats(r.session,p.id)]))}:{}),
    startedAt:Number.isFinite(r.createdAt)?r.createdAt:null,
    finishedAt:r.session.state.phase==='finished'?r.updated:null,
    turnDeadlineAt:timerSeconds&&!waitingForPlayers.length&&r.session.state.phase==='playing'?r.updated+1000*timerSeconds:null};
}
// Keep expired lobbies readable until normal TTL, including the ready endpoint's 410.
function roomCapacity(now=Date.now()){
  let expiredOpenLobbies=0;
  for(const r of rooms.values()){
    if(r.publicLobby===true&&r.session.state.phase==='playing'&&r.session.revision===0&&
       r.seats.includes(null)&&now-r.updated>=publicLobbyTtl)expiredOpenLobbies++;
  }
  return {expiredOpenLobbies,roomSlotsRemaining:Math.max(0,maxRooms-(rooms.size-expiredOpenLobbies)),
    savedRoomSlotsRemaining:Math.max(0,maxStoredRooms-sizes.size)};
}
function requireRoomCapacity() {
  clean();
  const capacity=roomCapacity();
  if(!capacity.roomSlotsRemaining||!capacity.savedRoomSlotsRemaining||totalBytes>maxTotalBytes-32*1024*1024)fail(503,'ROOM_CAPACITY');
}
const REMATCH_OFFER_MS=90_000;
// The completed match remains immutable apart from the invitation metadata.
// A per-generation ID prevents late accept/decline requests from affecting a newer offer.
function rematchOffer(r,now=Date.now()){
  const offer=r.rematchOffer;
  if(!offer)return null;
  return {...offer,status:offer.status==='pending'&&now>=offer.expiresAt?'expired':offer.status};
}
function offerDecision(r,actor,input,ip){
  if(r.session.state.phase!=='finished')fail(409,'MATCH_NOT_FINISHED');
  if(!input||typeof input!=='object'||Array.isArray(input))fail(400,'INVALID_COMMAND');
  const action=input.action,now=Date.now(),old=rematchOffer(r,now);
  const players=r.session.state.players.map(p=>p.id);
  if(action==='propose'){
    if(Object.keys(input).length!==1)fail(400,'INVALID_COMMAND');
    if(old?.status==='pending'||old?.status==='accepted')return old;
    if(r.rematchId)fail(409,'REMATCH_UNAVAILABLE');
    limit.charge('rematch-offer:'+r.id+':'+actor,4);
    if(old?.closedAt&&now-old.closedAt<5000)fail(429,'REMATCH_COOLDOWN');
    const offer={id:code(16),proposer:actor,accepted:[actor],status:'pending',expiresAt:now+REMATCH_OFFER_MS};
    persistRoom({...r,rematchOffer:offer});return offer;
  }
  if(!['accept','decline','cancel'].includes(action)||Object.keys(input).sort().join(',')!=='action,id'||typeof input.id!=='string')fail(400,'INVALID_COMMAND');
  if(!old||old.id!==input.id)fail(409,'REMATCH_STALE');
  if(old.status!=='pending')return old;
  if(action==='cancel'&&old.proposer!==actor)fail(403,'REMATCH_NOT_PROPOSER');
  if(action==='decline'&&old.proposer===actor)fail(400,'INVALID_COMMAND');
  if(action==='accept'){
    if(old.accepted.includes(actor))return old;
    const accepted=[...old.accepted,actor];
    const offer={...old,accepted,...(players.every(id=>accepted.includes(id))?{status:'accepted',closedAt:now}:{})};
    persistRoom({...r,rematchOffer:offer});return offer;
  }
  const offer={...old,status:action==='cancel'?'cancelled':'declined',closedAt:now,closedBy:actor};
  persistRoom({...r,rematchOffer:offer});return offer;
}
function claimRematch(oldRoom,actor,oldToken,ip,user,consent=false) {
  if(oldRoom.session.state.phase!=='finished')fail(409,'MATCH_NOT_FINISHED');
  const index=Number(actor.slice(1))-1;
  const oldUser=oldRoom.accountIds?.[index];
  if(accounts.enabled&&oldUser&&user?.id!==oldUser)fail(401,'LOGIN_REQUIRED');
  if(oldRoom.rematchOffer&&(!consent||rematchOffer(oldRoom).status!=='accepted'))fail(409,'REMATCH_CONSENT_REQUIRED');
  let id=oldRoom.rematchId;
  if(!id) {
    if(!createEnabled)fail(503,'CREATION_PAUSED');
    limit.charge('create-ip:'+ip,4);
    limit.charge('create-global',20);
    requireRoomCapacity();
    id=code(16);
    const parent={...oldRoom,rematchId:id};persistRoom(parent);
  }
  let next=getRoom(id);
  if(!next) {
    // A mapped persisted room must never be recreated if it has expired or failed to load.
    if(sizes.has(id))fail(410,'REMATCH_UNAVAILABLE');
    if(!createEnabled)fail(503,'CREATION_PAUSED');
    requireRoomCapacity();
    const players=oldRoom.session.state.players.map(({id,name,color})=>({id,name,color}));
    next={id,parentRoom:oldRoom.id,seats:players.map(()=>null),session:createSession({players,seed:code(32)}),
      timerSeconds:oldRoom.timerSeconds||0,showTileCounts:oldRoom.showTileCounts===true,lobbyTitle:oldRoom.lobbyTitle||"Реванш",...gameOptions(oldRoom,oldRoom.timerSeconds||0,players.length),...(consent&&oldRoom.requireReady===true?{readySeats:players.map(()=>true)}:{}),createdAt:null,updated:Date.now()};
    persistRoom(next);
  }
  if(next.parentRoom!==oldRoom.id||Date.now()-next.updated>=ttl)fail(410,'REMATCH_UNAVAILABLE');
  if(oldUser&&user?.id===oldUser){
    const ids=Array.isArray(next.accountIds)?[...next.accountIds]:Array(next.seats.length).fill(null);
    const claims=Array.isArray(next.accountClaimRev)?[...next.accountClaimRev]:Array(next.seats.length).fill(null);
    if((ids[index]&&ids[index]!==user.id)||ids.some((v,i)=>i!==index&&v===user.id))fail(409,'ACCOUNT_SEAT_CONFLICT');
    if(next.seats[index]===null){
      const seats=[...next.seats];seats[index]=hash(code(32));ids[index]=user.id;claims[index]=0;
      const ready=seats.every(s=>s!==null)&&(next.requireReady!==true||next.readySeats?.every(Boolean)),now=Date.now();
      next={...next,seats,accountIds:ids,accountClaimRev:claims,lobbyRevision:(next.lobbyRevision||0)+1,...(ready?{createdAt:now,updated:now}:{})};
      persistRoom(next);
    }else if(ids[index]!==user.id)fail(409,'SEAT_ALREADY_CLAIMED');
    return {room:id,accountSeat:true,snapshot:snapshot(next,actor)};
  }
  if(!oldToken)fail(401,'UNAUTHORIZED');
  // Derive a new token from the authenticated old token, not from its stored hash.
  // Retries recover exactly the same new credential without storing it in plaintext.
  const token=createHmac('sha256',Buffer.from(oldToken,'hex')).update('carcassonne-rematch-v1:'+id).digest('hex');
  const h=hash(token);
  if(next.seats[index]===null) {
    const seats=[...next.seats];seats[index]=h;
    const ready=seats.every(s=>s!==null)&&(next.requireReady!==true||next.readySeats?.every(Boolean)), now=Date.now();
    const updated={...next,seats,lobbyRevision:(next.lobbyRevision||0)+1,...(ready?{createdAt:now,updated:now}:{})};
    persistRoom(updated);next=updated;
  } else if(next.seats[index]!==h)fail(409,'SEAT_ALREADY_CLAIMED');
  if(user&&next.session.state.phase==='playing')next=bindAccount(next,actor,user);
  return {room:id,token,snapshot:snapshot(next,actor)};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
// Approve only the exact inline scripts shipped in these static HTML files.
const csp=new Map();
for(const name of ['lobby.html','online.html','game.html','index.html']){
  const content=fs.readFileSync(path.join(root,name),'utf8');
  const hashes=Array.from(content.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi),m=>"'sha256-"+createHash('sha256').update(m[1].replace(/\r\n?/g,'\n')).digest('base64')+"'");
  csp.set(name,"default-src 'self'; script-src 'self' "+hashes.join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
}
const server=http.createServer({maxHeaderSize:8192,requestTimeout:12000,headersTimeout:8000,connectionsCheckingInterval:1000},async(req,res)=>{
  let counted=false,acceptedMove=false;const requestStarted=performance.now();
  requestCount++;res.on('close',()=>{if(!res.writableFinished)abortedRequests++;});res.on('finish',()=>{
    if(res.statusCode>=500)errors++;
    if(res.statusCode>=400&&res.statusCode<500)clientErrors++;
    if(res.statusCode===429)rateLimited++;
    if(acceptedMove&&res.statusCode===200){const ended=performance.now();moveLatency.add(ended-requestStarted,ended);}
    const minute=Math.floor(Date.now()/60_000)*60_000,row=metricMinutes.get(minute)||{requests:0,errors:0};
    row.requests++;if(res.statusCode>=500)row.errors++;
    metricMinutes.set(minute,row);
    for(const key of metricMinutes.keys())if(key<minute-59*60_000)metricMinutes.delete(key);
  });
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
      // A routine same-origin visit or game request keeps the account alive. Never
      // refresh from a third-party navigation or a logout / login response.
      if(accounts.enabled&&(!p.startsWith('/api/auth/')||p==='/api/auth/me'||p==='/api/auth/profile')){
        const site=req.headers['sec-fetch-site'];
        if((!site||site==='same-origin')&&(req.headers.origin===accounts.origin||site==='same-origin')){
          const refreshed=accounts.renew(req);if(refreshed)res.setHeader('Set-Cookie',refreshed);
        }
      }
    }
    if(p==='/api/auth/me'&&req.method==='GET'){
      const u=accounts.user(req);
      return json(res,200,{enabled:accounts.enabled,emailEnabled:accounts.emailEnabled,telegramEnabled:accounts.telegramEnabled,account:u?accounts.profile(u):null});
    }
    if(p==='/api/auth/start'&&req.method==='POST'){
      requireAuthOrigin(req);const input=exactBody(await body(req),['email','linkAccount']);
      if(input.linkAccount!==undefined&&typeof input.linkAccount!=='boolean')fail(400,'INVALID_COMMAND');
      if(input.linkAccount)requireAccount(req);
      await accounts.begin(input.email,limit,ip,input.linkAccount?req:null);
      return json(res,202,{ok:true});
    }
    if(p==='/api/auth/verify'&&req.method==='POST'){
      requireAuthOrigin(req);limit.charge('verify-ip:'+ip,15);
      const input=exactBody(await body(req),['token']);
      const result=accounts.verify(input.token,req);
      return json(res,200,{account:result.account},{'Set-Cookie':result.cookie});
    }
    if(p==='/api/auth/telegram/start'&&req.method==='POST'){
      requireAuthOrigin(req);const input=exactBody(await body(req),['linkAccount']);
      if(input.linkAccount!==undefined&&typeof input.linkAccount!=='boolean')fail(400,'INVALID_COMMAND');
      const result=accounts.startTelegram(req,limit,ip,input.linkAccount?requireAccount(req):null);
      return json(res,200,{authorizationUrl:result.authorizationUrl},{'Set-Cookie':result.cookie});
    }
    if(p==='/auth/telegram/callback'&&req.method==='GET'){
      if(!accounts.telegramEnabled)fail(503,'TELEGRAM_DISABLED');
      try{
        const result=await accounts.finishTelegram(req,url.searchParams,limit,ip);
        res.writeHead(303,{'Location':'/#profile','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':[result.cookie,accounts.clearTelegramCookie()]});
      }catch{res.writeHead(303,{'Location':'/#authError=telegram','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':accounts.clearTelegramCookie()});}
      return res.end();
    }
    if(p==='/api/auth/logout'&&req.method==='POST'){
      requireAuthOrigin(req);exactBody(await body(req),[]);
      return json(res,200,{ok:true},{'Set-Cookie':accounts.logout(req)});
    }
    if(p==='/api/auth/logout-all'&&req.method==='POST'){
      requireAuthOrigin(req);const u=requireAccount(req);exactBody(await body(req),[]);
      return json(res,200,{ok:true},{'Set-Cookie':accounts.logoutAll(u)});
    }
    if(p==='/api/auth/profile'&&req.method==='POST'){
      requireAuthOrigin(req);const u=requireAccount(req);limit.charge('profile:'+u.id,10);
      return json(res,200,{account:accounts.rename(u,exactBody(await body(req),['name']).name)});
    }
    if(p==='/api/account/matches'&&req.method==='GET'){
      const user=requireAccount(req);
      limit.charge('matches:'+user.id,30);
      const page=accounts.matches(user.id,url.searchParams);
      for(const row of page.matches){
        row.replayAvailable=false;
        const room=getRoom(row.room);
        if(!room||room.session.state.phase!=='finished'||Date.now()-room.updated>=ttl||
           !Array.isArray(room.accountIds)||!room.accountIds.includes(user.id))continue;
        try{
          const actor=auth(req,room);
          // Recheck the full content even for same-size replacements with unchanged timestamps.
          const digest=hash(JSON.stringify(room));
          if(verifiedReplays.get(room.id)!==digest){
            const view=snapshot(room,actor);
            buildReplayFrames(view,view.historyDelta);
            verifiedReplays.set(room.id,digest);
            if(verifiedReplays.size>100)verifiedReplays.delete(verifiedReplays.keys().next().value);
          }
          row.replayAvailable=true;
        }catch{
          // Missing access or an incomplete journal never hides a stored result.
        }
      }
      return json(res,200,page);
    }
    if(p==='/api/account/rooms'&&req.method==='GET'){
      const user=requireAccount(req);const results=[];
      for(const meta of [...Array.from(rooms.values(),summary),...archives.values()])if(meta.accountIds.includes(user.id)&&Date.now()-meta.updated<ttl){
        if(meta.phase==='finished'){const r=getRoom(meta.id);if(r)recordFinished(r);}
        const {accountIds,...result}=meta;results.push(result);
      }
      return json(res,200,{rooms:results.sort((a,b)=>b.updated-a.updated).slice(0,100)});
    }
    if(p==='/api/account/rejoin'&&req.method==='POST'){
      requireAuthOrigin(req);const user=requireAccount(req);limit.charge('rejoin:'+user.id,8);
      const input=exactBody(await body(req),['room','mode']);if(typeof input.room!=='string'||!/^[a-f0-9]{32}$/.test(input.room)||(input.mode!==undefined&&!['account','rotate'].includes(input.mode)))fail(400,'INVALID_ROOM');
      const r=getRoom(input.room);if(!r||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
      const index=r.accountIds?.indexOf(user.id)??-1;if(index<0)fail(403,'NOT_YOUR_ROOM');
      if(input.mode==='account')return json(res,200,{room:r.id,accountSeat:true,actor:'p'+(index+1)});
      const token=code(32),seats=[...r.seats];seats[index]=hash(token);
      const next={...r,seats};persistRoom(next);
      return json(res,200,{room:r.id,token});
    }
    if(p==='/api/public/leave'&&req.method==='POST'){
      requireAuthOrigin(req);
      const input=exactBody(await body(req),['room','lobbyRevision']);
      const user=requireAccount(req);
      limit.charge('public-leave:'+user.id,12);
      if(typeof input.room!=='string'||!/^[a-f0-9]{32}$/.test(input.room))fail(400,'INVALID_ROOM');
      if(!Number.isSafeInteger(input.lobbyRevision)||input.lobbyRevision<0)fail(400,'INVALID_REVISION');
      // Read after body completion. No await between checking membership and publishing.
      const r=getRoom(input.room);
      if(!r||r.publicLobby!==true||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
      const index=r.accountIds.indexOf(user.id);
      if(index<0)return json(res,200,{ok:true,left:false});
      if(r.createdAt!==null||r.session.revision!==0||r.session.state.phase!=='playing')fail(409,'MATCH_STARTED');
      if(Date.now()-r.updated>=30*60_000)fail(410,'LOBBY_EXPIRED');
      // A delayed retry from another device must not release a newly joined seat.
      if(input.lobbyRevision!==(r.lobbyRevision||0))fail(409,'STALE_LOBBY');
      const clear=values=>values.map((value,i)=>i===index?null:value);
      const players=r.session.state.players.map((player,i)=>i===index?
        {...player,name:'Свободное место '+(i+1)}:player);
      const next={...r,seats:clear(r.seats),accountIds:clear(r.accountIds),accountClaimRev:clear(r.accountClaimRev),
        lobbyRevision:input.lobbyRevision+1,session:{...r.session,state:{...r.session.state,players}}};
      if(r.requireReady)next.readySeats=r.readySeats.map((ready,i)=>i===index?false:ready);
      persistRoom(next);
      chat.reset(r.id); // A replacement must not inherit the previous seat's conversation.
      return json(res,200,{ok:true,left:true});
    }
    if(p==='/api/public/rooms'&&req.method==='GET'){
      requireAccount(req);const now=Date.now();
      const open=[...rooms.values()].filter(r=>r.publicLobby===true&&r.seats.includes(null)&&r.session.revision===0&&r.updated+publicLobbyTtl>now).slice(0,100);
      const ratings=accounts.ratingsFor(open.flatMap(r=>r.accountIds||[]));
      const result=open.map(r=>({id:r.id,title:r.lobbyTitle,players:r.seats.filter(Boolean).length,capacity:r.seats.length,
        participants:seatInfo(r,ratings).filter(p=>p.status!=='open'),
        ranked:r.ranked===true,timerSeconds:r.timerSeconds||0,showTileCounts:r.showTileCounts===true,requireReady:r.requireReady===true,chatEnabled:r.chatEnabled===true,timePenaltyEnabled:r.timePenaltyEnabled===true,afkForfeitEnabled:r.afkForfeitEnabled===true,afkGraceSeconds:r.afkGraceSeconds||120}));
      return json(res,200,{rooms:result});
    }
    if(p==='/api/public/create'&&req.method==='POST'){
      requireAuthOrigin(req);const user=requireAccount(req);
      if(!createEnabled)fail(503,'CREATION_PAUSED');limit.charge('public-create:'+user.id,3);limit.charge('create-global',20);
      const input=exactBody(await body(req),['capacity','title','timerSeconds','showTileCounts','requireReady','chatEnabled','timePenaltyEnabled','afkForfeitEnabled','afkGraceSeconds','ranked']);
      if(![2,3,4,5].includes(input.capacity)||typeof input.title!=='string'||!input.title.trim()||input.title.length>45||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(input.title))fail(400,'INVALID_ROOM_OPTION');
      requireRoomCapacity();
      const players=checkedPlayers({players:Array.from({length:input.capacity},(_,i)=>({name:i===0?user.name:'Свободное место '+(i+1)}))},palette);
      const token=code(32),id=code(16),seats=players.map((_,i)=>i===0?hash(token):null),now=Date.now();
      if(input.ranked!==undefined&&typeof input.ranked!=="boolean")fail(400,"INVALID_ROOM_OPTION");
      const ranked=input.ranked===true;
      const r={id,seats,publicLobby:true,ranked,lobbyTitle:input.title.trim(),session:createSession({players,seed:code(32)}),
        timerSeconds:checkedTimer(input),showTileCounts:checkedTileCounts(input),...gameOptions({...input,requireReady:ranked?true:input.requireReady},checkedTimer(input),players.length),createdAt:null,updated:now,
        accountIds:players.map((_,i)=>i===0?user.id:null),accountClaimRev:players.map((_,i)=>i===0?0:null)};
      // Only public lobbies are discoverable; the private bearer never appears in the list.
      persistRoom(r);return json(res,201,{room:id,token,snapshot:snapshot(r,'p1')});
    }
    if(p==='/api/public/join'&&req.method==='POST'){
      requireAuthOrigin(req);const user=requireAccount(req);limit.charge('public-join:'+user.id,12);
      const input=exactBody(await body(req),['room']);if(typeof input.room!=='string'||!/^[a-f0-9]{32}$/.test(input.room))fail(400,'INVALID_ROOM');
      const r=getRoom(input.room);if(!r||r.publicLobby!==true||r.updated+publicLobbyTtl<=Date.now()||r.session.revision!==0)fail(404,'ROOM_NOT_FOUND');
      const existing=r.accountIds.indexOf(user.id);if(existing>=0)fail(409,'ALREADY_JOINED');
      const index=r.seats.findIndex(s=>s===null);if(index<0)fail(409,'ROOM_FULL');
      const token=code(32),seats=[...r.seats],accountIds=[...r.accountIds],accountClaimRev=[...r.accountClaimRev];
      seats[index]=hash(token);accountIds[index]=user.id;accountClaimRev[index]=0;
      const players=r.session.state.players.map(p=>({id:p.id,name:p.name,color:p.color}));
      players[index].name=user.name;
      const ready=seats.every(s=>s!==null)&&r.requireReady!==true,now=Date.now();
      // No moves have been accepted. Keep the existing shuffled deck and change only names until everyone is ready.
      const state={...r.session.state,players:r.session.state.players.map((p,i)=>({...p,name:players[i].name}))};
      const next={...r,seats,accountIds,accountClaimRev,lobbyRevision:(r.lobbyRevision||0)+1,session:{...r.session,state},...(ready?{createdAt:now,updated:now}:{})};
      persistRoom(next);
      return json(res,200,{room:next.id,token,snapshot:snapshot(next,'p'+(index+1))});
    }
    if(p==='/api/admin/metrics'&&req.method==='POST'){
      requireAuthOrigin(req);const user=requireAccount(req);limit.charge('admin-ip:'+ip,10);limit.charge('admin-account:'+user.id,8);
      accounts.requireAdmin(user,req.headers['x-admin-key']);exactBody(await body(req),[]);
      return json(res,200,{now:Date.now(),rooms:rooms.size+archives.size,residentRooms:rooms.size,archivedRooms:archives.size,longPolls:waiters.total,playing:[...rooms.values()].filter(r=>r.session.state.phase==='playing').length,
        finished:archives.size+[...rooms.values()].filter(r=>r.session.state.phase==='finished').length,
        moves:[...rooms.values()].reduce((n,r)=>n+r.session.revision,0)+[...archives.values()].reduce((n,r)=>n+r.revision,0),accounts:accounts.count(),requestCount,errors,
        rssMiB:Math.round(process.memoryUsage.rss()/1048576),uptimeSec:Math.round(process.uptime()),
        recentRooms:[...rooms.values()].filter(r=>r.session.state.phase==='playing'&&Date.now()-r.updated<15*60_000).length,
        activeHandlers:Math.max(0,inFlight-1),clientErrors,rateLimited,abortedRequests,
        eventLoopBusyPct:Math.round(performance.eventLoopUtilization().utilization*1000)/10,
        moveLatencyMs:moveLatency.snapshot(performance.now()),
        savedRooms:sizes.size,...roomCapacity(),roomStorageMiB:Math.round(totalBytes/1048576*10)/10,
        series:Array.from({length:60},(_,i)=>{const minute=Math.floor(Date.now()/60_000)*60_000-(59-i)*60_000;return {minute,...(metricMinutes.get(minute)||{requests:0,errors:0})};})});
    }
    if(p==='/api/rooms' && req.method==='POST') {
      if(!createEnabled)fail(503,'CREATION_PAUSED');
      limit.charge('create-ip:'+ip,4);
      limit.charge('create-global',20);
      const input=await body(req);
      requireRoomCapacity();
      if(input.ranked!==undefined&&typeof input.ranked!=="boolean")fail(400,"INVALID_ROOM_OPTION");
      const ranked=input.ranked===true;const user=ranked?(requireAuthOrigin(req),requireAccount(req)):accounts.user(req);
      const players=checkedPlayers(input,palette);
      if(ranked)players[0].name=user.name;
      const timerSeconds=checkedTimer(input);
      const showTileCounts=checkedTileCounts(input),lobbyTitle=checkedRoomTitle(input);
      const tokens=players.map(()=>code(32));
      const now=Date.now(),options=gameOptions({...input,requireReady:ranked?true:input.requireReady},timerSeconds,players.length);
      const r={ranked,id:code(16),seats:tokens.map(hash),session:createSession({players,seed:code(32)}),timerSeconds,showTileCounts,lobbyTitle,...options,createdAt:options.requireReady?null:now,updated:now};
      if(user){r.accountIds=players.map((_,i)=>i===0?user.id:null);r.accountClaimRev=players.map((_,i)=>i===0?0:null);}
      persistRoom(r);
      return json(res,201,{room:r.id,tokens,snapshot:snapshot(r,'p1')});
    }
    const match=p.match(/^\/api\/rooms\/([a-f0-9]{32})(\/move|\/rematch|\/claim|\/ready|\/chat)?$/);
    if(match) {
      limit.charge('room-read:'+ip,420);
      let r=getRoom(match[1]);
      if(!r || Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
      const actor=auth(req,r);
      limit.charge('seat:'+r.id+':'+actor,120);
      if(req.method==='GET'&&!match[2]){
        const since=url.searchParams.get('since');
        if(since!==null && (!/^\d{1,2}$/.test(since)||Number(since)>71))fail(400,'INVALID_REVISION');
        const wantsWait=url.searchParams.get('wait')==='1',wantsDelta=url.searchParams.get('delta')==='1';
        const from=since===null?0:Number(since);
        const chatCursor=url.searchParams.get('chat');
        if(chatCursor!==null&&chatCursor!=='0'&&!/^[a-f0-9]{16}\.\d{1,12}$/.test(chatCursor))fail(400,'INVALID_CHAT_CURSOR');
        const chatUnchanged=room=>!room.chatEnabled||chatCursor===null||chat.cursor(room.id)===chatCursor;
        const unchanged=since!==null&&from===r.session.revision&&r.session.state.phase!=='finished'&&!waitingPlayers(r).length&&chatUnchanged(r);
        const noChange=()=>{res.writeHead(204,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end();};
        if(unchanged){
          if(longPollEnabled&&wantsWait&&r.session.state.phase==='playing'&&waiters.add(r.id,actor,ip,res,()=>{
            try{
              const latest=getRoom(r.id);
              if(!latest||Date.now()-latest.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
              const checkedActor=auth(req,latest);
              if(latest.session.revision===from&&latest.session.state.phase!=='finished'&&!waitingPlayers(latest).length&&chatUnchanged(latest))return noChange();
              return json(res,200,snapshot(latest,checkedActor,from,wantsDelta,chatCursor));
            }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'SERVER_ERROR'});else res.end();}
          },{perSeat:r.accountIds?.[Number(actor.slice(1))-1]?2:1}))return;
          return noChange();
        }
        return json(res,200,snapshot(r,actor,from,since!==null&&wantsDelta,chatCursor));
      }
      if(req.method==='POST'&&match[2]==='/ready'){
        limit.charge('ready:'+r.id+':'+actor,10);
        const input=exactBody(await body(req),['ready']);if(typeof input.ready!=='boolean')fail(400,'INVALID_COMMAND');
        r=getRoom(match[1]);if(!r||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        const checked=auth(req,r);if(r.publicLobby&&waitingPlayers(r).length&&Date.now()-r.updated>=publicLobbyTtl)fail(410,'LOBBY_EXPIRED');
        if(r.ranked===true){requireAuthOrigin(req);const u=requireAccount(req);if(r.accountIds?.[Number(checked.slice(1))-1]!==u.id)fail(409,"RANKED_ACCOUNT_REQUIRED");}
        const next=setReady(r,Number(checked.slice(1))-1,input.ready,Date.now());
        if(next!==r)persistRoom(next);
        return json(res,200,snapshot(next,checked));
      }
      if(req.method==='POST'&&match[2]==='/chat'){
        limit.charge('chat-ip:'+ip,30);limit.charge('chat-seat:'+r.id+':'+actor,6,10000);
        const input=exactBody(await body(req),['text','cursor']);
        if(input.cursor!==undefined&&input.cursor!=='0'&&(typeof input.cursor!=='string'||!/^[a-f0-9]{16}\.\d{1,12}$/.test(input.cursor)))fail(400,'INVALID_CHAT_CURSOR');
        r=getRoom(match[1]);if(!r||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        const checked=auth(req,r);
        if(!r.chatEnabled||r.session.state.phase==='finished')fail(409,'CHAT_DISABLED');
        chat.send(r.id,r.session.state.players.find(p=>p.id===checked),input.text);
        waiters.notify(r.id,{defer:true});
        return json(res,200,{chat:chat.snapshot(r.id,input.cursor||'0')});
      }
      if(req.method==='POST'&&match[2]==='/claim'){
        requireAuthOrigin(req);const user=requireAccount(req);exactBody(await body(req),[]);
        r=getRoom(match[1]);if(!r||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        const bound=bindAccount(r,auth(req,r),user);return json(res,200,{ok:true,room:bound.id});
      }
      if(req.method==='GET'&&match[2]==='/rematch'){
        if(r.session.state.phase!=='finished')fail(409,'MATCH_NOT_FINISHED');
        return json(res,200,{offer:rematchOffer(r),serverTime:Date.now()});
      }
      if(req.method==='POST'&&match[2]==='/rematch'){
        const input=await body(req);
        if(!input||typeof input!=='object'||Array.isArray(input))fail(400,'INVALID_COMMAND');
        r=getRoom(match[1]);
        if(!r||Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        const checkedActor=auth(req,r);
        if(input.action==='claim'){
          const offer=rematchOffer(r);
          if(Object.keys(input).sort().join(',')!=='action,id'||!offer||offer.id!==input.id||offer.status!=='accepted'||!offer.accepted.includes(checkedActor))fail(409,'REMATCH_CONSENT_REQUIRED');
          return json(res,200,claimRematch(r,checkedActor,req.headers.authorization?.slice(7)||null,ip,accounts.user(req),true));
        }
        if(Object.keys(input).length)return json(res,200,{offer:offerDecision(r,checkedActor,input,ip),serverTime:Date.now()});
        // Existing cached clients and already-started legacy rematch lobbies retain
        // their old seat-claim protocol, never bypass a new pending invitation.
        return json(res,200,claimRematch(r,checkedActor,req.headers.authorization?.slice(7)||null,ip,accounts.user(req)));
      }
      if(req.method==='POST'&&match[2]==='/move') {
        limit.charge('move-ip:'+ip,120);
        limit.charge('move-seat:'+r.id+':'+actor,60);
        const input=checkedMove(await body(req));
        r=getRoom(match[1]);
        if (!r) fail(404,'ROOM_NOT_FOUND');
        if(Date.now()-r.updated>=ttl)fail(404,'ROOM_NOT_FOUND');
        if(waitingPlayers(r).length)fail(409,'WAITING_FOR_PLAYERS');
        const acceptedAt=Date.now();
        const checkedActor=auth(req,r);
        if(r.ranked===true){requireAuthOrigin(req);const u=requireAccount(req);if(r.accountIds?.[Number(checkedActor.slice(1))-1]!==u.id||!r.accountIds.every(Boolean))fail(409,"RANKED_ACCOUNT_REQUIRED");}
        if(settleAfk(r,acceptedAt)!==r)fail(409,'AFK_FORFEIT');
        const next=submitCommand(r.session,checkedActor,input);
        if(next!==r.session) {
          const penalty=latePenalty(r,acceptedAt);
          const updated={...r,session:next,updated:acceptedAt,...(r.timePenaltyEnabled?{turnPenalties:[...(r.turnPenalties||[]),penalty]}:{})};
          persistRoom(updated);recordFinished(updated);
          acceptedMove=true;return json(res,200,snapshot(updated,actor,input.revision));
        }
        return json(res,200,snapshot(r,actor,input.revision));
      }
      fail(405,'METHOD_NOT_ALLOWED');
    }
    if(req.method!=='GET'&&req.method!=='HEAD')fail(405,'METHOD_NOT_ALLOWED');
    const resource=p==='/'?'/lobby.html':p;
    if(!/^\/(?:lobby\.html|online\.html|game\.html|index\.html|src\/ui\/lobby\.css|(?:src\/(?:ui|engine)|data)\/[a-zA-Z0-9_-]+\.js)$/.test(resource))fail(404,'NOT_FOUND');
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

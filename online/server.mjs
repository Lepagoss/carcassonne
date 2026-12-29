import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { createSession, submitCommand, getPublicState } from '../src/engine/index.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = process.env.ROOM_DIR || path.join(root, '.rooms');
const port = Number(process.env.PORT || 8080);
fs.mkdirSync(dir, {recursive:true, mode:0o700});
const code = n => randomBytes(n).toString('hex');
const hash = s => createHash('sha256').update(s).digest('hex');
const palette = ['#2563eb','#dc2626','#16a34a','#d97706','#9333ea'];
const rooms = new Map(), limits = new Map();
const ttl = 14 * 86400_000;
const maxRooms = 150;
const store = r => {
  const dst = path.join(dir, r.id+'.json');
  const temp = dst+'.tmp';
  fs.writeFileSync(temp, JSON.stringify(r), {mode:0o600});
  fs.renameSync(temp,dst);
};
for (const name of fs.readdirSync(dir)) {
  if (!/^[a-f0-9]{32}\.json$/.test(name)) continue;
  try {
    const r=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
    if(r.id+'.json'===name && Date.now()-r.updated<ttl) rooms.set(r.id,r);
  } catch(e) { console.error('Cannot load room', name, e.message); }
}
function fail(status, code) { const e=new Error(code); e.status=status; throw e; }
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
}
async function body(req) {
  if(!req.headers['content-type']?.startsWith('application/json')) fail(415,'JSON_REQUIRED');
  let chunks=[],size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>8192) fail(413,'TOO_LARGE');
    chunks.push(chunk);
  }
  try {return JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {fail(400,'INVALID_JSON');}
}
function charge(req, cost, cap) {
  // Reverse proxy replaces X-Forwarded-For. The Node service is not publicly exposed.
  const key = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  const now=Date.now(), prior=limits.get(key);
  const rec=prior && now-prior.since<60_000 ? prior : {since:now,n:0};
  rec.n+=cost;
  if (limits.size>10000 && !limits.has(key)) fail(429,'RATE_LIMIT');
  limits.set(key,rec);
  if(rec.n>cap) fail(429,'RATE_LIMIT');
}
function clean() {
  const now=Date.now();
  for(const [k,v] of limits) if(now-v.since>60_000) limits.delete(k);
  for(const [k,v] of rooms) if(now-v.updated>ttl) rooms.delete(k);
}
setInterval(clean,60000).unref();
function auth(req,r) {
  const tok=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!tok) fail(401,'UNAUTHORIZED');
  const h=Buffer.from(hash(tok),'hex');
  const i=r.seats.findIndex(s=>timingSafeEqual(Buffer.from(s,'hex'),h));
  if(i<0) fail(401,'UNAUTHORIZED');
  return 'p'+(i+1);
}
function snapshot(r, actor) {
  return {...getPublicState(r.session),actor,updated:r.updated};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  try {
    let url=new URL(req.url,'http://local');
    const p=url.pathname;
    if(p==='/health' && req.method==='GET') return json(res,200,{ok:true});
    if(p==='/api/rooms' && req.method==='POST') {
      charge(req,60,240);
      const input=await body(req);
      if(!input || !Array.isArray(input.players)||input.players.length<2||input.players.length>5)fail(400,'INVALID_PLAYERS');
      if(rooms.size>=maxRooms)fail(503,'ROOM_CAPACITY');
      const players=input.players.map((v,i)=>{
        if(typeof v?.name!=='string'||!v.name.trim()||v.name.length>45)fail(400,'INVALID_NAME');
        const color=typeof v.color==='string'&&/^#[a-fA-F0-9]{6}$/.test(v.color)?v.color:palette[i];
        return {id:'p'+(i+1),name:v.name.trim(),color};
      });
      const tokens=players.map(()=>code(32));
      const r={id:code(16),seats:tokens.map(hash),session:createSession({players,seed:code(32)}),updated:Date.now()};
      store(r); rooms.set(r.id,r);
      return json(res,201,{room:r.id,tokens,snapshot:snapshot(r,'p1')});
    }
    const match=p.match(/^\/api\/rooms\/([a-f0-9]{32})(\/move)?$/);
    if(match) {
      charge(req,1,240);
      let r=rooms.get(match[1]);
      if(!r)fail(404,'ROOM_NOT_FOUND');
      const actor=auth(req,r);
      if(req.method==='GET'&&!match[2])return json(res,200,snapshot(r,actor));
      if(req.method==='POST'&&match[2]) {
        const input=await body(req);
        r=rooms.get(match[1]);
        if (!r) fail(404,'ROOM_NOT_FOUND');
        if (!input || input.type!=='move')fail(400,'INVALID_COMMAND');
        const next=submitCommand(r.session,actor,input);
        if(next!==r.session) {
          const updated={...r,session:next,updated:Date.now()};
          store(updated);rooms.set(r.id,updated);
          return json(res,200,snapshot(updated,actor));
        }
        return json(res,200,snapshot(r,actor));
      }
      fail(405,'METHOD_NOT_ALLOWED');
    }
    if(req.method!=='GET'&&req.method!=='HEAD')fail(405,'METHOD_NOT_ALLOWED');
    const resource=p==='/'?'/online.html':p;
    if(!/^\/(?:online\.html|game\.html|index\.html|(?:src\/(?:ui|engine)|data)\/[a-zA-Z0-9_-]+\.js)$/.test(resource))fail(404,'NOT_FOUND');
    const file=path.join(root,resource);
    if(!fs.existsSync(file))fail(404,'NOT_FOUND');
    res.writeHead(200,{'Content-Type':mime[path.extname(file)],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
    if(req.method==='HEAD')return res.end();
    fs.createReadStream(file).pipe(res);
  } catch(e) {
    const isEngine=e.name==='EngineError'||e.name==='CommandError';
    if(!isEngine&&!e.status)console.error(e);
    if(!res.headersSent)json(res,e.status|| (isEngine?409:500),{error:isEngine?e.code:e.status?e.message:'SERVER_ERROR'});
    else res.end();
  }
});
server.requestTimeout=15000;
server.headersTimeout=10000;
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Carcassonne online listening',port));

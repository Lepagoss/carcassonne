// Passwordless verified email accounts for a single-instance private beta.
// Production stays disabled until an explicitly configured verified mail sender is available.
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fail} from './security.mjs';
import {INITIAL_RATING,levelFromXp} from './rating.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const random=n=>randomBytes(n).toString('hex');
const DAY=86400_000;
const fmtEmail=input=>{
  if(typeof input!=='string')fail(400,'INVALID_EMAIL');
  const email=input.trim().toLowerCase();
  if(email.length>254||!/^[^\s@\x00-\x1f]{1,64}@[^\s@\x00-\x1f]{1,190}\.[^\s@\x00-\x1f]{2,}$/.test(email))fail(400,'INVALID_EMAIL');
  return email;
};
function safeName(value){
  if(typeof value!=='string'||!value.trim()||value.length>45||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value))fail(400,'INVALID_NAME');
  return value.trim();
}
export function createAccounts(dir,env=process.env){
  const mode=env.AUTH_MODE||'disabled';
  const dev=mode==='test'&&env.NODE_ENV==='test'&&(env.HOST||'127.0.0.1')==='127.0.0.1'&&!!env.AUTH_TEST_OUTBOX;
  const prod=mode==='resend'&&!!env.AUTH_RESEND_KEY&&!!env.AUTH_FROM_EMAIL&&!!env.AUTH_PUBLIC_ORIGIN;
  if(!dev&&!prod) {
    if(mode!=='disabled')console.warn('Account activation incomplete; authentication remains disabled');
    return {enabled:false,user:()=>null,recordFinished:()=>{},count:()=>0};
  }
  let origin;
  try{const u=new URL(env.AUTH_PUBLIC_ORIGIN);if(u.origin!==env.AUTH_PUBLIC_ORIGIN||(!dev&&u.protocol!=='https:')||(dev&&u.hostname!=='127.0.0.1'))throw Error();origin=u.origin;}catch{throw Error('Invalid configured auth origin');}
  const adminEmails=new Set(String(env.AUTH_ADMIN_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
  const adminKey=String(env.AUTH_ADMIN_KEY||'');
  const keyName=dev?'carc_test_session':'__Host-carc_session';
  const db=new DatabaseSync(path.join(dir,'accounts.sqlite'));
  if(!dev)fs.chmodSync(path.join(dir,'accounts.sqlite'),0o600);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,created INTEGER NOT NULL,rating INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS login_tokens(token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS login_email ON login_tokens(email);
    CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS match_results(room TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),score INTEGER NOT NULL,won INTEGER NOT NULL,finished INTEGER NOT NULL,xp INTEGER NOT NULL,PRIMARY KEY(room,user_id));`);
  const exec=(sql,...args)=>db.prepare(sql).run(...args);
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const clean=now=>{exec('DELETE FROM login_tokens WHERE expires<=?',now);exec('DELETE FROM sessions WHERE expires<=?',now);};
  function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}}
  const isAdmin=u=>!!u&&adminEmails.has(u.email)&&adminKey.length>=32;
  function profile(u){
    const t=get('SELECT COUNT(*) AS matches,COALESCE(SUM(won),0) AS wins,COALESCE(SUM(xp),0) AS xp FROM match_results WHERE user_id=?',u.id);
    return {id:u.id,name:u.name,rating:u.rating,level:levelFromXp(t.xp).level,xp:t.xp,matches:t.matches,wins:t.wins,isAdmin:isAdmin(u)};
  }
  function tokenFromReq(req){
    const cookie=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(keyName+'='));
    const token=cookie?.slice(keyName.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?token:null;
  }
  function user(req){
    const token=tokenFromReq(req);if(!token)return null;
    return get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?',hash(token),Date.now())||null;
  }
  function cookie(token,maxAge){
    return keyName+'='+token+'; Path=/; HttpOnly; SameSite=Lax'+(dev?'':'; Secure')+'; Max-Age='+maxAge;
  }
  async function send(email,token){
    const link=origin+'/#verify='+token;
    if(dev){
      fs.writeFileSync(env.AUTH_TEST_OUTBOX,JSON.stringify({email,link}),{mode:0o600});
      return;
    }
    const result=await fetch('https://api.resend.com/emails',{method:'POST',
      headers:{'Authorization':'Bearer '+env.AUTH_RESEND_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({from:env.AUTH_FROM_EMAIL,to:[email],subject:'Вход в Каркассон',text:'Откройте одноразовую ссылку в течение 15 минут: '+link+'\nЕсли вы не запрашивали вход, проигнорируйте это письмо.'}),
      signal:AbortSignal.timeout(10000)});
    if(!result.ok)throw Error('Mail service unavailable');
  }
  async function begin(raw,limiter,ip){
    const email=fmtEmail(raw);
    limiter.charge('auth-email:'+hash(email),3,60*60_000);
    limiter.charge('auth-ip:'+ip,6,60*60_000);
    limiter.charge('auth-mail-global',50,60*60_000);
    const token=random(32), digest=hash(token), now=Date.now();
    transaction(()=>{clean(now);exec('DELETE FROM login_tokens WHERE email=?',email);exec('INSERT INTO login_tokens VALUES(?,?,?)',digest,email,now+15*60_000);});
    try{await send(email,token);}catch(e){exec('DELETE FROM login_tokens WHERE token_hash=?',digest);fail(503,'MAIL_UNAVAILABLE');}
  }
  function verify(token){
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail(400,'INVALID_LINK');
    const digest=hash(token),now=Date.now();
    return transaction(()=>{
      clean(now);
      const login=get('SELECT * FROM login_tokens WHERE token_hash=? AND expires>?',digest,now);
      if(!login)fail(400,'INVALID_LINK');
      exec('DELETE FROM login_tokens WHERE token_hash=?',digest);
      let u=get('SELECT * FROM users WHERE email=?',login.email);
      if(!u){
        const id=random(16), name='Игрок '+id.slice(0,5).toUpperCase();
        exec('INSERT INTO users VALUES(?,?,?,?,?)',id,login.email,name,now,INITIAL_RATING);
        u=get('SELECT * FROM users WHERE id=?',id);
      }
      const raw=random(32);exec('INSERT INTO sessions VALUES(?,?,?)',hash(raw),u.id,now+30*DAY);
      return {account:profile(u),cookie:cookie(raw,30*86400)};
    });
  }
  function logout(req){
    const token=tokenFromReq(req);if(token)exec('DELETE FROM sessions WHERE token_hash=?',hash(token));
    return cookie('',0);
  }
  function rename(u,name){exec('UPDATE users SET name=? WHERE id=?',safeName(name),u.id);return profile(get('SELECT * FROM users WHERE id=?',u.id));}
  function requireAdmin(u,raw){
    if(!isAdmin(u)||typeof raw!=='string'||raw.length>512||!timingSafeEqual(Buffer.from(hash(raw),'hex'),Buffer.from(hash(adminKey),'hex')))fail(403,'ADMIN_REQUIRED');
  }
  function recordFinished(room){
    if(room.session.state.phase!=='finished'||!Array.isArray(room.accountIds))return;
    const ids=room.accountIds;
    const eligible=ids.length===room.session.state.players.length&&ids.every(Boolean)&&new Set(ids).size===ids.length&&Array.isArray(room.accountClaimRev)&&room.accountClaimRev.every(v=>v===0);
    transaction(()=>{
      for(let i=0;i<ids.length;i++){
        const userId=ids[i],p=room.session.state.players[i];
        if(!userId||!p||!get('SELECT id FROM users WHERE id=?',userId))continue;
        if(get('SELECT room FROM match_results WHERE room=? AND user_id=?',room.id,userId))continue;
        const day=Math.floor(room.updated/DAY)*DAY, earned=get('SELECT COALESCE(SUM(xp),0) AS total FROM match_results WHERE user_id=? AND finished>=? AND finished<?',userId,day,day+DAY).total;
        const xp=eligible?Math.max(0,Math.min(10,50-earned)):0;
        exec('INSERT INTO match_results VALUES(?,?,?,?,?,?)',room.id,userId,p.score,room.session.state.winnerIds.includes(p.id)?1:0,room.updated,xp);
      }
    });
  }
  return {enabled:true,origin,user,profile,begin,verify,logout,rename,requireAdmin,recordFinished,count:()=>get('SELECT COUNT(*) AS n FROM users').n};
}

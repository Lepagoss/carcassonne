// Passwordless Telegram and email identities for a single-instance private beta.
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fail} from './security.mjs';
import {createTelegramOIDC} from './telegram-oidc.mjs';
import {adjustedResults} from './gameplay.mjs';
import {INITIAL_RATING,levelFromXp,ratingChanges,forfeitRatingChanges} from './rating.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const random=n=>randomBytes(n).toString('hex');
const DAY=86400_000, SESSION_MS=30*DAY, SESSION_ABSOLUTE_MS=180*DAY, SESSION_REFRESH_MS=DAY, FRESH_MS=15*60_000;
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
  const emailEnabled=!!(dev||(['resend','both'].includes(mode)&&env.AUTH_RESEND_KEY&&env.AUTH_FROM_EMAIL&&env.AUTH_PUBLIC_ORIGIN));
  const telegramEnabled=!!(['telegram','both'].includes(mode)&&/^\d+$/.test(env.AUTH_TELEGRAM_CLIENT_ID||'')&&env.AUTH_TELEGRAM_CLIENT_SECRET&&env.AUTH_PUBLIC_ORIGIN);
  if(!emailEnabled&&!telegramEnabled) {
    if(mode!=='disabled')console.warn('Account activation incomplete; authentication remains disabled');
    return {enabled:false,emailEnabled:false,telegramEnabled:false,user:()=>null,renew:()=>null,recordFinished:()=>{},ratingsFor:()=>new Map(),ratingOutcome:()=>null,count:()=>0};
  }
  let origin;
  try{const u=new URL(env.AUTH_PUBLIC_ORIGIN);if(u.origin!==env.AUTH_PUBLIC_ORIGIN||(!dev&&u.protocol!=='https:')||(dev&&u.hostname!=='127.0.0.1'))throw Error();origin=u.origin;}catch{throw Error('Invalid configured auth origin');}
  const adminEmails=new Set(String(env.AUTH_ADMIN_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
  const adminKey=String(env.AUTH_ADMIN_KEY||'');
  const adminTelegram=new Set(String(env.AUTH_ADMIN_TELEGRAM_SUBS||'').split(',').map(s=>s.trim()).filter(Boolean));
  const telegram=telegramEnabled?createTelegramOIDC({clientId:env.AUTH_TELEGRAM_CLIENT_ID,clientSecret:env.AUTH_TELEGRAM_CLIENT_SECRET,redirectUri:origin+'/auth/telegram/callback'}):null;
  const oidcCookie='__Host-carc_oidc';
  const keyName=dev?'carc_test_session':'__Host-carc_session';
  const db=new DatabaseSync(path.join(dir,'accounts.sqlite'));
  if(!dev)fs.chmodSync(path.join(dir,'accounts.sqlite'),0o600);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,telegram_sub TEXT UNIQUE,name TEXT NOT NULL,created INTEGER NOT NULL,rating INTEGER NOT NULL,profile_configured INTEGER NOT NULL DEFAULT 0,CHECK(email IS NOT NULL OR telegram_sub IS NOT NULL));
    CREATE TABLE IF NOT EXISTS login_tokens(token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,expires INTEGER NOT NULL,link_user_id TEXT REFERENCES users(id),link_session_hash TEXT);
    CREATE TABLE IF NOT EXISTS oidc_states(state_hash TEXT PRIMARY KEY,cookie_hash TEXT NOT NULL,verifier TEXT NOT NULL,expires INTEGER NOT NULL,link_user_id TEXT REFERENCES users(id),link_session_hash TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS session_issued(token_hash TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,authenticated_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS login_email ON login_tokens(email);
    CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS afk_warnings(room TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),created INTEGER NOT NULL,PRIMARY KEY(room,user_id));
    CREATE TABLE IF NOT EXISTS match_results(room TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),score INTEGER NOT NULL,won INTEGER NOT NULL,finished INTEGER NOT NULL,xp INTEGER NOT NULL,PRIMARY KEY(room,user_id));
    CREATE INDEX IF NOT EXISTS match_page ON match_results(user_id,finished DESC,room DESC);
    CREATE TABLE IF NOT EXISTS match_cursor_key(id INTEGER PRIMARY KEY CHECK(id=1), secret BLOB NOT NULL);
    CREATE INDEX IF NOT EXISTS results_user_finished ON match_results(user_id,finished DESC);
    CREATE TABLE IF NOT EXISTS rating_runs(room TEXT PRIMARY KEY,finished INTEGER NOT NULL,status TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rating_results(room TEXT NOT NULL REFERENCES rating_runs(room),user_id TEXT NOT NULL REFERENCES users(id),before_rating INTEGER NOT NULL,delta INTEGER NOT NULL,after_rating INTEGER NOT NULL,finished INTEGER NOT NULL,PRIMARY KEY(room,user_id));
    CREATE INDEX IF NOT EXISTS rating_user_finished ON rating_results(user_id,finished DESC);`);
  if(!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='profile_configured')){
    db.exec("BEGIN IMMEDIATE; ALTER TABLE users ADD COLUMN profile_configured INTEGER NOT NULL DEFAULT 0; UPDATE users SET profile_configured=1 WHERE name <> 'Игрок ' || upper(substr(id,1,5)); COMMIT;");
  }
  for(const name of ['login_tokens','oidc_states']){
    const columns=db.prepare('PRAGMA table_info('+name+')').all();
    if(!columns.some(c=>c.name==='link_session_hash'))db.exec('ALTER TABLE '+name+' ADD COLUMN link_session_hash TEXT');
  }
  // Existing sessions were originally issued with a fixed 30-day expiry.
  db.prepare('INSERT OR IGNORE INTO session_issued SELECT token_hash,expires-? FROM sessions').run(SESSION_MS);
  const exec=(sql,...args)=>db.prepare(sql).run(...args);
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const clean=now=>{exec('DELETE FROM login_tokens WHERE expires<=?',now);exec('DELETE FROM sessions WHERE expires<=?',now);exec('DELETE FROM oidc_states WHERE expires<=?',now);};
  function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}}
  const isAdmin=u=>!!u&&(adminEmails.has(u.email)||adminTelegram.has(u.telegram_sub))&&adminKey.length>=32;
  function profile(u){
    const t=get('SELECT COUNT(*) AS matches,COALESCE(SUM(won),0) AS wins,COALESCE(SUM(xp),0) AS xp,AVG(score) AS averageScore,MAX(score) AS bestScore FROM match_results WHERE user_id=?',u.id);
    const recentMatches=db.prepare('SELECT m.room,m.score,m.won,m.finished,m.xp,r.delta AS ratingDelta,r.after_rating AS ratingAfter FROM match_results m LEFT JOIN rating_results r ON r.room=m.room AND r.user_id=m.user_id WHERE m.user_id=? ORDER BY m.finished DESC,m.room LIMIT 10').all(u.id);
    return {id:u.id,name:u.name,profileConfigured:u.profile_configured===1,rating:u.rating,ratedMatches:get('SELECT COUNT(*) AS n FROM rating_results WHERE user_id=?',u.id).n,level:levelFromXp(t.xp).level,xp:t.xp,matches:t.matches,wins:t.wins,averageScore:t.averageScore===null?null:Math.round(t.averageScore*10)/10,bestScore:t.bestScore,recentMatches,isAdmin:isAdmin(u),emailLinked:!!u.email,telegramLinked:!!u.telegram_sub,afkWarnings:get('SELECT COUNT(*) AS n FROM afk_warnings WHERE user_id=? AND created>=?',u.id,Date.now()-30*DAY).n};
  }
  // The transport selects only accounts in rooms the caller may see. Never return identity data.
  function ratingsFor(ids){
    const unique=[...new Set(ids.filter(id=>typeof id==='string'))].slice(0,500);
    if(!unique.length)return new Map();
    const rows=db.prepare('SELECT id,rating FROM users WHERE id IN ('+unique.map(()=>'?').join(',')+')').all(...unique);
    return new Map(rows.map(r=>[r.id,r.rating]));
  }
  exec('INSERT OR IGNORE INTO match_cursor_key VALUES(1,?)',randomBytes(32));
  const cursorKey=get('SELECT secret FROM match_cursor_key WHERE id=1').secret;
  function matches(userId,params){
    for(const key of params.keys()){
      if(!['limit','cursor'].includes(key)||params.getAll(key).length!==1)fail(400,'INVALID_QUERY');
    }
    const limit=params.get('limit')??'20';
    if(!/^(?:[1-9]|[1-4][0-9]|50)$/.test(limit))fail(400,'INVALID_LIMIT');
    const sign=data=>createHmac('sha256',cursorKey).update(userId).update(data).digest();
    const cursor=params.get('cursor'),args=[userId];
    let where='user_id=?';
    if(cursor!==null){
      const buf=Buffer.from(cursor,'base64url');
      if(buf.length!==56||buf.toString('base64url')!==cursor||
         !timingSafeEqual(sign(buf.subarray(0,24)),buf.subarray(24)))fail(400,'INVALID_CURSOR');
      where+=' AND (finished,room)<(?,?)';
      args.push(buf.readBigInt64BE(),buf.subarray(8,24).toString('hex'));
    }
    const rows=db.prepare('SELECT room,finished,score,won,xp FROM match_results WHERE '+where+
      ' ORDER BY finished DESC,room DESC LIMIT ?').all(...args,Number(limit)+1);
    let nextCursor=null;
    if(rows.length>Number(limit)){
      rows.pop();
      const last=rows.at(-1),data=Buffer.alloc(24);
      data.writeBigInt64BE(BigInt(last.finished));
      data.write(last.room,8,'hex');
      nextCursor=Buffer.concat([data,sign(data)]).toString('base64url');
    }
    return {matches:rows.map(row=>{
      const rating=get('SELECT delta AS ratingDelta,after_rating AS ratingAfter FROM rating_results WHERE room=? AND user_id=?',row.room,userId);
      return {...row,won:row.won===1,...rating};
    }),nextCursor};
  }
  function tokenFromReq(req){
    const cookie=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(keyName+'='));
    const token=cookie?.slice(keyName.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?token:null;
  }
  function sessionDigest(req){const token=req&&tokenFromReq(req);return token?hash(token):null;}
  function recentSession(req,u){
    const digest=sessionDigest(req);const row=digest&&get('SELECT s.*,i.authenticated_at FROM sessions s JOIN session_issued i USING(token_hash) WHERE s.token_hash=? AND s.user_id=? AND s.expires>?',digest,u.id,Date.now());
    if(!row||Date.now()-row.authenticated_at>FRESH_MS)fail(403,'REAUTH_REQUIRED');
    return digest;
  }
  function user(req){
    const token=req&&tokenFromReq(req);if(!token)return null;
    return get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?',hash(token),Date.now())||null;
  }
  // Extend the idle deadline at most daily; do not extend the original authentication time.
  function renew(req){
    const token=tokenFromReq(req);if(!token)return null;
    const digest=hash(token),now=Date.now();
    const row=get('SELECT s.expires,i.authenticated_at FROM sessions s JOIN session_issued i USING(token_hash) WHERE s.token_hash=? AND s.expires>?',digest,now);
    if(!row)return null;
    const expires=Math.min(now+SESSION_MS,row.authenticated_at+SESSION_ABSOLUTE_MS);
    if(expires-row.expires<SESSION_REFRESH_MS)return null;
    if(!exec('UPDATE sessions SET expires=? WHERE token_hash=? AND expires=? AND expires>?',expires,digest,row.expires,now).changes)return null;
    return cookie(token,Math.floor((expires-now)/1000));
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
      signal:AbortSignal.timeout(10000),redirect:'error'});
    if(!result.ok)throw Error('Mail service unavailable');
  }
  async function begin(raw,limiter,ip,linkReq=null){
    if(!emailEnabled)fail(503,'EMAIL_DISABLED');
    const linkUser=linkReq?user(linkReq):null;
    if(linkReq&&!linkUser)fail(401,'LOGIN_REQUIRED');
    if(linkUser?.email)fail(409,'EMAIL_ALREADY_LINKED');
    const binding=linkUser?recentSession(linkReq,linkUser):null;
    const email=fmtEmail(raw);
    limiter.charge('auth-email:'+hash(email),3,60*60_000);
    limiter.charge('auth-ip:'+ip,6,60*60_000);
    limiter.charge('auth-mail-global',50,60*60_000);
    const token=random(32), digest=hash(token), now=Date.now();
    transaction(()=>{clean(now);exec('DELETE FROM login_tokens WHERE email=?',email);exec('INSERT INTO login_tokens VALUES(?,?,?,?,?)',digest,email,now+15*60_000,linkUser?.id||null,binding);});
    try{await send(email,token);}catch(e){exec('DELETE FROM login_tokens WHERE token_hash=?',digest);fail(503,'MAIL_UNAVAILABLE');}
  }
  function verify(token,req=null){
    const activeUser=user(req);
    if(!emailEnabled)fail(503,'EMAIL_DISABLED');
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail(400,'INVALID_LINK');
    const digest=hash(token),now=Date.now();
    return transaction(()=>{
      clean(now);
      const login=get('SELECT * FROM login_tokens WHERE token_hash=? AND expires>?',digest,now);
      if(!login)fail(400,'INVALID_LINK');
      exec('DELETE FROM login_tokens WHERE token_hash=?',digest);
      let u=get('SELECT * FROM users WHERE email=?',login.email);
      if(login.link_user_id){
        if(activeUser?.id!==login.link_user_id||sessionDigest(req)!==login.link_session_hash)fail(403,'LINK_SESSION_REQUIRED');
        if(u&&u.id!==activeUser.id)fail(409,'IDENTITY_ALREADY_LINKED');
        if(activeUser.email&&activeUser.email!==login.email)fail(409,'EMAIL_ALREADY_LINKED');
        exec('UPDATE users SET email=? WHERE id=?',login.email,activeUser.id);
        u=get('SELECT * FROM users WHERE id=?',activeUser.id);
      }else if(!u)u=createUser(login.email,null,now);
      return issueSession(u,now,login.link_user_id?sessionDigest(req):null);
    });
  }
  function createUser(email,sub,now){
    if(get('SELECT COUNT(*) AS n FROM users').n>=10000)fail(503,'ACCOUNT_CAPACITY');
    const id=random(16),name='Игрок '+id.slice(0,5).toUpperCase();
    exec('INSERT INTO users(id,email,telegram_sub,name,created,rating) VALUES(?,?,?,?,?,?)',id,email,sub,name,now,INITIAL_RATING);
    return get('SELECT * FROM users WHERE id=?',id);
  }
  function issueSession(u,now,rotate=null){
    if(rotate)exec('DELETE FROM sessions WHERE token_hash=?',rotate);
    exec('DELETE FROM sessions WHERE user_id=? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id=? ORDER BY expires DESC,token_hash LIMIT 7)',u.id,u.id);
    const raw=random(32),digest=hash(raw);exec('INSERT INTO sessions VALUES(?,?,?)',digest,u.id,now+SESSION_MS);
    exec('INSERT INTO session_issued VALUES(?,?)',digest,now);
    return {account:profile(u),cookie:cookie(raw,30*86400)};
  }
  function telegramCookie(raw,maxAge){return oidcCookie+'='+raw+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge;}
  function startTelegram(req,limiter,ip,linkUser){
    if(!telegramEnabled)fail(503,'TELEGRAM_DISABLED');
    if(linkUser?.telegram_sub)fail(409,'TELEGRAM_ALREADY_LINKED');
    const binding=linkUser?recentSession(req,linkUser):null;
    limiter.charge('telegram-start:'+ip,10);
    limiter.charge('telegram-global',150);
    const state=random(32),browser=random(32),now=Date.now(),flow=telegram.start(state);
    transaction(()=>{clean(now);exec('INSERT INTO oidc_states VALUES(?,?,?,?,?,?)',hash(state),hash(browser),flow.verifier,now+10*60_000,linkUser?.id||null,binding);});
    return {authorizationUrl:flow.authorizationUrl,cookie:telegramCookie(browser,600)};
  }
  async function finishTelegram(req,params,limiter,ip){
    if(!telegramEnabled)fail(503,'TELEGRAM_DISABLED');
    limiter.charge('telegram-callback:'+ip,20);
    const state=params.get('state'),code=params.get('code');
    const browser=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(oidcCookie+'='))?.slice(oidcCookie.length+1);
    if(!/^[a-f0-9]{64}$/.test(state||'')||!/^[a-f0-9]{64}$/.test(browser||'')||!code||code.length>800||params.getAll('code').length!==1||params.getAll('state').length!==1)fail(400,'INVALID_TELEGRAM_STATE');
    const row=transaction(()=>{
      clean(Date.now());const r=get('SELECT * FROM oidc_states WHERE state_hash=? AND cookie_hash=?',hash(state),hash(browser));
      if(!r)fail(400,'INVALID_TELEGRAM_STATE');
      if(r.link_user_id&&(user(req)?.id!==r.link_user_id||sessionDigest(req)!==r.link_session_hash))fail(403,'LINK_SESSION_REQUIRED');
      exec('DELETE FROM oidc_states WHERE state_hash=?',hash(state));return r;
    });
    let sub;try{sub=await telegram.exchange(code,row.verifier);}catch{fail(503,'TELEGRAM_UNAVAILABLE');}
    return transaction(()=>{
      const now=Date.now();
      let u=get('SELECT * FROM users WHERE telegram_sub=?',sub);
      if(row.link_user_id){
        const current=user(req);
        if(current?.id!==row.link_user_id||sessionDigest(req)!==row.link_session_hash)fail(403,'LINK_SESSION_REQUIRED');
        if((u&&u.id!==current.id)||(current.telegram_sub&&current.telegram_sub!==sub))fail(409,'IDENTITY_ALREADY_LINKED');
        exec('UPDATE users SET telegram_sub=? WHERE id=?',sub,current.id);
        u=get('SELECT * FROM users WHERE id=?',current.id);
      }else if(!u)u=createUser(null,sub,now);
      return issueSession(u,now,row.link_user_id?sessionDigest(req):null);
    });
  }
  function logout(req){
    const token=tokenFromReq(req);if(token)exec('DELETE FROM sessions WHERE token_hash=?',hash(token));
    return cookie('',0);
  }
  function logoutAll(u){
    transaction(()=>{
      exec('DELETE FROM sessions WHERE user_id=?',u.id);
      exec('DELETE FROM login_tokens WHERE link_user_id=? OR email=?',u.id,u.email);
      exec('DELETE FROM oidc_states WHERE link_user_id=?',u.id);
    });
    return cookie('',0);
  }
  function rename(u,name){exec('UPDATE users SET name=?,profile_configured=1 WHERE id=?',safeName(name),u.id);return profile(get('SELECT * FROM users WHERE id=?',u.id));}
  function requireAdmin(u,raw){
    if(!isAdmin(u)||typeof raw!=='string'||raw.length>512||!timingSafeEqual(Buffer.from(hash(raw),'hex'),Buffer.from(hash(adminKey),'hex')))fail(403,'ADMIN_REQUIRED');
  }
  // Ranked mode is an explicit immutable room setting. Each completed room is
  // settled in one SQLite transaction with a durable idempotency key.
  function settleRating(room,eligible,ids,results){
    if(room.ranked!==true||get('SELECT room FROM rating_runs WHERE room=?',room.id))return;
    const finish=status=>exec('INSERT INTO rating_runs VALUES(?,?,?)',room.id,room.updated,status);
    if(!eligible||room.requireReady!==true||!room.readySeats?.every(v=>v===true)||room.readySeats.length!==ids.length){finish('ineligible');return;}
    if(room.forfeit&&room.session.revision<10){finish('early_afk');return;}
    const day=Math.floor(room.updated/DAY)*DAY;
    // Refuse to alter ratings after five rated games of the same pair on a UTC day.
    // Keep board result and XP independent. Do not isolate households by IP.
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
      const n=get('SELECT COUNT(*) AS n FROM rating_results a JOIN rating_results b ON b.room=a.room WHERE a.user_id=? AND b.user_id=? AND a.finished>=? AND a.finished<?',ids[i],ids[j],day,day+DAY).n;
      if(n>=5){finish('pair_limit');return;}
    }
    const rows=ids.map((id,i)=>{const u=get('SELECT rating FROM users WHERE id=?',id);return u?{id,rating:u.rating,score:results.effectiveScores[room.session.state.players[i].id]}:null;});
    if(rows.some(r=>!r)||rows.some(r=>!Number.isSafeInteger(r.score))){finish('ineligible');return;}
    // Penalty-adjusted totals may be negative; shifting by a constant leaves every comparison unchanged.
    const min=Math.min(0,...rows.map(p=>p.score));
    const changes=room.forfeit?forfeitRatingChanges(rows,ids[room.session.state.players.findIndex(p=>p.id===room.forfeit.offenderId)]):ratingChanges(rows.map(p=>({...p,score:p.score-min})));
    finish('rated');
    for(const row of rows){const delta=changes[row.id],after=row.rating+delta;
      exec('UPDATE users SET rating=? WHERE id=?',after,row.id);
      exec('INSERT INTO rating_results VALUES(?,?,?,?,?,?)',room.id,row.id,row.rating,delta,after,room.updated);
    }
  }
  function ratingOutcome(room){
    if(room.ranked!==true||room.session.state.phase!=='finished')return null;
    const run=get('SELECT status FROM rating_runs WHERE room=?',room.id);if(!run)return {status:'pending',players:{}};
    const rows=db.prepare('SELECT user_id,before_rating,delta,after_rating FROM rating_results WHERE room=?').all(room.id);
    const players={};for(const row of rows){const i=room.accountIds?.indexOf(row.user_id);if(i>=0)players[room.session.state.players[i].id]={before:row.before_rating,delta:row.delta,after:row.after_rating};}
    return {status:run.status,players};
  }
  function recordFinished(room){
    if(room.session.state.phase!=='finished'||!Array.isArray(room.accountIds))return;
    const ids=room.accountIds;
    const results=adjustedResults(room);
    const boundEligible=ids.length===room.session.state.players.length&&ids.every(Boolean)&&new Set(ids).size===ids.length&&Array.isArray(room.accountClaimRev)&&room.accountClaimRev.every(v=>v===0);
    const eligible=!room.forfeit&&boundEligible;
    transaction(()=>{
      settleRating(room,boundEligible,ids,results);
      for(let i=0;i<ids.length;i++){
        const userId=ids[i],p=room.session.state.players[i];
        if(!userId||!p||!get('SELECT id FROM users WHERE id=?',userId))continue;
        if(room.forfeit?.offenderId===p.id)exec('INSERT OR IGNORE INTO afk_warnings VALUES(?,?,?)',room.id,userId,room.updated);
        if(get('SELECT room FROM match_results WHERE room=? AND user_id=?',room.id,userId))continue;
        const day=Math.floor(room.updated/DAY)*DAY, earned=get('SELECT COALESCE(SUM(xp),0) AS total FROM match_results WHERE user_id=? AND finished>=? AND finished<?',userId,day,day+DAY).total;
        const xp=eligible?Math.max(0,Math.min(10,50-earned)):0;
        exec('INSERT INTO match_results VALUES(?,?,?,?,?,?)',room.id,userId,results.effectiveScores[p.id],results.winnerIds.includes(p.id)?1:0,room.updated,xp);
      }
    });
  }
  return {enabled:true,emailEnabled,telegramEnabled,origin,user,renew,profile,matches,ratingsFor,ratingOutcome,begin,verify,startTelegram,finishTelegram,clearTelegramCookie:()=>telegramCookie('',0),logout,logoutAll,rename,requireAdmin,recordFinished,count:()=>get('SELECT COUNT(*) AS n FROM users').n};
}

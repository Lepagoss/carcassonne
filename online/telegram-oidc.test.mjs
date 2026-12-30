import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {validateTelegramIdToken} from './telegram-oidc.mjs';
import {createAccounts} from './accounts.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const keys=[{...publicKey.export({format:'jwk'}),kid:'test',use:'sig',alg:'RS256'}];
const now=Math.floor(Date.now()/1000);
const claims={iss:'https://oauth.telegram.org',aud:'123456789',sub:'test-subject',iat:now,exp:now+3600};
const json=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function jwt(c=claims,header={alg:'RS256',kid:'test'}){
  const payload=json(header)+'.'+json(c);
  return payload+'.'+sign('RSA-SHA256',Buffer.from(payload),privateKey).toString('base64url');
}
assert.equal(validateTelegramIdToken(jwt(),keys,'123456789',now),claims.sub);
for(const c of [{...claims,iss:'https://evil.invalid'},{...claims,aud:'wrong'},{...claims,exp:now},{...claims,iat:now+500},{...claims,sub:123}]){
  assert.throws(()=>validateTelegramIdToken(jwt(c),keys,'123456789',now));
}
assert.throws(()=>validateTelegramIdToken(jwt(claims,{alg:'none',kid:'test'}),keys,'123456789',now));
const parts=jwt().split('.');parts[1]=json({...claims,sub:'attacker'});assert.throws(()=>validateTelegramIdToken(parts.join('.'),keys,'123456789',now));
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-tg-test-'));
const realFetch=globalThis.fetch;
let sent,exchanges=0;
try{
  globalThis.fetch=async (url,options)=>{
    if(url.endsWith('/token')){exchanges++;assert.match(options.headers.Authorization,/^Basic /);assert.ok(options.body.get('code_verifier'));return Response.json({id_token:jwt()});}
    if(url.endsWith('/jwks.json'))return Response.json({keys});
    if(url==='https://api.resend.com/emails'){sent=JSON.parse(options.body);return Response.json({id:'fake'});}
    throw Error('Unexpected request');
  };
  const a=createAccounts(dir,{AUTH_MODE:'both',AUTH_PUBLIC_ORIGIN:'https://game.example.invalid',AUTH_TELEGRAM_CLIENT_ID:'123456789',AUTH_TELEGRAM_CLIENT_SECRET:'synthetic',AUTH_RESEND_KEY:'synthetic',AUTH_FROM_EMAIL:'Game <game@example.invalid>'});
  assert.equal(a.emailEnabled,true);assert.equal(a.telegramEnabled,true);
  const limiter={charge(){}},guest={headers:{}},ip='127.0.0.1';
  const f=a.startTelegram(guest,limiter,ip,null),u=new URL(f.authorizationUrl);
  assert.equal(u.searchParams.get('scope'),'openid');assert.equal(u.searchParams.get('code_challenge_method'),'S256');
  const params=new URLSearchParams({state:u.searchParams.get('state'),code:'synthetic-code'});
  await assert.rejects(a.finishTelegram(guest,params,limiter,ip));assert.equal(exchanges,0);
  const result=await a.finishTelegram({headers:{cookie:f.cookie.split(';')[0]}},params,limiter,ip);
  assert.equal(result.account.telegramLinked,true);assert.equal(result.account.emailLinked,false);
  await assert.rejects(a.finishTelegram({headers:{cookie:f.cookie.split(';')[0]}},params,limiter,ip));assert.equal(exchanges,1);
  const req={headers:{cookie:result.cookie.split(';')[0]}},user=a.user(req);
  const actualNow=Date.now;
  try{Date.now=()=>actualNow()+2*86400_000;
    assert.match(a.renew(req),/Max-Age=2592000/);
    await assert.rejects(a.begin('recover@example.invalid',limiter,ip,req),/REAUTH_REQUIRED/);
    Date.now=()=>actualNow()+16*60_000;
    await assert.rejects(a.begin('recover@example.invalid',limiter,ip,req),/REAUTH_REQUIRED/);
  }finally{Date.now=actualNow;}
  await a.begin('recover@example.invalid',limiter,ip,req);
  const token=sent.text.match(/#verify=([a-f0-9]{64})/)[1];
  assert.throws(()=>a.verify(token,null)); // Other browser must not bind or steal the account.
  const otherFlow=a.startTelegram(guest,limiter,ip,null);
  const other=await a.finishTelegram({headers:{cookie:otherFlow.cookie.split(';')[0]}},new URLSearchParams({state:new URL(otherFlow.authorizationUrl).searchParams.get('state'),code:'synthetic-code'}),limiter,ip);
  assert.throws(()=>a.verify(token,{headers:{cookie:other.cookie.split(';')[0]}})); // Same account, wrong session.
  const linked=a.verify(token,req);assert.equal(a.user(req),null);assert.equal(linked.account.id,result.account.id);assert.equal(linked.account.emailLinked,true);
  await a.begin('recover@example.invalid',limiter,ip);
  const recovery=a.verify(sent.text.match(/#verify=([a-f0-9]{64})/)[1]);
  assert.equal(recovery.account.id,result.account.id);assert.equal(recovery.account.telegramLinked,true);
  await a.begin('second@example.invalid',limiter,ip);const second=a.verify(sent.text.match(/#verify=([a-f0-9]{64})/)[1]);
  const secondReq={headers:{cookie:second.cookie.split(';')[0]}};
  const f2=a.startTelegram(secondReq,limiter,ip,a.user(secondReq));
  const cb2={headers:{cookie:secondReq.headers.cookie+'; '+f2.cookie.split(';')[0]}};
  await assert.rejects(a.finishTelegram(cb2,new URLSearchParams({state:new URL(f2.authorizationUrl).searchParams.get('state'),code:'synthetic-code'}),limiter,ip));
  assert.equal(a.count(),2);
  assert.match(result.cookie,/HttpOnly; SameSite=Lax; Secure/);assert.match(result.cookie,/Max-Age=2592000/);
  assert.match(f.cookie,/HttpOnly; Secure; SameSite=Lax/);
  assert.equal(a.user({headers:{cookie:other.cookie.split(';')[0]}}).id,recovery.account.id);
  // 29-day periodic activity extends the session, but cannot exceed 180 days.
  const secondSession={headers:{cookie:second.cookie.split(';')[0]}};
  const issued=actualNow(),day=86400_000;
  try{
    for(const delta of [29,58,87,116,145,174]){
      Date.now=()=>issued+delta*day;
      assert.equal(a.user(secondSession).id,second.account.id);
      assert.ok(a.renew(secondSession));
    }
    Date.now=()=>issued+181*day;
    assert.equal(a.user(secondSession),null);assert.equal(a.renew(secondSession),null);
  }finally{Date.now=actualNow;}
  a.logoutAll(a.user({headers:{cookie:recovery.cookie.split(';')[0]}}));
  assert.equal(a.user({headers:{cookie:other.cookie.split(';')[0]}}),null);
  assert.equal(a.user({headers:{cookie:recovery.cookie.split(';')[0]}}),null);
  assert.equal(a.user(secondReq).id,second.account.id);

  console.log('Telegram OIDC OK: signed claims, PKCE/state binding, one-use callback, email recovery on same account, conflict rejection (mock providers)');
}finally{globalThis.fetch=realFetch;await fs.rm(dir,{recursive:true,force:true});}

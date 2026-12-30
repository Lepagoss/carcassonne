// Telegram's authorization-code flow: https://core.telegram.org/bots/telegram-login
import {createPublicKey,verify as verifySignature,createHash,randomBytes} from 'node:crypto';
const issuer='https://oauth.telegram.org';
export function validateTelegramIdToken(token,keys,clientId,now=Math.floor(Date.now()/1000)){
  if(typeof token!=='string'||token.length>16384||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))throw Error('Invalid JWT');
  const [h,p,s]=token.split('.');
  const header=JSON.parse(Buffer.from(h,'base64url'));
  if(header.alg!=='RS256'||typeof header.kid!=='string'||header.crit)throw Error('Invalid JWT header');
  const jwk=keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig')&&(!k.alg||k.alg==='RS256'));
  if(!jwk||!verifySignature('RSA-SHA256',Buffer.from(h+'.'+p),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url')))throw Error('Invalid JWT signature');
  const c=JSON.parse(Buffer.from(p,'base64url'));
  const aud=Array.isArray(c.aud)?c.aud:[c.aud];
  if(c.iss!==issuer||!aud.includes(clientId)||(aud.length>1&&c.azp!==clientId)||(c.azp&&c.azp!==clientId)||
    !Number.isSafeInteger(c.exp)||c.exp<=now||!Number.isSafeInteger(c.iat)||c.iat>now+60||c.iat<now-7200||
    (c.nbf!==undefined&&(!Number.isSafeInteger(c.nbf)||c.nbf>now+60))||
    typeof c.sub!=='string'||!/^[-\w]{1,128}$/.test(c.sub))throw Error('Invalid JWT claims');
  return c.sub;
}
export function createTelegramOIDC({clientId,clientSecret,redirectUri}){
  let keys=[],expires=0;
  async function getKeys(force=false){
    if(force||Date.now()>=expires){
      const res=await fetch(issuer+'/.well-known/jwks.json',{redirect:'error',signal:AbortSignal.timeout(8000)});
      if(!res.ok)throw Error('Telegram keys unavailable');
      const jwks=await res.json();
      if(!Array.isArray(jwks.keys)||jwks.keys.length>30)throw Error('Invalid JWKS');
      keys=jwks.keys;expires=Date.now()+3600_000;
    }
    return keys;
  }
  return {
    start(state){
      const verifier=randomBytes(32).toString('base64url');
      const url=new URL(issuer+'/auth');
      url.search=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,response_type:'code',scope:'openid',state,
        code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
      return {authorizationUrl:url.href,verifier};
    },
    async exchange(code,verifier){
      const res=await fetch(issuer+'/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{Authorization:'Basic '+Buffer.from(clientId+':'+clientSecret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirectUri,client_id:clientId,code_verifier:verifier})});
      if(!res.ok)throw Error('Telegram authorization failed');
      const data=await res.json();
      let jwks=await getKeys();
      let kid;try{kid=JSON.parse(Buffer.from(data.id_token.split('.')[0],'base64url')).kid;}catch{}
      if(kid&&!jwks.some(k=>k.kid===kid))jwks=await getKeys(true);
      return validateTelegramIdToken(data.id_token,jwks,clientId);
    }
  };
}

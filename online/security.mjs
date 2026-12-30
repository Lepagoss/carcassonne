// Security helpers for a small private beta. Not a substitute for upstream DDoS mitigation.
import { isIP } from 'node:net';

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status=status; }
}
export function fail(status, code) { throw new HttpError(status, code); }

export function clientIp(req, trustedProxy=false) {
  // X-Game-Client-IP is overwritten by our own reverse proxy, never trusted in local mode.
  let ip=trustedProxy ? req.headers['x-game-client-ip'] : req.socket.remoteAddress;
  if (typeof ip !== 'string' || !isIP(ip)) fail(400,'INVALID_CLIENT');
  return ip.startsWith('::ffff:') && isIP(ip.slice(7))===4 ? ip.slice(7) : ip;
}

export class RateLimiter {
  constructor(maxKeys=8192, now=Date.now) { this.maxKeys=maxKeys; this.now=now; this.entries=new Map(); }
  charge(key, limit, windowMs=60_000, cost=1) {
    const now=this.now();
    let row=this.entries.get(key);
    if (!row || row.until<=now) {
      if (!row && this.entries.size>=this.maxKeys) {
        this.clean(now);
        if(this.entries.size>=this.maxKeys) fail(429,'RATE_LIMIT');
      }
      row={used:0,until:now+windowMs};
      this.entries.set(key,row);
    }
    if (row.used+cost>limit) fail(429,'RATE_LIMIT');
    row.used+=cost;
  }
  clean(now=this.now()) {
    for(const [key,row] of this.entries) if(row.until<=now) this.entries.delete(key);
  }
}

export function checkedMove(input) {
  const validObject=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const fields=(x,keys)=>Object.keys(x).every(k=>keys.includes(k));
  if(!validObject(input)||!fields(input,['type','id','revision','move'])||
    input.type!=='move'||typeof input.id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(input.id)||
    !Number.isSafeInteger(input.revision)||input.revision<0||input.revision>71||
    !validObject(input.move)||!fields(input.move,['x','y','rotation','tileId','meeple'])) fail(400,'INVALID_COMMAND');
  const {x,y,rotation,tileId,meeple}=input.move;
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||Math.abs(x)>71||Math.abs(y)>71||
    !Number.isInteger(rotation)||rotation<0||rotation>3||
    (tileId!==undefined&&(typeof tileId!=='string'||!/^[A-X]$/.test(tileId))))fail(400,'INVALID_COMMAND');
  if(meeple!==null&&meeple!==undefined&&(!validObject(meeple)||!fields(meeple,['type','segmentId'])||
    !['road','city','field','monastery'].includes(meeple.type)||
    typeof meeple.segmentId!=='string'||!/^[a-zA-Z0-9_-]{1,24}$/.test(meeple.segmentId)))fail(400,'INVALID_COMMAND');
  return input;
}

export function checkedPlayers(input,palette) {
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['players','timerSeconds','showTileCounts','title','requireReady','chatEnabled','timePenaltyEnabled','afkForfeitEnabled','afkGraceSeconds','ranked'].includes(k))||
    !Array.isArray(input.players)||input.players.length<2||input.players.length>5)fail(400,'INVALID_PLAYERS');
  return input.players.map((v,i)=>{
    if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['name','color'].includes(k))||
       typeof v.name!=='string'||!v.name.trim()||v.name.length>45||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v.name))fail(400,'INVALID_NAME');
    if(v.color!==undefined&&(typeof v.color!=='string'||!/^#[a-fA-F0-9]{6}$/.test(v.color)))fail(400,'INVALID_COLOR');
    return {id:'p'+(i+1),name:v.name.trim(),color:v.color||palette[i]};
  });
}

export function checkedTimer(input) {
  const value=input?.timerSeconds===undefined?0:input.timerSeconds;
  if(![0,30,60,90,120,180].includes(value))fail(400,'INVALID_TIMER');
  return value;
}

export function checkedTileCounts(input) {
  const value=input?.showTileCounts===undefined?false:input.showTileCounts;
  if(typeof value!=='boolean')fail(400,'INVALID_ROOM_OPTION');
  return value;
}

export function checkedRoomTitle(input){
  if(input?.title===undefined)return "Дружеская партия";
  if(typeof input.title!=="string"||!input.title.trim()||input.title.length>45||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(input.title))fail(400,"INVALID_ROOM_OPTION");
  return input.title.trim();
}

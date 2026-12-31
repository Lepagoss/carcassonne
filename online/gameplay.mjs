import {randomBytes} from 'node:crypto';
import {fail} from './security.mjs';
import {finishGame} from '../src/engine/scoring.js';

export function waitingPlayers(room){
  return room.seats.flatMap((seat,i)=>seat===null||(room.requireReady===true&&room.readySeats?.[i]!==true)?['p'+(i+1)]:[]);
}
export function gameOptions(input,timerSeconds,capacity){
  for(const key of ['requireReady','chatEnabled','timePenaltyEnabled','afkForfeitEnabled'])if(input[key]!==undefined&&typeof input[key]!=='boolean')fail(400,'INVALID_ROOM_OPTION');
  if((input.timePenaltyEnabled===true||input.afkForfeitEnabled===true)&&!timerSeconds)fail(400,'PENALTY_REQUIRES_TIMER');
  if(input.timePenaltyEnabled===true&&input.afkForfeitEnabled===true)fail(400,'CHOOSE_ONE_SANCTION');
  if(input.afkGraceSeconds!==undefined&&![60,120,180,300].includes(input.afkGraceSeconds))fail(400,'INVALID_ROOM_OPTION');
  return {requireReady:input.requireReady===true,chatEnabled:input.chatEnabled===true,timePenaltyEnabled:input.timePenaltyEnabled===true,afkForfeitEnabled:input.afkForfeitEnabled===true,afkGraceSeconds:input.afkGraceSeconds??120,
    ...(input.requireReady===true?{readySeats:Array(capacity).fill(false)}:{})};
}
export function setReady(room,index,ready,now){
  if(room.requireReady!==true)fail(409,'READY_DISABLED');
  if(room.session.state.phase!=='playing'||room.createdAt!==null||room.session.revision!==0){
    if(ready===true&&room.readySeats?.[index]===true)return room;
    fail(409,'MATCH_STARTED');
  }
  if(room.readySeats?.[index]===ready)return room;
  const readySeats=[...room.readySeats];readySeats[index]=ready;
  const next={...room,readySeats,lobbyRevision:(room.lobbyRevision||0)+1};
  if(waitingPlayers(next).length===0){next.createdAt=now;next.updated=now;}
  return next;
}
// Penalty does not change board scoring or play a tile on somebody's behalf.
export function latePenalty(room,acceptedAt){
  if(!room.timePenaltyEnabled||!room.timerSeconds||room.createdAt===null)return 0;
  const late=acceptedAt-room.updated-room.timerSeconds*1000;
  return Math.min(5,Math.max(0,Math.ceil(late/30000)));
}
export function penaltyTotals(room){
  const totals=Object.fromEntries(room.session.state.players.map(p=>[p.id,0]));
  for(const entry of room.session.history){
    const value=room.turnPenalties?.[entry.revision];
    if(Number.isInteger(value)&&value>=0&&value<=5&&Object.hasOwn(totals,entry.playerId))totals[entry.playerId]+=value;
  }
  return totals;
}
export function adjustedResults(room){
  const timePenalties=penaltyTotals(room),effectiveScores=Object.fromEntries(room.session.state.players.map(p=>[p.id,p.score-timePenalties[p.id]]));
  const highest=Math.max(...Object.values(effectiveScores));
  const winnerIds=room.session.state.phase==='finished'?room.session.state.players.filter(p=>room.forfeit?p.id!==room.forfeit.offenderId:effectiveScores[p.id]===highest).map(p=>p.id):[];
  return {timePenalties,effectiveScores,winnerIds};
}
export function forfeitDeadline(room){
  if(room.afkForfeitEnabled!==true||![30,60,90,120,180].includes(room.timerSeconds)||![60,120,180,300].includes(room.afkGraceSeconds)||
    !Number.isFinite(room.createdAt)||room.session.state.phase!=='playing'||waitingPlayers(room).length)return null;
  return room.updated+(room.timerSeconds+room.afkGraceSeconds)*1000;
}
export function finishAfk(room,now,deadline=forfeitDeadline(room)){
  if(deadline===null||now<deadline||room.session.state.phase!=='playing')return room;
  const state=structuredClone(room.session.state),offenderId=state.players[state.currentPlayerIndex].id;
  // Close the actual board as it stands. Do not invent a tile, change turn order, or increment move revision.
  state.lastEvents=[];finishGame(state);
  state.winnerIds=state.players.filter(p=>p.id!==offenderId).map(p=>p.id);
  state.lastEvents.push({type:'afk_forfeit',playerId:offenderId});
  return {...room,session:{...room.session,state},updated:now,forfeit:{reason:'AFK',offenderId,at:now}};
}
// For a future verified ranked match: all remaining players tie for first,
// the offender comes last. Scores 1/0 are ranking inputs, not board points.
export function forfeitRanking(room){
  if(!room.forfeit)return null;
  return Object.fromEntries(room.session.state.players.map(p=>[p.id,p.id===room.forfeit.offenderId?0:1]));
}
// Ephemeral, per-room text chat. No account IDs, contact data, voice, or HTML.
export class RoomChat {
  constructor({maxRooms=150,maxMessages=60,ttl=2*60*60_000,now=Date.now}={}){this.rooms=new Map();this.maxRooms=maxRooms;this.maxMessages=maxMessages;this.ttl=ttl;this.now=now;this.epoch=randomBytes(8).toString('hex');}
  clean(){const now=this.now();for(const [id,r] of this.rooms)if(now-r.updated>this.ttl)this.rooms.delete(id);}
  reset(room){this.rooms.delete(room);}
  cursor(room){const value=this.rooms.get(room);return value?value.epoch+'.'+value.seq:this.epoch+'.0';}
  snapshot(room,from){
    const r=this.rooms.get(room),cursor=this.cursor(room);const [epoch,seq]=cursor.split('.');
    const parsed=typeof from==='string'?from.match(/^([a-f0-9]{16})\.(\d{1,12})$/):null;
    const n=parsed?Number(parsed[2]):-1,first=r?.messages[0]?.seq??Number(seq)+1;
    const reset=!parsed||parsed[1]!==epoch||n>Number(seq)||n<first-1;
    return {cursor,reset,messages:(r?.messages||[]).filter(m=>reset||m.seq>n)};
  }
  send(room,player,text){
    if(typeof text!=='string')fail(400,'INVALID_CHAT');
    text=text.trim();
    if(!text||[...text].length>300||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(text))fail(400,'INVALID_CHAT');
    this.clean();let r=this.rooms.get(room);
    if(!r){
      if(this.rooms.size>=this.maxRooms)fail(503,'CHAT_CAPACITY');
      r={epoch:randomBytes(8).toString('hex'),seq:0,messages:[],updated:this.now()};this.rooms.set(room,r);
    }
    const message={seq:++r.seq,playerId:player.id,name:player.name,text,at:this.now()};
    r.messages.push(message);if(r.messages.length>this.maxMessages)r.messages.shift();
    r.updated=this.now();return message;
  }
}

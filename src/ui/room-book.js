// Guest invitations stay in this tab's session storage. Never put them into analytics.
const BOOK='carc-room-book-v1', PREF='carc-preferences-v1';
export const defaults={name:'Игрок 1',timerSeconds:0,showTileCounts:false,reducedMotion:false};
export function getPreferences(){
  try{
    const v=JSON.parse(localStorage.getItem(PREF)||'{}');
    return {name:typeof v.name==='string'?v.name.trim().slice(0,45)||defaults.name:defaults.name,
      timerSeconds:[0,30,60,90,120,180].includes(v.timerSeconds)?v.timerSeconds:0,
      showTileCounts:v.showTileCounts===true,reducedMotion:v.reducedMotion===true};
  }catch{return {...defaults};}
}
export function savePreferences(v){try{localStorage.setItem(PREF,JSON.stringify(v));return true;}catch{return false;}}
function valid(r){return r&&typeof r.room==='string'&&/^[a-f0-9]{32}$/.test(r.room)&&(r.accountSeat===true||(typeof r.token==='string'&&/^[a-f0-9]{64}$/.test(r.token)));}
export function readRooms(){try{return JSON.parse(sessionStorage.getItem(BOOK)||'[]').filter(valid).slice(0,30);}catch{return [];}}
export function saveRoom(room){
  if(!valid(room))return;
  try{
    const list=readRooms().filter(r=>r.room!==room.room);
    sessionStorage.setItem(BOOK,JSON.stringify([room,...list].slice(0,30)));
  }catch{}
}
export function removeRoom(id){try{sessionStorage.setItem(BOOK,JSON.stringify(readRooms().filter(r=>r.room!==id)));}catch{}}
export function parseInvitation(value,origin){
  try{
    const u=new URL(String(value).trim(),origin);
    if(u.origin!==origin||u.search)return null;
    const direct=u.pathname==='/online.html'&&/^#[a-f0-9]{32}\.[a-f0-9]{64}$/.test(u.hash);
    const preview=(u.pathname==='/'||u.pathname==='/lobby.html')&&/^#join=[a-f0-9]{32}\.[a-f0-9]{64}$/.test(u.hash);
    if(!direct&&!preview)return null;
    const [room,token]=u.hash.slice(preview?6:1).split('.');
    return {room,token,url:u.origin+'/online.html#'+room+'.'+token};
  }catch{return null;}
}
export function roomLink(r){return r.accountSeat===true?'/online.html#account='+r.room:'/online.html#'+r.room+'.'+r.token;}

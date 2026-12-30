// Bounded, authenticated long-poll wakeups. No credentials in URL or shared payload.
export class RoomWaiters {
  constructor({limit=128,perIp=12,timeoutMs=8000}={}){this.limit=limit;this.perIp=perIp;this.timeoutMs=timeoutMs;this.rooms=new Map();this.ips=new Map();this.total=0;}
  add(room,actor,ip,res,onReady,{perSeat=1}={}){
    let seats=this.rooms.get(room);
    if(this.total>=this.limit||(this.ips.get(ip)||0)>=this.perIp||(seats&&[...seats.values()].filter(row=>row.actor===actor).length>=perSeat))return false;
    if(!seats){seats=new Map();this.rooms.set(room,seats);}
    this.total++;this.ips.set(ip,(this.ips.get(ip)||0)+1);const waiterKey=Symbol(actor);
    let closed=false,timer;
    const cleanup=()=>{
      if(closed)return false;closed=true;clearTimeout(timer);res.off('close',cancel);
      seats.delete(waiterKey);if(!seats.size)this.rooms.delete(room);this.total--;const remaining=this.ips.get(ip)-1;if(remaining)this.ips.set(ip,remaining);else this.ips.delete(ip);return true;
    };
    const cancel=()=>cleanup();
    const wake=()=>{if(cleanup()&&!res.destroyed&&!res.writableEnded)onReady();};
    seats.set(waiterKey,{actor,wake});res.once('close',cancel);
    timer=setTimeout(wake,this.timeoutMs);timer.unref?.();
    return true;
  }
  notify(room,{defer=false}={}){
    const pending=[...(this.rooms.get(room)?.values()||[])].map(row=>row.wake);
    if(!pending.length)return;
    const run=()=>{for(const wake of pending)wake();};
    if(defer)setImmediate(run);else run();
  }
}
// Board changes are derived from accepted moves and their returned meeples.
// Any incomplete history falls back to the full snapshot.
export function boardPatch(session,from){
  const revision=session.revision;
  if(!Number.isInteger(from)||from<0||from>=revision)return null;
  const rows=session.history.slice(from);
  if(rows.length!==revision-from)return null;
  const changed=new Set();
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    if(row.revision!==from+i||!Number.isInteger(row.move?.x)||!Number.isInteger(row.move?.y)||!Array.isArray(row.events))return null;
    changed.add(row.move.x+','+row.move.y);
    for(const event of row.events){
      if(event.type==='feature_scored'){
        if(!Array.isArray(event.returnedMeeples))return null;
        for(const m of event.returnedMeeples){
          if(!Number.isInteger(m.x)||!Number.isInteger(m.y))return null;
          changed.add(m.x+','+m.y);
        }
      }
    }
  }
  const patch={};
  for(const key of changed){const tile=session.state.board[key];if(!tile)return null;patch[key]=tile;}
  return {baseRevision:from,boardPatch:patch};
}

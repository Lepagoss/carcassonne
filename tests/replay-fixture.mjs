import {adjustedResults} from '../online/gameplay.mjs';
import {createSession,submitCommand,getPublicState,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js';
export function make(seed,n,stop=Infinity){
  let s=createSession({players:Array.from({length:n},(_,i)=>({name:'P'+i})),seed});
  const snapshots=[getPublicState(s)],penalties=[];
  while(s.state.phase==='playing'&&s.revision<stop){
    const places=getValidPlacements(s.state),p=places[(s.revision*7+seed)%places.length],spots=getValidMeepleSpots(s.state,p);
    const move={...p,meeple:spots.length&&s.revision%3!==0?spots[0]:null};
    s=submitCommand(s,s.state.players[s.state.currentPlayerIndex].id,{type:'move',revision:s.revision,id:'test-'+s.revision,move});
    penalties.push(s.revision%9===0?2:0);snapshots.push(getPublicState(s));
  }
  return {s,snapshots,penalties};
}
export function exported(room){
  return {...getPublicState(room.session),...adjustedResults(room),technicalResult:room.forfeit||null};
}
export function history(room){return room.session.history.map(({revision,playerId,move,events})=>({revision,playerId,move,events:[...events,...(room.turnPenalties?.[revision]?[{type:'time_penalty',playerId,points:room.turnPenalties[revision]}]:[])]}));}

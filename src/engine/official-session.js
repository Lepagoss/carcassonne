// Experimental ruleset session; no server wiring and no change to legacy v1 saves.
import { createOfficialBaseGame, applyMove } from "./game.js";
import { getRemainingTiles } from "./analytics.js";
import { tileDefinitions } from "./tile-registry.js";
import { OFFLINE_ENGINE_VERSION } from "./official-profile.js";
export function createOfficialSession({edition,expansions=[],players,seed=Math.random().toString(36)}){
 if(typeof seed!=="string"&&typeof seed!=="number")throw new RangeError("Invalid seed");
 const state=createOfficialBaseGame({edition,expansions,players,seed});
 return {initial:{edition,expansions:[...expansions],players:state.players.map(({name,id,color})=>({name,id,color})),seed},state,history:[]};
}
export function submitOfficialMove(session,actor,move){
 if(session.state.players[session.state.currentPlayerIndex].id!==actor)throw new RangeError("Not your turn");
 const state=applyMove(session.state,move);
 return {...session,state,history:[...session.history,{actor,move:structuredClone(move)}]};
}
export function saveOfficialSession(session){
 return JSON.stringify({format:2,engine:OFFLINE_ENGINE_VERSION,initial:session.initial,history:session.history});
}
export function replayOfficialSession(json,through){
 const saved=JSON.parse(json);
 if(saved?.format!==2||saved.engine!==OFFLINE_ENGINE_VERSION||!saved.initial||!Array.isArray(saved.history)||saved.history.length>512)throw new RangeError("Invalid official save");
 const n=through??saved.history.length;
 if(!Number.isInteger(n)||n<0||n>saved.history.length)throw new RangeError("Invalid revision");
 let result=createOfficialSession(saved.initial);
 const max=[...tileDefinitions(result.state).values()].reduce((n,t)=>n+t.count,0)-1-(result.state.river?1:0);
 if(saved.history.length>max)throw new RangeError("History exceeds manifest");
 for(const {actor,move} of saved.history.slice(0,n))result=submitOfficialMove(result,actor,move);
 return result;
}
export function publicOfficialState(session){
 const {deck,river,discardedTiles,...state}=session.state;
 return structuredClone({...state,remaining:getRemainingTiles(session.state),discardedTiles,
  river:river?{tip:river.tip,lastBend:river.lastBend,remaining:river.deck.length}:undefined,revision:session.history.length});
}

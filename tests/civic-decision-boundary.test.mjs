import assert from "node:assert/strict";
import {createOfficialSession,submitOfficialMove,publicOfficialState,saveOfficialSession,replayOfficialSession} from "../src/engine/official-session.js";
import {getValidPlacements} from "../src/engine/placements.js";
import {getOfficialSheepOptions} from "../src/engine/game.js";

// Leave a hole east of the start for a legal Abbey. Use only public moves.
function distance(p){return Math.abs(p.x-1)+Math.abs(p.y);}
for(const classic of [true,false])for(const ferries of [true,false])for(let n=2;n<=6;n++){
 const players=Array.from({length:n},(_,i)=>({id:"p"+i,name:"Player "+i}));
 let session=createOfficialSession({
  edition:classic?"classic-2.1":"modern-2025",players,seed:4,
  expansions:[classic?"abbey-mayor":"messengers-mayors",
   ferries?"ferries":classic?"hills-sheep":"sheep-shepherds",
   ...(classic?["count-king-robber"]:[]),...(n===6?["inns-cathedrals"]:[])],
  classicSixMode:classic?"king-robber":null,experimentalClassicAbbeyEnd:classic,
  experimentalModernCivic:!classic,experimentalFerries:ferries,experimentalSheep:!ferries
 });
 let selected=false,interacted=false;
 while(!selected){
  assert.ok(session.history.length<180);
  const s=session.state,actor=publicOfficialState(session).decisionActorId;
  const civic=s.civic?.pending,ferry=s.ferries?.pending,sheep=getOfficialSheepOptions(s);
  let action;
  if(civic?.kind==="personal"){
   if(!interacted){
    session=submitOfficialMove(session,actor,{usePersonal:false});
    continue;
   }
   const pos=civic.options[0];
   const saved=saveOfficialSession(session);
   assert.throws(()=>submitOfficialMove(session,actor,{usePersonal:true,...pos,rotation:0}),/Civic decision required/);
   assert.equal(saveOfficialSession(session),saved);
   const invalid=JSON.parse(saved);
   invalid.history.push({actor,move:{usePersonal:true,...pos}});
   assert.throws(()=>replayOfficialSession(JSON.stringify(invalid)),/Civic decision required/);
   action={usePersonal:true};
   selected=true;
  }else if(ferry)action={ferryAction:ferry.kind==="place"?{pair:ferry.options[0]}:{moves:[]}};
  else if(sheep)action={sheepFollower:{meeple:null}};
  else if(civic?.kind==="follower")action={civicFollower:{}};
  else action=getValidPlacements(s).filter(distance).sort((a,b)=>distance(a)-distance(b))[0];
  if(ferry||sheep)interacted=true;
  if(civic?.kind==="follower")assert.throws(()=>submitOfficialMove(session,actor,{...action,meeple:null}),/Civic decision required/);
  session=submitOfficialMove(session,actor,action);
 }
 const state=session.state,actor=publicOfficialState(session).decisionActorId;
 assert.equal(state.civic.selectedPersonal,true);
 const placement=getValidPlacements(state)[0];
 const placed=submitOfficialMove(session,actor,placement);
 assert.equal(placed.state.board[placement.x+","+placement.y].tileId,state.currentTileId);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(placed)).state,placed.state);
}

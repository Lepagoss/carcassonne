import assert from "node:assert/strict";
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {getValidPlacements,getValidMeepleSpots,getOfficialJoustNominationOptions} from "../src/engine/index.js";
import {joustRevealOptions} from "../src/engine/joust-protocol.js";
import {tournamentValue,tournamentSetup} from "../src/engine/joust-rules.js";
import {offlineProfile} from "../src/engine/official-profile.js";
import {seededRandom} from "../src/engine/deck.js";

function config(n,inns){
 return {edition:"modern-2025",seed:19,experimentalFerries:true,experimentalJousts:true,
  expansions:["jousts-crests","ferries",...(inns?["inns-cathedrals"]:[])],
  players:Array.from({length:n},(_,i)=>({id:"p"+i,name:"P"+i}))};
}
let games=0,lakes=0,moves=0,reveals=0,prizes=0;
for(const classic of [false,true])for(let n=2;n<=6;n++)for(const inns of n===6?[true]:[false,true]){
 const options=config(n,inns),rand=seededRandom("ferry-joust"+n),pick=a=>a[Math.floor(rand()*a.length)];
 if(classic){
  options.edition="classic-2.1";
  options.expansions[0]="count-king-robber";
  options.classicSixMode="king-robber";
  delete options.experimentalJousts;
 }
 assert.equal(offlineProfile({...options,playerCount:n}).trainingEligible,false);
 let session=createOfficialSession(options);
 const j=session.state.joust;
 if(classic)assert.equal(j,undefined);
 else{
  const setup=tournamentSetup(n,inns?26:8);
  if(inns)assert.equal(j.stacks.length,[10,6,6,4,3][n-2]);
  assert.equal(j.stacks.length,setup.stacks);
  assert.equal(j.crownRole,setup.crownRole);
  assert.equal(j.stacks[1].prizes.length,setup.prizes);
 }
 while(session.state.phase==="playing"){
  assert.ok(session.history.length<500);
  const s=session.state,view=publicOfficialState(session),actor=view.decisionActorId;
  const ferry=s.ferries.pending;
  let action;
  if(ferry){
   if(!classic){
    assert.equal(s.joust.pending,null);
    assert.ok(view.joust.nominations.every(m=>m.emblem===undefined));
   }
   if(ferry.kind==="place"){
    action={ferryAction:{pair:pick(ferry.options)}};
    lakes++;
   }else{
    const {x,y,options}=pick(ferry.candidates);
    action={ferryAction:{moves:[{x,y,pair:pick(options)}]}};
    moves++;
   }
  }else if(s.joust?.pending){
   action={joustReveal:pick(joustRevealOptions(s,actor).options)};
   reveals++;
  }else{
   const p=pick(getValidPlacements(s));
   action={...p,meeple:null};
   if(s.joust?.prizeActive)prizes++;
   else action.meeple=pick(getValidMeepleSpots(s,p))??null;
   const nom=!classic&&pick(getOfficialJoustNominationOptions(s,p,actor));
   if(nom)action.joustNomination={...nom,emblem:pick(nom.emblems)};
  }
  session=submitOfficialMove(session,actor,action);
 }
 if(classic){
  const {count,players,finalBreakdown}=session.state;
  for(const marker of ["king","robber"])for(const p of players){
   const bonus=finalBreakdown[p.id][marker];
   if(count[marker]?.playerId===p.id)assert.ok(bonus>0);
   else assert.equal(bonus,0);
  }
 }else assert.ok(session.state.joust.finalResolved);
 assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);
 games++;
}
assert.ok(lakes&&moves&&reveals&&prizes);
console.log({games,lakes,moves,reveals,prizes});

// Extend the south arm and nominate the western traveller. Rerouting
// east detaches the western arm. With a closed west end it scores instead.
for(const closed of [false,true]){
 const session=createOfficialSession(config(2,false)),s=session.state;
 const traveller={playerId:"p0",type:"road",segmentId:"r1",uid:"joust-1"};
 s.board={
  "0,0":{x:0,y:0,tileId:"MFERH",rotation:0,ferryPair:["r3","r4"],meeple:null},
  "-1,0":{x:-1,y:0,tileId:closed?"A":"U",rotation:closed?3:1,meeple:traveller}
 };
 s.currentTileId="U";
 s.players[0].meeplesLeft--;
 s.ferries.supply=7;
 s.joust.nextFollowerUid=2;
 s.joust.stacks[1].landRemaining+=s.joust.stacks[0].landRemaining;
 s.joust.stacks[0].landRemaining=0;
 const placement={x:0,y:1,rotation:0,meeple:null};
 const [target]=getOfficialJoustNominationOptions(s,placement,"p0");
 const pending=submitOfficialMove(session,"p0",{...placement,joustNomination:{...target,emblem:5}});
 assert.equal(pending.state.ferries.pending.kind,"reposition");
 assert.equal(tournamentValue(pending.state,pending.state.joust.nominations[0]),8);
 const rerouted=submitOfficialMove(pending,"p0",{ferryAction:{moves:[{x:0,y:0,pair:["r2","r3"]}]}}).state;
 if(closed){
  assert.equal(rerouted.players[0].score,2);
  assert.equal(rerouted.players[0].meeplesLeft,7);
  assert.equal(rerouted.joust.nominations.length,0);
  assert.ok(rerouted.joust.emblemsByPlayer.p0.includes(5));
 }else{
  const [nom]=rerouted.joust.nominations;
  assert.equal(nom.uid,traveller.uid);
  assert.equal(tournamentValue(rerouted,nom),7);
  assert.equal(rerouted.players[0].score,0);
  const reveal=joustRevealOptions(rerouted,"p0").options[0];
  const result=submitOfficialMove({...pending,state:rerouted},"p0",{joustReveal:reveal}).state;
  assert.equal(result.joust.lastTournament.entries[0].value,7);
  assert.equal(result.joust.lastTournament.winners[0].playerId,"p0");
 }
}

// Format 2 histories captured on 7359ceb before enabling this combination.
for(const classic of [true,false]){
 const initial={edition:classic?"classic-2.1":"modern-2025",seed:19,
  players:[{name:"A",id:"a",color:"#2563eb"},{name:"B",id:"b",color:"#dc2626"}],
  ...(classic?{expansions:["count-king-robber","ferries"],classicSixMode:"king-robber",experimentalFerries:true}:
    {expansions:["jousts-crests"],experimentalJousts:true})};
 const coords=classic?[[0,-1,2],[0,-2,0],[0,-3,0]]:[[0,-1,0],[1,-1,0],[1,-2,0]];
 const history=coords.map(([x,y,rotation],i)=>({actor:i===1?"b":"a",move:{x,y,rotation,meeple:null}}));
 const saved={format:2,engine:"official-offline-v2.23",initial,history};
 const replay=replayOfficialSession(JSON.stringify(saved));
 assert.equal(replay.state.currentTileId,classic?"C":"B");
 assert.deepEqual(replay.history,history);
 saved.history.push({actor:"b",move:{ferryAction:{moves:[]}}});
 assert.throws(()=>replayOfficialSession(JSON.stringify(saved)),/No ferry decision pending/);
}
for(const extra of ["count-king-robber","traders-builders"]){
 const bad=config(2,false);
 bad.expansions.push(extra);
 assert.throws(()=>createOfficialSession(bad));
 assert.throws(()=>offlineProfile({...bad,playerCount:2}));
}

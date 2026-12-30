import assert from "node:assert/strict";
import { canRecallAbbot } from "../src/engine/game.js";
import { createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState } from "../src/engine/official-session.js";
import { getValidPlacements,getValidMeepleSpots,previewMove } from "../src/engine/index.js";
for(const edition of ["classic-2.1","modern-2025"])for(const expansions of [[],["abbot"],["river"],["river","abbot"]]){
 let s=createOfficialSession({edition,expansions,seed:42});
 let i=0;
 while(s.state.phase==="playing"){
  const actor=s.state.players[s.state.currentPlayerIndex];
  const options=getValidPlacements(s.state);
  const place=options[(i*13)%options.length]; const spots=getValidMeepleSpots(s.state,place);
  const meeple=spots.find(x=>x.piece==="abbot")??(spots.length&&i%2===0?spots[0]:null);
  const action={...place,meeple};
  if(!meeple&&canRecallAbbot(s.state,place))action.recallAbbot=true;
  const before=publicOfficialState(s);
  // Public snapshot has no deck/seed. Preview must not depend on either the
  // hidden card order or whether any hidden cards are actually placeable.
  const scrambled={...s.state,deck:[...s.state.deck].reverse(),river:s.state.river?{...s.state.river,deck:[...s.state.river.deck].reverse()}:undefined};
  assert.deepEqual(previewMove(s.state,action),previewMove(scrambled,action));
  assert.deepEqual(previewMove(s.state,action),previewMove(before,action));
  assert.equal(previewMove(before,action).events.some(e=>e.type==="game_finished"),false);
  s=submitOfficialMove(s,actor.id,action);i++;
  const view=publicOfficialState(s);
  assert.ok(!("deck" in view));
  if(view.river)assert.ok(!("deck" in view.river));
  assert.ok(!("initial" in view));
 }
 const replay=replayOfficialSession(saveOfficialSession(s));
 assert.deepEqual(replay,s);
 assert.equal(replayOfficialSession(saveOfficialSession(s),5).history.length,5);
 assert.throws(()=>replayOfficialSession(saveOfficialSession(s),999),RangeError);
 const old=JSON.parse(saveOfficialSession(s));delete old.engine;
 assert.throws(()=>replayOfficialSession(JSON.stringify(old)),RangeError);
}
console.log("Official v2 offline save/replay: 8 profiles, full games and hidden deck checks.");

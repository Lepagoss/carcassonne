import assert from "node:assert/strict";
import {createOfficialSession,submitOfficialMove} from "../src/engine/official-session.js";
import {getValidPlacements,getOfficialTowerOptions} from "../src/engine/index.js";
import {followersAt} from "../src/engine/pieces.js";
import {seededRandom} from "../src/engine/deck.js";
import {registerTowerFoundation} from "../src/engine/tower-rules.js";
assert.throws(()=>createOfficialSession({edition:"modern-2025",expansions:["towers-thieves"]}),RangeError);
const hits=[];
for(const withRiver of [false,true])for(const seed of [0,1,2]){
 let s=createOfficialSession({edition:"modern-2025",expansions:["towers-thieves",...(withRiver?["river"]:[])],players:[{name:"a"},{name:"b"}],seed,experimentalTowerSupply:true});
 let rng=seededRandom(seed),n=0;
 while(s.state.phase==="playing"&&n++<100){
  const st=s.state,actor=st.tower.pending?.actorId??st.players[st.currentPlayerIndex].id;
  if(st.tower.pending){s=submitOfficialMove(s,actor,{towerGrowth:st.tower.pending.options.slice(0,st.tower.pending.count)});continue;}
  const opts=getValidPlacements(st),placement=opts[Math.floor(rng()*opts.length)],towers=Object.values(st.board).filter(x=>x.towerFoundation),watch=towers.some(t=>followersAt(t).some(m=>m.type==="tower"));
  let action={...placement,meeple:null};
  // Keep the last foundation out until the shared floors have all grown.
  if(towers.length>=(withRiver?5:4)&&st.towerDeck.length&&st.tower.floorsLeft>0&&!watch){
   for(const p of opts){const available=getOfficialTowerOptions(st,p).watchmen.filter(w=>!followersAt(st.board[w.x+","+w.y]).some(m=>m.type==="tower"));if(available.length){action={...p,meeple:null,towerAction:{kind:"watch",...available[0]}};break;}}
  }
  s=submitOfficialMove(s,actor,action);
  if(s.state.tower.emptyFoundationFallbacks){
   const exhausted=s.state;assert.equal(exhausted.tower.floorsLeft,0);
   const zero=Object.values(exhausted.board).find(c=>c.towerFoundation&&c.towerHeight===0);
   assert.ok(zero);
   const strict=structuredClone(exhausted);strict.tower.experimentalSupply=false;
   delete strict.board[zero.x+","+zero.y].towerFoundation;
   assert.throws(()=>registerTowerFoundation(strict,zero),{code:"TOWER_MANDATORY_FLOOR_UNAVAILABLE"});
   hits.push({withRiver,seed,turn:exhausted.turnNumber});break;
  }
 }
}
assert.equal(hits.length,6);
console.log("Six reproducible mandatory-foundation supply conflicts:",hits);

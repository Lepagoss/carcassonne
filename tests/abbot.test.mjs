import assert from "node:assert/strict";
import { canRecallAbbot } from "../src/engine/game.js";
import { createOfficialBaseGame, applyMove, getValidPlacements, getValidMeepleSpots } from "../src/engine/index.js";
import { BASE_WITH_GARDENS } from "../src/engine/tile-registry.js";
const cfg={edition:"classic-2.1",expansions:["abbot"],seed:14};
assert.equal(BASE_WITH_GARDENS.reduce((a,t)=>a+t.count,0),72);
assert.equal(BASE_WITH_GARDENS.filter(t=>t.garden).length,8);
const base=createOfficialBaseGame(cfg);
assert.equal(base.players[0].abbotLeft,1);
const cell=(tileId,x,y,meeple=null)=>({tileId,x,y,rotation:0,meeple});
let state={...base,board:{"0,0":cell("B",0,0)},currentTileId:"E.g",deck:["B","B","B"]};
let place={x:1,y:0,rotation:0};
const spots=getValidMeepleSpots(state,place);
assert.ok(spots.some(s=>s.type==="garden"&&s.piece==="abbot"));
assert.throws(()=>applyMove(state,{...place,meeple:{type:"garden",segmentId:"garden"}}),{code:"INVALID_MEEPLE_SEGMENT"});
state=applyMove(state,{...place,meeple:{type:"garden",segmentId:"garden",piece:"abbot"}});
assert.equal(state.players[0].abbotLeft,0); assert.equal(state.players[0].meeplesLeft,7);
assert.equal(state.board["1,0"].meeple.piece,"abbot");
state=applyMove(state,{x:2,y:0,rotation:0});
assert.throws(()=>applyMove(state,{x:1,y:1,rotation:0,meeple:{type:"monastery",segmentId:"monastery"},recallAbbot:true}),{code:"INVALID_ABBOT_RECALL"});
state=applyMove(state,{x:1,y:1,rotation:0,recallAbbot:true});
assert.equal(state.players[0].score,4);assert.equal(state.players[0].abbotLeft,1);
assert.equal(state.board["1,0"].meeple,null);
assert.equal(state.lastEvents.find(e=>e.type==="abbot_recalled").points,4);
// Completion of a garden and a monastery: return independent piece once, not a standard follower.
for(const [id,type] of [["E.g","garden"],["B","monastery"]]){
 const board={};
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)if(x||y)if(x!==1||y!==1)board[x+","+y]=cell("B",x,y);
 board["0,0"]=cell(id,0,0,{type,segmentId:type,piece:"abbot",playerId:"p1"});
 if(id==="E.g")board["0,-1"]={...cell("E",0,-1),rotation:2};
 const s={...structuredClone(base),board,currentTileId:"B",deck:["B"]};
 s.players[0].abbotLeft=0;
 const modern={...s,ruleset:{...s.ruleset,edition:"modern-2025"}};
 assert.throws(()=>applyMove(modern,{x:1,y:1,rotation:0,recallAbbot:true}),{code:"INVALID_ABBOT_RECALL"});
 const next=applyMove(s,{x:1,y:1,rotation:0});
 assert.equal(next.players[0].score,9);assert.equal(next.players[0].abbotLeft,1);assert.equal(next.players[0].meeplesLeft,7);
 assert.equal(next.board["0,0"].meeple,null);
}
// Abbot placement remains available if all standard pieces are used.
const noNormal={...structuredClone(base),board:{"0,0":cell("B",0,0)},currentTileId:"B"};
noNormal.players[0].meeplesLeft=0;
assert.deepEqual(getValidMeepleSpots(noNormal,{x:1,y:0,rotation:0}),[{type:"monastery",segmentId:"monastery",piece:"abbot"}]);
let games=0,placements=0,recalls=0;
for(const edition of ["classic-2.1","modern-2025"])for(const river of [false,true])for(let n=2;n<=5;n++)for(let seed=0;seed<10;seed++){
 let s=createOfficialBaseGame({edition,expansions:river?["river","abbot"]:["abbot"],players:Array.from({length:n},(_,i)=>({name:"P"+i})),seed});
 let move=0;
 while(s.phase==="playing"){
  const choices=getValidPlacements(s);
  const place=choices[(seed*13+move*17)%choices.length];
  const spots=getValidMeepleSpots(s,place);
  const p=s.players[s.currentPlayerIndex];
  const abbot=spots.find(x=>x.piece==="abbot");
  let action={};
  if(abbot){action.meeple=abbot;placements++;}
  else if(canRecallAbbot(s,place)&&(seed+move)%5===0){action.recallAbbot=true;recalls++;}
  else if(spots.length&&(seed+move)%2===0)action.meeple=spots[(seed+move)%spots.length];
  s=applyMove(s,{...place,...action});move++;
  for(const p of s.players){
    const owned=Object.values(s.board).filter(t=>t.meeple?.playerId===p.id);
    assert.equal(p.abbotLeft+owned.filter(t=>t.meeple.piece==="abbot").length,1);
    assert.equal(p.meeplesLeft+owned.filter(t=>t.meeple.piece!=="abbot").length,7);
  }
  assert.ok(move<=82);
 }
 assert.equal(Object.keys(s.board).length+s.discardedTiles.length,river?83:72);
 assert.ok(s.winnerIds.length);games++;
}
console.log("Abbot: "+games+" complete games; "+placements+" placements; "+recalls+" recalls.");

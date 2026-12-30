import assert from "node:assert/strict";
import {createOfficialBaseGame,createGame,applyMove,getValidPlacements,getValidMeepleSpots,getRemainingTiles,getFeatureInfo} from "../src/engine/index.js";
import {CLASSIC_INNS,MODERN_INNS} from "../data/tiles-inns.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {scoreCompleted} from "../src/engine/scoring.js";
import {canRecallAbbot} from "../src/engine/game.js";
import {createOfficialSession,submitOfficialMove,replayOfficialSession,saveOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
const editions=["classic-2.1","modern-2025"];
const inns=["inns-cathedrals"];
const cell=(tileId,x,y,rotation=0,meeple=null)=>({tileId,x,y,rotation,meeple});
const piece=(playerId,type,segmentId,big=false)=>({playerId,type,segmentId,...(big?{piece:"big"}:{})});
assert.equal(CLASSIC_INNS.length,18);
assert.equal(MODERN_INNS.length,24);
assert.equal(MODERN_INNS.filter(t=>t.expansion==="river").length,1);
for(const [manifest,innCount] of [[CLASSIC_INNS,6],[MODERN_INNS,8]]){
 assert.equal(manifest.filter(t=>t.roads.some(r=>r.inn)).length,innCount);
 assert.equal(manifest.filter(t=>t.cities.some(c=>c.cathedral)).length,2);
 for(const tile of manifest){
   const ports=tile.fields.flatMap(f=>f.ports);
   assert.equal(new Set(ports).size,ports.length);
   for(const d of "NESW"){
     assert.equal(ports.filter(p=>p.startsWith(d)).length,tile.edges[d]==="C"?0:2,tile.id+d);
     assert.equal(tile.roads.filter(r=>r.edges.includes(d)).length,tile.edges[d]==="R"?1:0);
     assert.equal(tile.cities.filter(c=>c.edges.includes(d)).length,tile.edges[d]==="C"?1:0);
   }
   for(const field of tile.fields)for(const id of field.touchesCities)assert.ok(tile.cities.some(c=>c.id===id));
 }
}
assert.throws(()=>createGame({players:Array.from({length:6},(_,i)=>({name:"P"+i}))}),{code:"INVALID_PLAYERS"});
assert.throws(()=>createOfficialBaseGame({edition:editions[0],players:Array.from({length:6},(_,i)=>({name:"P"+i}))}),RangeError);
assert.equal(createOfficialBaseGame({edition:editions[0],expansions:inns,players:Array.from({length:6},(_,i)=>({name:"P"+i}))}).players.length,6);
for(const edition of editions){
 const prefix=edition===editions[0]?"CI":"MI";
 const s=createOfficialBaseGame({edition,expansions:inns,seed:1});
 assert.equal(s.players[0].bigLeft,1);
 s.board={"0,0":cell(prefix+"A",0,0,0,piece("p1","road","r1",true))};
 s.players[0].bigLeft=0;
 const partial=getFeatureInfo(s,{x:0,y:0,segmentId:"r1"});
 assert.equal(partial.points,edition===editions[0]?0:1);
 assert.equal(partial.counts.p1,2);
 s.board["-1,0"]=cell("A",-1,0,3,piece("p2","road","r1"));
 s.board["0,1"]=cell("A",0,1,2,piece("p2","road","r1"));
 s.players[1].meeplesLeft=5;
 const completed=getFeatureInfo(s,{x:0,y:0,segmentId:"r1"});
 assert.equal(completed.points,6);assert.deepEqual(completed.leaderIds,["p1","p2"]);
 scoreCompleted(s);
 assert.equal(s.players[0].score,6);assert.equal(s.players[1].score,6);
 assert.equal(s.players[0].bigLeft,1);assert.equal(s.players[0].meeplesLeft,7);assert.equal(s.players[1].meeplesLeft,7);
 assert.equal(s.board["0,0"].meeple,null);

 const city=createOfficialBaseGame({edition,expansions:inns,seed:2});
 city.board={"0,0":cell(prefix+"Ka",0,0,0,piece("p1","city","c1",true))};
 assert.equal(getFeatureInfo(city,{x:0,y:0,segmentId:"c1"}).points,edition===editions[0]?0:1);
 city.board["0,-1"]=cell("E",0,-1,2);city.board["1,0"]=cell("E",1,0,3);
 city.board["0,1"]=cell("E",0,1,0);city.board["-1,0"]=cell("E",-1,0,1);
 assert.equal(getFeatureInfo(city,{x:0,y:0,segmentId:"c1"}).points,15);

 // Multiple inns and cathedrals modify the whole feature only once.
 const twoInns=createOfficialBaseGame({edition,expansions:inns,seed:3});
 twoInns.board={"0,0":cell(prefix+"A",0,0),"-1,0":cell(prefix+"B",-1,0),
   "-2,0":cell("A",-2,0,3),"0,1":cell("A",0,1,2)};
 assert.equal(getFeatureInfo(twoInns,{x:0,y:0,segmentId:"r1"}).points,8);
 const twoCat=createOfficialBaseGame({edition,expansions:inns,seed:4});
 twoCat.board={"0,0":cell(prefix+"Ka",0,0),"1,0":cell(prefix+"Kb",1,0),
  "-1,0":cell("E",-1,0,1),"2,0":cell("E",2,0,3),
  "0,-1":cell("E",0,-1,2),"1,-1":cell("E",1,-1,2),
  "0,1":cell("E",0,1),"1,1":cell("E",1,1)};
 assert.equal(getFeatureInfo(twoCat,{x:0,y:0,segmentId:"c1"}).points,24);
 // Field with a big meeple and two normal meeples is tied.
 const field=createOfficialBaseGame({edition,expansions:inns,seed:5});
 field.board={"0,0":cell("B",0,0,0,piece("p1","field","f1",true)),
  "1,0":cell("B",1,0,0,piece("p2","field","f1")),"2,0":cell("B",2,0,0,piece("p2","field","f1"))};
 assert.deepEqual(getFeatureInfo(field,{x:0,y:0,segmentId:"f1"}).leaderIds,["p1","p2"]);

 // Classic road stubs cut fields only, modern stubs are scoreable.
 const fixture={...s,board:{"0,0":cell("E",0,0)},currentTileId:prefix+"I"};
 const actions=getValidPlacements(fixture);
 const spots=getValidMeepleSpots(fixture,actions[0]);
 assert.equal(spots.some(m=>m.segmentId==="r3"),edition===editions[1]);
 assert.equal(spots.some(m=>m.segmentId==="r3"&&m.piece==="big"),edition===editions[1]);

 // Large meeple competes as two farmers and does not consume regular inventory.
 const meadow={...s,board:{"0,0":cell("B",0,0)},currentTileId:"B",deck:["B"]};
 meadow.players[0].meeplesLeft=0;
 const valid=getValidMeepleSpots(meadow,{x:1,y:0,rotation:0});
 assert.deepEqual(valid.map(x=>x.piece),["big","big"]);
 const after=applyMove(meadow,{x:1,y:0,rotation:0,meeple:valid.find(x=>x.type==="field")});
 assert.equal(after.players[0].bigLeft,0);assert.equal(after.players[0].meeplesLeft,0);
}
let games=0, replays=0, bigPlaced=0;
for(const edition of editions)for(const river of [false,true])for(const abbot of [false,true])for(let n=2;n<=6;n++)for(let seed=0;seed<5;seed++){
 const expansions=[...inns,...(river?["river"]:[]),...(abbot?["abbot"]:[])];
 let session=createOfficialSession({edition,expansions,seed,players:Array.from({length:n},(_,i)=>({name:"P"+i}))});
 const expected=[...tileDefinitions(session.state).values()].reduce((sum,t)=>sum+t.count,0)-(river?1:0);
 let moves=0;
 while(session.state.phase==="playing"){
  const s=session.state;
  const choices=getValidPlacements(s);assert.ok(choices.length);
  const place=choices[(seed*13+moves*17)%choices.length];
  const spots=getValidMeepleSpots(s,place);const p=s.players[s.currentPlayerIndex];
  const big=spots.find(x=>x.piece==="big");
  const ab=spots.find(x=>x.piece==="abbot");
  let action={};
  if(big&&(seed+moves)%3===0){action.meeple=big;bigPlaced++;}
  else if(ab)action.meeple=ab;
  else if(canRecallAbbot(s,place)&&(seed+moves)%5===0)action.recallAbbot=true;
  else if(spots.length&&(seed+moves)%2===0)action.meeple=spots[(seed+moves)%spots.length];
  session=submitOfficialMove(session,p.id,{...place,...action});moves++;
  const next=session.state;
  for(const p of next.players){
    const owned=Object.values(next.board).filter(t=>t.meeple?.playerId===p.id);
    assert.equal(p.bigLeft+owned.filter(t=>t.meeple.piece==="big").length,1);
    assert.equal(p.meeplesLeft+owned.filter(t=>!t.meeple.piece).length,7);
    if(abbot)assert.equal(p.abbotLeft+owned.filter(t=>t.meeple.piece==="abbot").length,1);
  }
  assert.ok(Object.values(getRemainingTiles(next)).every(x=>x>=0));
  assert.ok(moves<=expected-1);
 }
 const s=session.state;
 assert.equal(Object.keys(s.board).length+s.discardedTiles.length,expected);
 assert.equal(Object.values(s.board).some(t=>t.tileId==="MIT"),river&&edition===editions[1]);
 assert.ok(s.winnerIds.length);
 if(seed===0){assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);assert.equal(publicOfficialState(session).deck,undefined);replays++;}
 games++;
}
console.log("Inns & Cathedrals:",games,"complete games,",replays,"full replays,",bigPlaced,"large placements");

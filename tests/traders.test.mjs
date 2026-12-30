import assert from "node:assert/strict";
import {createOfficialBaseGame,applyMove,applyPigChoice,getValidPlacements,getValidMeepleSpots,getRemainingTiles,getScores,previewMove,getValidSpecialSpots} from "../src/engine/index.js";
import {CLASSIC_TRADERS,MODERN_TRADERS} from "../data/tiles-traders.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
import {createOfficialSession,submitOfficialMove,replayOfficialSession,saveOfficialSession,publicOfficialState} from "../src/engine/official-session.js";
import {canRecallAbbot} from "../src/engine/game.js";
const editions=["classic-2.1","modern-2025"], traders=["traders-builders"];
const cell=(tileId,x,y,rotation=0,meeple=null,special=null)=>({tileId,x,y,rotation,meeple,...(special?{special}:{})});
const m=(playerId,type,segmentId,piece)=>({playerId,type,segmentId,...(piece?{piece}:{})});
const special=(playerId,type,segmentId)=>({playerId,type,segmentId});
for(const [manifest,goods] of [[CLASSIC_TRADERS,{wine:9,grain:6,cloth:5}],[MODERN_TRADERS,{chicken:9,grain:6,cloth:5}]]){
 const count={};assert.equal(manifest.length,24);
 for(const tile of manifest){
   for(const c of tile.cities)if(c.goods)count[c.goods]=(count[c.goods]??0)+1;
   const ports=tile.fields.flatMap(f=>f.ports);
   assert.equal(new Set(ports).size,ports.length);
   for(const d of "NESW"){
     assert.equal(ports.filter(p=>p.startsWith(d)).length,tile.edges[d]==="C"?0:2,tile.id+d);
     assert.equal(tile.roads.filter(r=>r.edges.includes(d)).length,tile.edges[d]==="R"?1:0);
     assert.equal(tile.cities.filter(c=>c.edges.includes(d)).length,tile.edges[d]==="C"?1:0);
   }
   for(const f of tile.fields)for(const id of f.touchesCities)assert.ok(tile.cities.some(c=>c.id===id));
 }
 assert.deepEqual(count,goods);
}
for(const edition of editions){
 const prefix=edition===editions[0]?"CT":"MT";
 let s=createOfficialBaseGame({edition,expansions:traders,seed:1});
 assert.ok(s.players.every(p=>p.builderLeft===1&&p.pigLeft===1));
 s.board={"0,0":cell(prefix+"G",0,0,0,m("p2","city","c1")),"0,-1":cell("E",0,-1,2)};
 s.players[1].meeplesLeft=6;s.currentTileId="E";s.deck=["B","B"];
 s=applyMove(s,{x:-1,y:0,rotation:1});
 assert.equal(s.players[0].goods.grain,1);assert.equal(s.players[1].goods.grain,0);
 assert.equal(s.players[1].score,6);assert.equal(s.players[0].score,0);
 s=applyMove(s,{x:1,y:0,rotation:0});
 assert.equal(s.players[0].goods.grain,1);assert.equal(s.players[1].goods.grain,0);
 assert.equal(getScores(s).byPlayer.p1.pending.goods,10);
 assert.equal(getScores(s).byPlayer.p2.pending.goods,0);
 // Goods in an unoccupied city likewise go to the closer. No repeated collection.
 let empty=createOfficialBaseGame({edition,expansions:traders,seed:1});
 empty.board={"0,0":cell(prefix+"G",0,0),"0,-1":cell("E",0,-1,2)};empty.currentTileId="E";empty.deck=["B"];
 empty=applyMove(empty,{x:-1,y:0,rotation:1});assert.equal(empty.players[0].goods.grain,1);
 // City spanning two distinct goods-marked tiles awards both symbols to closer.
 let multi=createOfficialBaseGame({edition,expansions:traders,seed:1});
 multi.board={"0,0":cell(prefix+"G",0,0),"-1,0":cell(prefix+"G",-1,0,2),"0,-1":cell("E",0,-1,2)};
 multi.currentTileId="E";multi.deck=["B"];
 multi=applyMove(multi,{x:-1,y:1,rotation:0});assert.equal(multi.players[0].goods.grain,2);
 // Tied positive goods leaders score ten each, empty types score zero.
 empty.players[1].goods.grain=1;
 assert.equal(getScores(empty).byPlayer.p2.pending.goods,10);
}
// Classic standalone builder must occupy own existing feature; extension gives at most one bonus.
let c=createOfficialBaseGame({edition:editions[0],expansions:traders,seed:1});
c.board={"0,0":cell("A",0,0,2,m("p1","road","r1"))};c.players[0].meeplesLeft=6;c.currentTileId="U";c.deck=["B","A","U"];
assert.deepEqual(getValidSpecialSpots(c,{x:0,y:-1,rotation:0}),[{type:"builder",segmentId:"r1"}]);
assert.throws(()=>applyMove(c,{x:0,y:-1,rotation:0,special:{type:"pig",segmentId:"f1"}}),{code:"INVALID_SPECIAL_PIECE"});
c=applyMove(c,{x:0,y:-1,rotation:0,special:{type:"builder",segmentId:"r1"}});
assert.equal(c.players[0].builderLeft,0);assert.equal(c.bonusTurn,false);
c.currentPlayerIndex=0;c.currentTileId="A";
const skip=applyMove(c,{x:0,y:-2,rotation:0,takeExtraTurn:false});assert.equal(skip.bonusTurn,false);
c=applyMove(c,{x:0,y:-2,rotation:0});assert.equal(c.players[0].score,3);assert.equal(c.players[0].builderLeft,1);assert.equal(c.currentPlayerIndex,0);assert.equal(c.bonusTurn,true);
c=applyMove(c,getValidPlacements(c)[0]);assert.equal(c.bonusTurn,false);assert.equal(c.currentPlayerIndex,1);
// Even if an existing builder remains in the feature, the second extension
// cannot trigger a third tile in the same player's turn.
let noChain=createOfficialBaseGame({edition:editions[0],expansions:traders,seed:6});
noChain.board={"0,0":cell("A",0,0,2,m("p1","road","r1")),
 "0,-1":cell("U",0,-1,0,null,special("p1","builder","r1"))};
noChain.players[0].builderLeft=0;noChain.players[0].meeplesLeft=6;noChain.currentTileId="U";noChain.deck=["B","U"];
noChain=applyMove(noChain,{x:0,y:-2,rotation:0});assert.equal(noChain.bonusTurn,true);
noChain=applyMove(noChain,{x:0,y:-3,rotation:0});assert.equal(noChain.bonusTurn,false);assert.equal(noChain.currentPlayerIndex,1);assert.equal(noChain.players[0].builderLeft,0);

// Modern builder must attach to a new legal follower, then returns before bonus turn.
let b=createOfficialBaseGame({edition:editions[1],expansions:traders,seed:1});
b.board={"0,0":cell("A",0,0,2)};b.currentTileId="U";b.deck=["B","A","U"];
const roadMove={x:0,y:-1,rotation:0,meeple:{type:"road",segmentId:"r1"}};
assert.deepEqual(getValidSpecialSpots(b,roadMove),[{type:"builder",segmentId:"r1"}]);
assert.throws(()=>applyMove(b,{...roadMove,meeple:null,special:{type:"builder",segmentId:"r1"}}),{code:"INVALID_SPECIAL_PIECE"});
b=applyMove(b,{...roadMove,special:{type:"builder",segmentId:"r1"}});
assert.equal(b.players[0].builderLeft,0);assert.equal(b.bonusTurn,false);
b.currentPlayerIndex=0;b.currentTileId="A";
b=applyMove(b,{x:0,y:-2,rotation:0});assert.equal(b.players[0].builderLeft,1);assert.equal(b.bonusTurn,true);assert.equal(b.players[0].score,3);
// Big farmer can hold a modern pig; classic pig instead attaches to an
// already-owned field without consuming a normal follower.
for(const edition of editions){
 const pigFixture=createOfficialBaseGame({edition,expansions:[...traders,"inns-cathedrals"],seed:2});
 pigFixture.board={"0,0":cell("B",0,0,0,edition===editions[0]?m("p1","field","f1"):null)};
 pigFixture.currentTileId="B";pigFixture.deck=["B"];
 const move={x:1,y:0,rotation:0,...(edition===editions[1]?{meeple:{type:"field",segmentId:"f1",piece:"big"}}:{})};
 assert.deepEqual(getValidSpecialSpots(pigFixture,move),[{type:"pig",segmentId:"f1"}]);
 const after=applyMove(pigFixture,{...move,special:{type:"pig",segmentId:"f1"}});
 assert.equal(after.players[0].pigLeft,0);assert.equal(after.players[0].meeplesLeft,7);
 if(edition===editions[1])assert.equal(after.players[0].bigLeft,0);
}
// Pig trigger, clockwise decisions, no new draw until both owners have acted.
let p=createOfficialBaseGame({edition:editions[1],expansions:[...traders,"inns-cathedrals"],seed:3});
p.board={"0,0":cell("F",0,0),"-1,0":cell("E",-1,0,1),
 "0,-1":cell("B",0,-1,0,m("p1","field","f1"),special("p1","pig","f1")),
 "1,-1":cell("B",1,-1,0,m("p2","field","f1","big"),special("p2","pig","f1"))};
p.players[0].pigLeft=0;p.players[0].meeplesLeft=6;p.players[1].pigLeft=0;p.players[1].bigLeft=0;p.currentTileId="E";p.deck=["B"];
const finishCity={x:1,y:0,rotation:3};
const hidden={...p,deck:["C"]};assert.deepEqual(previewMove(p,finishCity),previewMove(hidden,finishCity));
p=applyMove(p,finishCity);assert.equal(p.currentTileId,null);assert.equal(p.players[0].score,3);assert.equal(p.players[1].score,0);
assert.deepEqual(p.pendingPigChoices.map(q=>q.actorId),["p1","p2"]);
assert.throws(()=>applyPigChoice(p,"p2",true),{code:"INVALID_PIG_CHOICE"});
assert.throws(()=>applyMove(p,{x:2,y:0,rotation:0}),{code:"PIG_CHOICE_REQUIRED"});
p=applyPigChoice(p,"p1",false);assert.equal(p.players[0].pigLeft,1);assert.ok(p.board["0,-1"].meeple);assert.equal(p.players[1].score,3);
p=applyPigChoice(p,"p2",true);assert.equal(p.players[1].bigLeft,1);assert.equal(p.players[1].pigLeft,1);assert.equal(p.board["1,-1"].meeple,null);assert.equal(p.currentTileId,"B");
// Classic pig bonus, only for majority holders; doesn't increase majority itself.
let old=createOfficialBaseGame({edition:editions[0],expansions:traders,seed:4});
old.board={"0,0":cell("F",0,0),"-1,0":cell("E",-1,0,1),"1,0":cell("E",1,0,3),
 "0,-1":cell("B",0,-1,0,m("p1","field","f1")),
 "1,-1":cell("B",1,-1,0,m("p2","field","f1")),
 "2,-1":cell("B",2,-1,0,null,special("p1","pig","f1"))};
assert.equal(getScores(old).byPlayer.p1.pending.fields,4);assert.equal(getScores(old).byPlayer.p2.pending.fields,3);
old.board["3,-1"]=cell("B",3,-1,0,m("p2","field","f1"));assert.equal(getScores(old).byPlayer.p1.pending.fields,0);

let games=0,replays=0,builders=0,pigs=0,bonuses=0,choices=0,goods=0;
for(const edition of editions)for(const river of [false,true])for(const abbot of [false,true])for(const inns of [false,true])for(let n=2;n<=(inns?6:5);n++)for(let seed=0;seed<3;seed++){
 const expansions=[...traders,...(river?["river"]:[]),...(abbot?["abbot"]:[]),...(inns?["inns-cathedrals"]:[])];
 let session=createOfficialSession({edition,expansions,seed,players:Array.from({length:n},(_,i)=>({name:"P"+i}))});
 const expected=[...tileDefinitions(session.state).values()].reduce((sum,t)=>sum+t.count,0)-(river?1:0);
 let placed=0;
 while(session.state.phase==="playing"){
  const s=session.state;
  if(s.pendingPigChoices?.length){
    const who=s.pendingPigChoices[0].actorId;
    session=submitOfficialMove(session,who,{returnFarmer:(seed+placed)%2===0});choices++;continue;
  }
  const options=getValidPlacements(s);assert.ok(options.length);
  const place=options[(seed*13+placed*17)%options.length];const spots=getValidMeepleSpots(s,place);const player=s.players[s.currentPlayerIndex];
  const normal=spots.filter(x=>x.type==="road"||x.type==="city"||x.type==="field");
  let action={...place};
  if(edition===editions[0]){
    const specials=getValidSpecialSpots(s,action);
    if(specials.length)action.special=specials[(seed+placed)%specials.length];
  }
  if(!action.special){
    const choice=normal.length?normal[(seed+placed)%normal.length]:spots[0];
    if(choice&&(seed+placed)%4!==0)action.meeple=choice;
    else if(canRecallAbbot(s,place)&&(seed+placed)%5===0)action.recallAbbot=true;
    if(edition===editions[1]){
      const specialChoices=getValidSpecialSpots(s,action);if(specialChoices.length)action.special=specialChoices[0];
    }
  }
  if(action.special){if(action.special.type==="pig")pigs++;else builders++;}
  session=submitOfficialMove(session,player.id,action);placed++;
  const next=session.state;
  if(next.bonusTurn)bonuses++;
  for(const p of next.players){
    const owned=Object.values(next.board).filter(t=>t.meeple?.playerId===p.id);
    const sp=Object.values(next.board).filter(t=>t.special?.playerId===p.id);
    assert.equal(p.builderLeft+sp.filter(t=>t.special.type==="builder").length+(next.pendingBuilder&&next.currentPlayerIndex===next.players.indexOf(p)?1:0),1);
    assert.equal(p.pigLeft+sp.filter(t=>t.special.type==="pig").length,1);
    assert.equal(p.meeplesLeft+owned.filter(t=>!t.meeple.piece).length,7);
    if(inns)assert.equal(p.bigLeft+owned.filter(t=>t.meeple.piece==="big").length,1);
    if(abbot)assert.equal(p.abbotLeft+owned.filter(t=>t.meeple.piece==="abbot").length,1);
  }
  assert.ok(Object.values(getRemainingTiles(next)).every(x=>x>=0));assert.ok(placed<=expected-1);
 }
 const s=session.state;
 assert.equal(Object.keys(s.board).length+s.discardedTiles.length,expected);
 assert.equal(Object.values(s.board).some(t=>t.tileId==="MTT"),river&&edition===editions[1]);
 for(const type of Object.keys(s.players[0].goods)){
   const total=s.players.reduce((sum,p)=>sum+p.goods[type],0);assert.ok(total<=(type==="cloth"?5:type==="grain"?6:9));goods+=total;
 }
 assert.ok(s.winnerIds.length);
 if(seed===0){assert.deepEqual(replayOfficialSession(saveOfficialSession(session)),session);assert.equal(publicOfficialState(session).deck,undefined);replays++;}
 games++;
}
assert.ok(builders>0&&pigs>0&&bonuses>0&&choices>0&&goods>0);
console.log("Traders & Builders:",games,"complete games,",replays,"full replays,",builders,"builders,",pigs,"pigs,",choices,"pig decisions,",bonuses,"bonus states,",goods,"goods");

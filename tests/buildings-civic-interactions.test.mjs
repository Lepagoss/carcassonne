import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getOfficialCivicOptions,applyMove,applyOfficialCivicFollower,applyOfficialCivicEnclosure,applyOfficialPersonalChoice,previewMove} from '../src/engine/index.js';
import {castleOptions,buildCastle,scoreClassicCastles} from '../src/engine/buildings-rules.js';
import {advanceCivicTransfers,finishCivicTransfer,barnFinalBonus,scoreBarnConnections} from '../src/engine/civic-rules.js';
import {completeBazaarPlacement} from '../src/engine/bazaar-stage.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=edition=>{const state=createOfficialBaseGame({edition,expansions:edition==='classic-2.1'?['bridges-castles-bazaars','abbey-mayor']:['castles-bridges','messengers-mayors'],experimentalBuildings:true,experimentalClassicAbbeyEnd:true,experimentalModernCivic:true,seed:1});state.civic.pending=null;return state;};
let s=fresh('classic-2.1');s.board={'0,0':p(0,0,'E',0,{playerId:'p1',type:'city',segmentId:'c1',piece:'wagon',uid:'w'}),'0,-1':p(0,-1,'E',2),'1,0':p(1,0,'A'),'1,-1':p(1,-1,'A'),'-1,0':p(-1,0,'A'),'2,0':p(2,0,'A')};s.players[0].wagonLeft=0;
let opt=castleOptions(s,{x:0,y:-1})[0];s=buildCastle(s,{x:0,y:-1},opt.cells[0],undefined,{actorId:'p1'});s.turnNumber++;
s=scoreClassicCastles(s,[{points:4,cells:[{x:1,y:0,segmentId:'r1'}]}]);assert.equal(s.players[0].wagonLeft,0);assert.equal(s.civic.transfers.length,1);s=advanceCivicTransfers(s);assert.equal(s.civic.pending.kind,'transfer');assert.ok(s.civic.pending.options.every(q=>q.x>=-1&&q.x<=1&&q.y>=-1&&q.y<=0));s=finishCivicTransfer(s,'p1',s.civic.pending.options.find(q=>q.type==='monastery'));assert.equal(s.players[0].wagonLeft,0);
// Castle counts one extra for a classic barn and for farmers scored by it.
s=fresh('classic-2.1');s.board={'0,0':p(0,0,'E',0,{playerId:'p2',type:'city',segmentId:'c1'}),'0,-1':p(0,-1,'E',2),'1,0':p(1,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'})};s.players[1].meeplesLeft-=2;
opt=castleOptions(s,{x:0,y:-1})[0];s=buildCastle(s,{x:0,y:-1},opt.cells[0],undefined,{actorId:'p2'});
s.civic.barns=[{x:1,y:1,playerId:'p1',anchor:{x:1,y:0,segmentId:'f1'}}];s.players[0].barnLeft=0;assert.equal(barnFinalBonus(s,'p1'),5);s=scoreBarnConnections(s);assert.equal(s.players[1].score,2);assert.equal(s.players[1].meeplesLeft,6);
// Abbey seals a neighboring road without adding a DSU segment; a castle
// in its fief still receives that newly completed unoccupied road's value.
s=fresh('classic-2.1');s.board={'0,0':p(0,0,'E',0,{playerId:'p1',type:'city',segmentId:'c1'}),'0,-1':p(0,-1,'E',2),'1,-1':p(1,-1,'A'),'2,0':p(2,0,'B'),'1,1':p(1,1,'B')};s.players[0].meeplesLeft--;
opt=castleOptions(s,{x:0,y:-1})[0];s=buildCastle(s,{x:0,y:-1},opt.cells[0],undefined,{actorId:'p1'});s.turnNumber++;s.currentTileId='CIV-ABBEY';s.civic.selectedPersonal=true;s.deck=['B'];
s=applyMove(s,{x:1,y:0,rotation:0});assert.equal(s.players[0].score,1);assert.equal(s.buildings.castles[0].figure,null);
// Personal Abbey is optional during a bought tile's own Builder continuation.
s=fresh('classic-2.1');s.board={'0,-1':p(0,-1,'B'),'1,0':p(1,0,'B'),'0,1':p(0,1,'B'),'-1,0':p(-1,0,'B')};s.deck=[];s.currentTileId=null;s.pendingBonus=true;
s.bazaar={host:'p2',hostBonus:false,ready:true,order:['p1','p2'],cursor:0,cards:[],awards:[{playerId:'p1',tileId:'B',cardId:0,status:'active'},{playerId:'p2',tileId:'B',cardId:1,status:'reserved'}],active:{playerId:'p1',cardId:0,mode:'award'}};
let r=completeBazaarPlacement(s);assert.equal(r.state.civic.pending.kind,'personal');assert.equal(r.state.bazaar.active.mode,'bonus');
let pass=applyOfficialPersonalChoice(r.state,'p1',false);assert.equal(pass.players[pass.currentPlayerIndex].id,'p2');assert.equal(pass.currentTileId,'B');
let abbey=applyOfficialPersonalChoice(r.state,'p1',true);assert.equal(abbey.currentTileId,'CIV-ABBEY');abbey=applyMove(abbey,{x:0,y:0,rotation:0});assert.equal(abbey.players[abbey.currentPlayerIndex].id,'p2');
// Modern staged bridge consumes exactly one token in Step 1, retains new
// road in follower options and commits the same geometry in Step 2.
s=fresh('modern-2025');s.board={'0,0':p(0,0,'A')};s.currentTileId='B';s.deck=['B','B'];
let move=getValidPlacements(s).find(q=>q.x===0&&q.y===1&&q.rotation===0&&q.bridge?.axis==='NS');assert.ok(move);
let preview=previewMove(s,move),staged=applyMove(s,move);assert.deepEqual(preview.board,staged.board);assert.equal(staged.buildings.bridgesLeft,11);
let options=getOfficialCivicOptions(staged);assert.ok(options.meeples.some(m=>m.segmentId==='bridge'));assert.equal(options.buildings.castles.length,0);assert.equal(options.buildings.barns.length,0);
s=applyOfficialCivicFollower(staged,'p1',{meeple:{type:'road',segmentId:'bridge'}});
assert.equal(s.buildings.bridgesLeft,11);assert.equal(s.board['0,1'].tileId,'B~bridge-NS');assert.equal(s.board['0,1'].meeple.segmentId,'bridge');assert.equal(s.lastMove.bridge.variantId,'B~bridge-NS');assert.equal(s.buildings.stagedBridgeRecord,undefined);
// A scarecrow becoming a farmer in Step 1 can be moved to a barn
// in the subsequent authoritative follower decision (FAQ p7).
s=fresh('modern-2025');s.board={'0,0':p(0,0,'B',0,{playerId:'p1',piece:'scarecrow',type:'field',segmentId:'f1',uid:'sc',lying:false}),'0,-1':p(0,-1,'B'),'1,0':p(1,0,'B'),'-1,0':p(-1,0,'B'),'1,1':p(1,1,'B')};s.players[0].scarecrowLeft=0;s.currentTileId='B';s.deck=['B'];
staged=applyMove(s,{x:0,y:1,rotation:0});assert.equal(staged.civic.pending.kind,'enclosure');let decision=staged.civic.pending.decisions[0];
staged=applyOfficialCivicEnclosure(staged,'p1',{source:decision.source,choice:'lie'});options=getOfficialCivicOptions(staged);
const b=options.buildings.barns.find(b=>b.x===1&&b.y===1),farmer=b.farmers.find(f=>f.uid==='sc');assert.ok(farmer);
s=applyOfficialCivicFollower(staged,'p1',{building:{kind:'barn',vertex:{x:b.x,y:b.y},farmer:{x:farmer.x,y:farmer.y,segmentId:farmer.segmentId,uid:farmer.uid}}});
assert.ok(s.board['0,0'].meeple.barnId);assert.equal(s.players[0].score,1);assert.equal(s.players[0].scarecrowLeft,0);
// Hall closes an edge without appearing as a DSU segment; castle cannot
// replace a small city that contacts that wildcard town hall.
s=fresh('modern-2025');s.board={'0,0':p(0,0,'M'),'0,-1':p(0,-1,'E',2),'-1,0':p(-1,0,'CIV-TOWN-HALL')};
assert.deepEqual(castleOptions(s,{x:0,y:-1}),[]);
console.log('Civic interaction: wagon leaves castle within fief, classic barn bonuses, auctioned-builder Abbey choice, staged bridge token conservation, same-turn scarecrow barn and hall exclusion.');

import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getValidMeepleSpots,getOfficialBuildingOptions,applyMove,previewMove,applyOfficialDragonDecision} from '../src/engine/index.js';
import {DOUBLE_LAKE_A,DOUBLE_LAKE_B} from '../data/tiles-dragon-river.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0)=>({x,y,tileId,rotation,meeple:null});
const fresh=()=>createOfficialBaseGame({edition:'modern-2025',expansions:['castles-bridges','dragon-fairy','river'],experimentalBuildings:true,experimentalDoubleRiver:true,seed:1});
let state=fresh();assert.ok([...state.river.deck,state.currentTileId].includes('MBP'));assert.ok(!state.deck.includes('MBP'));
state.board={'0,0':p(0,0,'MR4'),'-1,0':p(-1,0,'A')};
state.river={double:true,tips:[{x:0,y:0,direction:'S',axis:'S',lastBend:null}],tip:{x:0,y:0,direction:'S',axis:'S',lastBend:null},lastBend:null,deck:[]};
state.currentTileId=DOUBLE_LAKE_A;state.deck=['B'];state.fantasy.dragon=null;
let move=getValidPlacements(state).find(p=>p.x===0&&p.y===1&&p.rotation===1&&!p.flip&&p.bridge?.x===-1&&p.bridge?.y===1);assert.ok(move);
assert.throws(()=>applyMove(state,{x:move.x,y:move.y,rotation:move.rotation,flip:move.flip})); // otherwise road meets field
assert.throws(()=>applyMove(state,{...move,bridge:{x:0,y:1,axis:'EW'}}));assert.throws(()=>applyMove(state,{...move,bridge:{...move.bridge,axis:'NS'}}));
assert.ok(!getValidMeepleSpots(state,move).some(m=>m.segmentId==='bridge'));assert.deepEqual(getOfficialBuildingOptions(state,move).castles,[]);assert.deepEqual(getOfficialBuildingOptions(state,move).barns,[]);
const preview=previewMove(state,move),next=applyMove(state,move);assert.deepEqual(preview.board,next.board);
assert.equal(next.river.tip,null);assert.equal(next.board['-1,1'].tileId,DOUBLE_LAKE_B+'~bridge-EW');assert.equal(next.board['-1,1'].meeple,null);
assert.equal(next.buildings.bridgesLeft,11);assert.equal(next.buildings.pendingDoubleBridge,undefined);assert.equal(next.buildings.bridges[0].baseTileId,DOUBLE_LAKE_B);assert.equal(next.fantasy.dragon.x,-1);assert.equal(next.fantasy.dragon.y,1);
assert.ok(next.fantasy.pending);assert.equal(next.lastMove.footprint[1].tileId,DOUBLE_LAKE_B+'~bridge-EW');
// A barn eligible only at the newly placed hoard half's southern corner
// must be built and scored after the hoard orientation, not ignored as if
// only the first virtual cell were placed.
state=fresh();state.board={'0,0':p(0,0,'MR4',1),'0,1':{...p(0,1,'B'),meeple:{playerId:'p1',type:'field',segmentId:'f1'}},'0,2':p(0,2,'B'),'1,2':p(1,2,'B')};state.players[0].meeplesLeft--;
state.river={double:true,tips:[{x:0,y:0,direction:'E',axis:'E',lastBend:null}],tip:{x:0,y:0,direction:'E',axis:'E',lastBend:null},lastBend:null,deck:[]};state.currentTileId=DOUBLE_LAKE_A;state.deck=['B'];state.fantasy.dragon=null;
move={x:1,y:0,rotation:0,flip:false};const opt=getOfficialBuildingOptions(state,move).barns.find(o=>o.x===1&&o.y===2);assert.ok(opt);assert.deepEqual(opt.builtFrom,{x:1,y:1});const f=opt.farmers[0];
let barn=applyMove(state,{...move,building:{kind:'barn',vertex:{x:opt.x,y:opt.y},farmer:{x:f.x,y:f.y,segmentId:f.segmentId}}});
assert.ok(barn.fantasy.pending);assert.equal(barn.buildings.barns[0].scored,false);const decision=barn.fantasy.pending;
barn=applyOfficialDragonDecision(barn,decision.actorId,decision.options[0]);assert.equal(barn.buildings.barns[0].scored,true);assert.equal(barn.players[0].score,1);
console.log('Double River: one extra MBP, mandatory atomic bridge on hoard half, forbidden ordinary hoard traveler, stable physical alias and terminal tip.');

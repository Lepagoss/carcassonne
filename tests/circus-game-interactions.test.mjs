import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getValidMeepleSpots,getOfficialCircusOptions,applyMove,previewMove} from '../src/engine/index.js';
import {scoreCompleted} from '../src/engine/scoring.js';
import {publicObservation} from '../src/engine/official-observation.js';
const tile=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
for(const edition of ['classic-2.1','modern-2025']){
 const classic=edition==='classic-2.1',id=classic?'CCIRA':'MCIRA';let s=createOfficialBaseGame({edition,expansions:[classic?'under-big-top':'circus-artists','inns-cathedrals','abbot'],experimentalCircus:true,seed:1});
 s.board={'0,0':tile(0,0,'E',0,{playerId:'p1',type:'city',segmentId:'c1',piece:'ringmaster'}),'0,-1':tile(0,-1,'E',2,{playerId:'p2',type:'city',segmentId:'c1',piece:'big'}),'1,0':tile(1,0,id)};
 s.players[0].ringmasterLeft=0;s.players[1].bigLeft=0;scoreCompleted(s);assert.equal(s.players[0].score,2);assert.equal(s.players[1].score,4);assert.equal(s.players[0].ringmasterLeft,1);
 s.board={'0,0':tile(0,0,id)};s.currentTileId='B';s.deck=['B','B','B'];const place=getValidPlacements(s)[0];const opts=getOfficialCircusOptions(s,place);assert.ok(opts.acrobats.length);const ring=getValidMeepleSpots(s,place).find(m=>m.piece==='ringmaster');assert.ok(ring);assert.throws(()=>applyMove(s,{...place,acrobat:opts.acrobats[0],meeple:ring}));assert.deepEqual(previewMove(s,{...place,acrobat:opts.acrobats[0]}),previewMove(publicObservation(s),{...place,acrobat:opts.acrobats[0]}));s=applyMove(s,{...place,acrobat:opts.acrobats[0]});assert.equal(s.circus.acrobats.length,1);assert.equal(s.players[0].ringmasterLeft,1);
}
assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['circus-artists']}));
const sheepCircus={edition:"modern-2025",expansions:["circus-artists","sheep-shepherds"],experimentalCircus:true,seed:1};
assert.throws(()=>createOfficialBaseGame(sheepCircus));
const combined=createOfficialBaseGame({...sheepCircus,experimentalSheep:true});
assert.ok(combined.circus&&combined.sheep);
assert.throws(()=>createOfficialBaseGame({...sheepCircus,experimentalSheep:true,experimentalFerries:true,expansions:[...sheepCircus.expansions,"ferries"]}));
console.log('Ringmaster bonus independent of lost city majority; acrobat alternative exclusive; public preview equality and fail-closed unsupported combinations.');

import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,applyOfficialSheepFollower,getOfficialSheepOptions} from '../src/engine/index.js';
import {circusAudience} from '../src/engine/circus-rules.js';
const fresh=edition=>createOfficialBaseGame({edition,expansions:edition==='classic-2.1'?['under-big-top','hills-sheep']:['circus-artists','sheep-shepherds'],experimentalCircus:true,experimentalSheep:true,seed:1});
for(const edition of ['classic-2.1','modern-2025']){
 let s=fresh(edition);const id=edition==='classic-2.1'?'CCIRA':'MCIRA';s.board={'0,0':{x:0,y:0,tileId:id,rotation:0,meeple:null}};s.currentTileId='B';s.deck=['B','B','B'];const i=s.sheep.bag.findIndex(x=>x>0);[s.sheep.bag[i],s.sheep.bag[s.sheep.bag.length-1]]=[s.sheep.bag.at(-1),s.sheep.bag[i]];s=applyMove(s,{x:1,y:0,rotation:0});let o=getOfficialSheepOptions(s);
 assert.ok(o.circus.acrobats.length&&o.shepherds.length);
 assert.throws(()=>applyOfficialSheepFollower(s,'p1',{acrobat:o.circus.acrobats[0],shepherd:o.shepherds[0]}),{message:'INVALID_SHEEP_FOLLOWER'});
 const a=applyOfficialSheepFollower(s,'p1',{acrobat:o.circus.acrobats[0]});assert.equal(a.circus.acrobats.length,1);assert.equal(a.sheep.shepherds.length,0);
 const b=applyOfficialSheepFollower(s,'p1',{shepherd:o.shepherds[0]});
 assert.equal(b.sheep.shepherds.length,1);assert.equal(circusAudience(b,{x:0,y:0}).p1,edition==='classic-2.1'?0:1);
}
console.log('Sheep stage exposes Circus alternatives, rejects a second follower, and applies edition-specific audience.');

import assert from 'node:assert/strict';
import {PERFORMANCE_INVENTORY,initCircus,publicCircus,circusAudience,moveBigTop,finishCircus,acrobatPlacementOptions,placeAcrobat,pyramidScoreOptions,scorePyramid,removeAcrobat,ringmasterBonus} from '../src/engine/circus-rules.js';
const defs=new Map([['C',{circusSite:true}],['A',{acrobatSite:true}],['B',{}]]);
const tile=(x,y,tileId='B',meeple=null)=>({x,y,tileId,rotation:0,meeple});
function fresh(edition){return initCircus({ruleset:{edition},players:['p1','p2','p3'].map(id=>({id,meeplesLeft:7,score:0})),board:{'0,0':tile(0,0,'C'),'1,0':tile(1,0,'A'),'2,0':tile(2,0,'C'),'0,1':tile(0,1),'2,2':tile(2,2,'A')},turnNumber:1,currentPlayerIndex:0,lastEvents:[]},{seed:11});}
for(const edition of ['classic-2.1','modern-2025']){
 const classic=edition==='classic-2.1';let s=fresh(edition);assert.equal(s.players[0].meeplesLeft,classic?7:9);assert.equal(s.players[0].ringmasterLeft,1);assert.deepEqual([...s.circus.deck].sort(),[...PERFORMANCE_INVENTORY].sort());
 const perm=structuredClone(s);perm.circus.deck.reverse();assert.deepEqual(publicCircus(perm),publicCircus(s));
 s=moveBigTop(s,{x:0,y:0},defs);const value=s.circus.active.value;assert.equal(publicCircus(s).active.value,undefined);
 s.board['0,1'].meeple={playerId:'p1',type:'field',segmentId:'f1',piece:'big'};s.board['0,1'].special={playerId:'p1',type:'pig'};
 s.board['0,0'].meeple={playerId:'p2',type:'road',segmentId:'r1',piece:'ringmaster'};
 s.board['1,0'].extraMeeples=[{playerId:'p3',type:'tower',segmentId:'tower'}];
 s.sheep={shepherds:[{x:1,y:0,playerId:'p1'}]};s.buildings={castles:[{figure:{playerId:'p2'},cells:[{x:1,y:0},{x:2,y:0}]}],bridges:[]};
 s=placeAcrobat(s,'p1',{x:0,y:0},{x:1,y:0},{},defs);
 assert.deepEqual(circusAudience(s,{x:0,y:0}),{p1:classic?2:3,p2:classic?2:1,p3:1});s=moveBigTop(s,{x:2,y:0},defs);
 assert.equal(s.players[0].score,(classic?2:3)*value);assert.equal(s.players[1].score,(classic?2:1)*value);
 assert.ok(s.board['0,1'].meeple);assert.equal(s.circus.acrobats.length,1);assert.equal(s.circus.revealed[0].value,value);assert.equal(ringmasterBonus(s,{x:1,y:0},defs),6);
 // Reaching 3 does not cause automatic scoring; any classic player may score
 // on a later turn, modern requires an own acrobat. Two diagonal sites selectable.
 s.turnNumber++;s.currentPlayerIndex=1;s=placeAcrobat(s,'p2',{x:2,y:1},{x:1,y:0},{},defs);
 s.turnNumber++;s.currentPlayerIndex=0;s=placeAcrobat(s,'p1',{x:0,y:1},{x:1,y:0},{},defs);assert.deepEqual(pyramidScoreOptions(s,'p1'),[]);
 assert.throws(()=>placeAcrobat(s,'p1',{x:1,y:0},{x:1,y:0},{},defs));
 s.turnNumber++;s.currentPlayerIndex=2;assert.equal(pyramidScoreOptions(s,'p3').length,classic?1:0);
 if(!classic)s.currentPlayerIndex=0;const before=s.players.map(p=>p.score);s=scorePyramid(s,s.players[s.currentPlayerIndex].id,{x:1,y:0});assert.deepEqual(s.players.map((p,i)=>p.score-before[i]),[10,5,0]);assert.equal(s.circus.acrobats.length,0);
 s.currentPlayerIndex=0;s.turnNumber++;s=placeAcrobat(s,'p1',{x:0,y:0},{x:1,y:0},{},defs);s=removeAcrobat(s,s.circus.acrobats[0].uid);assert.equal(s.circus.acrobats.length,0);
 s=placeAcrobat(s,'p1',{x:0,y:0},{x:1,y:0},{},defs);const finalValue=s.circus.active.value,b=s.players[0].score;const spectators=circusAudience(s,s.circus.active).p1;s=finishCircus(s);assert.equal(s.players[0].score,b+finalValue*spectators+5);assert.equal(s.circus.active,null);assert.equal(s.circus.acrobats.length,0);assert.throws(()=>finishCircus(s));
 assert.deepEqual([...s.circus.deck,...s.circus.revealed.map(r=>r.value)].sort(),[...PERFORMANCE_INVENTORY].sort());
 let z=fresh(edition);z.buildings={bridges:[{x:1,y:0}],castles:[]};assert.equal(acrobatPlacementOptions(z,{x:0,y:0},'p1',{},defs).length,classic?0:1);
 z.fantasy={dragon:{x:1,y:0}};assert.ok(acrobatPlacementOptions(z,{x:0,y:0},'p1',{portal:true},defs).every(p=>p.x!==1||p.y!==0));assert.ok(acrobatPlacementOptions(z,null,'p1',{portal:true},defs).some(p=>p.x===2&&p.y===2));
}
console.log('Both editions: token custody/redaction, audiences, extra pieces, reusable pyramids, late scoring, portal/bridge restrictions, final order and ringmaster bonus.');

import assert from 'node:assert/strict';
import {buildFeatures,segmentKey} from '../src/engine/dsu.js';
import {initSheepState,FLOCK_INVENTORY,publicSheep,shepherdOptions,placeShepherd,growFlock,herdFlock,removeShepherd,farmerAllowedByShepherd,fieldEnclosed,sheepTurnPlan,hillTieWinners,vineyardBonus,coverHill} from '../src/engine/sheep-rules.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const edge=(N='F',E='F',S='F',W='F')=>({N,E,S,W});
const f=(id='f1',ports=['N0','N1','E0','E1','S0','S1','W0','W1'])=>({id,ports,touchesCities:[]});
const tile=(id,attrs={})=>({id,edges:edge(),cities:[],roads:[],fields:[f()],...attrs});
const c=(id,ports)=>({id,edges:['E'],cityPorts:ports});
const defs=new Map([
 ['B',tile('B')],['G',tile('G',{geese:true})],['H',tile('H',{hill:true})],['V',tile('V',{vineyard:true})],
 ['I',tile('I',{fields:[f('f1',[])]})],
 ['split-old',tile('split-old',{edges:edge('F','C'),cities:[c('c1',['E0','E1','E2']),c('c2',['E3'])],fields:[]})],
 ['split-new',tile('split-new',{edges:edge('F','C'),cities:[c('c1',['E0','E1']),c('c2',['E2','E3'])],fields:[]})],
 ['city',tile('city',{edges:edge('F','C'),cities:[{id:'c1',edges:['E']}],fields:[]})],
]);
function graph(a,b){return buildFeatures({'0,0':p(0,0,a),'1,0':p(1,0,b,2)},defs);}
let i=graph('split-old','split-old');assert.equal(i.features.size,1);assert.equal([...i.features.values()][0].segments.length,4);assert.equal([...i.features.values()][0].openEdges,0);
i=graph('split-new','split-new');assert.equal(i.features.size,2);assert.ok([...i.features.values()].every(f=>f.segments.length===2&&f.openEdges===0));
i=graph('split-new','city');assert.equal(i.features.size,1);assert.equal([...i.features.values()][0].segments.length,3);
i=buildFeatures({'0,0':p(0,0,'split-old')},defs);assert.ok([...i.features.values()].every(f=>f.openEdges===1));
const fresh=edition=>initSheepState({version:2,ruleset:{edition},currentPlayerIndex:0,turnNumber:1,players:[{id:'p1',score:0},{id:'p2',score:0}],board:{'0,0':p(0,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'}),'2,0':p(2,0,'G')},deck:['B','V'],lastEvents:[]},{seed:'test'});
function force(s,value){const idx=s.sheep.bag.indexOf(value);assert.ok(idx>=0);s.sheep.bag.push(...s.sheep.bag.splice(idx,1));return s;}
function conserve(s){
 assert.deepEqual([...s.sheep.bag,...s.sheep.shepherds.flatMap(h=>h.tokens)].sort((a,b)=>a-b),FLOCK_INVENTORY.slice().sort((a,b)=>a-b));
 for(const p of s.players)assert.equal(p.shepherdLeft+s.sheep.shepherds.filter(h=>h.playerId===p.id).length,1);
 const view=publicSheep(s);assert.equal(view.bagRemaining,s.sheep.bag.length);assert.equal(Object.values(view.remainingTokens).reduce((a,b)=>a+b,0),view.bagRemaining);assert.equal(view.bag,undefined);assert.equal(view.seed,undefined);assert.equal(view.coveredHillCards,undefined);
}
for(const edition of ['classic-2.1','modern-2025']){
 let s=fresh(edition);const first={x:0,y:0,segmentId:'f1'},other={x:2,y:0,segmentId:'f1'};
 assert.deepEqual(shepherdOptions(s,first,'p1',defs),[first]);s=placeShepherd(force(s,2),'p1',first,defs);assert.equal(shepherdOptions(s,first,'p2',defs).length,0);
 assert.equal(farmerAllowedByShepherd(s,first,defs),edition==='classic-2.1');
 s.currentPlayerIndex=1;s.turnNumber++;s=placeShepherd(force(s,3),'p2',other,defs);conserve(s);
 s.currentPlayerIndex=0;s.turnNumber++;const before=structuredClone(s);s.board['1,0']=p(1,0,'G');
 const plan=sheepTurnPlan(before,s,{x:1,y:0},'p1',defs);assert.deepEqual(plan.choice.options,['grow','herd']);
 const grow=growFlock(force(structuredClone(s),1),plan.choice.shepherdId,defs);conserve(grow);assert.equal(grow.sheep.shepherds.find(h=>h.playerId==='p1').tokens.reduce((a,b)=>a+b,0),3);
 let lost=growFlock(force(structuredClone(s),0),plan.choice.shepherdId,defs);assert.equal(lost.sheep.shepherds.length,0);assert.deepEqual(lost.players.map(p=>p.score),[0,0]);conserve(lost);
 let removed=removeShepherd(s,plan.choice.shepherdId,defs);assert.equal(removed.sheep.shepherds.length,1);assert.deepEqual(removed.sheep.shepherds[0].tokens,[3]);conserve(removed);
 let herded=herdFlock(s,plan.choice.shepherdId,'p1',defs);assert.deepEqual(herded.players.map(p=>p.score),edition==='classic-2.1'?[5,5]:[6,5]);conserve(herded);
 s=fresh(edition);s.board={'0,0':p(0,0,'I')};s=placeShepherd(force(s,4),'p1',first,defs);i=buildFeatures(s.board,defs);assert.ok(fieldEnclosed(s,i.features.get(i.bySegment.get(segmentKey(0,0,'f1'))),defs));
 if(edition==='modern-2025'){const after=structuredClone(s);after.turnNumber++;after.board['1,0']=p(1,0,'B');assert.deepEqual(sheepTurnPlan(s,after,{x:1,y:0},'p1',defs).choice.options,['herd']);}
 else{const original=fresh(edition);original.board={};const plan=sheepTurnPlan(original,s,{x:0,y:0},'p1',defs);assert.deepEqual(plan.autoHerd,[s.sheep.shepherds[0].id]);}
}
let s=fresh('classic-2.1');s.board={'0,0':p(0,0,'H',0,{playerId:'p1',type:'field',segmentId:'f1'}),'1,0':p(1,0,'B',0,{playerId:'p2',type:'field',segmentId:'f1'}),'0,-1':p(0,-1,'V'),'1,-1':p(1,-1,'V')};
const feature={type:'field',segments:[{x:0,y:0,segmentId:'f1'},{x:1,y:0,segmentId:'f1'}]};assert.deepEqual(hillTieWinners(s,feature,['p1','p2'],defs),['p1']);assert.deepEqual(hillTieWinners(s,feature,['p2'],defs),['p2']);
assert.equal(vineyardBonus(s,{x:0,y:0},'monastery',{complete:true},defs),6);assert.equal(vineyardBonus(s,{x:0,y:0},'monastery',{recall:true},defs),0);assert.equal(vineyardBonus(s,{x:0,y:0},'garden',{complete:true},defs),0);
s=coverHill(s,'H',defs);assert.deepEqual(s.sheep.coveredHillCards,['V']);assert.equal(s.deck.length,1);assert.ok(!JSON.stringify(publicSheep(s)).includes('coveredHillCards'));conserve(s);
s.ruleset.edition='modern-2025';assert.equal(vineyardBonus(s,{x:0,y:0},'garden',{recall:true},defs),6);assert.equal(vineyardBonus(s,{x:0,y:0},'monastery',{complete:true,final:true},defs),0);
console.log('Split-city offset and centred seams; C2/C3.1 shepherd coexistence/merge/return/wolf/cashout/closure, goose scoring, hill tiebreak/hidden card and vineyard distinctions passed.');

// Real evidence-backed abstract special seams from the #9 rulebook diagrams.
import {CLASSIC_SHEEP_EVIDENCE,MODERN_SHEEP_EVIDENCE} from '../data/tiles-sheep-evidence.js';
const physical=new Map([...CLASSIC_SHEEP_EVIDENCE,...MODERN_SHEEP_EVIDENCE,defs.get('city')].map(t=>[t.id,t]));
const real=(a,b)=>buildFeatures({'0,0':p(0,0,a),'1,0':p(1,0,b,2)},physical);
const cities=index=>[...index.features.values()].filter(f=>f.type==='city');
assert.equal(cities(real('CSHL','CSHL')).length,1);
assert.equal(cities(real('MSH-example-split-geese','MSH-example-split-vineyard')).length,2);
assert.equal(cities(real('CSHL','city')).length,1);
const splitFields=real('CSHK','CSHK'); // F seam opposite full city on both copies.
assert.equal([...splitFields.features.values()].filter(f=>f.type==='field').length,2);
assert.equal(cities(splitFields).length,2);
console.log('Verified actual #9 rulebook seam examples; partial inventory remains gated.');

import {beginSheepPlacement,sheepDecision,applySheepDecision,finishSheepFollower,finishSheepScoring} from '../src/engine/sheep-stage.js';
// A modern wolf in Step 1 returns the shepherd, so the active player can
// choose to redeploy in Step 2 on the newly continued field.
s=fresh('modern-2025');s.board={'0,0':p(0,0,'B')};s=placeShepherd(force(s,2),'p1',{x:0,y:0,segmentId:'f1'},defs);s.turnNumber++;
let old=structuredClone(s);s.board['1,0']=p(1,0,'G');s=beginSheepPlacement(old,s,{x:1,y:0},'p1',defs);assert.deepEqual(sheepDecision(s).options,['grow','herd']);
assert.throws(()=>finishSheepFollower(s,'p1',{},defs));s=applySheepDecision(force(s,0),'p1','grow',defs);
assert.equal(s.players[0].shepherdLeft,1);s=finishSheepFollower(force(s,4),'p1',{shepherd:{x:1,y:0,segmentId:'f1'}},defs);assert.equal(s.sheep.shepherds[0].tokens[0],4);
s=finishSheepScoring(s,defs);assert.equal(s.sheep.stage,undefined);conserve(s);assert.throws(()=>finishSheepScoring(s,defs));
// Classic choice is AFTER the standard follower action; automatic enclosure
// after grow is applied at Step 3 and not twice.
s=fresh('classic-2.1');s.board={'0,0':p(0,0,'B')};s=placeShepherd(force(s,3),'p1',{x:0,y:0,segmentId:'f1'},defs);s.turnNumber++;
old=structuredClone(s);s.board['1,0']=p(1,0,'B');s=beginSheepPlacement(old,s,{x:1,y:0},'p1',defs);
assert.equal(sheepDecision(s),null);s=finishSheepFollower(s,'p1',{ordinaryFollower:true,farmer:{x:1,y:0,segmentId:'f1'}},defs);
assert.deepEqual(sheepDecision(s).options,['grow','herd']);s=applySheepDecision(s,'p1','herd',defs);assert.equal(s.players[0].score,0);s=finishSheepScoring(s,defs);assert.equal(s.players[0].score,3);conserve(s);
console.log('Edition-specific decision order and same-turn modern wolf/redeploy tested; no future token exposed by decision.');
import {offlineProfile} from '../src/engine/official-profile.js';
import {createOfficialBaseGame} from '../src/engine/game.js';
for(const [edition,expansion] of [['classic-2.1','hills-sheep'],['modern-2025','sheep-shepherds']]){
 assert.throws(()=>offlineProfile({edition,expansions:[expansion],playerCount:2}));
 assert.throws(()=>createOfficialBaseGame({edition,expansions:[expansion]}));
}

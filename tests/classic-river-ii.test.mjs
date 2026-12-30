import assert from 'node:assert/strict';
import {createClassicRiverII,classicRiverIIInventory,classicRiverIIStep,classicRiverIIPlacements} from '../src/engine/classic-river-ii.js';
import {seededRandom} from '../src/engine/deck.js';
const cell=(x,y,tileId,rotation=0)=>({x,y,tileId,rotation,meeple:null});
const state=(combined=false,seed=1)=>({board:{'0,0':cell(0,0,'RIIA')},river:createClassicRiverII({combined,seed})});
const apply=(s,id,m)=>{const step=classicRiverIIStep(s,id,m);assert.ok(step,id);s.board[m.x+','+m.y]=cell(m.x,m.y,id,m.rotation);Object.assign(s.river,step);};
for(const combined of [false,true]){
 const s=state(combined);assert.equal(classicRiverIIInventory(combined).length,combined?22:12);assert.equal(s.river.deck.length,combined?21:11);assert.equal(s.river.deck[0],'RIIL');assert.equal(s.river.deck.at(-1),'RIII');
 assert.ok(!s.river.deck.includes('CR1')&&!s.river.deck.includes('CR12'));
 assert.equal(classicRiverIIStep(s,'RIIB',{x:0,y:1,rotation:0}),null);
 const move=classicRiverIIPlacements(s,'RIII')[0];apply(s,'RIII',move);assert.equal(s.river.tips.length,2);
 assert.equal(classicRiverIIPlacements(s,'RIIL').length,0);
 const lake=classicRiverIIPlacements(s,'RIIK')[0];apply(s,'RIIK',lake);assert.equal(s.river.tips.length,1);
 apply(s,'RIIL',classicRiverIIPlacements(s,'RIIL')[0]);assert.equal(s.river.tip,null);
}
// Same-direction bends and paths that would meet an existing branch are rejected.
const custom={board:{'0,0':cell(0,0,'RIIA')},river:{classicII:true,forkPlaced:true,tips:[{x:0,y:0,direction:'S',lastBend:'right'}]}};
const bends=classicRiverIIPlacements(custom,'RIIB');assert.equal(bends.length,1);const step=classicRiverIIStep(custom,'RIIB',bends[0]);assert.equal(step.tips[0].lastBend,'left');
let outcomes=[];for(const combined of [false,true]){
 let completed=0,blocked=0,volcanicBlocked=0;
 for(let seed=0;seed<300;seed++){
  const s=state(combined,seed),rand=seededRandom('river-ii-choices:'+seed);let ok=true;
  while(s.river.deck.length){const id=s.river.deck.pop(),moves=classicRiverIIPlacements(s,id);if(!moves.length){blocked++;if(id==='RIIL')volcanicBlocked++;ok=false;break;}apply(s,id,moves[Math.floor(rand()*moves.length)]);}
  if(ok){assert.equal(s.river.tips.length,0);assert.equal(Object.keys(s.board).length,combined?22:12);completed++;}
 }
 assert.equal(completed+blocked,300);assert.ok(completed>0);outcomes.push({combined,completed,blocked,volcanicBlocked});
}
console.log('Classic River II: fork, lake endpoints, combined inventory, bend and edge checks; random setup experiments (not official admission):',outcomes);

import assert from 'node:assert/strict';
import {JOUST_SETUP_DEFINITIONS} from '../data/joust-setup-graph.js';
import {MODERN_RIVER} from '../data/tiles-river.js';
import {MODERN_JOUSTS_LAND} from '../data/tiles-jousts.js';
import {joustRiverInsertionOptions,stageJoustRiverInsertion} from '../src/engine/joust-river-placement.js';
import {buildFeatures} from '../src/engine/dsu.js';
const defs=new Map([...JOUST_SETUP_DEFINITIONS,...MODERN_RIVER,...MODERN_JOUSTS_LAND].map(t=>[t.id,t]));
const dirs=['S','W','N','E'];for(let rotation=0;rotation<4;rotation++){
 const s={board:{'0,0':{x:0,y:0,tileId:'MR1',rotation,meeple:null}},river:{tip:{x:0,y:0,direction:dirs[rotation]},lastBend:null},joust:{boardInserted:false}};
 const opts=joustRiverInsertionOptions(s,'MR7',defs);assert.ok(opts.length>=1);for(const opt of opts){const next=stageJoustRiverInsertion(s,'MR7',opt,defs);assert.equal(Object.keys(next.board).length,7);assert.equal(next.joust.boardInserted,true);assert.deepEqual(next.joust.requiredBend,opt.bend);assert.deepEqual(next.river.tip,opt.straightTip);assert.equal(joustRiverInsertionOptions(next,'MR7',defs).length,0);assert.ok(buildFeatures(next.board,defs).features.size);assert.throws(()=>stageJoustRiverInsertion(s,'MR7',{...opt,bend:{...opt.bend,rotation:(opt.bend.rotation+1)%4}},defs),RangeError);}
 assert.equal(joustRiverInsertionOptions(s,'MR6',defs).length,0);
}
console.log('Tournament River insertion: both open orientations, four directions, six-cell atomic collision/edge checks, outward bend and reuse rejection.');

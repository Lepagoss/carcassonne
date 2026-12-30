import assert from 'node:assert/strict';
import {createOfficialBaseGame,getValidPlacements,getValidMeepleSpots,applyMove} from '../src/engine/index.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0)=>({x,y,tileId,rotation,meeple:null});
for(const edition of ['classic-2.1','modern-2025']){
 const classic=edition==='classic-2.1',expansion=classic?'bridges-castles-bazaars':'castles-bridges';
 let s=createOfficialBaseGame({edition,expansions:[expansion,'river'],experimentalBuildings:true,seed:1});
 assert.equal(s.deck.includes('MBP'),false);assert.equal([...s.river.deck,s.currentTileId].includes('MBP'),!classic);
 assert.equal(tileDefinitions(s).has('MBP'),!classic);if(!classic)assert.equal(tileDefinitions(s).get('MBP').fields.length,3);
 s.board={'0,0':p(0,0,classic?'CR1':'MR1')};
 if(!classic)s.board['1,1']=p(1,1,'A',1);
 s.river={tip:{x:0,y:0,direction:'S'},lastBend:null,deck:[]};s.currentTileId=classic?'CR12':'MR12';s.deck=['B','B'];
 const options=getValidPlacements(s);assert.ok(options.every(p=>p.x===0&&p.y===1));
 const option=options.find(p=>p.bridge?.x===0&&p.bridge?.y===1&&p.bridge?.axis==='EW'&&p.rotation===(classic?2:0));assert.ok(option);
 assert.ok(getValidMeepleSpots(s,option).some(p=>p.segmentId==='bridge'));
 s=applyMove(s,{...option,meeple:{type:'road',segmentId:'bridge'}});
 assert.equal(s.river.tip,null);assert.ok(s.currentTileId);
 assert.equal(s.board['0,1'].tileId,(classic?'CR12':'MR12')+'~bridge-EW');assert.equal(s.board['0,1'].meeple.segmentId,'bridge');
}
console.log('Optional MBP River inventory and both editions’ lake bridge alias terminate water correctly; off-tip variants excluded.');

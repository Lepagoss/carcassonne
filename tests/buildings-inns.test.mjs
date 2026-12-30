import assert from 'node:assert/strict';
import {createOfficialBaseGame,getFeatureInfo} from '../src/engine/index.js';
import {tileDefinitions} from '../src/engine/tile-registry.js';
const p=(x,y,tileId,rotation=0)=>({x,y,tileId,rotation,meeple:null});
for(const edition of ['classic-2.1','modern-2025']){
 const classic=edition==='classic-2.1',expansion=classic?'bridges-castles-bazaars':'castles-bridges';
 let s=createOfficialBaseGame({edition,expansions:[expansion,'inns-cathedrals'],experimentalBuildings:true,seed:1});
 // Three physical road segments including inn plus a separate bridge.
 s.board={'0,0':p(0,0,'A'),'0,1':p(0,1,'B~bridge-NS'),'0,2':p(0,2,classic?'CIB':'MIB',1),'0,3':p(0,3,'A',2)};
 const f=getFeatureInfo(s,{x:0,y:1,segmentId:'bridge'});assert.equal(f.complete,true);assert.equal(f.points,classic?8:9);
 delete s.board['0,3'];const unfinished=getFeatureInfo(s,{x:0,y:1,segmentId:'bridge'});assert.equal(unfinished.complete,false);assert.equal(unfinished.points,classic?0:3);
 if(classic){assert.equal(tileDefinitions(s).get('CBC').roads[1].inn,true);const noInn=createOfficialBaseGame({edition,expansions:[expansion],experimentalBuildings:true,seed:1});assert.equal(tileDefinitions(noInn).get('CBC').roads[1].inn,false);}
}
console.log('Classic connected bridge joins Inn multiplier; modern bridge remains 3 independently; final 0 vs 1 and decorative C2 Inns disabled correctly.');

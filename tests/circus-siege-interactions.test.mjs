import assert from 'node:assert/strict';
import {createOfficialBaseGame,getOfficialSiegeDefenseOptions} from '../src/engine/index.js';
import {defensePostOptions} from '../src/engine/siege-rules.js';
const s=createOfficialBaseGame({edition:'modern-2025',expansions:['circus-artists','sieges-defenders'],experimentalSiege:true,experimentalCircus:true,seed:1});
assert.ok(s.players.every(p=>p.meeplesLeft===11&&p.ringmasterLeft===1));
for(const role of ['road','city','field','monastery']){const base={playerId:'p1',type:role};assert.ok(defensePostOptions(s,'p1',base).length);assert.deepEqual(defensePostOptions(s,'p1',{...base,piece:'ringmaster'}),[]);}
assert.deepEqual(getOfficialSiegeDefenseOptions(s,{acrobat:{x:1,y:1}}),[]);
console.log('Additive ordinary meeple supply, no acrobat or ringmistress defense verified.');

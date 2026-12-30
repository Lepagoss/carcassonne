import assert from 'node:assert/strict';
import {coverConfigurations,planVerifiedCurriculum,curriculumGroup} from '../src/ai/expansion-curriculum.js';
import {offlineProfile} from '../src/engine/official-profile.js';
const rows=Array.from({length:1024},(_,i)=>({id:i.toString().padStart(4,'0'),factors:Object.fromEntries(Array.from({length:10},(_,j)=>['E'+j,!!(i&(1<<j))]))}));
const anchors=[0,...Array.from({length:10},(_,i)=>1<<i),1023].map(i=>i.toString().padStart(4,'0'));
const results=[];for(const strength of [2,3,4]){const r=coverConfigurations(rows,{strength,anchors});assert.equal(r.universeSize,[0,0,180,960,3360][strength]);assert.equal(r.coverage,1);assert.ok(r.selected.length<1024);results.push({strength,profiles:r.selected.length,tuples:r.covered});}
const blocked=planVerifiedCurriculum([offlineProfile({edition:'classic-2.1',playerCount:2,expansions:[]})]);assert.equal(blocked.status,'blocked-no-verified-profiles');
// Synthetic reviewed records test the planner only; they are not real approvals.
const fake=rows.slice(0,128).map(r=>({digest:BigInt(r.id).toString(16).padStart(64,'0'),trainingEligible:true,profile:{edition:'example',start:'standard',playerCount:2,expansions:Object.keys(r.factors).filter(k=>r.factors[k])}}));
const p=planVerifiedCurriculum(fake,{modules:Array.from({length:10},(_,i)=>'E'+i)});assert.equal(p.status,'planned-not-training');const groupById=Object.fromEntries(fake.map(r=>[r.digest,curriculumGroup(r.profile)]));assert.ok(!p.train.some(id=>p.holdout.some(h=>groupById[id]===groupById[h])));
console.log('Hypothetical ten independent toggles; anchored greedy covering arrays, not trained models:',results);

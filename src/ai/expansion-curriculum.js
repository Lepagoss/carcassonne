// Planning only. This module does not run self-play, promote profiles, or train.
// A ruleset is a set of toggles, not an ordering of expansion installation.
const sorted=(xs)=>[...xs].sort((a,b)=>a.localeCompare(b,'en'));
const key=(v)=>JSON.stringify(v);
function combinations(xs,n,start=0,prefix=[]){
 if(prefix.length===n)return [prefix];const out=[];
 for(let i=start;i<=xs.length-(n-prefix.length);i++)out.push(...combinations(xs,n,i+1,[...prefix,xs[i]]));return out;
}
function tuples(row,columns,groups){return groups.map(g=>key(g.map(i=>[columns[i],row.factors[columns[i]]])));}
// Greedy t-wise covering array on allowed candidates only. This is coverage
// of conditions, not proof of AI performance or a substitute for rule tests.
export function coverConfigurations(rows,{strength=3,anchors=[]}={}){
 if(!Array.isArray(rows)||!rows.length)return {selected:[],universeSize:0,covered:0,coverage:0};
 const columns=sorted(Object.keys(rows[0].factors));
 if(!Number.isInteger(strength)||strength<1||strength>columns.length||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>key(sorted(Object.keys(r.factors)))!==key(columns)))throw new RangeError('Invalid covering-array input');
 const groups=combinations(columns.map((_,i)=>i),strength),entries=rows.map(row=>({row,tuples:tuples(row,columns,groups)}));
 const universe=new Set(entries.flatMap(e=>e.tuples)),remaining=new Set(universe),selected=[],seen=new Set();
 const take=e=>{selected.push(e.row);seen.add(e.row.id);for(const t of e.tuples)remaining.delete(t);};
 for(const id of anchors){const e=entries.find(x=>x.row.id===id);if(!e)throw new RangeError('Unknown anchor');if(!seen.has(id))take(e);}
 while(remaining.size){let best=null,gain=0;for(const e of entries){if(seen.has(e.row.id))continue;let n=0;for(const t of e.tuples)if(remaining.has(t))n++;
   if(n>gain||(n===gain&&n>0&&e.row.id<best.row.id)){best=e;gain=n;}}
  if(!best||!gain)throw new Error('Uncovered feasible tuple');take(best);
 }
 return {selected,universeSize:universe.size,covered:universe.size,coverage:1};
}
// Group all seats of one edition/module/start configuration together for a
// genuinely unseen configuration holdout. Never split the same configuration
// into train and validation merely because it has a different game seed.
export function curriculumGroup(profile){return key([profile.edition,profile.start??'standard',profile.classicSixMode??null,profile.classicCountFlags??null,sorted(profile.expansions??[])]);}
export function profileFactors(profile,modules){return {edition:profile.edition,start:profile.start??'standard',classicSixMode:profile.classicSixMode??'none',countFlags:profile.classicCountFlags??'none',seats:profile.playerCount,...Object.fromEntries(modules.map(m=>[`module:${m}`,(profile.expansions??[]).includes(m)]))};}
const hash=(str)=>{let h=2166136261;for(const c of str)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
export function planVerifiedCurriculum(records,{modules=[],holdoutFraction=.15,seed='curriculum-v1',strength=3}={}){
 if(!Number.isFinite(holdoutFraction)||holdoutFraction<=0||holdoutFraction>=1)throw new RangeError('Invalid holdout fraction');
 const verified=records.filter(r=>r.trainingEligible===true&&typeof r.digest==='string'&&/^[a-f0-9]{64}$/.test(r.digest)&&r.profile);
 if(!verified.length)return {status:'blocked-no-verified-profiles',train:[],holdout:[],coverage:null};
 const uniqueGroups=new Set(verified.map(r=>curriculumGroup(r.profile)));
 // The simplest base profiles are anchors; never sacrifice the reference domain.
 const holdout=new Set([...uniqueGroups].filter(g=>{const [,,mode,,expansions]=JSON.parse(g);return expansions.length>1&&hash(seed+g)/2**32<holdoutFraction;}));
 const held=verified.filter(r=>holdout.has(curriculumGroup(r.profile))),train=verified.filter(r=>!holdout.has(curriculumGroup(r.profile)));
 if(!held.length||!train.length)return {status:'blocked-insufficient-independent-groups',train:[],holdout:[],coverage:null};
 const rows=train.map(r=>({id:r.digest,factors:profileFactors(r.profile,modules)}));
 const base=train.filter(r=>(r.profile.expansions??[]).length===0).map(r=>r.digest);
 const groups=new Map();for(const r of train){const g=curriculumGroup(r.profile);if(!groups.has(g)||r.profile.playerCount<groups.get(g).profile.playerCount)groups.set(g,r);}
 const anchors=[...base,...[...groups.values()].filter(r=>(r.profile.expansions??[]).length===1).map(r=>r.digest)];
 for(const edition of new Set(train.map(r=>r.profile.edition))){const dense=[...groups.values()].filter(r=>r.profile.edition===edition).sort((a,b)=>(b.profile.expansions??[]).length-(a.profile.expansions??[]).length||a.digest.localeCompare(b.digest))[0];if(dense)anchors.push(dense.digest);}
 const result=coverConfigurations(rows,{strength,anchors});
 return {status:'planned-not-training',train:result.selected.map(r=>r.id),holdout:held.map(r=>r.digest),coverage:{strength,trainFeasibleTuples:result.universeSize,trainCovered:result.covered,trainCandidates:train.length,holdoutGroups:holdout.size}};
}

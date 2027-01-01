import {loadGen2,championParameters} from './gen2.mjs'
import {snapshot} from './graph_io.mjs'
import {createRequire} from 'node:module'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {both,featuresFromScores}=await import(resolve('experiments/feature-cache.mjs'))
const {loadFrontierInference}=await import(resolve('experiments/frontier-infer-batched-v2.mjs'))
const {patchFieldValue}=await import(resolve('experiments/frontier-field-value-infer.mjs'))
const {fieldFeatures}=await import(resolve('experiments/frontier-field-residual-features.mjs'))
import {resolve} from 'node:path'
const [path,statesFile]=process.argv.slice(2)
const bridge=createRequire(import.meta.url)(resolve(path))
const paths=['frontier-export.json','frontier-export.bin','field-residual.json'].map(n=>'candidate/'+n)
const model=loadGen2(bridge,...paths),js=loadFrontierInference(...paths),res=JSON.parse(read(paths[2]))
const gz=f=>JSON.parse(gunzipSync(read(f)))
const states=gz(resolve(statesFile)).states
const baseline=gz('validation/dev12-native-root-expected.json.gz').rows
assert.equal(states.length,12)
const rows=gz('validation/native-two-root-exact.json.gz').rows
const w=JSON.parse(read('weights.json')),p=w.state
const W=read('experiments/residual-on-12000-search.mjs','utf8').match(/const W=\[([^\]]+)/)[1].split(',').map(Number)
const champion=championParameters(w,W)
function rank(actor,g){
 const [version,,phase,turnNumber,currentTileId,currentPlayerIndex,ps,cells]=JSON.parse(g.publicKey)
 const s={version,phase,turnNumber,currentTileId,currentPlayerIndex,players:ps.map(([id,score,meeplesLeft])=>({id,score,meeplesLeft})),board:Object.fromEntries(cells.map(([x,y,tileId,rotation,m])=>[x+','+y,{x,y,tileId,rotation,meeple:m?{playerId:m[0],type:m[1],segmentId:m[2]}:null}]))}
 const {scores,h}=both(s,actor,W),x=featuresFromScores(s,scores)[actor]
 const q=x.map((v,i)=>(v-w.mean[i])/w.scale[i])
 const dot=(a,b)=>a.reduce((z,v,i)=>z+v*b[i],0)
 const hidden=p['net.0.weight'].map((a,i)=>{const t=dot(a,q)+p['net.0.bias'][i];return t>=0?t/(1+Math.exp(-t)):t*Math.exp(t)/(1+Math.exp(t))})
 return [...x,h,dot(hidden,p['net.2.weight'][0])+p['net.2.bias'][0]]
}
const max={},key=m=>JSON.stringify([m.x,m.y,m.rotation,m.meeple?.type??null,m.meeple?.segmentId??null,null])
let count=0
function compare(k,a,b,prob=false){
 assert.equal(a.length,b.length)
 for(let i=0;i<a.length;i++){
 const d=Math.abs(a[i]-b[i]);count++;max[k]=Math.max(max[k]??0,d)
 assert(d<(prob?1e-6:2e-6)&&d<2e-6+1e-6*Math.abs(b[i]),[k,i,a[i],b[i]])
 }
}
if(process.argv.includes("--batch")){
 const {compareBatches}=await import("./batch_bench.mjs")
 const [old,ns="40,160,320",repeat="1"]=process.argv.slice(process.argv.indexOf("--batch")+1)
 const previous=loadGen2(createRequire(import.meta.url)(resolve(old)),...paths)
 compareBatches(model,previous,champion,states.slice(0,8).map(s=>({input:snapshot(s.publicState),seed:s.seed})),ns.split(",").map(Number),Number(repeat))
 process.exit(0)
}
if(process.argv.includes("--bench")){
 const {benchmark}=await import("./native_bench.mjs")
 await benchmark(model,champion,paths,states.filter(s=>rows.some(r=>r.seed===s.seed&&r.turn===s.turn)).map(s=>({...s,input:snapshot(s.publicState)})))
 process.exit(0)
}
const verify=(await import("./native_trace.mjs")).reference(paths,rank,key)
for(const {publicState:s,seed,turn} of states){
 const input=snapshot(s),out=model.predict(input),z=js.predictState(s),f=fieldFeatures(s),patch=patchFieldValue(z,f,res)
 for(const k of ['valueLogits','margin','oldLogits','placementLogits','placementProbs','valueProbs'])compare(k,out[k],z[k],k.endsWith('Probs'))
 compare('fields',out.fields,f.flat())
 compare('joint',out.joint,z.moves.map(m=>m.prob),true)
 compare('me',out.meepleLogits,z.placements.flatMap(p=>p.logits))
 compare('mp',out.meepleProbs,z.placements.flatMap(p=>p.probs),true)
 compare('patch',out.patchedLogits,patch.valueLogits)
 compare('patchM',out.patchedMargin,patch.margin)
 compare('patchP',out.patchedProbs,patch.valueProbs,true)
 compare('aux',out.fieldAuxPoints,patch.fieldAuxPoints)
 assert.equal(key(z.move),key(z.moves[out.joint.indexOf(Math.max(...out.joint))].move))
 const ref=rows.find(x=>x.seed===seed&&x.turn===turn)
 const expected=baseline.find(x=>x.seed===seed&&x.turn===turn).baseline
 const result=model.search(input,champion,seed,40,true)
 verify(s,seed,result)
 if(ref&&process.argv.includes("--extended"))for(const n of [160,320])verify(s,seed,model.search(input,champion,seed,n,true))
 let offset=0
 for(const call of result.calls)if(call[0]==='r'){
   const scores=rank(Number(call[1]),{publicKey:call.slice(2)})
   compare('rank',result.ranks.slice(offset,offset+50),scores)
   offset+=50
 }
 assert.equal(offset,result.ranks.length)
 assert.deepEqual([...result.visits],expected.actions.map(a=>a.visits))
 assert.equal(key(z.moves[result.selected[0]].move),expected.selected)
 assert.deepEqual([...result.indices].map(i=>key(z.moves[i].move)),expected.actions.map(a=>a.key))
 expected.fpuTrace.forEach((v,i)=>{
   assert.equal(expected.actions[result.trace[i*12+1]].key,v.selected)
   assert.equal(result.trace[i*12+3],v.visitsBefore)
   compare('fpu',[result.trace[i*12+2],result.trace[i*12+4]],[v.fpu,v.qBefore??-1],true)
 })
 ref?.trace.forEach((t,i)=>{
 const j=12*i,a=ref.telemetry.fpuTrace[i]
 assert.equal(result.trace[j],t.chanceSeed)
 assert.equal(ref.shortlist[result.trace[j+1]],key(t.move))
 assert.equal(result.trace[j+3],a.visitsBefore)
 assert.equal(result.replies[i],t.reply?key(t.reply):'null')
 compare('fpu',[result.trace[j+2],result.trace[j+4]],[a.fpu,a.qBefore??-1],true)
 compare('utility',result.trace.slice(j+5,j+7),t.utility,true)
 })
 console.log('N40 PASS',turn)
}
console.log(count,max)

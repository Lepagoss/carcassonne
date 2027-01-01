import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const load=name=>import(resolve(name))
const {rootActions,loadAdapter}=await load('experiments/residual-on-12000-search.mjs')
const {valueGateDeterminize,valueGateChanceSeed,valueGatePublicState,terminalCredit}=await load('experiments/frontier-value-gate-c4snapshot.mjs')
const {publicKey}=await load('experiments/chance-mcts-verified.mjs')
const {rng}=await load('experiments/value-mixed.mjs')
const {applyMove,getValidPlacements,getValidMeepleSpots}=await load('src/engine/index.js')
export function reference(paths,rank,key){
 const evaluator=loadAdapter(...paths)
 return function verify(s,seed,result){
  const n=result.trace.length/12
  const root=rootActions(s,evaluator,'candidate',seed)
  const seat=s.currentPlayerIndex
  const calls=['p'+publicKey(s)],replies=new Map(),values=new Map()
  const mean=a=>a.q[seat]/a.n
  const selected=()=>root.actions.filter(a=>a.n).sort((a,b)=>b.n-a.n||mean(b)-mean(a)||b.prior-a.prior||a.index-b.index)[0]
  const reply=state=>{
    const pub=valueGatePublicState(state)
    const random=rng(parseInt(createHash('sha256').update(JSON.stringify(['residual-on-common-reply-v1',publicKey(pub)])).digest('hex').slice(0,8),16))
    const pool=getValidPlacements(pub),options=[]
    for(let i=0;i<4&&pool.length;i++){
      const [p]=pool.splice(Math.floor(random()*pool.length),1)
      for(const meeple of [null,...getValidMeepleSpots(pub,p)])options.push({...p,meeple})
    }
    const scores=options.map(m=>{
      const k=publicKey(applyMove(pub,m))
      calls.push('r'+pub.currentPlayerIndex+k)
      return rank(pub.currentPlayerIndex,{publicKey:k}).slice(-2)
    })
    const total=options.map(()=>0)
    for(let j=0;j<2;j++){
      const v=scores.map(x=>x[j]),lo=Math.min(...v),range=Math.max(...v)-lo
      v.forEach((x,i)=>total[i]+=range<1e-12?.5:(x-lo)/range)
    }
    return options[total.indexOf(Math.max(...total))]
  }
  for(let j=0;j<n;j++){
    const fpu=root.rootValue[seat]-.12*Math.sqrt(root.actions.reduce((v,a)=>a.n?v+a.prior:v,0))
    const scores=root.actions.map(a=>(a.n?mean(a):fpu)+1.15*a.prior*Math.sqrt(j+1)/(a.n+1))
    const i=scores.indexOf(Math.max(...scores)),a=root.actions[i],at=j*12
    assert.equal(result.trace[at],valueGateChanceSeed({blockSeed:seed,turn:s.turnNumber,seat,simulation:j}))
    assert.equal(result.trace[at+1],i)
    assert.equal(result.trace[at+3],a.n)
    assert(Math.abs(result.trace[at+2]-fpu)<1e-6)
    let v=applyMove(valueGateDeterminize(root.pub,seed,j),a.move)
    let rep=null
    if(v.phase==='playing'){
      const k=publicKey(v)
      assert.equal(result.trace[at+8],+replies.has(k))
      if(!replies.has(k))replies.set(k,reply(v))
      rep=replies.get(k)
      v=applyMove(v,rep)
    }
    assert.equal(result.replies[j],rep?key(rep):'null')
    const k=publicKey(v)
    assert.equal(result.trace[at+9],+values.has(k))
    if(!values.has(k)){
      if(v.phase==='finished')values.set(k,terminalCredit(v))
      else {calls.push('v'+k);values.set(k,evaluator.evaluate(v,'residual').valueProbs)}
    }
    ++a.n
    values.get(k).forEach((x,p)=>{
      assert(Math.abs(result.trace[at+5+p]-x)<1e-6)
      a.q[p]+=x
    })
  }
  assert.equal(calls.length,result.calls.length)
  calls.forEach((k,i)=>assert(k===result.calls[i],`call ${i}`))
  root.actions.forEach((a,i)=>{
    assert.equal(a.n,result.visits[i])
    a.q.forEach((x,p)=>assert(Math.abs(result.sums[2*i+p]-x)/Math.max(1,a.n)<1e-6))
  })
  assert.equal(result.selected[0],result.indices[selected().index])
  console.log({n,calls:calls.length})
 }
}

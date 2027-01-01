import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
export async function benchmark(model,champion,paths,inputs){
  const {searchON,loadAdapter}=await import(resolve('experiments/residual-on-12000-search.mjs'))
  const js=loadAdapter(...paths)
  const times=[[],[]]
  for(let round=0;round<=5;round++)for(const {publicState:s,seed,input} of inputs){
    const tasks=[()=>searchON(s,js,{arm:'candidate',seed,trace:true}),()=>model.search(input,champion,seed,40)]
    const results=[]
    for(const i of round%2?[1,0]:[0,1]){
      const start=performance.now()
      results[i]=tasks[i]()
      if(round)times[i].push(performance.now()-start)
    }
    const [a,b]=results
    assert.equal(a.trace.length,40)
    for(const [j,t] of a.trace.entries()){
      assert.equal(b.trace[j*12],t.chanceSeed)
      const m=t.move
      assert.equal(a.shortlist[b.trace[j*12+1]],JSON.stringify([m.x,m.y,m.rotation,m.meeple?.type??null,m.meeple?.segmentId??null,null]))
    }
  }
  for(const [i,t] of times.entries()){
    t.sort((a,b)=>a-b)
    const quantile=q=>t[Math.ceil(q*t.length)-1]
    console.log({engine:i?'native':'JS',samples:t.length,p50:quantile(.5),p95:quantile(.95),rootsPerSecond:1000*t.length/t.reduce((a,b)=>a+b,0)})
  }
}

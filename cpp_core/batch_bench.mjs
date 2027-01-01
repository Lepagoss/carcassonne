import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'

export function compareBatches(model, previous, champion, roots, budgets, repeats=1) {
  assert.equal(roots.length,8)
  const run=(group,width)=>width===0
    ? group.map(r=>previous.search(r.input,champion,r.seed,r.budget))
    : model.searchBatch(group,champion,width)
  for(const width of [0,1,4,8])
    run(roots.slice(0,width||1).map(r=>({...r,budget:1})),width)
  for(const budget of budgets){
    const inputs=roots.map(r=>({...r,budget}))
    const reference=[]
    const timings=new Map()
    for(let round=0;round<repeats;round++){
      for(const width of round%2?[8,4,1]:[0,1,4,8]){
        if(!width&&round)continue
        const elapsed=timings.get(width)??[]
        timings.set(width,elapsed)
        for(let i=0;i<8;i+=width||1){
          const group=inputs.slice(i,i+(width||1))
          const start=performance.now()
          const actual=run(group,width)
          elapsed.push(performance.now()-start)
          if(!width)reference.push(...actual)
          else assert.deepEqual(actual,reference.slice(i,i+group.length),
            'N'+budget+' B'+width+' offset '+i)
        }
        const sorted=[...elapsed].sort((a,b)=>a-b)
        const q=p=>sorted[Math.ceil(p*elapsed.length)-1]
        console.log({budget,width:width||'previous',batches:elapsed.length,
          p50ms:q(.5),p95ms:q(.95),rootsPerSec:1000*(width||1)*elapsed.length/elapsed.reduce((a,b)=>a+b)})
      }
    }
  }
}

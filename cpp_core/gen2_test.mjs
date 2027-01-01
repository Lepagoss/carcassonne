import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createGame,applyMove,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js'
import {snapshot} from './graph_io.mjs'
import {layout,prepare,searchAdapter,championParameters} from './gen2.mjs'
import {rng,features} from '../experiments/value-mixed.mjs'
const bridge=createRequire(import.meta.url)(resolve(process.argv[2]))
const oracle=process.argv[3]?await import(resolve(process.argv[3])):null
const random=rng(391)
const m={schema:'frontier-policy-v1',graph_dim:129,relations:39,action_dim:19,dtype:'float32-le',offset_unit:'bytes',layer_norm_eps:1e-5,width:16,depth:4,tensors:[]}
const data=[]
for(const [name,shape] of layout(m.width,m.depth,8)){
  const count=shape.reduce((a,b)=>a*b,1)
  m.tensors.push({name,shape,dtype:m.dtype,offset:data.length*4,bytes:count*4})
  for(let i=0;i<count;i++)data.push((name.endsWith('norm.weight')||name==='old.scale'?1:0)+(random()-.5)*.24)
}
const bytes=Buffer.alloc(data.length*4)
data.forEach((v,i)=>bytes.writeFloatLE(v,4*i))
m.byteLength=bytes.length
m.sha256=createHash('sha256').update(bytes).digest('hex')
const vector=n=>Array.from({length:n},()=>random()*.2-.1)
const matrix=(n,d)=>Array.from({length:n},()=>vector(d))
const r={schema:'frontier-field-residual-v1',fieldSchema:'tilearena-field-aggregate-v1',angles:1,checkpoint:m.sha256,hidden:5,weights:[matrix(32,5),vector(5),matrix(5,3),vector(3)]}
const args=prepare(m,bytes,r)
assert.throws(()=>prepare({...m,sha256:''},bytes,r))
assert.throws(()=>prepare(m,bytes,{...r,checkpoint:''}))
const predict=oracle?.make(m,bytes,r)
const golden=oracle?[]:JSON.parse(readFileSync(new URL('gen2_golden.json',import.meta.url)))
const max={},argmax=a=>a.indexOf(Math.max(...a))
let s=createGame({seed:734}),total=0
for(let turn=1;turn<=71;turn++){
  if([1,9,23,48,70,71].includes(turn)){
    if(turn===9){
      const evaluate=searchAdapter(input=>bridge.gen2(input,...args),oracle?.rank??(()=>Float64Array.of(0,0)))
      const result=bridge.rootSearch(snapshot(s),734,40,evaluate)
      assert.equal(result.visits.reduce((a,b)=>a+b),40)
      if(!oracle){
        const params=championParameters({mean:Array(48).fill(0),scale:Array(48).fill(1),state:{
          'net.0.weight':[Array(48).fill(0)],'net.0.bias':[0],
          'net.2.weight':[[0]],'net.2.bias':[0]}},Array(7).fill(0))
        const run=debug=>bridge.nativeSearch(snapshot(s),...args,params,734,40,+debug)
        // The zero network still ranks by confirmed score when all heuristic coefficients vanish.
        const score=searchAdapter(input=>bridge.gen2(input,...args),(actor,g)=>Float64Array.of(g.state[2+2*actor],0))
        const expected=bridge.rootSearch(snapshot(s),734,40,score)
        assert.deepEqual(run(false),expected)
        const {calls,ranks,...audited}=run(true)
        assert.deepEqual(audited,expected)
        let offset=0
        for(const call of calls)if(call[0]==='r'){
          const [version,,phase,turnNumber,currentTileId,currentPlayerIndex,ps,tiles]=JSON.parse(call.slice(2))
          const players=ps.map(([id,score,meeplesLeft])=>({id,score,meeplesLeft}))
          const board=Object.fromEntries(tiles.map(([x,y,tileId,rotation,m])=>[x+','+y,
            {x,y,tileId,rotation,meeple:m?{playerId:m[0],type:m[1],segmentId:m[2]}:null}]))
          const actor=Number(call[1])
          const f=features({version,phase,turnNumber,currentTileId,currentPlayerIndex,players,board})[actor]
          assert.deepEqual([...ranks.slice(offset,offset+50)],[...f,players[actor].score,0])
          offset+=50
        }
        assert(offset>0&&offset===ranks.length)
      }
      if(oracle)oracle.verify(m,bytes,r,s,734,result)
    }
    const out=bridge.gen2(snapshot(s),...args)
    assert.equal(out.joint.length,bridge.graph(snapshot(s)).actions.length/3)
    const expected=predict?predict(s):golden.shift()
    for(const [k,v] of Object.entries(expected)){
      const a=out[k]
      assert.equal(a.length,v.length)
      for(let j=0;j<a.length;++j){
        const err=Math.abs(a[j]-v[j]);total++
        max[k]=Math.max(max[k]??0,err)
        assert(err<=(k.includes('Probs')||k==='joint'?1e-6:2e-6),[turn,k,j,a[j],v[j]].join(' '))
      }
      assert.equal(argmax(a),argmax(v),k)
    }
    if(oracle)golden.push(expected)
  }
  const pick=a=>a[Math.floor(random()*a.length)]
  const move=pick(getValidPlacements(s))
  s=applyMove(s,{...move,meeple:pick([null,...getValidMeepleSpots(s,move)])})
}
assert.deepEqual([...bridge.gen2(snapshot(s),...args).valueProbs],s.players.map(p=>s.winnerIds.includes(p.id)?1/s.winnerIds.length:0))
if(oracle)console.log(JSON.stringify(golden))
console.error({total,max})

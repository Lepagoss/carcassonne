import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {snapshot} from './graph_io.mjs'
import {createGame,applyMove,getScores,getRemainingTiles,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js'
import {shuffle} from '../src/engine/deck.js'
import {rng,publicCopy} from '../experiments/value-mixed.mjs'
const [bridge,reference,fixtures]=process.argv.slice(2)
const {rootSearch}=createRequire(import.meta.url)(resolve(bridge))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const seedOf=(...parts)=>parseInt(digest(parts).slice(0,8),16)
const id=t=>t?t.charCodeAt(0)-65:-1
const action=m=>JSON.stringify([m.x,m.y,m.rotation,m.meeple?.type??null,m.meeple?.segmentId??null,null])
function key(s){
  const cells=Object.values(s.board).sort((a,b)=>a.y-b.y||a.x-b.x).map(t=>{
    const f=t.meeple
    return [t.x,t.y,t.tileId,t.rotation,f?[f.playerId,f.type,f.segmentId]:null]
  })
  return JSON.stringify([1,null,s.phase,s.turnNumber,s.currentTileId,s.currentPlayerIndex,
    s.players.map(p=>[p.id,p.score,p.meeplesLeft]),cells,Object.entries(getRemainingTiles(s)).sort()])
}
function values(k){
  const x=(1+seedOf('mock-value-v1',k)%1001)/1003
  return [x,1-x]
}
function policy(k,keys){
  const weights=keys.map(m=>1+seedOf('mock-policy-v1',k,m)%1000)
  const total=weights.reduce((a,b)=>a+b,0)
  return weights.map(w=>w/total)
}
// Public CI uses synthetic coefficients. Read the supplied coefficients only
// when explicitly comparing to a local source bundle.
const w=reference?JSON.parse(readFileSync(resolve(reference,'experiments/residual-on-12000-search.mjs'),'utf8').match(/const W=(\[[^\]]+\])/)[1].replaceAll("[.","[0.").replaceAll(",.",",0.")):[1,1,1,1,4,.8,1]
function heuristic(score,roads,cities,monasteries,fields,stock,phase){
  return score+w[0]*roads+w[1]*cities+w[2]*monasteries+w[3]*fields+Math.min(w[6],(1-phase)*w[4])*stock
}
function adapter(role,k,g){
  if(role==='policy')return Float64Array.from([...values(k),...policy(k,g.keys)])
  if(role==='value')return Float64Array.from(values(k))
  assert.equal(role,'rank')
  const score=i=>{
    const at=(1+i)*180
    const points=j=>Math.round(g.features[at+j]*60)
    return heuristic(g.state[2+i*2],points(11),points(10),points(13),points(12),g.state[3+i*2],g.features[31])
  }
  return Float64Array.of(score(+k)-w[5]*score(1-k),0)
}
const expand=(s,ps)=>ps.flatMap(p=>[null,...getValidMeepleSpots(s,p)].map(meeple=>({...p,meeple})))
function sample(s,seed,width){
  const random=rng(seed),ps=getValidPlacements(s),picked=[]
  while(ps.length&&picked.length<width)picked.push(...ps.splice(Math.floor(random()*ps.length),1))
  return expand(s,picked)
}
function reply(s,calls){
  const pub=publicCopy(s),seat=s.currentPlayerIndex
  const moves=sample(pub,seedOf('residual-on-common-reply-v1',key(s)),4)
  const scores=moves.map(m=>{
    const after=applyMove(pub,m),report=getScores(after).byPlayer
    calls.push(["rank",String(seat),key(after)])
    const h=after.players.map(p=>{
      const {confirmed,pending:q}=report[p.id]
      return heuristic(confirmed,q.roads,q.cities,q.monasteries,q.fields,p.meeplesLeft,(after.turnNumber-1)/71)
    })
    return h[seat]-w[5]*h[1-seat]
  })
  const lo=Math.min(...scores),span=Math.max(...scores)-lo
  const ranks=scores.map(v=>span<1e-12?1:(v-lo)/span+.5)
  return moves[ranks.indexOf(Math.max(...ranks))]
}
function check(s,seed,budget,saved){
  const actor=s.currentPlayerIndex,turn=s.turnNumber
  const keys=expand(s,getValidPlacements(s)).map(action)
  const moves=sample(s,seedOf('residual-on-common-root-v1',seed,turn,actor),24)
  const indices=moves.map(m=>keys.indexOf(action(m)))
  const all=policy(key(s),keys),den=indices.reduce((v,i)=>v+all[i],0)
  const priors=indices.map(i=>all[i]/den)
  const visits=indices.map(()=>0),sums=indices.flatMap(()=>[0,0])
  const base=values(key(s))[actor],leaves=new Map(),replies=new Map()
  const calls=[]
  const result=rootSearch(snapshot(s),seed,budget,(role,k,g)=>{
    if(role==='policy'){assert.equal(k,key(s));assert.deepEqual(g.keys,keys)}
    calls.push(role==='rank'?[role,k,g.publicKey]:[role,k])
    return adapter(role,k,g)
  })
  const expectedCalls=[['policy',key(s)]]
  assert.deepEqual([...result.indices],indices)
  assert.deepEqual([...result.priors],priors)
  const mean=i=>sums[2*i+actor]/visits[i]
  let leafHits=0,replyHits=0
  if(saved){
    assert.deepEqual(moves.map(action),saved.shortlist)
    assert.equal(digest(saved.shortlist),saved.rootFingerprint)
  }
  for(let j=0;j<budget;++j){
    const used=priors.reduce((v,p,i)=>visits[i]?v+p:v,0)
    const fpu=base-.12*Math.sqrt(used)
    const scores=priors.map((p,i)=>(visits[i]?mean(i):fpu)+1.15*p*Math.sqrt(j+1)/(1+visits[i]))
    const i=scores.indexOf(Math.max(...scores))
    const chance=seedOf('frontier-value-gate-chance-v1',String(seed),turn,actor,j)
    const pub=publicCopy(s)
    shuffle(pub.deck,rng(chance))
    let state=applyMove(pub,moves[i]),rep=null,rhit=false
    const first=id(state.currentTileId)
    if(state.phase==='playing'){
      const k=key(state)
      rhit=replies.has(k)
      if(!rhit){
        replies.set(k,reply(state,expectedCalls))
      }
      rep=replies.get(k)
      state=applyMove(state,rep)
    }
    const k=key(state),terminal=state.phase==='finished',lhit=leaves.has(k)
    if(!lhit){
      if(!terminal)expectedCalls.push(['value',k])
      leaves.set(k,terminal?state.players.map(p=>state.winnerIds.includes(p.id)?1/state.winnerIds.length:0):values(k))
    }
    const q=leaves.get(k)
    replyHits+=+rhit;leafHits+=+lhit
    const trace=[chance,i,fpu,visits[i],visits[i]?mean(i):-1,...q,+terminal,+rhit,+lhit,first,id(state.currentTileId)]
    assert.deepEqual([...result.trace.slice(j*12,j*12+12)],trace,`seed ${seed}, N${budget}, step ${j}`)
    assert.equal(result.replies[j],rep?action(rep):'null')
    if(saved){
      const t=saved.trace[j],f=saved.telemetry.fpuTrace[j]
      assert.deepEqual([chance,moves[i],rep,q,terminal],[t.chanceSeed,t.move,t.reply,t.utility,t.terminal])
      assert.deepEqual([fpu,priors[i],visits[i],visits[i]?mean(i):null],[f.fpu,f.prior,f.visitsBefore,f.qBefore])
    }
    visits[i]++
    q.forEach((v,p)=>sums[2*i+p]+=v)
  }
  assert.equal(calls.length,expectedCalls.length)
  calls.forEach((v,i)=>assert.deepEqual(v,expectedCalls[i],`adapter call ${i}`))
  assert.deepEqual([...result.visits],visits)
  assert.deepEqual([...result.sums],sums)
  const best=indices.map((_,i)=>i).filter(i=>visits[i]).sort((a,b)=>visits[b]-visits[a]||mean(b)-mean(a)||priors[b]-priors[a]||a-b)[0]
  assert.equal(result.selected[0],indices[best])
  if(saved){
    assert.equal(saved.selected,action(moves[best]))
    assert.deepEqual(saved.telemetry.actions.map(a=>a.visits),visits)
    assert.equal(saved.counts.replyCacheHits,replyHits)
    assert.equal(saved.counts.leafCacheHits,leafHits)
  }
  console.log({turn,budget,leafHits,replyHits,requests:calls.length,archived:!!saved})
}
if(reference){
  const read=file=>JSON.parse(gunzipSync(readFileSync(file)))
  const rows=read(resolve(reference,'mock-expected-trace.json.gz')).rows
  const states=read(fixtures).states
  for(const row of rows){
    const s=states.find(x=>x.seed===row.seed&&x.turn===row.turn).publicState
    for(const n of [40,160,320])check(s,row.seed,n,n===40?row:null)
  }
}else{
  const seed=571,random=rng(seed)
  let s=createGame({seed})
  for(let t=1;t<=71;t++){
    if(t===3){
      check(s,seed,40)
      const input=snapshot(s)
      assert.throws(()=>rootSearch(input,seed,0,adapter))
      assert.throws(()=>rootSearch(input,seed,1,()=>Float64Array.of(1)))
      assert.throws(()=>rootSearch(input,seed,1,()=>{throw Error('adapter failed')}),/adapter failed/)
      const uniform=(role,k,g)=>role==='policy'?Float64Array.from([.5,.5,...g.keys.map(()=>1/g.keys.length)]):Float64Array.of(.5,.5)
      const tied=rootSearch(input,seed,1,uniform)
      assert.equal(tied.selected[0],tied.indices[0])
      assert.deepEqual(tied,rootSearch(snapshot({...s,deck:[...s.deck].reverse()}),seed,1,uniform))
    }
    if(t===70)check(s,seed,160)
    if(t===71)check(s,seed,320)
    const moves=getValidPlacements(s)
    s=applyMove(s,moves[Math.floor(random()*moves.length)])
  }
}

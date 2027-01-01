// The archived engine can be selected explicitly. By default CI exercises the
// public engine and the same value-mixed module from this checkout.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {snapshot} from './graph_io.mjs'

const [bridge, directory]=process.argv.slice(2)
const load=file=>import(directory?pathToFileURL(resolve(directory,file)):new URL('../'+file,import.meta.url))
const {applyMove,createGame,getValidPlacements,getValidMeepleSpots,getRemainingTiles}=await load('src/engine/index.js')
const {BASE_TILES}=await load('data/tiles-base.js')
const {shuffle}=await load('src/engine/deck.js')
const {candidates,choose,publicCopy,rng}=await load('experiments/value-mixed.mjs')
const {chance,mixedChoose,graph}=createRequire(import.meta.url)(resolve(bridge))
const ids=[...'ABCDEFGHIJKLMNOPQRSTUVWX']
const counts=s=>{
  const bag=getRemainingTiles(s)
  return ids.map(id=>bag[id])
}
const context=s=>[ids.indexOf(s.currentTileId),s.currentPlayerIndex,
  ...s.players.flatMap(p=>[p.score,p.meeplesLeft]),...counts(s)]
const actions=s=>getValidPlacements(s).flatMap(p=>
  [null,...getValidMeepleSpots(s,p)].map(meeple=>({...p,meeple})))
const key=a=>[a.x,a.y,a.rotation,a.meeple?.segmentId??'-'].join(',')
const stats={roots:0,domain:0,decisions:0,requests:0,chance:0,returned:0,terminal:0}

function roots(){
  if(directory){
    const data=gunzipSync(readFileSync(resolve(directory,'dev12-states.json.gz')))
    return JSON.parse(data).states.map(row=>row.publicState)
  }
  const positions=[]
  for(const seed of [413,928]){
    const random=rng(seed)
    let s=createGame({seed})
    while(s.phase==='playing'){
      if([1,8,19,30,51,60,71].includes(s.turnNumber))positions.push(publicCopy(s))
      const pick=a=>a[Math.floor(random()*a.length)]
      const p=pick(getValidPlacements(s))
      const meeple=pick([null,...getValidMeepleSpots(s,p)])
      s=applyMove(s,{...p,meeple})
    }
  }
  return positions
}

function checkDecision(s,moves,seed,k,tie){
  const indices=new Map(moves.map((a,i)=>[key(a),i]))
  const expected=candidates(s,rng(seed),k).map(a=>indices.get(key(a)))
  const input=snapshot(s)
  const requests=[]
  // Deliberately coarse integer scores exercise strict first-maximum ties.
  function mock(v,actor){
    return tie?0:v[2+actor*2]-v[2+(1-actor)*2]+v[3+actor*2]
  }
  const selected=choose(s,rng(seed),'builder',k,(next,actor)=>{
    requests.push({next,actor})
    return mock(context(next),actor)
  })
  let j=0
  const actual=mixedChoose(input,seed,k,({state,request,...buffers})=>{
    const {next,actor}=requests[j]
    assert.deepEqual([...request],[expected[j],actor],`seed ${seed}, request ${j}`)
    assert.equal(actor,s.currentPlayerIndex)
    assert.equal(next.currentPlayerIndex,1-actor)
    assert.deepEqual([...state],context(next))
    // Compare the incremental native path with a fresh import of the JS child.
    assert.deepEqual(buffers,graph(snapshot(next)))
    ++j
    return mock(state,actor)
  })
  assert.equal(j,requests.length)
  assert.equal(j,expected.length)
  assert.equal(actual,indices.get(key(selected)))
  if(tie)assert.equal(actual,expected[0])
  stats.requests+=j
  ++stats.decisions
}

function checkDraw(s,moves,index,seed){
  const visible=publicCopy(s)
  // Explicit test draw schedule, independent of any tree policy.
  const deck=shuffle([...visible.deck],rng(seed))
  const next=applyMove({...visible,deck},moves[index])
  const returnedIds=next.lastEvents.filter(e=>e.type==='tile_returned_to_deck').map(e=>ids.indexOf(e.tileId))
  const {beforeDraw,afterDraw,playable,returned,...buffers}=chance(snapshot(s),index,seed)
  // Undo the draw and final-only points for the public post-placement view.
  const placed={...next,currentTileId:null,phase:'playing',
    players:next.players.map(p=>({...p,score:next.finalBreakdown?.[p.id].completed??p.score}))}
  assert.deepEqual([...beforeDraw],context(placed))
  assert.deepEqual([...afterDraw],context(next))
  assert.deepEqual([...returned],returnedIds)
  assert.deepEqual(buffers,graph(snapshot(next)))
  const mass=counts(placed).map((count,i)=>count&&getValidPlacements(placed,ids[i]).length?count:0)
  assert.deepEqual([...playable],mass)
  assert.equal(mass.every(n=>n===0),next.phase==='finished')
  if(next.phase==='finished')++stats.terminal
  stats.returned+=returned.length
  ++stats.chance
}

const positions=roots().map(s=>({s,moves:actions(s)}))
for(const [i,{s,moves}] of positions.entries()){
  const {features,actions:domain}=graph(snapshot(s))
  const t=BASE_TILES.find(t=>t.id===s.currentTileId)
  const segments=['-',...t.cities.map(v=>v.id),...t.roads.map(v=>v.id),
    ...(t.monastery?['monastery']:[]),...t.fields.map(v=>v.id)]
  const decoded=[]
  for(let j=0;j<domain.length;j+=3){
    const base=domain[j]*180
    decoded.push([Math.round(12*features[base+43]),Math.round(12*features[base+44]),
      domain[j+1],segments[domain[j+2]]].join(','))
  }
  assert.deepEqual(decoded,moves.map(key))
  stats.roots++
  stats.domain+=moves.length
  assert.equal(snapshot(s),snapshot({...s,deck:[...s.deck].reverse()}))
  checkDecision(s,moves,0xffffffff-i,24,false)
  checkDecision(s,moves,i,3,true)
}
// These counts are independent transitions, never PUCT visits.
for(const count of [40,160,320]){
  const random=rng(count)
  for(let i=0;i<count;++i){
    const {s,moves}=positions[i%positions.length]
    checkDraw(s,moves,Math.floor(random()*moves.length),count*1000+i)
  }
}
// Close the only city edge. Force a C to be skipped before a playable draw.
const start=createGame({seed:0,shuffleFn:items=>{
  items.push(...items.splice(items.indexOf('D'),1))
  return items
}})
const moves=actions(start)
const close=moves.findIndex(a=>key(a)==='0,-1,2,-')
const bag=publicCopy(start).deck
let seed=0
while(seed<10000&&shuffle([...bag],rng(seed)).at(-1)!=='C')++seed
assert.ok(seed<10000)
const skipped=stats.returned
checkDraw(start,moves,close,seed)
assert.equal(stats.returned,skipped+1)
const input=snapshot(start)
assert.throws(()=>chance(input,moves.length,1))
assert.throws(()=>mixedChoose(input,0,0,()=>0))
assert.throws(()=>mixedChoose(input,0,1,()=>NaN))
assert.throws(()=>mixedChoose(input,0,1,()=>{throw Error('mock failure')}),/mock failure/)
console.log('Public draws and value-mixed mock parity',stats)

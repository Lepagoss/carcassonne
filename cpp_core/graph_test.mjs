import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createGame,applyMove,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js'
import {seededRandom} from '../src/engine/deck.js'
import {snapshot,rotate,flatten} from './graph_io.mjs'

const [bridge,mode,dir]=process.argv.slice(2)
const {graph}=createRequire(import.meta.url)(resolve(bridge))
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const reference=dir?(await import(pathToFileURL(resolve(dir,'experiments/graph-frontier-field-v3-alignment.mjs')))).graphFrontierFieldV31:null
const evaluate=s=>reference(s,{actions:true})
const file=new URL('graph_golden.json',import.meta.url)

function* synthetic(){
  for(const seed of [413,928]){
    const random=seededRandom('public-graph-'+seed)
    let s=createGame({seed})
    while(true){
      if([1,17,45,70].includes(s.turnNumber)||s.phase==='finished')
        yield {id:seed+'-'+s.turnNumber,publicState:s}
      if(s.phase==='finished')break
      const pick=list=>list[Math.floor(random()*list.length)]
      const p=pick(getValidPlacements(s))
      s=applyMove(s,{...p,meeple:pick([null,...getValidMeepleSpots(s,p)])})
    }
  }
}

function* cases(){
  if(mode==='--fixtures'||mode==='--bench'){
    const unpack=name=>JSON.parse(gunzipSync(readFileSync(resolve(dir,name+'.json.gz'))))
    const {states}=unpack('dev12-states')
    const {graphs}=unpack('expected-v31-graphs')
    assert.equal(states.length,12)
    assert.equal(states.length,graphs.length)
    for(const [i,{id,publicState}] of states.entries()){
      assert.equal(id,graphs[i].id)
      yield {id,publicState,saved:graphs[i].graph}
    }
  }else yield* synthetic()
}

const totals={positions:0,nodes:0,edges:0,actions:0,pairs:0,values:0,bitMismatches:0,maxError:0}
function compare(id,out,expected){
  assert.deepEqual(Object.keys(out).sort(),Object.keys(expected).sort())
  for(const [key,a] of Object.entries(expected)){
    const b=out[key]
    assert.equal(b.length,a.length,id+' '+key+' length')
    for(let i=0;i<a.length;++i){
      const error=Math.abs(a[i]-b[i])
      const atol=(key==='features'||key==='fractions')&&!Number.isInteger(a[i])?1e-8:0
      if(!(error<=atol))throw Error(`${id} ${key}[${i}] JS=${a[i]} C++=${b[i]}`)
      if(!Object.is(a[i],b[i]))totals.bitMismatches++
      totals.maxError=Math.max(error,totals.maxError)
      totals.values++
    }
  }
}

if(mode==='--bench'){
  const data=Array.from(cases(),x=>x.publicState)
  for(const [name,fn] of [['JS',evaluate],['N-API',s=>graph(snapshot(s))]]){
    const times=[]
    for(let i=0;i<6;++i){
      const start=performance.now()
      for(const s of data)fn(s)
      if(i)times.push((performance.now()-start)/data.length)
    }
    console.log(name,'median ms per graph',times.sort((a,b)=>a-b)[2])
  }
}else{
  const gold=mode?{}:JSON.parse(readFileSync(file))
  const generated={}
  for(const {id,publicState,saved} of cases()){
    for(let r=0;r<4;++r){
      const key=id+'/'+r,s=rotate(publicState,r)
      const input=snapshot(s)
      assert.equal(input,snapshot({...s,deck:[...s.deck].reverse(),rngState:77}))
      const out=graph(input)
      if(reference){
        const ref=flatten(r===0&&saved?saved:evaluate(s),s)
        compare(key,out,ref)
        if(mode==='--generate')generated[key]=digest(ref)
      }else{
        assert.equal(digest(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,Array.from(v)]))),gold[key],key)
      }
      totals.positions++
      totals.nodes+=out.features.length/180
      totals.edges+=out.edges.length/4
      totals.actions+=out.actions.length/3
      totals.pairs+=out.pairs.length/7
    }
  }
  assert.throws(()=>graph('invalid'))
  if(mode==='--generate')console.log(JSON.stringify(generated,null,2))
  else if(reference)console.log("graph parity",totals)
  else console.log("Graph golden hashes verified",totals.positions)
}

import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {performance} from 'node:perf_hooks'
import {applyMove,createGame,getRemainingTiles,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js'
import {rng} from '../experiments/value-mixed.mjs'
import {snapshot} from './graph_io.mjs'
import {championParameters,loadGen2} from './gen2.mjs'

const options = Object.fromEntries(
  ['bridge','manifest','weights','residual','champion','coefficients',
    'start','blocks','prefix','exact'].map(key=>[key,{type:'string'}]))
options.progress={type:'boolean'}
const {values:args}=parseArgs({options})
for(const key of ['bridge','manifest','weights','residual','champion','coefficients'])
  assert(args[key], 'Missing --'+key)
const start=Number(args.start??0), blocks=Number(args.blocks??16)
const prefix=Number(args.prefix??0), exact=Number(args.exact??1)
assert([start,blocks,prefix,exact].every(Number.isSafeInteger) &&
  start>=0 && blocks>0 && prefix>=0 && prefix<71 && exact>=0 && exact<=1)
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const bridge=createRequire(import.meta.url)(resolve(args.bridge))
const gen2=loadGen2(bridge,args.manifest,args.weights,args.residual)
const champion=championParameters(read(args.champion),read(args.coefficients))
const actions=s=>getValidPlacements(s).flatMap(place=>
  [null,...getValidMeepleSpots(s,place)].map(meeple=>({...place,meeple})))
const seedOf=(...parts)=>createHash('sha256').update(JSON.stringify(parts)).digest().readUInt32BE()
const dims={budget:40,candidates:16,prefix,exact,start,blocks}
console.log(JSON.stringify({config:dims,model:read(args.manifest).sha256}))
for(let block=start;block<start+blocks;block++){
  let opening=createGame({seed:seedOf('search-arena-v1',block)})
  const random=rng(seedOf('prefix-v1',block))
  for(let i=0;i<prefix;i++){
    assert.equal(opening.phase,'playing')
    const placements=getValidPlacements(opening)
    const place=placements[Math.floor(random()*placements.length)]
    const spots=[null,...getValidMeepleSpots(opening,place)]
    opening=applyMove(opening,{...place,meeple:spots[Math.floor(random()*spots.length)]})
  }
  const games=[]
  for(const candidate of [0,1]){
    let state=opening
    const timings={exact:[],gumbel:[],puct:[]}
    while(state.phase==='playing'){
      const input=snapshot(state), legal=actions(state)
      const seed=seedOf('decision-v1',block,state.turnNumber)
      const bag=Object.values(getRemainingTiles(state)).reduce((a,b)=>a+b,0)
      const mode=state.currentPlayerIndex!==candidate?'puct':bag<=exact?'exact':'gumbel'
      if(args.progress)process.stderr.write(JSON.stringify({
        block,candidate,ply:state.turnNumber,bag,mode,actions:legal.length})+'\n')
      const begin=performance.now()
      const answer=mode==='puct'?gen2.search(input,champion,seed,40):
        mode==='gumbel'?gen2.searchGumbel(input,champion,seed,40,16):bridge.endgame(input)
      timings[mode].push(performance.now()-begin)
      assert(legal[answer.selected[0]],'legal action index')
      state=applyMove(state,legal[answer.selected[0]])
    }
    const scores=state.players.map(p=>p.score)
    const margin=scores[candidate]-scores[1-candidate]
    games.push({candidate,scores,margin,timings})
  }
  console.log(JSON.stringify({block,games}))
}

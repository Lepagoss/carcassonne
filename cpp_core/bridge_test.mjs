import {snapshot} from "./graph_io.mjs"
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {createGame,applyMove,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js'
const {replay,replayGraph,graph}=createRequire(import.meta.url)(process.argv[2])
assert.throws(()=>replay(1,[999]))
assert.throws(()=>replay(-1,[]))
const path=[]
let s=createGame({seed:1})
for (;;) {
  assert.deepEqual(replayGraph(1,path),graph(snapshot(s)))
  const actions=getValidPlacements(s).flatMap(p=>[null,...getValidMeepleSpots(s,p)].map(meeple=>({...p,meeple})))
  assert.equal(replay(1,path),[[s.currentTileId??'-',...s.players.map(p=>p.score)].join(' '),
    ...actions.map(a=>[a.x,a.y,a.rotation,a.meeple?.segmentId??'-'].join(' '))].join('\n'))
  if(s.phase==='finished')break
  path.push(Math.floor(actions.length/2))
  s=applyMove(s,actions[path.at(-1)])
}
assert.throws(()=>replay(1,[...path,0]))

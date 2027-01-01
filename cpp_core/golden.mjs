// Reproduce geometry and connectivity cases in tests/engine.test.mjs.
import {rotatePort,oppositePort} from '../src/engine/geometry.js'
import {buildFeatures,segmentKey} from '../src/engine/dsu.js'
import {drawPlayableTile} from '../src/engine/deck.js'
const ports='N0 N1 E0 E1 S0 S1 W0 W1'.split(' ')
for(const p of ports)console.log(ports.indexOf(oppositePort(p)),...[0,1,2,3].map(r=>ports.indexOf(rotatePort(p,r))))
function board(...rows){
  return Object.fromEntries(rows.map(([tileId,x,y,rotation=0])=>[x+','+y,{tileId,x,y,rotation}]))
}
for(const [top,bottom,r] of [['S','T',2],['A','U',0]]){
  const {bySegment}=buildFeatures(board([top,0,0],[bottom,0,1,r]))
  const at=(y,id)=>bySegment.get(segmentKey(0,y,id))
  const first=top==='S'?at(0,'f1'):at(1,'f1')
  console.log(Number(first===at(1,'f2')),Number(first===at(1,'f1')))
}
for(const order of ['ABC','C']){
  const draw=drawPlayableTile({board:board(['D',0,0],['D',0,-1,2]),deck:[...order],currentTileId:null})
  console.log(draw.currentTileId??'-',draw.deck.join(''))
}

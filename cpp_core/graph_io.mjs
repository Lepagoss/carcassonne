import {getRemainingTiles} from '../src/engine/index.js'
import {BASE_TILES} from '../data/tiles-base.js'

export function snapshot(s) {
  if(s.players.length!==2 || s.ruleset?.expansions?.length || s.river)
    throw Error('Only standard two-player base games are supported')
  const bag=getRemainingTiles(s), tiles=Object.values(s.board)
  return [s.currentTileId??'-',s.currentPlayerIndex,...s.players.flatMap(p=>[p.score,p.meeplesLeft]),
    ...BASE_TILES.map(t=>bag[t.id]),tiles.length,...tiles.flatMap(t=>{
      const seat=t.meeple?s.players.findIndex(p=>p.id===t.meeple.playerId):-1
      if(t.extraMeeples?.length || (t.meeple && seat<0))throw Error('Unsupported follower')
      return [t.x,t.y,t.tileId,t.rotation,seat,t.meeple?.segmentId??'-']
    })].join(' ')
}

export function rotate(s,r){
  const board={}
  for(const t of Object.values(s.board)){
    let {x,y}=t
    for(let i=0;i<r;++i)[x,y]=[-y||0,x]
    board[x+','+y]={...t,x,y,rotation:(t.rotation+r)%4}
  }
  return {...s,board}
}

// Convert a reference graph to the native buffer layout without changing node IDs.
export function flatten(g,s){
  const tile=id=>id.charCodeAt(0)-65
  const segment=(id,name)=>{
    const t=BASE_TILES[tile(id)]
    const index=[...t.cities,...t.roads,...(t.monastery?[{id:'monastery'}]:[]),...t.fields].findIndex(x=>x.id===name)
    if(index<0)throw Error('Unknown segment')
    return index+1
  }
  const lane=p=>2*'NESW'.indexOf(p[0])+Number(p[1])
  const bits=m=>m.futureTileTypes.reduce((mask,id)=>mask|(1<<tile(id)),0)
  const ports=[]
  for(const f of g.featureFrontier)for(const e of f.entries)for(const p of e.ports){
    const rel=p.kind==='monastery'?37:p.kind==='field'?21+lane(p.port):13+'NESW'.indexOf(p.direction)
    ports.push([e.frontierNode,f.node,rel])
  }
  const groups=new Map(),contacts=[]
  for(const m of g.mergeFrontiers){
    const i=groups.get(m.frontierNode)??0
    groups.set(m.frontierNode,i+1)
    for(const v of m.variants)for(const c of v.contacts)
      contacts.push([m.frontierNode,i,tile(v.tileId),v.rotation,segment(v.tileId,v.segmentId),lane(c.port),c.fieldNode])
  }
  return {
    features:g.x.flat(),edges:g.e.flat(),masks:g.frontier.flatMap(f=>f.rotationMask),
    ports:ports.flat(),
    actions:g.placement.flatMap(p=>p.meeples.flatMap(m=>[p.frontierNode,p.rotation,m?segment(s.currentTileId,m.segmentId):0])),
    merges:g.mergeFrontiers.flatMap(m=>[m.frontierNode,m.node,bits(m),m.currentRotationMask,m.futureCompatibleCount]),
    contacts:contacts.flat(),
    pairs:g.fieldPairRisks.flatMap(m=>[m.frontierNode,...m.fieldNodes,bits(m),m.currentRotationMask,m.futureCompatibleCount,m.variants.length]),
    variants:g.fieldPairRisks.flatMap(m=>m.variants.flatMap(v=>[tile(v.tileId),v.rotation])),
    fractions:g.fieldPairRisks.map(m=>m.futureDrawFraction??-1),
    diagnostics:[g.diagnostics.sameFieldMultiports]
  }
}

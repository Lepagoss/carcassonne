import assert from 'node:assert/strict'
import {applyMove, createGame, getRemainingTiles, getValidMeepleSpots, getValidPlacements} from '../src/engine/index.js'
import {BASE_TILES} from '../data/tiles-base.js'

const tileIndex = id => id.charCodeAt(0) - 65
function cell(t, players) {
  const tile = BASE_TILES[tileIndex(t.tileId)]
  const parts = [...tile.cities, ...tile.roads,
    ...(tile.monastery ? [{id:'monastery'}] : []), ...tile.fields]
  const seat = t.meeple ? players.findIndex(p => p.id === t.meeple.playerId) : -1
  const segment = t.meeple ? parts.findIndex(p => p.id === t.meeple.segmentId) + 1 : 0
  if (t.meeple) assert(seat >= 0 && segment > 0)
  return [t.x,t.y,tileIndex(t.tileId),t.rotation,seat,segment]
}

function position(state) {
  const seat = state.currentPlayerIndex
  const bag = getRemainingTiles(state)
  return {
    cells: Object.values(state.board).map(t => cell(t,state.players)),
    state:{seat,current:tileIndex(state.currentTileId),
      stock:state.players.map(p => p.meeplesLeft),
      bag:BASE_TILES.map(t => bag[t.id]),
      lead:state.players[seat].score-state.players[seat^1].score}
  }
}

const cases = []
for (const ply of [3,65,70]) {
  let game=createGame({seed:734})
  for (let i=0;i<ply;i++) {
    assert.equal(game.phase,'playing')
    const placements=getValidPlacements(game)
    const placement=placements[(i*19+3)%placements.length]
    const spots=[null,...getValidMeepleSpots(game,placement)]
    game=applyMove(game,{...placement,meeple:spots[(i+2)%spots.length]})
  }
  assert.equal(game.phase,'playing')
  const root=game.currentPlayerIndex
  const choices=getValidPlacements(game).flatMap(p =>
    [null,...getValidMeepleSpots(game,p)].map(meeple => {
      const next=applyMove(game,{...p,meeple})
      const move=[p.x,p.y,p.rotation,meeple?.segmentId??null]
      if(next.phase==='finished')
        return {move,credit:next.winnerIds.includes(game.players[root].id)?1/next.winnerIds.length:0}
      assert.equal(next.currentPlayerIndex,root^1)
      return {move,next:position(next)}
    }))
  assert(choices.length>0)
  cases.push({ply,choices})
}
console.log(JSON.stringify(cases))

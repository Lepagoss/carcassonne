import {createGame, applyMove, getValidPlacements, getValidMeepleSpots, getRemainingTiles} from '../src/engine/index.js'
import {seededRandom} from '../src/engine/deck.js'
import {BASE_TILES} from '../data/tiles-base.js'
import {once} from 'node:events'

const count = Number(process.argv[2] ?? 500)
for (let seed=1; seed<=count; ++seed) {
  const random = seededRandom('action-'+seed)
  let state = createGame({seed})
  for (;;) {
    const bag = getRemainingTiles(state)
    const actions = []
    for (const p of getValidPlacements(state)) {
      actions.push({...p,meeple:null})
      if (state.players[state.currentPlayerIndex].meeplesLeft)
        for (const meeple of getValidMeepleSpots(state,p)) actions.push({...p,meeple})
    }
    const index = Math.floor(random()*actions.length)
    const line = [state.currentTileId ?? '-', state.currentPlayerIndex, state.winnerIds.length,
      ...state.winnerIds.map(id=>state.players.findIndex(p=>p.id===id)), ...state.players.flatMap(p=>[p.score,p.meeplesLeft]),
      ...BASE_TILES.map(t=>bag[t.id]), actions.length,index,
      ...actions.map(a=>[a.x,a.y,a.rotation,a.meeple?.segmentId??'-'].join(' '))].join(' ')
    if (!process.stdout.write(line+'\n')) await once(process.stdout,'drain')
    if (state.phase==='finished') break
    state=applyMove(state,actions[index])
  }
}

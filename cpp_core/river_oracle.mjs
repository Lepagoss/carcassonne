import {createOfficialBaseGame,applyMove,getValidPlacements,getValidMeepleSpots} from '../src/engine/index.js'
import {seededRandom} from '../src/engine/deck.js'

for(const modern of [0,1]) for(let seed=1;seed<=6;seed++){
  const edition=modern?'modern-2025':'classic-2.1'
  let s=createOfficialBaseGame({edition,expansions:['river'],seed})
  const rng=seededRandom('river-oracle:'+seed)
  console.log(seed,modern)
  for(;;){
    const moves=[]
    for(const p of getValidPlacements(s)){
      moves.push({...p,meeple:null})
      if(s.players[s.currentPlayerIndex].meeplesLeft)
        for(const meeple of getValidMeepleSpots(s,p))moves.push({...p,meeple})
    }
    const index=Math.floor(rng()*moves.length)
    const id=s.currentTileId??'-'
    const code=id.length===1?id.charCodeAt(0):88+12*modern+Number(id.slice(2))
    console.log(code,...s.players.flatMap(p=>[p.score,p.meeplesLeft]),moves.length,index,
      ...moves.flatMap(a=>[a.x,a.y,a.rotation,a.meeple?.segmentId??'-']))
    if(s.phase==='finished')break
    s=applyMove(s,moves[index])
  }
}

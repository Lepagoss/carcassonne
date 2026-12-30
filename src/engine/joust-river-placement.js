// Atomic tournament board insertion + first river bend placement candidate.
// This helper is not yet attached to authoritative river/session draw phases.
import {joustSetupCells,joustRiverEnds} from '../../data/joust-setup-graph.js';
import {coordKey,getNeighbor,getRotatedEdges,oppositeDir} from './geometry.js';
const dirs=['N','E','S','W'],same=(a,b)=>a.x===b.x&&a.y===b.y;
const cellAt=(s,p)=>s.board[coordKey(p.x,p.y)];
const matchExterior=(board,inserted,defs,entry)=>{
 for(const c of Object.values(inserted)){
  if(board[coordKey(c.x,c.y)])return false;const e=getRotatedEdges(defs.get(c.tileId),c.rotation);
  for(const d of dirs){const n=getNeighbor(c.x,c.y,d),old=board[coordKey(n.x,n.y)];if(!old)continue;
   if(getRotatedEdges(defs.get(old.tileId),old.rotation)[oppositeDir(d)]!==e[d])return false;
   if(e[d]==='W'&&!(same(c,entry)&&d===entry.direction))return false;
  }
 }return true;
};
// For a board whose printed river lies at its western edge, the bend must
// continue westward in its local orientation (publisher modern6 p3 illustration).
export function joustRiverInsertionOptions(state,bendId,defs){
 const tips=state.river?.double?state.river.tips:[state.river?.tip].filter(Boolean),tile=defs.get(bendId);if(!tips.length||!tile||state.joust?.boardInserted||Object.values(state.board).some(c=>c.setupGroupId==='modern-joust'))return [];
 const water=dirs.filter(d=>tile.edges[d]==='W');if(water.length!==2||oppositeDir(water[0])===water[1])return [];
 const result=[];
 for(const tip of tips){const attach=getNeighbor(tip.x,tip.y,tip.direction),others=tips.filter(t=>t!==tip).map(t=>getNeighbor(t.x,t.y,t.direction));
 for(let rotation=0;rotation<4;rotation++){
  const local=joustRiverEnds({x:0,y:0,rotation}),entrance=local.find(e=>e.direction===oppositeDir(tip.direction));if(!entrance)continue;
  const placement={x:attach.x-entrance.x,y:attach.y-entrance.y,rotation,river:true},inserted=joustSetupCells(placement),ends=joustRiverEnds(placement),entry=ends.find(e=>e.direction===oppositeDir(tip.direction)),exit=ends.find(e=>e!==entry);
  if(others.some(p=>inserted[coordKey(p.x,p.y)])||!matchExterior(state.board,inserted,defs,entry))continue;
  const bendPos=getNeighbor(exit.x,exit.y,exit.direction),board={...state.board,...inserted};if(board[coordKey(bendPos.x,bendPos.y)]||others.some(p=>same(p,bendPos)))continue;
  const away=dirs[(3+rotation)%4];
  for(let turn=0;turn<4;turn++){
   const edges=getRotatedEdges(tile,turn);if(edges[oppositeDir(exit.direction)]!=='W'||edges[away]!=='W')continue;
   if(state.river.siegeFirst&&tip.x===3&&tip.y===2&&away!=="E")continue;
   const bend={...bendPos,rotation:turn},future=getNeighbor(bend.x,bend.y,away);if(board[coordKey(future.x,future.y)]||others.some(p=>same(p,future)))continue;
   let valid=true;for(const d of dirs){const neighbor=getNeighbor(bend.x,bend.y,d),old=board[coordKey(neighbor.x,neighbor.y)];if(old&&getRotatedEdges(defs.get(old.tileId),old.rotation)[oppositeDir(d)]!==edges[d]){valid=false;break;}}
   if(valid)result.push({board:placement,bend,continuation:{x:bend.x,y:bend.y,direction:away},straightTip:{x:exit.x,y:exit.y,direction:exit.direction,...(state.river.double?{axis:tip.axis,lastBend:tip.lastBend}:{})},...(state.river.double?{originalTip:{x:tip.x,y:tip.y,direction:tip.direction}}:{})});
  }
 }
 }
 return result;
}
export function stageJoustRiverInsertion(state,bendId,choice,defs){
 const o=joustRiverInsertionOptions(state,bendId,defs).find(o=>same(o.board,choice?.board)&&o.board.rotation===choice.board.rotation&&same(o.bend,choice?.bend)&&o.bend.rotation===choice.bend.rotation);if(!o)throw new RangeError('Illegal tournament river insertion');
 const next=structuredClone(state);next.board={...next.board,...joustSetupCells(o.board)};if(next.river.double){next.river.tips=next.river.tips.map(t=>same(t,o.originalTip)&&t.direction===o.originalTip.direction?o.straightTip:t);next.river.tip=next.river.tips[0]??null;}else next.river.tip=o.straightTip;next.joust.boardInserted=true;next.joust.requiredBend=structuredClone(o.bend);return next;
}

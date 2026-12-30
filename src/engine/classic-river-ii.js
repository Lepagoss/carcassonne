// Classic River II candidate: only explicit provisional profiles register it.
// Separate from the modern double River; blocked draws remain an open ruling.
import {CLASSIC_RIVER_II} from '../../data/tiles-count.js';
import {CLASSIC_RIVER} from '../../data/tiles-river.js';
import {getNeighbor,getRotatedEdges,oppositeDir,coordKey} from './geometry.js';
import {shuffle,seededRandom} from './deck.js';
const dirs=['N','E','S','W'];
const byId=new Map([...CLASSIC_RIVER_II,...CLASSIC_RIVER].map(t=>[t.id,t]));
const at=(tip)=>getNeighbor(tip.x,tip.y,tip.direction);
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const sync=(tips)=>({tips,tip:tips[0]??null,lastBend:tips[0]?.lastBend??null});
// Retain the II source + both branch endpoints. Combining adds the ten River I
// continuation tiles, not another source or another finishing lake.
export function classicRiverIIInventory(combined=false){
 return [...CLASSIC_RIVER_II,...(combined?CLASSIC_RIVER.slice(1,-1):[])];
}
export function createClassicRiverII({combined=false,seed}={}){
 const random=seed===undefined?Math.random:seededRandom('classic-river-ii:'+seed);
 const middle=classicRiverIIInventory(combined).filter(t=>!['source','fork','volcanic-lake'].includes(t.riverRole)).map(t=>t.id);
 return {classicII:true,combined,...sync([{x:0,y:0,direction:'S',lastBend:null}]),forkPlaced:false,deck:['RIIL',...shuffle(middle,random),'RIII']};
}
// Check both edge matching and open endpoints; the normal placer reuses this
// predicate. No attempt to turn a blocked river into a new house rule.
export function classicRiverIIStep(state,tileId,move,defs=byId){
 const river=state.river;if(!river?.classicII||!Number.isInteger(move.rotation)||move.rotation<0||move.rotation>3)return null;
 const {x,y,rotation}=move;if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||state.board[coordKey(x,y)])return null;
 const all=river.tips.filter(t=>same(at(t),move));if(all.length!==1)return null;
 const tip=all[0],entry=oppositeDir(tip.direction),tile=defs.get(tileId);
 if(!tile||!['river','river-ii'].includes(tile.expansion))return null;
 if(!river.forkPlaced&&tile.riverRole!=='fork'||river.forkPlaced&&tile.riverRole==='fork')return null;
 if(tile.riverRole==='source'||['CR1','CR12'].includes(tileId))return null;
 const edges=getRotatedEdges(tile,rotation);
 if(edges[entry]!=='W')return null;
 for(const d of dirs){const n=getNeighbor(x,y,d),c=state.board[coordKey(n.x,n.y)];if(!c)continue;const def=defs.get(c.tileId);if(!def||getRotatedEdges(def,c.rotation)[oppositeDir(d)]!==edges[d])return null;}
 const exits=dirs.filter(d=>d!==entry&&edges[d]==='W');
 const others=river.tips.filter(t=>t!==tip);
 const replaced=(newTips,extra={})=>({...sync([...others,...newTips]),...extra});
 if(tile.riverRole==='fork'){
  if(exits.length!==2||river.tips.length!==1||exits.some(d=>state.board[coordKey(at({x,y,direction:d}).x,at({x,y,direction:d}).y)]))return null;
  return replaced(exits.map(direction=>({x,y,direction,lastBend:null})),{forkPlaced:true});
 }
 if(tile.riverRole==='lake'||tile.riverRole==='volcanic-lake'){
  if(exits.length!==0||tile.riverRole==='volcanic-lake'&&river.tips.length!==1&&!river.normalLakeDiscarded)return null;
  return replaced([]);
 }
 if(exits.length!==1)return null;
 const direction=exits[0],delta=(dirs.indexOf(direction)-dirs.indexOf(tip.direction)+4)%4;
 if(delta===2)return null;const bend=delta===0?null:delta===1?'right':'left';
 if(bend&&bend===tip.lastBend)return null;
 const next={x,y,direction,lastBend:bend??tip.lastBend},future=at(next);
 if(state.board[coordKey(future.x,future.y)]||others.some(t=>same(at(t),future)))return null;
 return replaced([next]);
}
export function classicRiverIIPlacements(state,tileId,defs=byId){
 return state.river.tips.flatMap(t=>[0,1,2,3].map(rotation=>({...at(t),rotation}))).filter(m=>classicRiverIIStep(state,tileId,m,defs));
}

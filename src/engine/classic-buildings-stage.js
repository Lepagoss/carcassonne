import {tileDefinition} from "./tile-registry.js";
import {getNeighbor,rotateDir,coordKey} from "./geometry.js";
// Classic #8 castle choices are by the actual owner, not the current player.
// German 2017 rulebook p3–4 takes precedence on semicircular caps and later turns.
import {castleOptions,buildCastle,castleNeighborhood,scoreClassicCastles} from './buildings-rules.js';
import {inspectFeatures} from './scoring.js';
const fail=()=>{throw new RangeError('INVALID_CLASSIC_BUILDING_DECISION');};
const at=(a,b)=>a.x===b.x&&a.y===b.y;
const key=parts=>parts.map(p=>p.x+','+p.y+':'+p.segmentId).sort().join('|');
export const classicBuildingsEnabled=s=>s.version===2&&s.ruleset.edition==='classic-2.1'&&s.buildings?.experimentalBuildings===true;
const touches=(c,cells)=>castleNeighborhood(c).some(a=>cells.some(b=>at(a,b)));
function completedThisTurn(s){
 const m=s.lastMove,personal=tileDefinition(s,m.tileId)?.personal;
 const closedByAbbey=(f,p)=>{
  if(!personal)return false;
  const cell=s.board[coordKey(p.x,p.y)],tile=tileDefinition(s,cell.tileId),part=(f.type==="city"?tile.cities:tile.roads).find(q=>q.id===p.segmentId);
  return part?.edges.some(d=>at(getNeighbor(p.x,p.y,rotateDir(d,cell.rotation)),m));
 };
 return [...inspectFeatures(s)].filter(f=>f.complete&&(f.type==='monastery'||f.type==='garden'?Math.abs(f.segments[0].x-m.x)<=1&&Math.abs(f.segments[0].y-m.y)<=1:
  f.segments.some(p=>at(p,m)||m.bridge&&at(p,m.bridge)&&p.segmentId==='bridge'||closedByAbbey(f,p)))&&!s.buildings.castles.some(c=>f.type==='city'&&key(c.cells)===key(f.segments)))
  .map(f=>({key:key(f.segments),type:f.type,points:f.points,cells:f.segments}));
}
function linkedGroup(s,castle){
 const eligible=s.buildings.castles.filter(c=>c.figure&&c.createdTurn!==s.turnNumber),ids=new Set([castle.id]),queue=[castle];
 while(queue.length){const c=queue.shift();for(const n of eligible)if(!ids.has(n.id)&&(touches(c,n.cells)||touches(n,c.cells))){ids.add(n.id);queue.push(n);}}
 return [...ids];
}
// May finish automatically when only one feature is eligible; owner's choice
// persists when multiple features finish. Independent castles choose separately.
// For simultaneous overlapping chains with competing owners, clockwise actor
// order is an explicit provisional arbitration, not a publisher-certified rule.
export function advanceClassicCastles(s){
 if(!classicBuildingsEnabled(s)||s.buildings.resolvedCastleTurn===s.turnNumber)return s;
 let next=structuredClone(s),b=next.buildings;
 if(!b.classicScoring||b.classicScoring.turn!==next.turnNumber)b.classicScoring={turn:next.turnNumber,declined:[],phase:'build'};
 if(b.classicScoring.phase==='build'){
  const option=castleOptions(next,next.lastMove).find(c=>!b.classicScoring.declined.includes(key(c.cells)));
  if(option){b.pending={kind:'classic-castle',actorId:option.figure.playerId,option};next.currentTileId=null;return next;}
  b.classicScoring.phase='payout';b.classicScoring.features=completedThisTurn(next);
 }
 while(true){
  b=next.buildings;const features=b.classicScoring.features;
  const occupied=b.castles.filter(c=>c.figure&&c.createdTurn!==next.turnNumber).sort((a,c)=>{
   const turn=next.currentPlayerIndex,n=next.players.length,position=id=>(next.players.findIndex(p=>p.id===id)-turn+n)%n;
   return position(a.figure.playerId)-position(c.figure.playerId)||a.id.localeCompare(c.id);
  });
  const castle=occupied.find(c=>features.some(f=>touches(c,f.cells)));
  if(!castle){delete b.classicScoring;delete b.pending;b.resolvedCastleTurn=next.turnNumber;return next;}
  const options=features.filter(f=>touches(castle,f.cells)),group=linkedGroup(next,castle);
  if(options.length>1){b.pending={kind:'classic-castle-score',actorId:castle.figure.playerId,castleId:castle.id,options,group};next.currentTileId=null;return next;}
  next=scoreClassicCastles(next,options,group);
 }
}
export function decideClassicCastle(s,id,action){
 const pending=s.buildings?.pending;if(!classicBuildingsEnabled(s)||!pending||pending.actorId!==id||!action||typeof action!=='object'||Array.isArray(action))fail();
 let next=structuredClone(s);delete next.buildings.pending;
 if(pending.kind==='classic-castle'){
  if(Object.keys(action).length!==1||typeof action.build!=='boolean')fail();
  if(action.build)next=buildCastle(next,next.lastMove,pending.option.cells[0],undefined,{actorId:id});
  else next.buildings.classicScoring.declined.push(key(pending.option.cells));
 }else if(pending.kind==='classic-castle-score'){
  if(Object.keys(action).length!==1||typeof action.featureKey!=='string')fail();
  const choice=pending.options.find(f=>f.key===action.featureKey);if(!choice)fail();
  next=scoreClassicCastles(next,[choice],pending.group);
 }else fail();
 return advanceClassicCastles(next);
}

// Abstract rule primitives for both official #8 editions. Engine integration
// (dynamic variants, special scoring phases, persisted decisions) is separate.
import {coordKey,getNeighbor,getRotatedEdges,oppositeDir,rotateDir,rotatePort} from './geometry.js';
import {tileDefinitions} from './tile-registry.js';
import {buildFeatures,segmentKey} from './dsu.js';
import {followersAt,specialsAt,removeFollower,removeSpecialPiece,matchesFollowerReference,returnFollowerToSupply,identityFields,followerSupplyKey} from './pieces.js';
import {cleanupSpecials} from './traders.js';
import {reconcileJoustNominations} from './joust-protocol.js';
const dirs=['N','E','S','W'],fail=()=>{throw new RangeError('INVALID_BUILDING_ACTION');};
const at=(s,p)=>s.board[coordKey(p.x,p.y)],actor=s=>s.players[s.currentPlayerIndex].id,player=(s,id)=>s.players.find(p=>p.id===id);
const classic=s=>s.ruleset.edition==='classic-2.1',normal=m=>!m.piece||m.piece==='normal';
export function initBuildings(s){
 const next=structuredClone(s);
 next.buildings={bridges:[],castles:[],barns:[],lastBuildTurn:null,nextId:1,...(classic(next)?{}:{bridgesLeft:12,castlesLeft:6,barnsLeft:6})};
 if(classic(next))for(const p of next.players){p.bridgesLeft=next.players.length<=4?3:2;p.castlesLeft=p.bridgesLeft;}
 return next;
}
const canBuild=(s,kind,id=actor(s))=>!!s.buildings&&(classic(s)?(player(s,id)?.[kind+'sLeft']??0)>0:id===actor(s)&&s.buildings.lastBuildTurn!==s.turnNumber&&(s.buildings[kind+'sLeft']??0)>0);
function charge(s,kind,id=actor(s)){if(!canBuild(s,kind,id))fail();if(classic(s))player(s,id)[kind+'sLeft']--;else{s.buildings[kind+'sLeft']--;s.buildings.lastBuildTurn=s.turnNumber;}}
const endDirs=axis=>axis==='NS'?['N','S']:axis==='EW'?['E','W']:null;
// Overlay road is separate from original fields and roads. Local (unrotated)
// axis is part of an alias; physical inventory remains the underlying card.
export function bridgeVariant(tile,axis){
 const ends=endDirs(axis);if(!tile||!ends||tile.bridgeAxis||tile.deckGroup==='setup'||tile.personal||ends.some(d=>tile.edges[d]!=='F'))fail();
 const edges={...tile.edges,...Object.fromEntries(ends.map(d=>[d,'R']))};
 return {...tile,id:tile.id+'~bridge-'+axis,aliasOf:tile.aliasOf??tile.id,count:0,isStart:false,deckGroup:'overlay',bridgeAxis:axis,edges,
   roads:[...tile.roads,{id:'bridge',edges:ends,ends:[],bridge:true}]};
}
export function bridgeVariantsFor(tiles){return tiles.flatMap(t=>['NS','EW'].filter(a=>!t.bridgeAxis&&t.deckGroup!=='setup'&&!t.personal&&endDirs(a).every(d=>t.edges[d]==='F')).map(a=>bridgeVariant(t,a)));}
const adjacent=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
export function bridgePlacementOptions(s,placement,defs=tileDefinitions(s)){
 if(!canBuild(s,'bridge')||!placement||!Number.isInteger(placement.rotation)||placement.rotation<0||placement.rotation>3||at(s,placement))return [];
 const initial=defs.get(s.currentTileId);if(!initial||initial.deckGroup==='setup'||initial.personal)return [];
 const board={...s.board,[coordKey(placement.x,placement.y)]:{...placement,tileId:initial.id}};
 if(!Object.values(s.board).some(c=>adjacent(c,placement)))return [];
 const candidates=classic(s)?Object.values(board).filter(c=>c.x===placement.x&&c.y===placement.y||adjacent(c,placement)):[board[coordKey(placement.x,placement.y)]];
 const result=[];
 for(const cell of candidates){const original=defs.get(cell.tileId);if(!original||original.bridgeAxis||original.deckGroup==='setup'||original.personal)continue;
  for(const axis of ['NS','EW']){
   if(!endDirs(axis).every(d=>original.edges[d]==='F'))continue;
   const overlay=bridgeVariant(original,axis),world=endDirs(axis).map(d=>rotateDir(d,cell.rotation));
   // In modern edition a bridge is mandatory precisely when joining an open
   // road at an otherwise field edge, and bridges cannot meet end to end.
   let continued=false,bridgeTouch=false,valid=true;
   for(const d of world){const n=getNeighbor(cell.x,cell.y,d),nb=board[coordKey(n.x,n.y)];if(!nb)continue;const nd=defs.get(nb.tileId),edges=getRotatedEdges(nd,nb.rotation);if(edges[oppositeDir(d)]==='R')continued=true;
    if(nd.bridgeAxis&&endDirs(nd.bridgeAxis).map(e=>rotateDir(e,nb.rotation)).includes(oppositeDir(d)))bridgeTouch=true;
   }
   if(!classic(s)&&(!continued||bridgeTouch))continue;
   const affected=[board[coordKey(placement.x,placement.y)],cell];
   for(const c of affected){const dfn=c.x===cell.x&&c.y===cell.y?overlay:defs.get(c.tileId),edges=getRotatedEdges(dfn,c.rotation);
    for(const dir of dirs){const n=getNeighbor(c.x,c.y,dir),nb=board[coordKey(n.x,n.y)];if(!nb)continue;const d2=nb.x===cell.x&&nb.y===cell.y?overlay:defs.get(nb.tileId),e2=getRotatedEdges(d2,nb.rotation);if(edges[dir]!==e2[oppositeDir(dir)])valid=false;}
   }
   if(valid)result.push({x:cell.x,y:cell.y,axis,variantId:overlay.id});
  }
 }
 return result;
}
export function bridgeRoadPoints(feature,board,defs,complete,modern){
 const regular=new Set(),bridges=new Set();
 for(const p of feature.segments){const cell=board[coordKey(p.x,p.y)],t=defs.get(cell.tileId),part=t.roads.find(r=>r.id===p.segmentId),k=coordKey(p.x,p.y);if(part?.bridge)bridges.add(k);else regular.add(k);}
 return modern?regular.size+bridges.size*(complete?3:1):new Set([...regular,...bridges]).size;
}
function cityCandidates(s,placed,defs=tileDefinitions(s)){
 if(classic(s)?!s.players.some(p=>canBuild(s,'castle',p.id)):!canBuild(s,'castle'))return [];
 const index=buildFeatures(s.board,defs),seen=new Set(),out=[];
 for(const part of defs.get(at(s,placed)?.tileId)?.cities??[]){
  const root=index.bySegment.get(segmentKey(placed.x,placed.y,part.id)),feature=index.features.get(root);
  if(seen.has(root)||!feature||feature.openEdges||feature.segments.length!==2)continue;seen.add(root);
  const cells=feature.segments.map(p=>({...p}));if(!adjacent(...cells)||cells.some(p=>defs.get(at(s,p).tileId)?.townHall||at(s,p).setup))continue;
  if(s.buildings.castles.some(c=>c.cells.some(a=>cells.some(b=>a.x===b.x&&a.y===b.y&&a.segmentId===b.segmentId))))continue;
  const figures=cells.flatMap(p=>followersAt(at(s,p)).filter(m=>m.segmentId===p.segmentId).map(m=>({...p,m})));
  if(classic(s)){if(figures.length!==1||!canBuild(s,'castle',figures[0].m.playerId)||!['normal','big','wagon','mayor'].includes(figures[0].m.piece??'normal'))continue;}
  else if(figures.length>1||figures.some(o=>!normal(o.m))||cells.some(p=>specialsAt(at(s,p)).some(a=>a.segmentId===p.segmentId&&a.type!=="builder")))continue;
  out.push({cells,figure:figures[0]?{...figures[0].m,x:figures[0].x,y:figures[0].y}:null});
 }
 return out;
}
export {cityCandidates as castleOptions};
export function buildCastle(s,placed,chosen,defs=tileDefinitions(s),{actorId=actor(s)}={}){
 const options=cityCandidates(s,placed,defs),pick=options.find(o=>o.cells.some(p=>p.x===chosen?.x&&p.y===chosen?.y&&p.segmentId===chosen?.segmentId));if(!pick||(classic(s)?pick.figure?.playerId!==actorId:actorId!==actor(s)))fail();
 let next=structuredClone(s);charge(next,'castle',actorId);const id='castle-'+next.buildings.nextId++,castle={id,cells:pick.cells,figure:null,createdTurn:next.turnNumber};
 if(pick.figure){const cell=at(next,pick.figure),m=followersAt(cell).find(m=>matchesFollowerReference(m,pick.figure));if(!m)fail();
  castle.figure=structuredClone(m);removeFollower(cell,m);
  const fairy=next.fantasy?.fairy;if(fairy&&matchesFollowerReference(m,fairy)&&fairy.x===cell.x&&fairy.y===cell.y){if(classic(next))next.fantasy.fairy={castleId:id,playerId:m.playerId};else next.fantasy.fairy=null;}
  cleanupSpecials(next);
 }
 next.buildings.castles.push(castle);if(next.joust)next=reconcileJoustNominations(next);next.lastEvents.push({type:'castle_built',castleId:id,playerId:actorId});return next;
}
export function placeMaiden(s,id,castleId){
 const mark=s.buildings?.castles.find(c=>c.id===castleId);
 if(classic(s)||id!==actor(s)||!mark||mark.figure||mark.createdTurn!==s.turnNumber||!player(s,id).meeplesLeft)fail();
 const next=structuredClone(s);player(next,id).meeplesLeft--;next.buildings.castles.find(c=>c.id===castleId).figure={playerId:id,type:'city',segmentId:'maiden'};return next;
}
export function redeemMaiden(s,id,castleId,{placedFollower=false,recalledAbbot=false}={}){
 const mark=s.buildings?.castles.find(c=>c.id===castleId);
 if(classic(s)||placedFollower||recalledAbbot||id!==actor(s)||mark?.figure?.playerId!==id||mark.createdTurn===s.turnNumber)fail();
 const next=structuredClone(s),knights=Object.values(next.board).flatMap(followersAt).filter(m=>m.type==='city'&&(normal(m)||m.piece==='big')).length,maidens=next.buildings.castles.filter(c=>c.figure).length;
 const points=knights+maidens;player(next,id).score+=points;player(next,id).meeplesLeft++;next.buildings.castles.find(c=>c.id===castleId).figure=null;next.lastEvents.push({type:'maiden_scored',playerId:id,castleId,points});return next;
}
export function castleNeighborhood(castle){
 const [a,b]=castle.cells;if(!adjacent(a,b))fail();const horizontal=a.y===b.y;
 return [a,b].flatMap(p=>[-1,0,1].map(k=>({x:p.x+(horizontal?0:k),y:p.y+(horizontal?k:0)})));
}
export function scoreClassicCastles(s,completedInOrder){
 if(!classic(s)||!s.buildings||!Array.isArray(completedInOrder))fail();
 const next=structuredClone(s);
 const touches=(castle,cells)=>castleNeighborhood(castle).some(a=>cells.some(b=>a.x===b.x&&a.y===b.y));
 for(const feature of completedInOrder){
  if(!Number.isFinite(feature.points)||!Array.isArray(feature.cells))fail();
  const queue=[feature.cells];
  while(queue.length){const cells=queue.shift();for(const c of next.buildings.castles)if(c.figure&&touches(c,cells)){
   if(c.createdTurn===next.turnNumber&&feature.cells.every(p=>c.cells.some(q=>p.x===q.x&&p.y===q.y&&p.segmentId===q.segmentId)))continue;
   const m=c.figure,p=player(next,m.playerId),fairy=next.fantasy?.fairy?.castleId===c.id;p.score+=(m.piece==='mayor'?0:feature.points)+(fairy?3:0);if(fairy)next.fantasy.fairy=null;returnFollowerToSupply(p,m.piece);c.figure=null;queue.push(c.cells);next.lastEvents.push({type:'classic_castle_scored',playerId:p.id,castleId:c.id,points:feature.points});
  }}
 }
 return next;
}
// Barn occupies a vertex. Farmer stays in the logical field with an explicit
// protected barn marker; future UI displays that piece on barn instead.
const corners=[{dx:-1,dy:-1,ports:['E1','S0']},{dx:0,dy:-1,ports:['S1','W0']},{dx:-1,dy:0,ports:['N1','E0']},{dx:0,dy:0,ports:['W1','N0']}];
const farmer=m=>m.type==='field'&&(normal(m)||m.piece==='big'||m.piece==='scarecrow'&&m.lying);
export function modernBarnOptions(s,placed,defs=tileDefinitions(s)){
 if(classic(s)||!canBuild(s,'barn'))return [];
 const index=buildFeatures(s.board,defs),out=[];
 for(let dx=0;dx<=1;dx++)for(let dy=0;dy<=1;dy++){
  const p={x:placed.x+dx,y:placed.y+dy};if(s.buildings.barns.some(b=>b.x===p.x&&b.y===p.y))continue;
  const anchors=corners.map(d=>{const cell=at(s,{x:p.x+d.dx,y:p.y+d.dy}),tile=defs.get(cell?.tileId),field=!cell?.setup&&tile?.fields.find(f=>d.ports.every(port=>f.ports.some(a=>rotatePort(a,cell.rotation)===port)));return field?{x:cell.x,y:cell.y,segmentId:field.id}:null;});
  if(anchors.some(a=>!a))continue;const roots=new Set(anchors.map(a=>index.bySegment.get(segmentKey(a.x,a.y,a.segmentId))));if(roots.size!==1||roots.has(undefined))continue;
  const [root]=roots,figures=index.features.get(root).segments.flatMap(a=>followersAt(at(s,a)).filter(m=>m.segmentId===a.segmentId&&m.playerId===actor(s)&&farmer(m)&&!m.barnId).map(m=>({x:a.x,y:a.y,segmentId:m.segmentId,playerId:m.playerId,...identityFields(m)})));
  if(figures.length)out.push({...p,anchor:anchors[0],farmers:figures});
 }
 return out;
}
export function buildModernBarn(s,placed,vertex,target,defs=tileDefinitions(s)){
 const choice=modernBarnOptions(s,placed,defs).find(o=>o.x===vertex?.x&&o.y===vertex?.y),pick=choice?.farmers.find(m=>m.x===target?.x&&m.y===target?.y&&m.segmentId===target?.segmentId&&m.uid===target?.uid);if(!pick)fail();
 let next=structuredClone(s);charge(next,'barn');const id='barn-'+next.buildings.nextId++,cell=at(next,pick),m=followersAt(cell).find(m=>matchesFollowerReference(m,pick));m.barnId=id;
 const fairy=next.fantasy?.fairy;if(fairy&&fairy.x===cell.x&&fairy.y===cell.y&&matchesFollowerReference(m,fairy))next.fantasy.fairy=null;
 // Publisher FAQ p4: moving a farmer onto barn immediately returns its pig.
 for(const special of specialsAt(cell).filter(a=>a.type==="pig"&&a.playerId===m.playerId&&a.segmentId===m.segmentId&&(!a.followerUid||a.followerUid===m.uid))){removeSpecialPiece(cell,special);player(next,m.playerId).pigLeft=1;}
 if(next.joust){for(const nom of next.joust.nominations.filter(n=>n.x===cell.x&&n.y===cell.y&&matchesFollowerReference(m,n))){next.joust.emblemsByPlayer[nom.playerId].push(nom.emblem);next.joust.emblemsByPlayer[nom.playerId].sort((a,b)=>a-b);next.joust.nominations=next.joust.nominations.filter(n=>n!==nom);}}
 next.buildings.barns.push({id,x:choice.x,y:choice.y,anchor:choice.anchor,farmer:pick,playerId:actor(next),scored:false,createdTurn:next.turnNumber});return next;
}
export function scoreModernBarn(s,id){
 const barn=s.buildings?.barns.find(b=>b.id===id);if(!barn||barn.scored||barn.createdTurn!==s.turnNumber||classic(s))fail();
 const next=structuredClone(s),points=Object.values(next.board).flatMap(followersAt).filter(farmer).length;player(next,barn.playerId).score+=points;next.buildings.barns.find(b=>b.id===id).scored=true;next.lastEvents.push({type:'modern_barn_scored',playerId:barn.playerId,barnId:id,points});return next;
}

// Additional one point over each completed city underlying a classic castle;
// field/Pig/Barn score pipelines decide appropriate rates and ownership.
export function classicCastleFarmBonus(s,index,field){
 if(!classic(s)||!s.buildings)return 0;
 const castleRoots=new Set(s.buildings.castles.map(c=>index.bySegment.get(segmentKey(c.cells[0].x,c.cells[0].y,c.cells[0].segmentId))));
 return [...field.cities].filter(root=>castleRoots.has(root)&&index.features.get(root)?.openEdges===0).length;
}

// Draft abstract 4x3 Count board. Internal seams cross multiple features, so
// ordinary single-kind tile edges are not enough. This graph has explicit
// joins restricted to the setup group; never shuffle these synthetic cells.
// Based on publisher classic6 p2–4 and the two physical board halves.
const N='N',E='E',S='S',W='W';
const width=4,height=3;
const exterior={N:'FFFR',E:'FFC',S:'CFRF',W:'RFF'};
const c=(id,edges=[])=>({id,edges,shield:false,placeable:id!=="core"});
const r=(id,edges)=>({id,edges,placeable:true});
const f=(id,ports,touchesCities)=>({id,ports,touchesCities,placeable:true});
// Clockwise field sectors bounded by three entrance roads. The two exterior
// city fragments are independent of the closed central City of Carcassonne.
const sectors={
 '0,0':{north:['N0','N1','W1'],west:['W0']},'1,0':{north:['N0','N1']},'2,0':{north:['N0','N1']},'3,0':{north:['N0'],east:['N1','E0','E1']},
 '0,1':{west:['W0','W1']},'3,1':{east:['E0','E1']},
 '0,2':{west:['W0','W1']},'1,2':{west:['S0','S1']},'2,2':{west:['S1'],east:['S0']},'3,2':{east:['S0','S1']},
};
const roads={'0,0':W,'3,0':N,'2,2':S};
const stubs={'0,2':S,'3,2':E};
const key=(x,y)=>x+','+y;
export const CLASSIC_COUNT_CELLS=[];
const nodes={core:[],north:[],east:[],west:[]};
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const k=key(x,y),edges={N:y===0?exterior.N[x]:'F',E:x===width-1?exterior.E[y]:'F',S:y===height-1?exterior.S[x]:'F',W:x===0?exterior.W[y]:'F'};
 const cities=[{...c('core'),countCityCore:true},...(stubs[k]?[c('stub',[stubs[k]])]:[])];
 const fields=Object.entries(sectors[k]??{}).map(([id,ports])=>f(id,ports,['core',...(stubs[k]?['stub']:[])]));
 const tile={id:'CCOUNT'+x+y,count:0,expansion:'count-city',deckGroup:'setup',setupGroup:'classic-count',edges,cities,roads:roads[k]?[r('entrance',[roads[k]])]:[],fields,monastery:false};
 CLASSIC_COUNT_CELLS.push({x,y,tile});
 for(const id of ['core',...fields.map(f=>f.id)])nodes[id].push({x,y,segmentId:id});
}
// All synthetic cell joins are explicit, not inferred from placeholder seams.
// The field sectors are provisional until an independent visual audit.
export function classicCountBoard({x=0,y=0,flags=true}={}){
 const board={};for(const p of CLASSIC_COUNT_CELLS){const X=p.x+x,Y=p.y+y;board[key(X,Y)]={x:X,y:Y,rotation:0,tileId:p.tile.id,meeple:null,setup:true,setupGroupId:'classic-count',setupFlags:flags,setupLinks:[]};}
 for(const parts of Object.values(nodes)){
  const first=parts[0];for(const p of parts.slice(1))board[key(first.x+x,first.y+y)].setupLinks.push({fromSegmentId:first.segmentId,x:p.x+x,y:p.y+y,segmentId:p.segmentId});
 }
 return board;
}
export const CLASSIC_COUNT_DEFINITIONS=CLASSIC_COUNT_CELLS.map(p=>p.tile);

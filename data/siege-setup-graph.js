// 4x3 physical fortress graph, transcribed from both board faces. City at
// center is one completed feature, separate from three exterior city caps.
// No artwork. Six explicit field sectors around the wall between road/water
// endpoints. Both panels identical landscape, different defender capacities.
const key=(x,y)=>x+','+y;
const ext={N:['C','R','F','W'],E:['F','R','C'],S:['C','F','R','W'],W:['R','F','F']};
const sectors={
 '0,0':{nw:['W1'],west:['W0']},'1,0':{nw:['N0'],north:['N1']},'2,0':{north:['N0','N1']},'3,0':{north:['N0'],east:['N1','E0','E1']},
 '0,1':{west:['W0','W1']},'1,1':{},'2,1':{},'3,1':{east:['E0'],southeast:['E1']},
 '0,2':{west:['W0','W1']},'1,2':{west:['S0','S1']},'2,2':{west:['S1'],south:['S0']},'3,2':{south:['S1'],southeast:['S0']},
};
const caps={'0,0':{edge:'N',field:'nw'},'0,2':{edge:'S',field:'west'},'3,2':{edge:'E',field:'southeast'}};
const roadEdges={'0,0':'W','1,0':'N','3,1':'E','2,2':'S'};
const parts=[],groups={};
for(let y=0;y<3;y++)for(let x=0;x<4;x++){
 const k=key(x,y),edges={N:y===0?ext.N[x]:'F',E:x===3?ext.E[y]:'F',S:y===2?ext.S[x]:'F',W:x===0?ext.W[y]:'F'};
 const cities=[{id:'fortress',edges:[],shield:false,placeable:false}];
 if(caps[k])cities.push({id:'cap',edges:[caps[k].edge],shield:false,placeable:false});
 const roads=roadEdges[k]?[{id:'road',edges:[roadEdges[k]],ends:[{type:'city',segmentId:'fortress'}],placeable:false}]:[];
 const fields=Object.entries(sectors[k]).map(([id,ports])=>({id,ports,touchesCities:['fortress',...(caps[k]?.field===id?['cap']:[])],placeable:false}));
 for(const id of ['fortress',...fields.map(f=>f.id)])(groups[id]??=[]).push({x,y,segmentId:id});
 const tile={id:'MSF'+x+y,expansion:'sieges-defenders',count:0,deckGroup:'setup',setupGroup:'modern-fortress',edges,cities,roads,fields,monastery:false,noMeepleOnPlacement:true};
 parts.push({x,y,tile});
}
export const SIEGE_FORTRESS_DEFINITIONS=parts.map(p=>p.tile);
export function siegeFortressCells(){
 const board={};for(const {x,y,tile} of parts)board[key(x,y)]={x,y,tileId:tile.id,rotation:0,meeple:null,setup:true,setupGroupId:'modern-fortress',setupLinks:[]};
 for(const group of Object.values(groups)){const [p,...rest]=group;for(const q of rest)board[key(p.x,p.y)].setupLinks.push({fromSegmentId:p.segmentId,...q});}
 return board;
}
export const FORTRESS_SOURCE={x:3,y:-1,tileId:'MR1',rotation:0,meeple:null,setup:true};
export const FORTRESS_LAKE={x:3,y:3,tileId:'MR12',rotation:0,meeple:null,setup:true};
export const FORTRESS_RIVER_TIP={x:3,y:2,direction:'S'};

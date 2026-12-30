// Abstract 3x2 tournament board, both physical sides. No publisher art.
// Explicit links join farm sectors across internal seams; these cells are not
// ordinary deck cards. Internal road/field topology remains independently unaudited.
import {MODERN_JOUSTS_FOOTPRINT} from './expansion-six-footprints.js';
const key=(x,y)=>x+','+y;
const plainFields={
 '0,0':{northwest:['N0','N1']},'1,0':{northwest:['N0'],northeast:['N1']},'2,0':{northeast:[]},
 '0,1':{northwest:['W1'],south:['W0','S0','S1']},'1,1':{south:['S0','S1']},'2,1':{northeast:['E0'],south:['E1']},
};
// River bisects the west column, with the west entrance road crossing the
// river. The western field sectors are independent of those east of water.
const riverFields={...plainFields,
 '0,0':{northwestLeft:['N0'],northwest:['N1']},
 '0,1':{northwestLeft:['W1'],southLeft:['W0','S1'],south:['S0'],northwest:[]},
};
const cityEdges={'0,0':['W'],'2,0':['N','E'],'2,1':['S']};
const roadEdges={'1,0':['N'],'0,1':['W'],'2,1':['E']};
const citySector=(k,river)=>k==='0,0'?(river?'northwestLeft':'northwest'):k==='2,0'?'northeast':k==='2,1'?'south':null;
function make(river){
 const exterior=MODERN_JOUSTS_FOOTPRINT.sides[river?'river':'plain'],fields=river?riverFields:plainFields,cells=[],groups={};
 for(let y=0;y<2;y++)for(let x=0;x<3;x++){
  const k=key(x,y),edges={N:y===0?exterior.N[x]:'F',E:x===2?exterior.E[y]:'F',S:y===1?exterior.S[x]:'F',W:x===0?exterior.W[y]:'F'};
  const cities=cityEdges[k]?[{id:'city',edges:cityEdges[k],shield:false,placeable:false}]:[],roads=roadEdges[k]?[{id:'road',edges:roadEdges[k],ends:[],placeable:false}]:[];
  const fs=Object.entries(fields[k]??{}).map(([id,ports])=>({id,ports,touchesCities:citySector(k,river)===id?['city']:[],placeable:false}));
  for(const f of fs)(groups[f.id]??=[]).push({x,y,segmentId:f.id});
  const tile={id:`MJT${river?'R':'P'}${x}${y}`,count:0,expansion:'jousts-crests',deckGroup:'setup',setupGroup:'modern-joust',edges,cities,roads,fields:fs,monastery:false,noMeepleOnPlacement:true};
  cells.push({x,y,tile});
 }
 return {cells,groups};
}
const sides={plain:make(false),river:make(true)};
export const JOUST_SETUP_DEFINITIONS=Object.values(sides).flatMap(s=>s.cells.map(c=>c.tile));
const rot=(x,y,r)=>{for(let i=0;i<r;i++)[x,y]=[-y,x];return {x,y};};
export function joustSetupCells({x=0,y=0,rotation=0,river=false}={}){
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isInteger(rotation)||rotation<0||rotation>3)throw new RangeError('Illegal tournament setup');
 const side=sides[river?'river':'plain'],board={};const transform=p=>{const r=rot(p.x,p.y,rotation);return {x:x+r.x,y:y+r.y};};
 for(const c of side.cells){const p=transform(c);board[key(p.x,p.y)]={...p,tileId:c.tile.id,rotation,meeple:null,setup:true,setupGroupId:'modern-joust',setupLinks:[]};}
 for(const parts of Object.values(side.groups)){const first=parts[0],p=transform(first);for(const q of parts.slice(1))board[key(p.x,p.y)].setupLinks.push({fromSegmentId:first.segmentId,...transform(q),segmentId:q.segmentId});}
 return board;
}
export function joustRiverEnds(placement){
 const {x,y,rotation}=placement,dirs=['N','E','S','W'];return [{x,y,direction:dirs[rotation]},{...(()=>{const p=rot(0,1,rotation);return {x:x+p.x,y:y+p.y};})(),direction:dirs[(rotation+2)%4]}];
}

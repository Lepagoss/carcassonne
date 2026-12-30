// Abstract tile topology from publisher Big Box C2 and C3.1 p.23.
// Each face is one physical card; no artwork. Catalogue decorations S/B/W
// are NOT features; only H bears an Abbot garden. Arrow orientation is native.
import {BASE_TILES} from "./tiles-base.js";
import {getRotatedEdges,rotateDir,rotatePort} from "../src/engine/geometry.js";
const base=id=>BASE_TILES.find(t=>t.id===id);
const road=(id,source,rotation,flightDirection)=> {
 const t=base(source);
 return {id,count:1,expansion:"flying-machines",edges:getRotatedEdges(t,rotation),cities:[],
  roads:t.roads.map(r=>({...r,edges:r.edges.map(d=>rotateDir(d,rotation)),ends:[]})),
  fields:t.fields.map(f=>({...f,ports:f.ports.map(p=>rotatePort(p,rotation))})),flightDirection};
};
const field=(id,flightDirection,garden=false)=>({id,count:1,expansion:"flying-machines",
 edges:{N:"F",E:"F",S:"F",W:"F"},roads:[],cities:[],
 fields:[{id:"f1",ports:["N0","N1","E0","E1","S0","S1","W0","W1"],touchesCities:[]}],
 flightDirection,...(garden?{garden:true}:{})});
function manifest(prefix){
 return [road(prefix+"A","V",0,"W"),road(prefix+"B","U",1,"W"),
  road(prefix+"C","U",0,"W"),road(prefix+"D","U",1,"NW"),
  road(prefix+"E","V",3,"NW"),road(prefix+"F","V",1,"W"),
  field(prefix+"G","W"),field(prefix+"H","NW",true)];
}
export const CLASSIC_FLYING=manifest("CFLY");
export const MODERN_FLYING=manifest("MFLY");

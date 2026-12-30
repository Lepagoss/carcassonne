// Abstract road/field topology; C2 and C3.1 publisher Big Box catalog p.23.
// No artwork. Lake separates the field sectors even if ferry position changes.
import {BASE_TILES} from "./tiles-base.js";
const face=(id,source)=>{
 const t=BASE_TILES.find(b=>b.id===source);
 return {id,count:1,expansion:"ferries",ferryLake:true,edges:{...t.edges},
 cities:t.cities.map(c=>({...c,edges:[...c.edges]})),
 roads:t.roads.map(r=>({...r,edges:[...r.edges],ends:[]})),
 fields:t.fields.map(f=>({...f,ports:[...f.ports],touchesCities:[...f.touchesCities]}))};
};
const manifest=prefix=>["L","L","L","W","W","W","W","X"].map((source,i)=>face(prefix+"ABCDEFGH"[i],source));
export const CLASSIC_FERRIES=manifest("CFER");
export const MODERN_FERRIES=manifest("MFER");

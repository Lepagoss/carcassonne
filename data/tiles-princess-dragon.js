// Abstract topology only; no artwork. Classic 2016 C2 inventory with the
// publisher's symbol counts and special tile rules (classic3 PDF pp. 1–5).
// Tile letters follow the WikiCarpedia C2 physical inventory. All 29 unique
// pictures were inspected; independent geometry review is still required.
// A garden is a printed feature; the Abbot rule controls its use.
import { BASE_TILES } from "./tiles-base.js";
const dirs=["N","E","S","W"],all="N0 N1 E0 E1 S0 S1 W0 W1";
const field=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(" "):[],touchesCities});
const road=(id,edges)=>({id,edges:edges.split("")});
const city=(id,edges,shield=false)=>({id,edges:edges.split(""),shield});
const make=(letter,symbol,edges,fields,{roads=[],cities=[],monastery=false,garden=false,count=1,princessSegmentId}={})=>({
 id:"CPD"+letter,expansion:"princess-dragon",count,symbol,edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),
 fields,roads,cities,monastery,garden,...(princessSegmentId?{princessSegmentId}:{})
});
function base(letter,symbol,baseId,extra={}){
 const t=structuredClone(BASE_TILES.find(x=>x.id===baseId));
 delete t.isStart;return {...t,id:"CPD"+letter,expansion:"princess-dragon",count:1,symbol,...extra};
}
const princess=(letter,baseId,extra={})=>base(letter,"princess",baseId,{princessSegmentId:"c1",...extra});
const dragon=(letter,baseId,extra)=>base(letter,"dragon",baseId,extra);
const portal=(letter,baseId,extra)=>base(letter,"portal",baseId,extra);
const volcano=(letter,baseId,extra)=>base(letter,"volcano",baseId,extra);
export const CLASSIC_PRINCESS_DRAGON=[
 princess("A","P"),
 princess("B","N",{garden:true}),
 princess("C","R"),
 princess("D","L"),
 princess("E","R"),
 // Two separate diagonal cities enclose a distinct field with no boundary ports.
 make("F","princess","CCCC",[field("f1","",["c1","c2"])],{cities:[city("c1","NW"),city("c2","ES")],princessSegmentId:"c1"}),
 dragon("G","V",{count:2}),
 dragon("H","U"),
 dragon("I","W"),
 dragon("J","E",{garden:true}),
 dragon("K","N"),
 dragon("L","K"),
 dragon("M","J"),
 dragon("N","F"),
 dragon("O","R",{monastery:true}),
 // Three separately ending roads meet the monastery; fields around it remain distinct.
 dragon("P","W",{monastery:true}),
 // A single road through the city tunnel, but two fields and one city.
 make("Q","dragon","RCRC",[field("f1","N0 N1",["c1"]),field("f2","S0 S1",["c1"])],{roads:[road("r1","NS")],cities:[city("c1","EW")]}),
 portal("R","W"),
 portal("S","T"),
 portal("T","K"),
 portal("U","J"),
 portal("V","P"),
 make("W","portal","RRRR",[field("f1","N0 W1"),field("f2","N1 E0 S1 W0"),field("f3","E1 S0")],{roads:[road("r1","NW"),road("r2","ES")]}),
 volcano("X","V"),
 make("Y","volcano","CFFC",[field("f1","E0 E1 S0 S1",["c1","c2"])],{cities:[city("c1","N"),city("c2","W")]}),
 volcano("Z","E"),
 make("1","volcano","FFRF",[field("f1",all)],{roads:[road("r1","S")]}),
 make("2","volcano","FFFF",[field("f1",all)]),
 volcano("3","U"),
];

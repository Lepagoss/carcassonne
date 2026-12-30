// Abstract C31 topology after inspection of the complete 26-card physical
// inventory, cross-checked against the publisher's 2025 symbol counts.
// No publisher images. Modern C31 letters run C..Z, 1..2.
import {BASE_TILES} from "./tiles-base.js";
const dirs=["N","E","S","W"],all="N0 N1 E0 E1 S0 S1 W0 W1";
const field=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(" "):[],touchesCities});
const road=(id,edges)=>({id,edges:edges.split("")});
const city=(id,edges,shield=false)=>({id,edges:edges.split(""),shield});
const make=(letter,symbol,edges,fields,{roads=[],cities=[],monastery=false,garden=false}={})=>({
 id:"MDF"+letter,expansion:"dragon-fairy",count:1,symbol,edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,
});
function base(letter,symbol,baseId,extra={}){
 const t=structuredClone(BASE_TILES.find(x=>x.id===baseId));
 delete t.isStart;return {...t,id:"MDF"+letter,expansion:"dragon-fairy",count:1,symbol,...extra};
}
const dragon=(letter,baseId,extra)=>base(letter,"dragon",baseId,extra);
const portal=(letter,baseId,extra)=>base(letter,"portal",baseId,extra);
const hoard=(letter,baseId,extra)=>base(letter,"hoard",baseId,extra);
export const MODERN_DRAGON_FAIRY=[
 dragon("C","P"),
 dragon("D","R"),
 base("E",null,"R"),
 make("F",null,"CCCC",[field("f1","",["c1","c2"])],{cities:[city("c1","NW",true),city("c2","ES")]}),
 dragon("G","V"),
 dragon("H","W"),
 dragon("I","E",{garden:true}),
 dragon("J","N"),
 dragon("K","K"),
 dragon("L","J"),
 dragon("M","F"),
 base("N",null,"R",{monastery:true}),
 // Three ends meet the monastery rather than connecting across it.
 dragon("O","W",{monastery:true}),
 make("P",null,"RCRC",[field("f1","N0 N1",["c1"]),field("f2","S0 S1",["c1"])],{roads:[road("r1","NS")],cities:[city("c1","EW")]}),
 portal("Q","W"),
 portal("R","R"),
 portal("S","K"),
 portal("T","J"),
 portal("U","P"),
 make("V","portal","RRRR",[field("f1","N0 W1"),field("f2","N1 E0 S1 W0"),field("f3","E1 S0")],{roads:[road("r1","NW"),road("r2","ES")]}),
 hoard("W","V"),
 make("X","hoard","CFFC",[field("f1","E0 E1 S0 S1",["c1","c2"])],{cities:[city("c1","N"),city("c2","W")]}),
 hoard("Y","E"),
 make("Z","hoard","FFRF",[field("f1",all)],{roads:[road("r1","S")]}),
 make("1","hoard","FFFF",[field("f1",all)]),
 hoard("2","U"),
];

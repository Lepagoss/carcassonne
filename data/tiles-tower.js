// Abstract physical C2 and C31 inventories verified visually; art remains external.
// Tower foundations are not themselves city, road or field segments.
import {BASE_TILES} from "./tiles-base.js";
const dirs=["N","E","S","W"],all="N0 N1 E0 E1 S0 S1 W0 W1";
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(" "):[],touchesCities});
const r=(id,edges)=>({id,edges:edges.split("")});
const c=(id,edges,shield=false)=>({id,edges:edges.split(""),shield});
const t=(letter,edges,fields,{roads=[],cities=[],monastery=false,garden=false,count=1}={})=>({
 id:letter,expansion:"tower",count,towerFoundation:true,edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden
});
function base(letter,id,extra={}){
 const b=structuredClone(BASE_TILES.find(x=>x.id===id));delete b.isStart;
 return {...b,id:letter,expansion:"tower",count:1,towerFoundation:true,...extra};
}
const bridge=letter=>t(letter,"RCRC",[f("f1","N0",["c1"]),f("f2","N1",["c1"]),f("f3","S0",["c1"]),f("f4","S1",["c1"])],{roads:[r("r1","NS")],cities:[c("c1","EW")]});
const split=letter=>t(letter,"CRCR",[f("f1","E0 W1",["c1"]),f("f2","E1 W0",["c2"])],{roads:[r("r1","EW")],cities:[c("c1","N"),c("c2","S")]});
const inner=(letter,shield)=>t(letter,"CCCC",[f("f1","",["c1","c2"])],{cities:[c("c1","NEW",shield),c("c2","S")]});
const separateCorner=letter=>t(letter,"CFFC",[f("f1","E0 E1 S0 S1",["c1","c2"])],{cities:[c("c1","N"),c("c2","W")]});
const twoCurves=letter=>t(letter,"RRRR",[f("f1","N0 W1"),f("f2","N1 E0 S1 W0"),f("f3","E1 S0")],{roads:[r("r1","NW"),r("r2","ES")]});
const threeTop=(letter,monastery=false)=>t(letter,"RRFR",[f("f1","N0 W1"),f("f2","N1 E0"),f("f3","E1 S0 S1 W0")],{roads:[r("r1","N"),r("r2","E"),r("r3","W")],monastery});
const eastRoad=letter=>t(letter,"CRCC",[f("f1","E0",["c1"]),f("f2","E1",["c1"])],{roads:[r("r1","E")],cities:[c("c1","NSW")]});
const classic=[
 bridge("A"),split("B"),base("C","T"),inner("D",true),
 t("E","FFRR",[f("f1","N0 N1 E0 E1 S0 W1"),f("f2","S1 W0")],{roads:[r("r1","S"),r("r2","W")],garden:true}),
 twoCurves("F"),threeTop("G"),base("H","X"),
 t("I","FFFF",[f("f1",all)],{garden:true}),base("J","B"),
 base("K","E",{count:2}),separateCorner("L"),
 t("M","CFRF",[f("f1","E0 E1 S0",["c1"]),f("f2","S1 W0 W1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","N")]}),
 base("N","K"),base("O","D"),eastRoad("P"),base("Q","N"),
];
export const CLASSIC_TOWER=classic.map(tile=>({...tile,id:"CTW"+tile.id}));
const special=(tile,kind,value)=>({...tile,id:"MTW"+tile.id,expansion:kind==="river"?"river":"towers-thieves",towerFoundation:kind!=="thief",deckGroup:kind==="tower"?"tower":kind==="river"?"river":"land",...(value?{thiefValue:value}:{})});
export const MODERN_TOWERS_THIEVES=[
 special(bridge("A"),"tower"),special(split("B"),"tower"),special(base("C","T"),"tower"),special(inner("D",false),"tower"),
 special(t("E","CCFC",[f("f1","S0 S1",["c1","c2"])],{cities:[c("c1","NW",true),c("c2","E")]}),"thief",2),
 special(t("F","RCRC",[f("f1","N0",["c1"]),f("f2","N1",["c1"]),f("f3","S0",["c1"]),f("f4","S1",["c1"])],{roads:[r("r1","N"),r("r2","S")],cities:[c("c1","EW",true)]}),"thief",2),
 special(twoCurves("G"),"thief",3),
 special(threeTop("H",true),"thief",6),
 special(base("I","E"),"thief",4),
 special(separateCorner("J"),"thief",3),
 special(base("K","K"),"tower"),
 special(base("L","D"),"thief",3),
 special(eastRoad("M"),"thief",5),
 special(t("N","CFRF",[f("f1","E0 E1 S0",["c1"]),f("f2","S1 W0 W1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","N")],garden:true}),"thief",4),
 special(base("O","T"),"thief",7),
 special(base("P","V",{garden:true}),"thief",5),
 special(base("Q","N"),"thief",4),
 // Publisher specifically says the field continues over the rocky river tunnel.
 special(t("R","CWWF",[f("f1","E0 E1 S0 S1 W0 W1",["c1"])],{cities:[c("c1","N")]}),"river"),
];

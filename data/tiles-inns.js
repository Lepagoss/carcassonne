// Abstract connectivity transcribed from the official 2.1 / 3.1 Big Box tile
// inventories p.22, with special-feature clarifications in the expansion rules.
// IDs are edition-specific. No scan or artwork is contained here.
const f=(id,ports,cities=[])=>({id,ports:ports?ports.split(" "):[],touchesCities:cities});
const r=(id,edges,inn=false,placeable=true)=>({id,edges:edges.split(""),...(inn?{inn:true}:{}),...(!placeable?{placeable:false}:{})});
const c=(id,edges,shield=false,cathedral=false)=>({id,edges:edges.split(""),shield,...(cathedral?{cathedral:true}:{})});
const t=(id,edges,fields,{roads=[],cities=[],monastery=false,garden=false,count=1,river=false}={})=>({
 id,expansion:river?"river":"inns-cathedrals",count,edges:Object.fromEntries(["N","E","S","W"].map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,
});
const both=[
 t("A","FFRR",[f("f1","N0 N1 E0 E1 S0 W1"),f("f2","S1 W0")],{roads:[r("r1","SW",true)]}),
 t("B","FRFR",[f("f1","N0 N1 E0 W1"),f("f2","E1 S0 S1 W0")],{roads:[r("r1","EW",true)],garden:true}),
 t("C","FRRR",[f("f1","N0 N1 E0 W1"),f("f2","E1 S0"),f("f3","S1 W0")],{roads:[r("r1","E",true),r("r2","S"),r("r3","W",true)]}),
 t("D","FRFR",[f("f1","N0 N1 E0 W1"),f("f2","E1 S0 S1 W0")],{roads:[r("r1","E"),r("r2","W")],monastery:true}),
 t("E","RRRR",[f("f1","N0 W1"),f("f2","E1 S0"),f("f3","N1 E0 S1 W0")],{roads:[r("r1","NW"),r("r2","ES")]}),
 t("F","CRFC",[f("f1","E0",["c1"]),f("f2","E1 S0 S1",["c1"])],{roads:[r("r1","E")],cities:[c("c1","NW")]}),
 t("G","CFFC",[f("f1","E0 E1 S0 S1",["c1"])],{cities:[c("c1","NW")]}),
 t("H","CCCC",[f("f1","",["c1","c2","c3","c4"])],{cities:[c("c1","N"),c("c2","E"),c("c3","S"),c("c4","W")],garden:true}),
 t("I","CRCR",[f("f1","E0",["c1"]),f("f2","E1",["c2"]),f("f3","W0",["c2"]),f("f4","W1",["c1"])],{cities:[c("c1","N"),c("c2","S")],roads:[r("r1","E"),r("r2","W"),r("r3","",false,false),r("r4","",false,false)]}),
 t("J","CFRF",[f("f1","E0 E1 S0",["c1"]),f("f2","S1 W0 W1",["c1"])],{cities:[c("c1","N")],roads:[r("r1","S")]}),
 t("Ka","CCCC",[],{cities:[c("c1","NESW",false,true)]}),
 t("Kb","CCCC",[],{cities:[c("c1","NESW",false,true)]}),
 t("L","CRRC",[f("f1","E0 S1",["c1"]),f("f2","E1 S0")],{cities:[c("c1","NW",true)],roads:[r("r1","ES",true)]}),
 t("M","CFRR",[f("f1","E0 E1 S0 W1",["c1"]),f("f2","S1 W0")],{cities:[c("c1","N")],roads:[r("r1","SW",true)]}),
 t("N","CFRC",[f("f1","E0 E1 S0",["c1"]),f("f2","S1",["c1"])],{cities:[c("c1","NW")],roads:[r("r1","S",true)]}),
 t("O","CCFC",[f("f1","S0 S1",["c1","c2","c3"])],{cities:[c("c1","N"),c("c2","E"),c("c3","W")]}),
 t("P","CCFC",[f("f1","S0 S1",["c1","c2"])],{cities:[c("c1","NE",true),c("c2","W")]}),
 t("Q","RCRC",[f("f1","N0",["c1"]),f("f2","N1",["c1"]),f("f3","S0",["c1"]),f("f4","S1",["c1"])],{cities:[c("c1","EW",true)],roads:[r("r1","N"),r("r2","S")]}),
];
export const CLASSIC_INNS=both.map(tile=>({...structuredClone(tile),id:"CI"+tile.id}));
export const MODERN_INNS=[
 ...both.map(tile=>({...structuredClone(tile),id:"MI"+tile.id,
   ...(tile.id==="I"?{roads:tile.roads.map(({placeable,...road})=>road)}:{})})),
 t("MIR","CCRF",[f("f1","S0",["c2"]),f("f2","S1 W0 W1",["c1","c2"])],{cities:[c("c1","N"),c("c2","E")],roads:[r("r1","S")]}),
 t("MIS","CFRC",[f("f1","S1",["c2"]),f("f2","E0 E1 S0",["c1","c2"])],{cities:[c("c1","N"),c("c2","W")],roads:[r("r1","S")]}),
 t("MIT","RWRW",[f("f1","N0 W1"),f("f2","N1 E0"),f("f3","E1 S0"),f("f4","S1 W0")],{roads:[r("r1","NS",true)],river:true}),
 t("MIU","CRCR",[f("f1","E0",["c1"]),f("f2","W0",["c2"]),f("f3","E1 W1",["c1","c2"])],{cities:[c("c1","N"),c("c2","S")],roads:[r("r1","E"),r("r2","W")]}),
 t("MIV","CRRR",[f("f1","E0",["c1"]),f("f2","W1",["c1"]),f("f3","E1 S0",["c1"]),f("f4","S1 W0",["c1"])],{cities:[c("c1","N")],roads:[r("r1","E"),r("r2","S"),r("r3","W")]}),
 t("MIW","RRRR",[f("f1","N1 E0"),f("f2","E1 S0"),f("f3","S1 W0"),f("f4","W1 N0"),f("f5","")],{roads:[r("r1","NESW",true)]}),
];

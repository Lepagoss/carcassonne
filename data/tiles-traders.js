// Abstract land topology from the publisher's 2.1 / 3.1 Big Box p.23.
// No art. Goods are associated with their particular city segment.
const f=(id,ports,cities=[])=>({id,ports:ports?ports.split(" "):[],touchesCities:cities});
const r=(id,edges)=>({id,edges:edges.split("")});
const c=(id,edges,goods)=>({id,edges:edges.split(""),shield:false,...(goods?{goods}:{})});
const t=(id,edges,fields,{roads=[],cities=[],monastery=false,garden=false,river=false}={})=>({
 id,expansion:river?"river":"traders-builders",count:1,edges:Object.fromEntries(["N","E","S","W"].map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,
});
const both=[
 t("A","CRFF",[f("f1","E0",["c1"]),f("f2","E1 S0 S1 W0 W1",["c1"])],{roads:[r("r1","E")],cities:[c("c1","N")]}),
 t("B","RRRR",[f("f1","N1 E0"),f("f2","E1 S0"),f("f3","S1 W0"),f("f4","W1 N0")],{roads:[r("r1","NS"),r("r2","EW")]}),
 t("C","CFRR",[f("f1","W1",["c1"]),f("f2","W0 S1"),f("f3","E0 E1 S0",["c1"])],{roads:[r("r1","S"),r("r2","W")],cities:[c("c1","N")]}),
 t("D","CCRC",[f("f1","S0",["c1"]),f("f2","S1",["c1","c2"])],{roads:[r("r1","S")],cities:[c("c1","NE","grain"),c("c2","W")]}),
 t("E","FCRC",[f("f1","N0 N1",["c1"]),f("f2","S0",["c1"]),f("f3","S1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","EW","grain")]}),
 t("F","CFRC",[f("f1","E0 E1 S0",["c1"]),f("f2","S1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","NW","grain")]}),
 t("G","CFFC",[f("f1","E0 E1 S0 S1",["c1"])],{cities:[c("c1","NW","grain")]}),
 t("H","CCFC",[f("f1","S0 S1",["c1"])],{cities:[c("c1","NEW","grain")]}),
 t("I","CCCR",[f("f1","W0",["c1"]),f("f2","W1",["c1"])],{roads:[r("r1","W")],cities:[c("c1","NES","grain")]}),
 t("J","FRRR",[f("f1","N0 N1 E0 W1"),f("f2","E1 S0"),f("f3","S1 W0")],{roads:[r("r1","E"),r("r2","S"),r("r3","W")],monastery:true}),
 t("K","CCRF",[f("f1","S0",["c1"]),f("f2","S1 W0 W1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","NE","cloth")],garden:true}),
 t("L","CCRC",[f("f1","S0",["c1"]),f("f2","S1",["c1","c2"])],{roads:[r("r1","S")],cities:[c("c1","NE","cloth"),c("c2","W")]}),
 t("M","CCCC",[f("f1","",["c1","c2","c3"])],{cities:[c("c1","NE","cloth"),c("c2","W"),c("c3","S")]}),
 t("N","FCCC",[f("f1","N0 N1",["c1"]),f("f2","",["c1","c2"])],{cities:[c("c1","EW","cloth"),c("c2","S")]}),
 t("O","CRRC",[f("f1","E0",["c1"]),f("f2","E1 S0",["c1"]),f("f3","S1",["c1"])],{roads:[r("r1","E"),r("r2","S")],cities:[c("c1","NW","cloth")]}),
 t("P","FCCC",[f("f1","N0 N1",["c1"]),f("f2","",["c1","c2"])],{cities:[c("c1","EW","wine"),c("c2","S")]}),
 t("Q","FCFC",[f("f1","N0 N1",["c1"]),f("f2","S0 S1",["c1"])],{cities:[c("c1","EW","wine")]}),
 t("R","RCRC",[f("f1","N0",["c1"]),f("f2","N1",["c1"]),f("f3","S0",["c1"]),f("f4","S1",["c1"])],{roads:[r("r1","N"),r("r2","S")],cities:[c("c1","EW","wine")]}),
 t("S","FCRC",[f("f1","N0 N1",["c1"]),f("f2","S0",["c1"]),f("f3","S1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","EW","wine")]}),
 t("T","CFFC",[f("f1","E0 E1 S0 S1",["c1"])],{cities:[c("c1","NW","wine")]}),
 t("U","CRRC",[f("f1","E0",["c1"]),f("f2","E1 S0",["c1"]),f("f3","S1",["c1"])],{roads:[r("r1","E"),r("r2","S")],cities:[c("c1","NW","wine")],garden:true}),
 t("V","CCRC",[f("f1","S0",["c1"]),f("f2","S1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","NEW","wine")]}),
 t("W","CRFC",[f("f1","E0",["c1"]),f("f2","E1 S0 S1",["c1"])],{roads:[r("r1","E")],cities:[c("c1","NW","wine")]}),
 t("X","CCCC",[f("f1","",["c1","c2"])],{cities:[c("c1","NE","wine"),c("c2","SW")]}),
];
export const CLASSIC_TRADERS=both.map(tile=>({...structuredClone(tile),id:"CT"+tile.id}));
const variants={
 A:t("A","CRFF",[f("f1","E0 E1 S0 S1 W0 W1",["c1"])],{roads:[r("r1","E")],cities:[c("c1","N")]}),
 I:t("I","CCRC",[f("f1","S0",["c1"]),f("f2","S1",["c1"])],{roads:[r("r1","S")],cities:[c("c1","NEW","grain")]}),
 J:t("J","FFRR",[f("f1","N0 N1 E0 E1 S0 S1 W0 W1")],{roads:[r("r1","S"),r("r2","W")],monastery:true}),
 L:t("L","CCRC",[f("f1","S1",["c1"]),f("f2","S0",["c1","c2"])],{roads:[r("r1","S")],cities:[c("c1","NW","cloth"),c("c2","E")]}),
 M:t("M","CCCC",[f("f1","",["c1","c2","c3"])],{cities:[c("c1","NW","cloth"),c("c2","E"),c("c3","S")]}),
 N:t("N","CCFC",[f("f1","S0 S1",["c1"]),f("f2","",["c1","c2"])],{cities:[c("c1","EW","cloth"),c("c2","N")]}),
 T:t("T","CCWW",[f("f1","S0 W1",["c1"]),f("f2","S1 W0")],{cities:[c("c1","NE","chicken")],river:true}),
 X:t("X","CCCC",[f("f1","",["c1","c2"])],{cities:[c("c1","NW","chicken"),c("c2","ES")]}),
};
export const MODERN_TRADERS=both.map(base=>{
 const tile=structuredClone(variants[base.id]??base);
 for(const city of tile.cities)if(city.goods==="wine")city.goods="chicken";
 return {...tile,id:"MT"+tile.id};
});

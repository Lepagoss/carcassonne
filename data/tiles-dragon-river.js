// Abstract virtual board cells for the two physical double cards shown in
// the publisher's 2025 Dragon & Fairy rules pp. 1–2. The flipped garden bend
// is an alternate face of the same physical cell, NOT an additional copy.
// Source branches have independent field banks joined across the center seam.
const dirs=["N","E","S","W"],all="N0 N1 E0 E1 S0 S1 W0 W1";
const field=(id,ports,touchesCities=[])=>({id,ports:ports.split(" "),touchesCities});
const tile=(id,edges,fields,extra={})=>({id,expansion:"river",count:1,
 edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads:[],cities:[],...extra});
export const DOUBLE_SOURCE_A="MDFSRC-A",DOUBLE_SOURCE_B="MDFSRC-B";
export const DOUBLE_LAKE_A="MDFLAKE-A",DOUBLE_LAKE_FLIP="MDFLAKE-A-flip",DOUBLE_LAKE_B="MDFLAKE-B";
export const MODERN_DRAGON_RIVER=[
 tile(DOUBLE_SOURCE_A,"CFWC",[field("f1","E0 S1",["c1"]),field("f2","E1 S0")],{cities:[{id:"c1",edges:["N","W"],shield:false}]}),
 tile(DOUBLE_SOURCE_B,"WFFF",[field("f1","N0 W1"),field("f2","N1 E0 E1 S0 S1 W0")],{monastery:true}),
 tile(DOUBLE_LAKE_A,"FFWW",[field("f1","N0 N1 E0 E1 S0 W1"),field("f2","S1 W0")],{garden:true}),
 tile(DOUBLE_LAKE_FLIP,"FWWF",[field("f1","N0 N1 E0 S1 W0 W1"),field("f2","E1 S0")],{garden:true,count:0,aliasOf:DOUBLE_LAKE_A}),
 tile(DOUBLE_LAKE_B,"WFFF",[field("f1",all)],{symbol:"hoard"}),
];
export const sourceFootprint=Object.freeze([{x:0,y:0,tileId:DOUBLE_SOURCE_A},{x:1,y:0,tileId:DOUBLE_SOURCE_B}]);
export function lakeFootprint(flip=false){return [{x:0,y:0,tileId:flip?DOUBLE_LAKE_FLIP:DOUBLE_LAKE_A},{x:0,y:1,tileId:DOUBLE_LAKE_B}];}

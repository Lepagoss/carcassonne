// Abstract topologies transcribed from the physical C2/C31 card galleries;
// personal tiles are supplied separately and never shuffled into the land deck.
// Explicit road ends are required for messenger transfers.
const dirs=["N","E","S","W"],all="N0 N1 E0 E1 S0 S1 W0 W1";
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(" "):[],touchesCities});
const c=(id,edges,shieldCount=0)=>({id,edges:edges.split(""),shield:shieldCount>0,...(shieldCount>1?{shieldCount}: {})});
const r=(id,edges,ends=[])=>({id,edges:edges.split(""),ends});
const end=(type,segmentId)=>({type,segmentId});
const t=(id,edges,fields,{roads=[],cities=[],monastery=false,garden=false,deckGroup="land"}={})=>({
 id,count:1,edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,deckGroup,
});
const fourMonastery=id=>t(id,"RRRR",[f("f1","N0 W1"),f("f2","N1 E0"),f("f3","E1 S0"),f("f4","S1 W0")],{monastery:true,
 roads:dirs.map((d,i)=>r("r"+(i+1),d,dirs.flatMap((_,j)=>i===j?[]:[end("road","r"+(j+1))])))});
// Vertical bridge connects north and south town; horizontal town remains continuous.
const crossingCities=(id,modern)=>t(id,"CCCC",[f("f1","",["c1","c2"]),f("f2","",["c1","c2"])],{
 cities:[c("c1","NS",modern?0:1),c("c2","EW",modern?1:0)]});
const twoShield=id=>t(id,"CCCC",[],{cities:[c("c1","NESW",2)]});
const singleRoad=(id,d)=>d==="W"?t(id,"CFFR",[f("f1","W1",["c1"]),f("f2","E0 E1 S0 S1 W0",["c1"])],{roads:[r("r1","W",[end("city","c1")])],cities:[c("c1","N")]}):
 t(id,"CRFF",[f("f1","E0",["c1"]),f("f2","E1 S0 S1 W0 W1",["c1"])],{roads:[r("r1","E",[end("city","c1")])],cities:[c("c1","N")]});
// The two neighboring city segments meet only at a corner; each facing road ends in its own city.
const cornerCities=id=>t(id,"CCRR",[f("f1","W1",["c1"]),f("f2","S0",["c2"]),f("f3","S1 W0",["c1","c2"])],{
 cities:[c("c1","N"),c("c2","E")],roads:[r("r1","W",[end("city","c1")]),r("r2","S",[end("city","c2")])]});
const roadKisses=(id,side,cityEnd=false)=>side==="E"
 ?t(id,"CRRF",[f("f1","E0",["c1"]),f("f2","S1 W0 W1",["c1"]),f("f3","E1 S0")],{cities:[c("c1","N")],roads:[r("r1","ES",cityEnd?[end("city","c1")]:[])]})
 :t(id,"CFRR",[f("f1","W1",["c1"]),f("f2","E0 E1 S0",["c1"]),f("f3","S1 W0")],{cities:[c("c1","N")],roads:[r("r1","SW",cityEnd?[end("city","c1")]:[])]});
const roundabout=id=>t(id,"RFRR",[f("f1","N0 W1"),f("f2","N1 E0 E1 S0"),f("f3","S1 W0")],{roads:[r("r1","NSW")]});
export const CLASSIC_CIVIC=[
 fourMonastery("B"),crossingCities("C",false),twoShield("D"),
 // The bridge's shielded north city ends partway down the south field.
 t("E","CCFC",[f("f1","",["c1","c2"]),f("f2","S0 S1",["c1","c2"])],{cities:[c("c1","N",1),c("c2","EW")]}),
 singleRoad("F","W"),cornerCities("G"),
 t("H","FFRF",[f("f1",all)],{roads:[r("r1","S")],garden:true}),
 t("I","FCFC",[f("f1","N0 N1",["c1"]),f("f2","S0 S1",["c1"])],{cities:[c("c1","EW",1)]}),
 roadKisses("J","E"),roadKisses("K","W"),
 // One continuous road in tunnel under the city; the south field crosses over its road.
 t("L","RCRC",[f("f1","N0",["c1"]),f("f2","N1",["c1"]),f("f3","S0 S1",["c1"])],{cities:[c("c1","EW",1)],roads:[r("r1","NS")]}),
 roundabout("M"),
].map(x=>({...x,id:"CAB"+x.id,expansion:"abbey-mayor"}));
export const MODERN_CIVIC=[
 fourMonastery("B"),crossingCities("C",true),twoShield("D"),
 t("E","CCRC",[f("f1","",["c1","c2"]),f("f2","S0",["c2"]),f("f3","S1",["c2"])],{cities:[c("c1","N"),c("c2","EW",1)],roads:[r("r1","S",[end("city","c2")])]}),
 singleRoad("F","E"),cornerCities("G"),
 t("H","CFRC",[f("f1","E0 E1 S0",["c1"]),f("f2","S1",["c1"])],{cities:[c("c1","NW")],roads:[r("r1","S",[end("city","c1")])]}),
 t("I","CFFF",[f("f1","E0 E1 S0 S1 W0 W1",["c1"])],{cities:[c("c1","N",1)]}),
 roadKisses("J","W",true),roadKisses("K","E",true),
 // Publisher specifically confirms north field continuous under waterfall;
 // south portions are separate despite the city bridge.
 t("L","WCWC",[f("f1","N0 N1",["c1"]),f("f2","S0",["c1"]),f("f3","S1",["c1"])],{cities:[c("c1","EW")],deckGroup:"river"}),
 roundabout("M"),
].map(x=>({...x,id:"MMM"+x.id,expansion:x.deckGroup==="river"?"river":"messengers-mayors"}));
export const CIVIC_PERSONAL_COUNTS=Object.freeze({"classic-2.1":{id:"CIV-ABBEY",physicalCount:6},"modern-2025":{id:"CIV-TOWN-HALL",physicalCount:6}});

export const ABBEY_TILE={id:"CIV-ABBEY",expansion:"abbey-mayor",personal:true,count:0,edges:{N:"*",E:"*",S:"*",W:"*"},roads:[],cities:[],fields:[],monastery:true};
export const TOWN_HALL_TILE={id:"CIV-TOWN-HALL",expansion:"messengers-mayors",personal:true,count:0,edges:{N:"*",E:"*",S:"*",W:"*"},roads:[],cities:[],fields:[],townHall:true,monastery:false};

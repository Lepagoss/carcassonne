// Abstract topology derived from the publisher's Big Box 2.1 tile table, p.22.
// No publisher artwork in this repository. Water ("W") is a boundary, not a feature.
// All four local edges and field ports use the same clockwise contract as BASE_TILES.
const ALL = "N0 N1 E0 E1 S0 S1 W0 W1";
const field=(id,ports,touchesCities=[])=>({id,ports:ports.split(" "),touchesCities});
const road=(edges)=>({id:"r1",edges});
const city=(id,edges)=>({id,edges,shield:false});
function make(n,edges,fields,{roads=[],cities=[],monastery=false,garden=false}={}){
 return {id:"CR"+n,expansion:"river",count:1,edges:Object.fromEntries(["N","E","S","W"].map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden};
}
export const CLASSIC_RIVER=[
 make(1,"FFWF",[field("f1",ALL)]),
 make(2,"CWRW",[field("f1","E0",["c1"]),field("f2","W1",["c1"]),field("f3","E1 S0"),field("f4","S1 W0")],{roads:[road(["S"])],cities:[city("c1",["N"])]}),
 make(3,"CWCW",[field("f1","E0 W1",["c1"]),field("f2","E1 W0",["c2"])],{cities:[city("c1",["N"]),city("c2",["S"])]}),
 make(4,"FWFW",[field("f1","N0 N1 E0 W1"),field("f2","E1 S0 S1 W0")]),
 make(5,"CCWW",[field("f1","S0 W1",["c1"]),field("f2","S1 W0")],{cities:[city("c1",["N","E"])]}),
 make(6,"WFWF",[field("f1","N0 S1 W0 W1"),field("f2","N1 E0 E1 S0")]),
 make(7,"WFFW",[field("f1","N0 W1"),field("f2","N1 E0 E1 S0 S1 W0")]),
 make(8,"FWRW",[field("f1","N0 N1 E0 W1"),field("f2","E1 S0"),field("f3","S1 W0")],{roads:[road(["S"])],monastery:true}),
 make(9,"RWWR",[field("f1","N0 W1"),field("f2","N1 E0 S1 W0"),field("f3","E1 S0")],{roads:[road(["N","W"])]}),
 make(10,"FWWF",[field("f1","N0 N1 E0 S1 W0 W1"),field("f2","E1 S0")],{garden:true}),
 make(11,"WRWR",[field("f1","N0 W1"),field("f2","N1 E0"),field("f3","E1 S0"),field("f4","S1 W0")],{roads:[road(["E","W"])]}),
 make(12,"FFWF",[field("f1",ALL)]),
];

// Third-edition Big Box tile table p.22, and base rules supplement p.8.
// Most middle tiles retain classic topology. Source and lake differ.
// Confirmed the source road crosses the headwater on the dam; the 3.1 Big Box p.22
// enlarged diagram shows three distinct fields separated by the two road edges and water.
// This remains offline pending independent topology review.
export const MODERN_RIVER=CLASSIC_RIVER.map((t,i)=>{
 if(i===0)return {...make(1,"RRWF",[field("f1","N1 E0"),field("f2","N0 S1 W0 W1"),field("f3","E1 S0")],{roads:[road(["N","E"])]}),id:"MR1"};
 if(i===3)return {...make(4,"WFWF",[field("f1","N0 S1 W0 W1"),field("f2","N1 E0 E1 S0")]),id:"MR4"};
 if(i===11)return {...make(12,"WFFF",[field("f1",ALL)],{monastery:true}),id:"MR12"};
 return {...structuredClone(t),id:"MR"+(i+1)};
});

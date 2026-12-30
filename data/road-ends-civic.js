// Explicit 2025 messenger destinations on base cards; not inferred by edge count.
// Other expansion families must receive their own physically verified table.
const city=id=>({type:"city",segmentId:id});
const junction=(...roads)=>Object.fromEntries(roads.map(id=>[id,roads.filter(other=>other!==id).map(segmentId=>({type:"road",segmentId}))]));
export const BASE_MESSENGER_ENDS=Object.freeze({
 A:{r1:[]}, // single monastery terminus, no other road at the monastery
 D:{r1:[]},J:{r1:[]},K:{r1:[]},O:{r1:[]},P:{r1:[]},U:{r1:[]},V:{r1:[]},
 L:junction("r1","r2","r3"),W:junction("r1","r2","r3"),X:junction("r1","r2","r3","r4"),
 S:{r1:[city("c1")]},T:{r1:[city("c1")]},
});
export function withBaseMessengerEnds(t){
 const entry=BASE_MESSENGER_ENDS[t.id.replace(/\.g$/,"")];
 if(!t.roads.length)return t;
 if(!entry||t.roads.some(r=>!Object.hasOwn(entry,r.id)))throw new RangeError("Missing base messenger endpoints: "+t.id);
 return {...t,roads:t.roads.map(r=>({...r,ends:entry[r.id]}))};
}

// Physical C31 inventory (Big Box 3.1 p22–23) and modern Dragon/Tower galleries.
// Each entry explicitly distinguishes a shared junction from separate bridges,
// a road ending at a city, and a field/volcano terminus. City is not a junction.
const single=id=>({r1:[city(id)]}),none=(...ids)=>Object.fromEntries(ids.map(id=>[id,[]]));
const sameCity=(id,...roads)=>Object.fromEntries(roads.map(r=>[r,[city(id)]]));
const fourInner=junction("r1","r2","r3","r4");
fourInner.r3.push(city("c1"));fourInner.r4.push(city("c2"));
export const EXPANSION_MESSENGER_ENDS=Object.freeze({
 // River and Inns & Cathedrals
 MR1:none("r1"),MR2:single("c1"),MR8:none("r1"),MR9:none("r1"),MR11:none("r1"),
 MIA:none("r1"),MIB:none("r1"),MIC:junction("r1","r2","r3"),MID:junction("r1","r2"),
 MIE:none("r1","r2"),MIF:single("c1"),MII:fourInner,MIJ:single("c1"),
 MIL:none("r1"),MIM:none("r1"),MIN:single("c1"),MIQ:sameCity("c1","r1","r2"),
 MIR:single("c2"),MIS:single("c2"),MIT:none("r1"),
 MIU:{r1:[city("c1")],r2:[city("c2")]},MIV:sameCity("c1","r1","r2","r3"),MIW:none("r1"),
 // Traders & Builders
 MTA:none("r1"),MTB:none("r1","r2"),MTC:{r1:[city("c1")],r2:[]},
 MTD:single("c1"),MTE:single("c1"),MTF:single("c1"),MTI:single("c1"),MTJ:none("r1","r2"),
 MTK:single("c1"),MTL:single("c1"),MTO:sameCity("c1","r1","r2"),MTR:sameCity("c1","r1","r2"),
 MTS:single("c1"),MTU:sameCity("c1","r1","r2"),MTV:single("c1"),MTW:single("c1"),
 // Dragon & Fairy
 MDFC:none("r1"),MDFG:none("r1"),MDFH:junction("r1","r2","r3"),
 MDFK:none("r1"),MDFL:none("r1"),MDFO:junction("r1","r2","r3"),
 MDFP:none("r1"),MDFQ:junction("r1","r2","r3"),MDFS:none("r1"),MDFT:none("r1"),
 MDFU:none("r1"),MDFV:none("r1","r2"),MDFW:none("r1"),MDFZ:none("r1"),MDF2:none("r1"),
 // Towers & Thieves
 MTWA:none("r1"),MTWB:none("r1"),MTWC:single("c1"),MTWF:sameCity("c1","r1","r2"),
 MTWG:none("r1","r2"),MTWH:junction("r1","r2","r3"),MTWK:none("r1"),MTWL:none("r1"),
 MTWM:single("c1"),MTWN:single("c1"),MTWO:single("c1"),MTWP:none("r1"),
});
export function withMessengerEnds(t){
 if(!t.roads.length||t.roads.every(r=>Array.isArray(r.ends)))return t;
 if(t.expansion==="base")return withBaseMessengerEnds(t);
 const entry=EXPANSION_MESSENGER_ENDS[t.id];
 if(!entry||t.roads.some(r=>!Object.hasOwn(entry,r.id)))throw new RangeError("Missing expansion messenger endpoints: "+t.id);
 return {...t,roads:t.roads.map(r=>({...r,ends:entry[r.id]}))};
}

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

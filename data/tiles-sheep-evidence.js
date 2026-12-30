// Evidence-only #9 faces. Not registered, not a full deck, never training data.
// C2 letter IDs follow the published physical catalogue; modern IDs are
// provisional rulebook-example labels until a complete physical atlas is found.
const dirs=['N','E','S','W'];
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(' '):[],touchesCities});
const c=(id,edges,cityPorts)=>({id,edges:edges.split(''),...(cityPorts?{cityPorts:cityPorts.split(' ')}:{})});
const r=(id,edges)=>({id,edges:edges.split(''),ends:[]});
const t=(id,edges,fields,{cities=[],roads=[],count=1,...attrs}={})=>({
 id,count,expansion:id.startsWith('CSH')?'hills-sheep':'sheep-shepherds',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,cities,roads,...attrs
});
// Published English C2 p5: the city extends into a single full-city side,
// but stops at the opposite field edge, separating its two field halves.
// The N/S city segments on L are distinct; the E city seam is offset.
// Two opposing copies of L connect all four city parts (not merely pairs).
const split=(id,{modern=false,geese=false,vineyard=true,count=1}={})=>t(id,'CCCF',[f('f1','W0 W1',['c1','c2'])],{
 cities:[c('c1','NE',modern?'N0 N1 N2 N3 E0 E1':'N0 N1 N2 N3 E0 E1 E2'),c('c2','ES',modern?'E2 E3 S0 S1 S2 S3':'E3 S0 S1 S2 S3')],
 vineyard,geese,count
});
const separateCityFields=(id,attrs={})=>t(id,'FCFC',[f('f1','N0 N1',['c1','c2']),f('f2','S0 S1',['c1','c2'])],{cities:[c('c1','E'),c('c2','W')],...attrs});
export const CLASSIC_SHEEP_EVIDENCE=[
 t('CSHE','FFRR',[f('f1','N0 N1 E0 E1 S0 W1'),f('f2','S1 W0')],{roads:[r('r1','S'),r('r2','W')],hill:true,garden:true}),
 t('CSHK','FFFC',[f('f1','N0 N1 E0',['c1']),f('f2','E1 S0 S1',['c1'])],{cities:[c('c1','W')],vineyard:true,count:2}),
 split('CSHL',{count:2}),
 separateCityFields('CSHO',{vineyard:true}),
];
// Publisher 2025 p5 explicitly distinguishes the centred seam: an identical
// split edge preserves two cities, unlike the offset C2 seam. Two illustrations
// show different vineyard/geese designs of this geometry. The river bend with
// monastery is established by publisher p1 (enters N, leaves E).
export const MODERN_SHEEP_EVIDENCE=[
 split('MSH-example-split-geese',{modern:true,geese:true,vineyard:false}),
 split('MSH-example-split-vineyard',{modern:true}),
 separateCityFields('MSH-example-separated-fields',{vineyard:true}),
 t('MSH-example-river','W W F F'.replaceAll(' ',''),[f('f1','N1 E0'),f('f2','N0 E1 S0 S1 W0 W1')],{expansion:'river',deckGroup:'river',monastery:true,geese:true}),
];

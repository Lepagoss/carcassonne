// Abstract #9 C2 and C3.1 inventories, all lettered faces visually reviewed in
// the Wikicarpedia-derived catalogue; rulebook p5 establishes the special seams.
// No artwork included. Independent topology review and gameplay gates remain.
const dirs=['N','E','S','W'];
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(' '):[],touchesCities});
const c=(id,edges,cityPorts)=>({id,edges:edges.split(''),...(cityPorts?{cityPorts:cityPorts.split(' ')}:{})});
const cr=id=>({type:'city',segmentId:id}),rr=id=>({type:'road',segmentId:id});
const r=(id,edges,ends=[])=>({id,edges:edges.split(''),ends});
const tile=(id,edges,fields,{cities=[],roads=[],count=1,...attrs}={})=>({
 id,count,expansion:id.startsWith('CSH')?'hills-sheep':'sheep-shepherds',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,cities,roads,...attrs
});
const capSouthRoad=(id,attrs)=>tile(id,'CFRF',[f('f1','E0 E1 S0',['c1']),f('f2','S1 W0 W1',['c1'])],{cities:[c('c1','N')],roads:[r('r1','S',[cr('c1')])],...attrs});
const joinedCorner=(id,attrs)=>tile(id,'CFFC',[f('f1','E0 E1 S0 S1',['c1'])],{cities:[c('c1','NW')],...attrs});
const disconnectedCorner=(id,attrs)=>tile(id,'CFFC',[f('f1','E0 E1 S0 S1',['c1','c2'])],{cities:[c('c1','N'),c('c2','W')],...attrs});
const oppositeCaps=(id,attrs)=>tile(id,'CFCF',[f('f1','E0 E1 W0 W1',['c1','c2'])],{cities:[c('c1','N'),c('c2','S')],...attrs});
const independentCitiesFields=(id,attrs)=>tile(id,'FCFC',[f('f1','N0 N1',['c1','c2']),f('f2','S0 S1',['c1','c2'])],{cities:[c('c1','E'),c('c2','W')],...attrs});
const innCorner=(id,attrs)=>tile(id,'CRRF',[f('f1','E0 S1 W0 W1',['c1']),f('f2','E1 S0')],{cities:[c('c1','N')],roads:[r('r1','ES')],...attrs});
const villageSW=(id,attrs)=>tile(id,'FFRR',[f('f1','N0 N1 E0 E1 S0 W1'),f('f2','S1 W0')],{roads:[r('r1','S',[rr('r2')]),r('r2','W',[rr('r1')])],...attrs});
const villageNS=(id,attrs)=>tile(id,'RFRF',[f('f1','N0 S1 W0 W1'),f('f2','N1 E0 E1 S0')],{roads:[r('r1','N',[rr('r2')]),r('r2','S',[rr('r1')])],garden:true,...attrs});
const EWandStub=(id,attrs)=>tile(id,'FRRR',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0 S1 W0')],{roads:[r('r1','EW'),r('r2','S')],...attrs});
const split=(id,{modern=false,geese=false,vineyard=true,count=1}={})=>tile(id,'CCCF',[f('f1','W0 W1',['c1','c2'])],{
 cities:[c('c1','NE',modern?'N0 N1 N2 N3 E0 E1':'N0 N1 N2 N3 E0 E1 E2'),c('c2','ES',modern?'E2 E3 S0 S1 S2 S3':'E3 S0 S1 S2 S3')],
 vineyard,geese,count
}); // L is rotated 90° clockwise from catalogue thumbnail (split side E).
const capRoadSouthWithWestCity=(id,attrs)=>tile(id,'CFRC',[f('f1','E0 E1 S0',['c1']),f('f2','S1',['c1','c2'])],{cities:[c('c1','N'),c('c2','W')],roads:[r('r1','S',[cr('c1')])],...attrs});
export const CLASSIC_SHEEP=[
 tile('CSHA','CFRR',[f('f1','E0 E1 S0 W1',['c1']),f('f2','S1 W0')],{cities:[c('c1','N')],roads:[r('r1','SW')],hill:true}),
 innCorner('CSHB',{hill:true}),
 capSouthRoad('CSHC',{hill:true}),
 joinedCorner('CSHD',{hill:true}),
 villageSW('CSHE',{hill:true,garden:true}),
 villageNS('CSHF',{hill:true}),
 oppositeCaps('CSHG',{hill:true}),
 disconnectedCorner('CSHH',{hill:true}),
 innCorner('CSHI',{monastery:true}),
 tile('CSHJ','RRRF',[f('f1','N1 E0'),f('f2','N0 E1 S0 S1 W0 W1')],{roads:[r('r1','NE'),r('r2','S')],monastery:true}),
 // City tip stops at E, so opposite field halves meet only via another field.
 tile('CSHK','FFFC',[f('f1','N0 N1 E0',['c1']),f('f2','E1 S0 S1',['c1'])],{cities:[c('c1','W')],vineyard:true,count:2}),
 split('CSHL',{count:2}),
 joinedCorner('CSHM',{vineyard:true}),
 capRoadSouthWithWestCity('CSHN',{vineyard:true}),
 independentCitiesFields('CSHO',{vineyard:true}),
 EWandStub('CSHP',{vineyard:true}),
];
export const MODERN_SHEEP=[
 tile('MSHA','CFFR',[f('f1','W1',['c1']),f('f2','E0 E1 S0 S1 W0',['c1'])],{cities:[c('c1','N')],roads:[r('r1','W',[cr('c1')])],vineyard:true}),
 tile('MSHB','CRFF',[f('f1','E0',['c1']),f('f2','E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')],roads:[r('r1','E',[cr('c1')])],geese:true}),
 capSouthRoad('MSHC',{vineyard:true}),
 joinedCorner('MSHD',{vineyard:true}),
 villageSW('MSHE',{geese:true}),
 villageNS('MSHF',{geese:true}),
 oppositeCaps('MSHG',{geese:true}),
 disconnectedCorner('MSHH',{geese:true}),
 innCorner('MSHI',{monastery:true}),
 tile('MSHJ','RRRF',[f('f1','N1 E0'),f('f2','N0 E1 S0 S1 W0 W1')],{roads:[r('r1','NE'),r('r2','S')],geese:true}),
 tile('MSHK','RFRR',[f('f1','N0 W1'),f('f2','N1 E0 E1 S0 S1 W0')],{roads:[r('r1','NW'),r('r2','S')],geese:true}),
 // Source groups L ×2, but p5 shows the two separate print traits, not
 // two identical vineyard cards. Keep physical variants individually.
 split('MSHL-vineyard',{modern:true}),
 split('MSHL-geese',{modern:true,geese:true,vineyard:false}),
 joinedCorner('MSHM',{vineyard:true}),
 capRoadSouthWithWestCity('MSHN',{vineyard:true}),
 independentCitiesFields('MSHO',{vineyard:true}),
 EWandStub('MSHP',{geese:true}),
 tile('MSHQ','CCRF',[f('f1','S0',['c1','c2']),f('f2','S1 W0 W1',['c1'])],{cities:[c('c1','N'),c('c2','E')],roads:[r('r1','S',[cr('c1')])],vineyard:true}),
 tile('MSHR','WWFF',[f('f1','N1 E0'),f('f2','N0 E1 S0 S1 W0 W1')],{expansion:'river',deckGroup:'river',monastery:true,geese:true}),
];

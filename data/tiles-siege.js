// Abstract 2025 #7 physical tiles, oriented as in the two photographs
// BGG image 9163866/9163867. Source images are not distributed. Stable
// photo-index identifiers are retained; catalog-letter mapping is deferred.
// Icon reading order follows the printed upright icons, NOT player rotation.
const dirs=['N','E','S','W'];
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(' '):[],touchesCities});
const r=(id,edges,extra={})=>({id,edges:edges.split(''),ends:[],...extra});
const cityEnd=id=>({type:'city',segmentId:id});
const roadEnd=id=>({type:'road',segmentId:id});
const c=(id,edges,shield=false)=>({id,edges:edges.split(''),shield});
const t=(n,edges,fields,{roads=[],cities=[],monastery=false,garden=false,symbols,river=false}={})=>({
 id:'MSD-P'+String(n).padStart(2,'0'),count:1,expansion:river?'river':'sieges-defenders',deckGroup:river?'river':'land',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,siegeSymbols:symbols,
});
const both=['c1','c2'];
export const MODERN_SIEGE_TILES=[
 t(1,'CCCC',[f('f1','',both)],{cities:[c('c1','NW',true),c('c2','ES')],symbols:['traveler','knight']}),
 // North road ends at the city; E and S meet a separate 3-way junction
 // with an internal link to the west city. Internal non-edge branch is
 // provisional (same non-placeable convention as earlier junctions).
 t(2,'RRRC',[f('f1','N0',['c1']),f('f2','N1 E0',['c1']),f('f3','E1 S0'),f('f4','S1',['c1'])],{cities:[c('c1','W')],roads:[r('r1','N',{ends:[cityEnd('c1')]}),r('r2','E',{ends:[roadEnd('r3'),roadEnd('r4')]}),r('r3','S',{ends:[roadEnd('r2'),roadEnd('r4')]}),r('r4','',{ends:[roadEnd('r2'),roadEnd('r3'),cityEnd('c1')],placeable:false})],symbols:['?']}),
 // Publisher p8: road ends at river, separating the two western farms.
 t(3,'WFWR',[f('f1','N0 W1'),f('f2','S1 W0'),f('f3','N1 E0 E1 S0')],{roads:[r('r1','W')],garden:true,symbols:['knight'],river:true}),
 t(4,'FRRF',[f('f1','N0 N1 E0 S1 W0 W1'),f('f2','E1 S0')],{roads:[r('r1','ES')],monastery:true,symbols:['monk','knight']}),
 t(5,'RFRF',[f('f1','N0 S1 W0 W1'),f('f2','N1 E0 E1 S0')],{roads:[r('r1','NS')],garden:true,symbols:['traveler','knight']}),
 t(6,'FCCR',[f('f1','N0 N1 W1',['c1']),f('f2','W0',['c1'])],{cities:[c('c1','ES')],roads:[r('r1','W',{ends:[cityEnd('c1')]})],symbols:['traveler','knight']}),
 t(7,'FCCC',[f('f1','N0 N1',both)],{cities:[c('c1','SW',true),c('c2','E')],symbols:['traveler']}),
 t(8,'CCFC',[f('f1','S0 S1',['c1'])],{cities:[c('c1','NEW')],symbols:['monk','knight']}),
 t(9,'CCFC',[f('f1','',both),f('f2','S0 S1',['c2'])],{cities:[c('c1','N'),c('c2','EW',true)],symbols:['?']}),
 t(10,'RCCC',[f('f1','N0',['c1']),f('f2','N1',['c1','c2','c3'])],{cities:[c('c1','W'),c('c2','E'),c('c3','S')],roads:[r('r1','N',{ends:[cityEnd('c1')]})],symbols:['?']}),
 t(11,'CFRC',[f('f1','',both),f('f2','E0 E1 S0',['c1']),f('f3','S1',['c2'])],{cities:[c('c1','N'),c('c2','W')],roads:[r('r1','S',{ends:[roadEnd('r2'),roadEnd('r3')]}),r('r2','',{ends:[roadEnd('r1'),roadEnd('r3'),cityEnd('c1')],placeable:false}),r('r3','',{ends:[roadEnd('r1'),roadEnd('r2'),cityEnd('c2')],placeable:false})],symbols:['traveler','knight']}),
 t(12,'RCFF',[f('f1','N0 N1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','E')],roads:[r('r1','N')],monastery:true,symbols:['monk']}),
 t(13,'CRRF',[f('f1','E0 S1 W0 W1',['c1']),f('f2','E1 S0')],{cities:[c('c1','N')],roads:[r('r1','ES')],symbols:['?']}),
 // Publisher p7 explicitly states that ALL four branches form one road.
 t(14,'RRRR',[f('f1','N0 W1'),f('f2','N1 E0'),f('f3','E1 S0'),f('f4','S1 W0'),f('f5','')],{roads:[r('r1','NESW')],monastery:true,symbols:['traveler']}),
 t(15,'RCCR',[f('f1','N0 W1'),f('f2','N1 W0',['c1'])],{cities:[c('c1','ES',true)],roads:[r('r1','NW')],symbols:['traveler','knight']}),
 // Publisher p8 highlights the pointed city corner dividing the east field.
 t(16,'FFFC',[f('f1','N0 N1 E0',['c1']),f('f2','E1 S0 S1',['c1'])],{cities:[c('c1','W')],symbols:['monk','knight']}),
 t(17,'RRCR',[f('f1','N0 W1'),f('f2','N1 E0',['c1']),f('f3','E1',['c1']),f('f4','W0',['c1'])],{cities:[c('c1','S')],roads:[r('r1','N',{ends:[roadEnd('r2'),roadEnd('r4')]}),r('r2','W',{ends:[roadEnd('r1'),roadEnd('r4')]}),r('r3','E',{ends:[cityEnd('c1')]}),r('r4','',{ends:[roadEnd('r1'),roadEnd('r2'),cityEnd('c1')],placeable:false})],symbols:['traveler','knight']}),
 // Publisher p7: road crosses continuous city; four distinct outer farms.
 t(18,'CRCR',[f('f1','E0',['c1']),f('f2','E1',['c1']),f('f3','W0',['c1']),f('f4','W1',['c1'])],{cities:[c('c1','NS')],roads:[r('r1','EW')],symbols:['?']}),
];

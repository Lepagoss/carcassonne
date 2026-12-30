// Abstract corrected C2 #8 and C31 #8 physical card connectivity, oriented as
// the lettered inventories in Wikicarpedia (see docs/expansions/buildings-engine.md).
// All 27 distinct card faces visually checked, no scans or images distributed.
// Independent geometry/interaction review remains a gate.
const dirs=['N','E','S','W'],all='N0 N1 E0 E1 S0 S1 W0 W1';
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(' '):[],touchesCities});
const c=(id,edges,shield=false)=>({id,edges:edges.split(''),shield});
const cityEnd=segmentId=>({type:'city',segmentId});
const roadEnd=segmentId=>({type:'road',segmentId});
const r=(id,edges,ends=[],inn=false)=>({id,edges:edges.split(''),ends,...(inn?{inn:true}:{})});
const t=(id,edges,fields,{roads=[],cities=[],monastery=false,garden=false,bazaar=false,count=1,river=false}={})=>({
 id,count,expansion:river?'river':id.startsWith('CB')?'bridges-castles-bazaars':'castles-bridges',
 deckGroup:river?'river':'land',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,...(bazaar?{bazaar:true}:{})
});
const horizontal=(id,{monastery=false,shield=false,bazaar=false}={})=>t(id,'FCFC',[f('f1','N0 N1',['c1']),f('f2','S0 S1',['c1'])],{cities:[c('c1','EW',shield)],monastery,bazaar});
const twoRoadEnds=(id,{inn=false,garden=false,bazaar=false}={})=>t(id,'RFRF',[f('f1','N0 S1 W0 W1'),f('f2','N1 E0 E1 S0')],{roads:[r('r1','N',[roadEnd('r2')]),r('r2','S',[roadEnd('r1')],inn)],garden,bazaar});
const ewMonastery=id=>t(id,'FRFR',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0 S1 W0')],{roads:[r('r1','EW')],monastery:true});
const roadToWestCity=(id,garden)=>t(id,'FRFC',[f('f1','N0 N1 E0',['c1']),f('f2','E1 S0 S1',['c1'])],{roads:[r('r1','E',[cityEnd('c1')])],cities:[c('c1','W')],garden});
export const CLASSIC_BUILDINGS=[
 t('CBA','FFFF',[f('f1',all)],{bazaar:true}),
 t('CBB','CFRF',[f('f1','E0 E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')],roads:[r('r1','S')],bazaar:true}),
 twoRoadEnds('CBC',{inn:true,bazaar:true}),
 t('CBD','CCCC',[],{cities:[c('c1','NESW')],count:2,bazaar:true}),
 twoRoadEnds('CBE',{garden:true,bazaar:true}),
 ewMonastery('CBF'),
 horizontal('CBG',{monastery:true}), // monastery inside the city, separate feature
 t('CBH','CCRC',[f('f1','S0',['c2']),f('f2','S1',['c1','c2','c3'])],{cities:[c('c1','N'),c('c2','E'),c('c3','W')],roads:[r('r1','S',[cityEnd('c2')])]}),
 roadToWestCity('CBI',true),
 t('CBJ','FFRF',[f('f1',all)],{roads:[r('r1','S',[],true)],bazaar:true}),
 horizontal('CBK',{bazaar:true}),
];
export const MODERN_BUILDINGS=[
 ewMonastery('MBA'),
 horizontal('MBB',{monastery:true}), // monastery on south field, not inside city
 // Upper road goes to the city; south road stops independently at the village.
 // The village divides the two lower fields as in publisher p.7.
 t('MBC','FCRR',[f('f1','N0 N1 W1',['c1']),f('f2','S0',['c1']),f('f3','S1 W0')],{cities:[c('c1','E')],roads:[r('r1','W',[cityEnd('c1')]),r('r2','S')]}),
 t('MBD','RRRF',[f('f1','N1 E0'),f('f2','E1 S0'),f('f3','N0 S1 W0 W1')],{roads:[r('r1','NE'),r('r2','S')]}),
 t('MBE','RFRR',[f('f1','N0 W1'),f('f2','N1 E0 E1 S0'),f('f3','S1 W0')],{roads:[r('r1','NW'),r('r2','S')]}),
 t('MBF','CRRR',[f('f1','E0 W1',['c1']),f('f2','E1 S0'),f('f3','S1 W0')],{cities:[c('c1','N')],roads:[r('r1','EW'),r('r2','S')]}),
 t('MBG','CCFC',[f('f1','S0 S1',['c1'])],{cities:[c('c1','NEW',true)]}),
 t('MBH','CCRC',[f('f1','S0',['c1']),f('f2','S1',['c1'])],{cities:[c('c1','NEW',true)],roads:[r('r1','S',[cityEnd('c1')])]}),
 twoRoadEnds('MBI'),
 t('MBJ','CCFC',[f('f1','S0 S1',['c1','c2','c3'])],{cities:[c('c1','N'),c('c2','E'),c('c3','W')]}),
 t('MBK','FCFR',[f('f1','N0 N1 W1',['c1']),f('f2','S0 S1 W0',['c1'])],{cities:[c('c1','E')],roads:[r('r1','W',[cityEnd('c1')])]}),
 roadToWestCity('MBL',true),
 t('MBM','CFFR',[f('f1','W1',['c1']),f('f2','E0 E1 S0 S1 W0',['c1'])],{cities:[c('c1','N')],roads:[r('r1','W',[cityEnd('c1')])]}),
 t('MBN','CRFF',[f('f1','E0',['c1']),f('f2','E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')],roads:[r('r1','E',[cityEnd('c1')])]}),
 horizontal('MBO',{shield:true}),
 // Publisher p.7 explicitly splits the two north-side banks.
 t('MBP','CWCW',[f('f1','W1',['c1']),f('f2','E0',['c1']),f('f3','E1 W0',['c2'])],{cities:[c('c1','N'),c('c2','S')],river:true}),
];

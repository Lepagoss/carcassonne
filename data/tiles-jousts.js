// Expansion 6 (2025) abstract preview only. Not admitted to profiles.
// Prize statues reference the specific city segment, not the whole tile.
const dirs=['N','E','S','W'];
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(' '):[],touchesCities});
const c=(id,edges,shield=false)=>({id,edges:edges.split(''),shield});
const end=(type,segmentId)=>({type,segmentId});
const r=(id,edges,cityId)=>({id,edges:edges.split(''),ends:cityId?[end('city',cityId)]:[]});
const t=(id,edges,fields,{roads=[],cities=[],monastery=false,garden=false,count=1,...extra}={})=>({id:'MJC'+id,count,expansion:'jousts-crests',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,...extra});
const radial=(id,shield=false)=>t(id,'CRRC',[f('f1','E0',['c1']),f('f2','E1 S0',['c1']),f('f3','S1',['c1'])],{cities:[c('c1','NW',shield)],roads:[r('r1','E','c1'),r('r2','S','c1')]});
export const MODERN_JOUSTS_LAND=[
 radial('A'),
 t('B','CRFF',[f('f1','E0',['c1']),f('f2','E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')],roads:[r('r1','E','c1')]}),
 t('C','CFFR',[f('f1','W1',['c1']),f('f2','E0 E1 S0 S1 W0',['c1'])],{cities:[c('c1','N')],roads:[r('r1','W','c1')],garden:true}),
 t('D','CRRR',[f('f1','E0',['c1']),f('f2','E1 S0 W1',['c1']),f('f3','S1 W0')],{cities:[c('c1','N')],roads:[r('r1','E','c1'),r('r2','SW')]}),
 t('E','CRRR',[f('f1','W1',['c1']),f('f2','E0 S1 W0',['c1']),f('f3','E1 S0')],{cities:[c('c1','N')],roads:[r('r1','W','c1'),r('r2','ES')]}),
 t('F','CFFF',[f('f1','E0 E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')],monastery:true}),
 radial('G'),
 t('H','CRRR',[f('f1','E0',['c1']),f('f2','E1 S0'),f('f3','S1 W0'),f('f4','W1',['c1']),f('f5','')],{cities:[c('c1','N')],roads:[r('r1','ESW','c1')]}),
 // Rulebook p8: north field continuous under the road stub; south road divides fields.
 t('T','RWRW',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0'),f('f3','S1 W0')],{roads:[r('r1','N'),r('r2','S')],deckGroup:'river',expansion:'river'}),
];
const prize=(tile,statueSegmentId='c1')=>({...tile,deckGroup:'prize',noMeepleOnPlacement:true,statueSegmentId});
export const MODERN_JOUSTS_PRIZES=[
 prize(t('I','CRFC',[f('f1','E0',['c1']),f('f2','E1 S0 S1',['c1'])],{cities:[c('c1','NW',true)],roads:[r('r1','E','c1')]})),
 prize(t('J','CFFC',[f('f1','E0 E1 S0 S1',['c1'])],{cities:[c('c1','NW',true)],count:2})),
 prize(t('K','CRRC',[f('f1','E0 S1',['c1']),f('f2','E1 S0')],{cities:[c('c1','NW',true)],roads:[r('r1','ES')]})),
 prize(t('L','CFRC',[f('f1','E0 E1 S0',['c1']),f('f2','S1',['c1'])],{cities:[c('c1','NW',true)],roads:[r('r1','S','c1')]})),
 prize(t('M','CCCC',[f('f1','',['c1','c2']),f('f2','',['c1','c2'])],{cities:[c('c1','NS'),c('c2','EW',true)]}),'c2'),
 prize(t('N','CCRC',[f('f1','S0',['c1']),f('f2','S1',['c1'])],{cities:[c('c1','NEW',true)],roads:[r('r1','S','c1')]})),
 prize(t('O','CCRF',[f('f1','S0',['c1']),f('f2','S1 W0 W1',['c1'])],{cities:[c('c1','NE',true)],roads:[r('r1','S','c1')]})),
 prize(t('P','CFRC',[f('f1','E0 E1 S0',['c1']),f('f2','S1',['c1'])],{cities:[c('c1','NW',true)],roads:[r('r1','S','c1')]})),
 prize(t('Q','CCFC',[f('f1','',['c1','c2']),f('f2','S0 S1',['c1'])],{cities:[c('c1','EW',true),c('c2','N')]})),
 prize(t('R','CCFC',[f('f1','S0 S1',['c1'])],{cities:[c('c1','NEW',true)]})),
 prize(t('S','CCCC',[f('f1','',['c1','c2'])],{cities:[c('c1','NE',true),c('c2','SW')]})),
];

// Expansion 6 (classic), abstract prototype only. Not registered in playable profiles.
// IDs follow the physical tile gallery; no third-party art is included.
const dirs=['N','E','S','W'],all='N0 N1 E0 E1 S0 S1 W0 W1';
const f=(id,ports,touchesCities=[],extra={})=>({id,ports:ports?ports.split(' '):[],touchesCities,...extra});
const r=(id,edges,extra={})=>({id,edges:edges.split(''),...extra});
const c=(id,edges,shield=false)=>({id,edges:edges.split(''),shield});
const t=(id,edges,fields,{roads=[],cities=[],monastery=false,garden=false,...extra}={})=>({id,count:1,expansion:'count-king-robber',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads,cities,monastery,garden,...extra});
export const CLASSIC_KING_ROBBER=[
 t('CKRA','CRRC',[f('f1','E0',['c1']),f('f2','E1 S0',['c1']),f('f3','S1',['c1'])],{cities:[c('c1','NW')],roads:[r('r1','E'),r('r2','S')]}),
 t('CKRB','CFFR',[f('f1','W1',['c1']),f('f2','E0 E1 S0 S1 W0',['c1'])],{cities:[c('c1','N')],roads:[r('r1','W')],garden:true}),
 // The publisher explicitly describes two independently connected cities crossing on the bridge.
 t('CKRC','CCCC',[f('f1','',['c1','c2']),f('f2','',['c1','c2'])],{cities:[c('c1','NS'),c('c2','EW')]}),
 t('CKRD','CRRR',[f('f1','W1',['c1']),f('f2','E0 S1 W0',['c1']),f('f3','E1 S0')],{cities:[c('c1','N')],roads:[r('r1','W'),r('r2','ES')]}),
 t('CKRE','CFFF',[f('f1','E0 E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')],monastery:true}),
];
const shrine=(id,edges,fields,roads=[],cities=[])=>t(id,edges,fields,{roads,cities,shrine:true,expansion:'cultists'});
export const CLASSIC_CULTISTS=[
 shrine('CUA','RFRF',[f('f1','N0 S1 W0 W1'),f('f2','N1 E0 E1 S0')],[r('r1','N'),r('r2','S')]),
 shrine('CUB','FFRF',[f('f1',all)],[r('r1','S')]),
 shrine('CUC','CFRF',[f('f1','E0 E1 S0 S1 W0 W1',['c1'])],[r('r1','S')],[c('c1','N')]),
 shrine('CUD','CFFF',[f('f1','E0 E1 S0 S1 W0 W1',['c1'])],[],[c('c1','N')]),
 shrine('CUE','FFFF',[f('f1',all)]),
];
const river=(id,edges,fields,extra={})=>t(id,edges,fields,{expansion:'river-ii',deckGroup:'river',...extra});
export const CLASSIC_RIVER_II=[
 river('RIIA','FFWF',[f('f1',all)],{riverRole:'source'}),
 river('RIIB','FFWW',[f('f1','N0 N1 E0 E1 S0 W1'),f('f2','S1 W0')],{garden:true}),
 river('RIIC','CWWC',[f('f1','E0 S1',['c1']),f('f2','E1 S0')],{cities:[c('c1','NW',true)]}),
 river('RIID','WRWR',[f('f1','N0 W1'),f('f2','N1 E0'),f('f3','E1 S0'),f('f4','S1 W0')],{roads:[r('r1','EW',{inn:true})]}),
 river('RIIE','WCWC',[f('f1','N0',['c1']),f('f2','N1',['c1']),f('f3','S0',['c1']),f('f4','S1',['c1'])],{cities:[c('c1','EW')]}),
 river('RIIF','WFFW',[f('f1','N0 W1'),f('f2','N1 E0 E1 S0 S1 W0',[],{pigsty:true})]),
 river('RIIG','RRWW',[f('f1','N0 E1 S0 W1'),f('f2','N1 E0'),f('f3','S1 W0')],{roads:[r('r1','NE')]}),
 river('RIIH','CWRW',[f('f1','E0',['c1']),f('f2','W1',['c1']),f('f3','E1 S0'),f('f4','S1 W0')],{cities:[c('c1','N')],roads:[r('r1','S')]}),
 river('RIII','WWWF',[f('f1','N0 S1 W0 W1'),f('f2','N1 E0'),f('f3','E1 S0')],{riverRole:'fork'}),
 river('RIIJ','FWFW',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0 S1 W0')],{monastery:true}),
 river('RIIK','CFWF',[f('f1','E0 E1 S0',['c1']),f('f2','S1 W0 W1',['c1'])],{cities:[c('c1','N')],riverRole:'lake'}),
 river('RIIL','WFFF',[f('f1',all)],{riverRole:'volcanic-lake',volcano:true,noMeepleOnPlacement:true}),
];

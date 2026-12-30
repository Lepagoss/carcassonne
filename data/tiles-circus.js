// Abstract #10 manifest, visually reviewed 16 distinct faces in each edition.
// Physical face evidence only; no illustrations. C31 catalogue L mislabeled as
// acrobat: its circular arena is a circus, reconciling publisher 8/11/1 counts.
const dirs=['N','E','S','W'],all='N0 N1 E0 E1 S0 S1 W0 W1';
const f=(id,ports,touchesCities=[])=>({id,ports:ports?ports.split(' '):[],touchesCities});
const c=(id,edges)=>({id,edges:edges.split('')});
// Each road terminates at the site; endpoint metadata for the 2025
// messenger makes the site a junction without merging the scoring roads.
const r=(edges)=>[...edges].map((e,i)=>({id:'r'+(i+1),edges:[e],ends:[...edges].flatMap((q,j)=>i===j?[]:[{type:'road',segmentId:'r'+(j+1)}])}));
const t=(id,edges,fields,{roads='',cities=[],count=1,acrobatSite=false,river=false,garden=false}={})=>({
 id,count,expansion:river?'river':id.startsWith('CCIR')?'under-big-top':'circus-artists',deckGroup:river?'river':'land',edges:Object.fromEntries(dirs.map((d,i)=>[d,edges[i]])),fields,roads:r(roads),cities,garden,...(acrobatSite?{acrobatSite:true}:{circusSite:true})
});
function shared(prefix,modern){
 return [
  t(prefix+'A','FFFF',[f('f1',all)],{acrobatSite:true,garden:true}),
  t(prefix+'B','FFRF',[f('f1',all)],{acrobatSite:true,roads:'S'}),
  t(prefix+'C','FFRR',[f('f1','N0 N1 E0 E1 S0 W1'),f('f2','S1 W0')],{acrobatSite:true,roads:'SW',count:3}),
  t(prefix+'D','RFRF',[f('f1','N0 S1 W0 W1'),f('f2','N1 E0 E1 S0')],{acrobatSite:true,roads:'NS',count:2}),
  t(prefix+'E','RRRF',[f('f1','N1 E0'),f('f2','E1 S0'),f('f3','N0 S1 W0 W1')],{acrobatSite:true,roads:'NES'}),
  modern?t(prefix+'F','FWRW',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0'),f('f3','S1 W0')],{roads:'S',river:true}):t(prefix+'F','FFRF',[f('f1',all)],{roads:'S'}),
  t(prefix+'G','FRRF',[f('f1','N0 N1 E0 S1 W0 W1'),f('f2','E1 S0')],{roads:'ES',garden:true}),
  t(prefix+'H','FRFR',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0 S1 W0')],{roads:'EW'}),
  t(prefix+'I','FRRR',[f('f1','N0 N1 E0 W1'),f('f2','E1 S0'),f('f3','S1 W0')],{roads:'ESW'}),
  t(prefix+'J','CFFF',[f('f1','E0 E1 S0 S1 W0 W1',['c1'])],{cities:[c('c1','N')]}),
  t(prefix+'K','CFFR',[f('f1','W1',['c1']),f('f2','E0 E1 S0 S1 W0',['c1'])],{roads:'W',cities:[c('c1','N')]}),
  t(prefix+'L','CFRF',[f('f1','E0 E1 S0',['c1']),f('f2','S1 W0 W1',['c1'])],{roads:'S',cities:[c('c1','N')],count:2}),
  t(prefix+'M','CRFR',[f('f1','E0',['c1']),f('f2','W1',['c1']),f('f3','E1 S0 S1 W0')],{roads:'EW',cities:[c('c1','N')]}),
  t(prefix+'N','CFCF',[f('f1','E0 E1',['c1','c2']),f('f2','W0 W1',['c1','c2'])],{cities:[c('c1','N'),c('c2','S')]}),
  modern?t(prefix+'O','CRFC',[f('f1','E0',['c1']),f('f2','E1 S0 S1',['c1'])],{roads:'E',cities:[c('c1','NW')]}):
    // C2 catalogue explicitly records an internal field on O. It has no
    // edge ports and touches the surrounding corner city; retain independently.
    t(prefix+'O','CCRF',[f('f1','S0',['c1']),f('f2','S1 W0 W1',['c1']),f('f3','',['c1'])],{roads:'S',cities:[c('c1','NE')]}),
  modern?t(prefix+'P','CRRC',[f('f1','E0',['c1']),f('f2','E1 S0'),f('f3','S1',['c1'])],{roads:'ES',cities:[c('c1','NW')]}):
    t(prefix+'P','CRFC',[f('f1','E0',['c1']),f('f2','E1 S0 S1',['c1'])],{roads:'E',cities:[c('c1','NW')]})
 ];
}
export const CLASSIC_CIRCUS=shared('CCIR',false);
export const MODERN_CIRCUS=shared('MCIR',true);

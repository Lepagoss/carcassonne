// Physical setup group dimensions and clockwise exterior edge sequences.
// This is explicitly NOT a cell/segment graph: internal links must be reviewed
// before an authoritative game can use either setup. The artwork is not included.
// North/South run left-to-right; East/West run top-to-bottom.
export const CLASSIC_COUNT_FOOTPRINT=Object.freeze({
 width:4,height:3,physicalPieces:2,cells:12,districts:['castle','market','blacksmith','cathedral'],
 sides:['flags','plain'],exterior:{N:'FFFR',E:'FFC',S:'CFRF',W:'RFF'},
 topologyStatus:'exterior-preview-only',deckGroup:'setup',
});
export const MODERN_JOUSTS_FOOTPRINT=Object.freeze({
 width:3,height:2,physicalPieces:1,cells:6,categories:['road','city','field'],
 sides:{plain:{N:'FRC',E:'CR',S:'FFC',W:'CR'},river:{N:'WRC',E:'CR',S:'WFC',W:'CR'}},
 topologyStatus:'exterior-preview-only',deckGroup:'setup',noMeepleOnPlacement:true,
});

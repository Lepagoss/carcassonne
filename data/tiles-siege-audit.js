// Physical inventory observation, not registered tiles. Stable photo-index IDs
// are deliberately distinct from catalog letters until each card is matched.
// Official rules establish 17 ordinary + 1 optional River card. Photo source:
// https://boardgamegeek.com/image/9163867/carcassonne-siege-and-defense
// https://boardgamegeek.com/image/9163866/carcassonne-siege-and-defense
// Edges use N/E/S/W in photographed orientation. Full-size original photos
// make the printed icon orientation and two-icon order legible.
export const SIEGE_PHOTO_INVENTORY=Object.freeze([
 {id:'MSD-P01',edges:'CCCC',features:'two diagonally separate cities, one shield, internal field',symbols:['traveler','knight'],ordered:true},
 {id:'MSD-P02',edges:'RRRC',features:'west city, three road branches; verify junction partitions',symbols:['?'],ordered:true},
 {id:'MSD-P03',edges:'WFWR',features:'river N/S, road W terminates at river, garden E; separate fields west of river',symbols:['knight'],ordered:true,river:true},
 {id:'MSD-P04',edges:'FRRF',features:'continuous E/S road, monastery outside curve',symbols:['monk','knight'],ordered:true},
 {id:'MSD-P05',edges:'RFRF',features:'continuous N/S road, garden on E field',symbols:['traveler','knight'],ordered:true},
 {id:'MSD-P06',edges:'FCCR',features:'connected city touches E/S, W road terminates at city',symbols:['traveler','knight'],ordered:true},
 {id:'MSD-P07',edges:'FCCC',features:'separate E and S/W city regions, one shield, north field',symbols:['traveler'],ordered:true},
 {id:'MSD-P08',edges:'CCFC',features:'three-side city, field S',symbols:['monk','knight'],ordered:true},
 {id:'MSD-P09',edges:'CCFC',features:'separate north cap and E/W city, internal field, shield',symbols:['?'],ordered:true},
 {id:'MSD-P10',edges:'RCCC',features:'road from N into W city; three city regions, verify contacts',symbols:['?'],ordered:true},
 {id:'MSD-P11',edges:'CFRC',features:'north/west city gates, road S splits into separate branches; verify inner field',symbols:['traveler','knight'],ordered:true},
 {id:'MSD-P12',edges:'RCFF',features:'road N to monastery, east city',symbols:['monk'],ordered:true},
 {id:'MSD-P13',edges:'CRRF',features:'city N and continuous E/S curved road',symbols:['?'],ordered:true},
 {id:'MSD-P14',edges:'RRRR',features:'single continuous four-direction road round monastery, internal field',symbols:['traveler'],ordered:true},
 {id:'MSD-P15',edges:'RCCR',features:'shield city E/S, road N/W continuous',symbols:['traveler','knight'],ordered:true},
 {id:'MSD-P16',edges:'FFFC',features:'city W with pointed eastern corner separating north/south fields',symbols:['monk','knight'],ordered:true},
 {id:'MSD-P17',edges:'RRCR',features:'south city and three road branches, verify junction partitions',symbols:['traveler','knight'],ordered:true},
 {id:'MSD-P18',edges:'CRCR',features:'continuous E/W overpassing road, city N/S connected under bridge; four outside fields',symbols:['?'],ordered:true},
].map(t=>Object.freeze({...t,geometryVerified:false})));
export const SIEGE_FORTRESS_AUDIT=Object.freeze({
 width:4,height:3,panels:2,panelWidth:2,panelHeight:3,
 // Photos of both sides show identical perimeter. N and S each have a
 // river port in the eastmost cell; internal route behind fortress abstracted.
 edges:{N:['C','R','F','W'],E:['F','R','C'],S:['C','F','R','W'],W:['R','F','F']},
 completeCity:true,geometryVerified:false,
 postSlots:{2:{knight:4,traveler:4,monk:4},3:{knight:5,traveler:5,monk:4},4:{knight:6,traveler:6,monk:5},5:{knight:7,traveler:7,monk:5},6:{knight:7,traveler:7,monk:5}},
});

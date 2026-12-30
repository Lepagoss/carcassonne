// Physical card audit for #8, deliberately NOT registered or playable.
// First-edition full punchboard is a topology reference ONLY; corrected
// 2017 C2 catalog has gardens and a printing-error variant. Do not equate.
export const CLASSIC_BAZAAR_PHOTO_TOPOLOGY=Object.freeze([
 {id:'C1-01',count:1,edges:'FCFC',feature:'one city E/W, monastery inside city'},
 {id:'C1-02',count:1,edges:'CCRC',feature:'three separate city caps, road S to E city'},
 {id:'C1-03',count:1,edges:'FFFF',bazaar:true,feature:'one field'},
 {id:'C1-04',count:1,edges:'CFRF',bazaar:true,feature:'city N and road S ends at market'},
 {id:'C1-05',count:1,edges:'FRFC',feature:'city W extends to road E terminus'},
 {id:'C1-06',count:1,edges:'FFRF',bazaar:true,inn:true,feature:'road S ends at market, pond inn'},
 {id:'C1-07',count:1,edges:'RFRF',bazaar:true,inn:true,feature:'two road ends at market, pond inn'},
 {id:'C1-08',count:2,edges:'CCCC',bazaar:true,feature:'one city with market in center'},
 {id:'C1-09',count:1,edges:'FCFC',bazaar:true,feature:'one city E/W with market inside'},
 {id:'C1-10',count:1,edges:'RFRF',bazaar:true,feature:'two road ends at market'},
 {id:'C1-11',count:1,edges:'FRFR',feature:'monastery and continuous curved E/W road'},
]);
export const CLASSIC_C2_CATALOG=Object.freeze([
 {letter:'A',count:1,bazaar:true,farmhouse:true,geometry:'FFFF',topologyShownInC2Product:true},
 {letter:'B',count:1,bazaar:true,geometry:'CFRF',topologyShownInC2Product:true},
 {letter:'C',count:1,bazaar:true,inn:true,firstPrintMissing:true},
 {letter:'D',count:2,bazaar:true,printingErrorMark:true,geometry:'CCCC',topologyShownInC2Product:true},
 {letter:'E',count:1,bazaar:true,garden:true,firstPrintExtra:true},
 {letter:'F',count:1,monastery:true,geometry:'FRFR',topologyShownInC2Product:true},
 {letter:'G',count:1,monastery:true,monasteryInCity:true},
 {letter:'H',count:1},
 {letter:'I',count:1,garden:true,firstPrintMissing:true,geometry:'FRFC',topologyShownInC2Product:true},
 {letter:'J',count:1,bazaar:true,inn:true,firstPrintExtra:true},
 {letter:'K',count:1,bazaar:true},
]);
// C31 #8 rulebook and product reference, partial geometry; entries are
// observations, not catalog IDs or an assertion of physical multiplicity.
export const MODERN_BUILDING_OBSERVATIONS=Object.freeze([
 {id:'M8-OBS-01',edges:'CRRR',source:'rulebook p7 top-left',feature:'N city, E/W road continuous, S road ends in village, three field segments'},
 {id:'M8-OBS-02',edges:'RFRR',source:'rulebook p7 top-right',feature:'N/W road continuous, S road ends in village, three field segments'},
 {id:'M8-OBS-03',edges:'CWCW',river:true,source:'rulebook p7 middle',feature:'separate N/S cities, W/E river, northern field split by city; southern field connected'},
 {id:'M8-OBS-04',edges:'RFRF',source:'rulebook p7 bottom',feature:'two roads N/S end in village, separate E/W fields'},
 {id:'M8-OBS-05',edges:'FCFC',source:'publisher product illustration',feature:'two field edges; city E/W and monastery in southern field'},
 {id:'M8-OBS-06',edges:'FRFC',source:'polish punchboard upper-left',feature:'city W, road E to gate, garden, verify southern edge and photo orientation',provisional:true},
 {id:'M8-OBS-07',edges:'FRFR',source:'polish punchboard top-middle',feature:'continuous road E/W, forest',provisional:true},
 {id:'M8-OBS-08',edges:'R R R F'.replace(/ /g,''),source:'rulebook p2 left example before step 1',feature:'N/E/S branches; verify village junction partitions',provisional:true},
]);
export const BUILDINGS_INVENTORY_TOTALS=Object.freeze({classic:{land:12,bazaars:8,bridges:12,castles:12},modern:{land:16,river:1,bridges:12,castles:6,barns:6}});

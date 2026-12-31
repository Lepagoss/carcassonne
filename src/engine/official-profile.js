// Offline experiment identity. No admission into the live lobby or model training.
import { normalizeRuleset, supportsCircusFerries } from "./ruleset-config.js";
import { tileDefinitions } from "./tile-registry.js";
const modules=["river","abbot","inns-cathedrals","traders-builders"];
export const OFFLINE_ENGINE_VERSION="official-offline-v2.23";
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==="object"?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export function offlineProfile(selection){
 if(selection.experimentalBridgeOnly)throw new RangeError("Bridge-only sandbox is not an official profile");
 const profile=normalizeRuleset(selection);
 if(!!selection.experimentalFerries!==profile.expansions.includes("ferries")||(selection.experimentalFerries&&!supportsCircusFerries(profile)&&profile.expansions.some(x=>!["ferries","abbot","river","inns-cathedrals","traders-builders","flying-machines","messages-mini","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber"].includes(x))))throw new RangeError("Ferries experiment incomplete");
 if(profile.expansions.includes("messages-mini")&&(!selection.experimentalMessages||profile.expansions.some(x=>!["messages-mini","abbot","river","inns-cathedrals","ferries","flying-machines","traders-builders","princess-dragon","dragon-fairy","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","castles-bridges","bridges-castles-bazaars","hills-sheep","sheep-shepherds","under-big-top","circus-artists"].includes(x))))throw new RangeError("Messages mini experiment incomplete");
 if(selection.experimentalMessages&&profile.expansions.includes("bridges-castles-bazaars")&&profile.classicBazaarMode!=="draft")throw new RangeError("Messages + Bazaar auction marker payment unspecified");
 if(profile.expansions.includes("flying-machines")&&(!selection.experimentalFlying||profile.expansions.some(x=>!["flying-machines","abbot","river","inns-cathedrals","ferries","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","bridges-castles-bazaars","castles-bridges","hills-sheep","sheep-shepherds","under-big-top","circus-artists",...(selection.experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Flying Machines experiment incomplete");
 if(profile.expansions.some(x=>["under-big-top","circus-artists"].includes(x))&&(!selection.experimentalCircus||!["standard","river-i","river-ii","river-i-ii","count-city"].includes(profile.start)||profile.expansions.some(x=>!["under-big-top","circus-artists","ferries","abbot","river","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","castles-bridges","bridges-castles-bazaars","hills-sheep","sheep-shepherds",...(selection.experimentalFlying?["flying-machines"]:[]),...(selection.experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Circus experiment incomplete");
 if(profile.expansions.some(x=>["hills-sheep","sheep-shepherds"].includes(x))&&(!selection.experimentalSheep||!["standard","river-i","river-ii","river-i-ii","count-city"].includes(profile.start)||profile.expansions.some(x=>!["hills-sheep","sheep-shepherds","abbot","river","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders","castles-bridges","bridges-castles-bazaars","under-big-top","circus-artists",...(selection.experimentalFlying?["flying-machines"]:[]),...(selection.experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Sheep experiment incomplete");
 if(profile.expansions.some(x=>["castles-bridges","bridges-castles-bazaars"].includes(x))&&(!selection.experimentalBuildings||!(profile.edition==="classic-2.1"?["standard","river-i","river-ii","river-i-ii","count-city"]:["standard","river-i"]).includes(profile.start)||profile.expansions.some(x=>!["river","castles-bridges","bridges-castles-bazaars","abbot","inns-cathedrals","traders-builders","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber","jousts-crests","sieges-defenders",...(selection.experimentalSheep?["hills-sheep","sheep-shepherds"]:[]),...(selection.experimentalCircus?["under-big-top","circus-artists"]:[]),...(selection.experimentalFlying?["flying-machines"]:[]),...(selection.experimentalMessages?["messages-mini"]:[])].includes(x))))throw new RangeError("Modern buildings interaction not yet implemented");
 if(profile.expansions.includes("sieges-defenders")&&(!selection.experimentalSiege||profile.expansions.includes("jousts-crests")&&!profile.expansions.includes("river")))throw new RangeError("Siege setup interaction not implemented");
 if(profile.expansions.some(x=>!modules.includes(x)&&!(x==="ferries"&&selection.experimentalFerries)&&!(x==="messages-mini"&&selection.experimentalMessages)&&!(x==="flying-machines"&&selection.experimentalFlying)&&!(["under-big-top","circus-artists"].includes(x)&&selection.experimentalCircus)&&!(["hills-sheep","sheep-shepherds"].includes(x)&&selection.experimentalSheep)&&!(["castles-bridges","bridges-castles-bazaars","hills-sheep","sheep-shepherds"].includes(x)&&selection.experimentalBuildings)&&!(x==="sieges-defenders"&&profile.edition==="modern-2025"&&selection.experimentalSiege)&&!((x==="count-king-robber"&&["king-robber","cultists","king-robber-cultists","river-only","count-city-only"].includes(profile.classicSixMode))||((x==="princess-dragon"||x==="tower"||(x==="abbey-mayor"&&selection.experimentalClassicAbbeyEnd))&&profile.edition==="classic-2.1"))&&!(x==="jousts-crests"&&profile.edition==="modern-2025"&&selection.experimentalJousts&&profile.expansions.every(y=>["jousts-crests","abbot","inns-cathedrals","traders-builders","river","dragon-fairy","towers-thieves","messengers-mayors","sieges-defenders",...(selection.experimentalBuildings?["castles-bridges"]:[]),...(selection.experimentalSheep?["sheep-shepherds"]:[]),...(selection.experimentalCircus?["circus-artists"]:[]),...(selection.experimentalFlying?["flying-machines"]:[]),...(selection.experimentalMessages?["messages-mini"]:[])].includes(y)))&&!(x==="dragon-fairy"&&profile.edition==="modern-2025")&&!(x==="messengers-mayors"&&profile.edition==="modern-2025"&&selection.experimentalModernCivic)&&!(x==="towers-thieves"&&profile.edition==="modern-2025"&&selection.experimentalTowerSupply))||(profile.expansions.includes("dragon-fairy")&&profile.expansions.includes("river")&&!selection.experimentalDoubleRiver)||(!["standard","river-i"].includes(profile.start)&&!(["river-ii","river-i-ii"].includes(profile.start)&&selection.experimentalClassicRiverII)&&!(profile.start==="count-city"&&selection.experimentalClassicCountCity)))
   throw new RangeError("Ruleset not implemented in the offline engine");
 const tiles=[...tileDefinitions({version:2,ruleset:profile}).values()].sort((a,b)=>a.id.localeCompare(b.id,"en"));
 const tileManifest=canonical(tiles);
 return {profile,engine:OFFLINE_ENGINE_VERSION,tileManifest,trainingEligible:false,
   reason:profile.expansions.includes("ferries")?"Provisional Ferry field topology and phase review":profile.expansions.includes("messages-mini")?"Provisional Messages scoreboard and interactions":profile.expansions.includes("flying-machines")?"Provisional flight interactions and geometry":profile.expansions.some(x=>["under-big-top","circus-artists"].includes(x))?"Provisional circus geometry and interactions":profile.expansions.some(x=>["hills-sheep","sheep-shepherds"].includes(x))?"Provisional sheep geometry, hill discard and phase interactions":profile.expansions.some(x=>["castles-bridges","bridges-castles-bazaars"].includes(x))?"Provisional buildings topology, geometry and interaction review":profile.expansions.includes("sieges-defenders")?"Provisional siege topology and rule interactions":profile.expansions.includes("jousts-crests")?"Provisional tournament geometry, hidden-decision and interaction review":profile.start==="count-city"?"Provisional Count setup geometry, release/score ordering and physical review":["river-ii","river-i-ii"].includes(profile.start)?"Provisional River II blocked-draw/end interpretation and physical review":["king-robber","cultists","king-robber-cultists","river-only","count-city-only"].includes(profile.classicSixMode)?"Partial expansion #6; physical and interaction review incomplete":profile.expansions.includes("messengers-mayors")?"Provisional modern civic interactions and independent endpoint/physical review":profile.expansions.includes("abbey-mayor")?"Provisional 2024 final Abbey round, physical and interaction review":profile.expansions.includes("towers-thieves")?"Provisional mandatory foundation with depleted shared supply requires official ruling":profile.expansions.includes("dragon-fairy")&&profile.expansions.includes("river")?"Provisional river-discard/end handling requires official interaction review":"Physical tile/interaction review and signed-off per-profile evidence are not complete"};
}
export async function profileDigest(selection){
 const spec=offlineProfile(selection);
 const data=new TextEncoder().encode(JSON.stringify(canonical({engine:spec.engine,profile:spec.profile,tileManifest:spec.tileManifest})));
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",data)),b=>b.toString(16).padStart(2,"0")).join("");
}
export function enumerateOfflineProfiles(){
 const out=[];
 for(const edition of ["classic-2.1","modern-2025"]){
  const supported=edition==="classic-2.1"?[...modules,"princess-dragon","tower"]:[...modules,"dragon-fairy"];
  for(let mask=0;mask<2**supported.length;mask++){
  const expansions=supported.filter((_,i)=>mask&(1<<i));
  if(expansions.includes("dragon-fairy")&&expansions.includes("river"))continue;
  for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)
   out.push({edition,expansions,playerCount});
 }}
 return out;
}

// Separate provisional profiles: callers must consciously opt in. Never train.
export function enumerateDoubleRiverCandidates(){
 const result=[];for(let mask=0;mask<8;mask++){
  const expansions=["river","dragon-fairy",...["abbot","inns-cathedrals","traders-builders"].filter((_,i)=>mask&(1<<i))];
  for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"modern-2025",expansions,playerCount,experimentalDoubleRiver:true});
 }return result;
}

// Separate provisional 2025 Tower profiles. The mandatory foundation can be
// drawn after all twenty shared floors have already been spent.
export function enumerateModernTowerCandidates(){
 const result=[];for(let mask=0;mask<32;mask++){
  const expansions=["towers-thieves",...["river","abbot","inns-cathedrals","traders-builders","dragon-fairy"].filter((_,i)=>mask&(1<<i))];
  for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"modern-2025",expansions,playerCount,experimentalTowerSupply:true,...(expansions.includes("river")&&expansions.includes("dragon-fairy")?{experimentalDoubleRiver:true}:{})});
 }return result;
}

export function enumerateClassicAbbeyCandidates(){
 const result=[];for(let mask=0;mask<64;mask++){
 const expansions=["abbey-mayor",...[...modules,"princess-dragon","tower"].filter((_,i)=>mask&(1<<i))];
 for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"classic-2.1",expansions,playerCount,experimentalClassicAbbeyEnd:true});
 }return result;
}

export function enumerateModernCivicCandidates(){
 const result=[];for(let mask=0;mask<64;mask++){
 const expansions=["messengers-mayors",...[...modules,"dragon-fairy","towers-thieves"].filter((_,i)=>mask&(1<<i))];
 for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"modern-2025",expansions,playerCount,experimentalModernCivic:true,...(expansions.includes("dragon-fairy")&&expansions.includes("river")?{experimentalDoubleRiver:true}:{}),...(expansions.includes("towers-thieves")?{experimentalTowerSupply:true}:{})});
 }return result;
}

// Separate partial #6 candidate identities; not full-pack admissions.
export function enumerateClassicKingRobberCandidates(){
 const result=[];for(let mask=0;mask<128;mask++){
 const expansions=["count-king-robber",...[...modules,"princess-dragon","tower","abbey-mayor"].filter((_,i)=>mask&(1<<i))];
 for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"classic-2.1",expansions,playerCount,classicSixMode:"king-robber",...(expansions.includes("abbey-mayor")?{experimentalClassicAbbeyEnd:true}:{})});
 }return result;
}

export function enumerateClassicCultistsCandidates(){
 return enumerateClassicKingRobberCandidates().flatMap(p=>["cultists","king-robber-cultists"].map(classicSixMode=>({...p,classicSixMode})));
}

export function enumerateClassicRiverIICandidates(){
 return enumerateClassicKingRobberCandidates().flatMap(p=>["river-only","king-robber","cultists","king-robber-cultists"].map(classicSixMode=>({...p,classicSixMode,classicStart:p.expansions.includes("river")?"river-i-ii":"river-ii",experimentalClassicRiverII:true})));
}

export function enumerateClassicCountCityCandidates(){
 const result=[];for(let mask=0;mask<32;mask++){
 const expansions=["count-king-robber",...["abbot","inns-cathedrals","traders-builders","princess-dragon","tower"].filter((_,i)=>mask&(1<<i))];
 for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)for(const classicSixMode of ["count-city-only","king-robber","cultists","king-robber-cultists"])for(const classicCountFlags of [false,true])result.push({edition:"classic-2.1",expansions,playerCount,classicSixMode,classicStart:"count-city",classicCountFlags,experimentalClassicCountCity:true});
 }return result;
}

export function enumerateClassicCountCivicCandidates(){
 return enumerateClassicCountCityCandidates().map(p=>({...p,expansions:[...p.expansions,"abbey-mayor"],experimentalClassicAbbeyEnd:true}));
}

export function enumerateModernJoustBaseCandidates(){
 const result=[];for(let mask=0;mask<4;mask++){const expansions=["jousts-crests",...["abbot","inns-cathedrals"].filter((_,i)=>mask&(1<<i))];for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"modern-2025",expansions,playerCount,experimentalJousts:true});}
 return result;
}

export function enumerateModernJoustTraderCandidates(){return enumerateModernJoustBaseCandidates().map(p=>({...p,expansions:[...p.expansions,"traders-builders"]}));}

export function enumerateModernJoustRiverCandidates(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates()].map(p=>({...p,expansions:[...p.expansions,"river"]}));}

export function enumerateModernJoustDragonCandidates(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates()].map(p=>({...p,expansions:[...p.expansions,"dragon-fairy"],...(p.expansions.includes("river")?{experimentalDoubleRiver:true}:{})}));}

export function enumerateModernJoustTowerCandidates(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates()].map(p=>({...p,expansions:[...p.expansions,"towers-thieves"],experimentalTowerSupply:true}));}

export function enumerateModernJoustCivicCandidates(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates()].map(p=>({...p,expansions:[...p.expansions,"messengers-mayors"],experimentalModernCivic:true}));}

export function enumerateModernSiegeCandidates(){
 const result=[];for(let mask=0;mask<128;mask++){
 const expansions=["sieges-defenders",...[...modules,"dragon-fairy","towers-thieves","messengers-mayors"].filter((_,i)=>mask&(1<<i))];
 // Composite double-source cases have a separate candidate matrix.
 if(expansions.includes("dragon-fairy")&&expansions.includes("river"))continue;
 for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)result.push({edition:"modern-2025",expansions,playerCount,experimentalSiege:true,...(expansions.includes("towers-thieves")?{experimentalTowerSupply:true}:{}),...(expansions.includes("messengers-mayors")?{experimentalModernCivic:true}:{})});
 }return result;
}

export function enumerateModernSiegeDoubleCandidates(){
 return enumerateModernCivicCandidates().flatMap(p=>p.expansions.includes("river")&&p.expansions.includes("dragon-fairy")?[p,{...p,expansions:p.expansions.filter(x=>x!=="messengers-mayors"),experimentalModernCivic:false}]:[]).map(p=>({...p,expansions:[...p.expansions,"sieges-defenders"],experimentalSiege:true}));
}
export function enumerateModernSiegeJoustCandidates(){
 return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates(),...enumerateModernJoustCivicCandidates()].filter(p=>p.expansions.includes("river")).map(p=>({...p,expansions:[...p.expansions,"sieges-defenders"],experimentalSiege:true}));
}

// #8 limited candidates: both editions, all first-four module subsets,
// legal seat counts. Other interactions remain fail-closed.
export function enumerateBuildingsProfiles(){
 const rows=[];
 for(const edition of ["classic-2.1","modern-2025"])for(let mask=0;mask<16;mask++){
  const expansions=[edition==="classic-2.1"?"bridges-castles-bazaars":"castles-bridges",...modules.filter((_,i)=>mask&(1<<i))];
  for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)rows.push({edition,expansions,playerCount,experimentalBuildings:true});
 }
 return rows;
}

// #3 + #8 candidates: classic with/without single River, modern standard
// start only; its double-source footprint interaction remains separate.
export function enumerateBuildingsDragonProfiles(){
 return enumerateBuildingsProfiles().filter(p=>p.edition==="classic-2.1"||!p.expansions.includes("river")).map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"princess-dragon":"dragon-fairy"]}));
}

export function enumerateBuildingsDoubleRiverProfiles(){
 return enumerateBuildingsProfiles().filter(p=>p.edition==="modern-2025"&&p.expansions.includes("river")).map(p=>({...p,expansions:[...p.expansions,"dragon-fairy"],experimentalDoubleRiver:true}));
}

export function enumerateBuildingsTowerProfiles(){
 return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsDoubleRiverProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"tower":"towers-thieves"],...(p.edition==="modern-2025"?{experimentalTowerSupply:true}:{})}));
}

export function enumerateBuildingsCivicProfiles(){
 return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsDoubleRiverProfiles(),...enumerateBuildingsTowerProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"abbey-mayor":"messengers-mayors"],...(p.edition==="classic-2.1"?{experimentalClassicAbbeyEnd:true}:{experimentalModernCivic:true})}));
}

export function enumerateBuildingsBazaarDraftProfiles(){
 return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsTowerProfiles(),...enumerateBuildingsCivicProfiles()].filter(p=>p.edition==="classic-2.1").map(p=>({...p,classicBazaarMode:"draft"}));
}

// #8 + classic #6: exact independent profiles of the optional submodules and starts.
export function enumerateBuildingsCountProfiles(){
 return [...enumerateClassicKingRobberCandidates(),...enumerateClassicCultistsCandidates(),...enumerateClassicRiverIICandidates(),...enumerateClassicCountCityCandidates(),...enumerateClassicCountCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"bridges-castles-bazaars"],experimentalBuildings:true}));
}

export function enumerateBuildingsJoustProfiles(){
 return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates(),...enumerateModernJoustCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"castles-bridges"],experimentalBuildings:true}));
}
export function enumerateBuildingsSiegeProfiles(){
 return [...enumerateModernSiegeCandidates(),...enumerateModernSiegeDoubleCandidates(),...enumerateModernSiegeJoustCandidates()].map(p=>({...p,expansions:[...p.expansions,"castles-bridges"],experimentalBuildings:true}));
}

export function enumerateSheepProfiles(){const rows=[];for(const edition of ["classic-2.1","modern-2025"])for(const abbot of [false,true])for(let playerCount=2;playerCount<=5;playerCount++)rows.push({edition,expansions:[edition==="classic-2.1"?"hills-sheep":"sheep-shepherds",...(abbot?["abbot"]:[])],playerCount,experimentalSheep:true});return rows;}

export function enumerateSheepRiverInnsProfiles(){const rows=[];for(const edition of ["classic-2.1","modern-2025"])for(let mask=1;mask<4;mask++)for(const abbot of [false,true])for(let playerCount=2;playerCount<=(mask&2?6:5);playerCount++)rows.push({edition,expansions:[edition==="classic-2.1"?"hills-sheep":"sheep-shepherds",...(abbot?["abbot"]:[]),...(mask&1?["river"]:[]),...(mask&2?["inns-cathedrals"]:[])],playerCount,experimentalSheep:true});return rows;}

export function enumerateSheepTraderProfiles(){return [...enumerateSheepProfiles(),...enumerateSheepRiverInnsProfiles()].map(p=>({...p,expansions:[...p.expansions,"traders-builders"]}));}

export function enumerateSheepDragonProfiles(){return [...enumerateSheepProfiles(),...enumerateSheepRiverInnsProfiles(),...enumerateSheepTraderProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"princess-dragon":"dragon-fairy"],...(p.edition==="modern-2025"&&p.expansions.includes("river")?{experimentalDoubleRiver:true}:{})}));}

export function enumerateSheepTowerProfiles(){return [...enumerateSheepProfiles(),...enumerateSheepRiverInnsProfiles(),...enumerateSheepTraderProfiles(),...enumerateSheepDragonProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"tower":"towers-thieves"],...(p.edition==="modern-2025"?{experimentalTowerSupply:true}:{})}));}

export function enumerateSheepCivicProfiles(){return [...enumerateSheepProfiles(),...enumerateSheepRiverInnsProfiles(),...enumerateSheepTraderProfiles(),...enumerateSheepDragonProfiles(),...enumerateSheepTowerProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"abbey-mayor":"messengers-mayors"],...(p.edition==="classic-2.1"?{experimentalClassicAbbeyEnd:true}:{experimentalModernCivic:true})}));}

export function enumerateSheepCountProfiles(){return [...enumerateClassicKingRobberCandidates(),...enumerateClassicCultistsCandidates(),...enumerateClassicRiverIICandidates(),...enumerateClassicCountCityCandidates(),...enumerateClassicCountCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"hills-sheep"],experimentalSheep:true}));}

export function enumerateSheepJoustProfiles(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates(),...enumerateModernJoustCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"sheep-shepherds"],experimentalSheep:true}));}

export function enumerateSheepSiegeProfiles(){return [...enumerateModernSiegeCandidates(),...enumerateModernSiegeDoubleCandidates(),...enumerateModernSiegeJoustCandidates()].map(p=>({...p,expansions:[...p.expansions,"sheep-shepherds"],experimentalSheep:true}));}

export function enumerateSheepBuildingProfiles(){return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsDoubleRiverProfiles(),...enumerateBuildingsTowerProfiles(),...enumerateBuildingsCivicProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"hills-sheep":"sheep-shepherds"],experimentalSheep:true}));}
export function enumerateSheepBuildingCountProfiles(){return enumerateBuildingsCountProfiles().map(p=>({...p,expansions:[...p.expansions,"hills-sheep"],experimentalSheep:true}));}
export function enumerateSheepBuildingJoustProfiles(){return enumerateBuildingsJoustProfiles().map(p=>({...p,expansions:[...p.expansions,"sheep-shepherds"],experimentalSheep:true}));}
export function enumerateSheepBuildingSiegeProfiles(){return enumerateBuildingsSiegeProfiles().map(p=>({...p,expansions:[...p.expansions,"sheep-shepherds"],experimentalSheep:true}));}

export function enumerateSheepBuildingDraftProfiles(){return enumerateSheepBuildingProfiles().filter(p=>p.edition==="classic-2.1").map(p=>({...p,classicBazaarMode:"draft"}));}

export function enumerateCircusProfiles(){const rows=[];for(const edition of ["classic-2.1","modern-2025"])for(let mask=0;mask<8;mask++){const expansions=[edition==="classic-2.1"?"under-big-top":"circus-artists",...["abbot","river","inns-cathedrals"].filter((_,i)=>mask&(1<<i))];for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)rows.push({edition,expansions,playerCount,experimentalCircus:true});}return rows;}

export function enumerateCircusTraderProfiles(){return enumerateCircusProfiles().map(p=>({...p,expansions:[...p.expansions,"traders-builders"]}));}

export function enumerateCircusDragonProfiles(){return [...enumerateCircusProfiles(),...enumerateCircusTraderProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"princess-dragon":"dragon-fairy"],...(p.edition==="modern-2025"&&p.expansions.includes("river")?{experimentalDoubleRiver:true}:{})}));}

export function enumerateCircusTowerProfiles(){return [...enumerateCircusProfiles(),...enumerateCircusTraderProfiles(),...enumerateCircusDragonProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"tower":"towers-thieves"],...(p.edition==="modern-2025"?{experimentalTowerSupply:true}:{})}));}

export function enumerateCircusCivicProfiles(){return [...enumerateCircusProfiles(),...enumerateCircusTraderProfiles(),...enumerateCircusDragonProfiles(),...enumerateCircusTowerProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"abbey-mayor":"messengers-mayors"],...(p.edition==="classic-2.1"?{experimentalClassicAbbeyEnd:true}:{experimentalModernCivic:true})}));}

export function enumerateCircusCountProfiles(){return [...enumerateClassicKingRobberCandidates(),...enumerateClassicCultistsCandidates(),...enumerateClassicRiverIICandidates(),...enumerateClassicCountCityCandidates(),...enumerateClassicCountCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"under-big-top"],experimentalCircus:true}));}

export function enumerateCircusJoustProfiles(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates(),...enumerateModernJoustCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"circus-artists"],experimentalCircus:true}));}

export function enumerateCircusSiegeProfiles(){return [...enumerateModernSiegeCandidates(),...enumerateModernSiegeDoubleCandidates(),...enumerateModernSiegeJoustCandidates()].map(p=>({...p,expansions:[...p.expansions,"circus-artists"],experimentalCircus:true}));}

export function enumerateCircusBuildingProfiles(){return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsDoubleRiverProfiles(),...enumerateBuildingsTowerProfiles(),...enumerateBuildingsCivicProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"under-big-top":"circus-artists"],experimentalCircus:true}));}

export function enumerateCircusSheepProfiles(){return [...enumerateCircusProfiles(),...enumerateCircusTraderProfiles(),...enumerateCircusDragonProfiles(),...enumerateCircusTowerProfiles(),...enumerateCircusCivicProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"hills-sheep":"sheep-shepherds"],experimentalSheep:true}));}

const withCircus=p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"under-big-top":"circus-artists"],experimentalCircus:true});
export function enumerateCircusBuildingCountProfiles(){return enumerateBuildingsCountProfiles().map(withCircus);}
export function enumerateCircusBuildingJoustProfiles(){return enumerateBuildingsJoustProfiles().map(withCircus);}
export function enumerateCircusBuildingSiegeProfiles(){return enumerateBuildingsSiegeProfiles().map(withCircus);}
export function enumerateCircusSheepCountProfiles(){return enumerateSheepCountProfiles().map(withCircus);}
export function enumerateCircusSheepJoustProfiles(){return enumerateSheepJoustProfiles().map(withCircus);}
export function enumerateCircusSheepSiegeProfiles(){return enumerateSheepSiegeProfiles().map(withCircus);}
export function enumerateCircusSheepBuildingProfiles(){return enumerateSheepBuildingProfiles().map(withCircus);}
export function enumerateCircusSheepBuildingDraftProfiles(){return enumerateSheepBuildingDraftProfiles().map(withCircus);}
export function enumerateCircusSheepBuildingCountProfiles(){return enumerateSheepBuildingCountProfiles().map(withCircus);}
export function enumerateCircusSheepBuildingJoustProfiles(){return enumerateSheepBuildingJoustProfiles().map(withCircus);}
export function enumerateCircusSheepBuildingSiegeProfiles(){return enumerateSheepBuildingSiegeProfiles().map(withCircus);}

export function enumerateFlyingProfiles(){const rows=[];for(const edition of ["classic-2.1","modern-2025"])for(let mask=0;mask<8;mask++){const expansions=["flying-machines",...["abbot","river","inns-cathedrals"].filter((_,i)=>mask&(1<<i))];for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)rows.push({edition,expansions,playerCount,experimentalFlying:true});}return rows;}

export function enumerateFlyingTraderProfiles(){return enumerateFlyingProfiles().map(p=>({...p,expansions:[...p.expansions,"traders-builders"]}));}

export function enumerateFlyingDragonProfiles(){return [...enumerateFlyingProfiles(),...enumerateFlyingTraderProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"princess-dragon":"dragon-fairy"],...(p.edition==="modern-2025"&&p.expansions.includes("river")?{experimentalDoubleRiver:true}:{})}));}

export function enumerateFlyingTowerProfiles(){return [...enumerateFlyingProfiles(),...enumerateFlyingTraderProfiles(),...enumerateFlyingDragonProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"tower":"towers-thieves"],...(p.edition==="modern-2025"?{experimentalTowerSupply:true}:{})}));}

export function enumerateFlyingCivicProfiles(){return [...enumerateFlyingProfiles(),...enumerateFlyingTraderProfiles(),...enumerateFlyingDragonProfiles(),...enumerateFlyingTowerProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"abbey-mayor":"messengers-mayors"],...(p.edition==="classic-2.1"?{experimentalClassicAbbeyEnd:true}:{experimentalModernCivic:true})}));}

export function enumerateFlyingCountProfiles(){return [...enumerateClassicKingRobberCandidates(),...enumerateClassicCultistsCandidates(),...enumerateClassicRiverIICandidates(),...enumerateClassicCountCityCandidates(),...enumerateClassicCountCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true}));}

export function enumerateFlyingJoustProfiles(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates(),...enumerateModernJoustCivicCandidates()].map(p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true}));}

export function enumerateFlyingSiegeProfiles(){return [...enumerateModernSiegeCandidates(),...enumerateModernSiegeDoubleCandidates(),...enumerateModernSiegeJoustCandidates()].map(p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true}));}

export function enumerateFlyingBuildingProfiles(){return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsDoubleRiverProfiles(),...enumerateBuildingsTowerProfiles(),...enumerateBuildingsCivicProfiles()].map(p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true}));}

export function enumerateFlyingBuildingDraftProfiles(){return enumerateFlyingBuildingProfiles().filter(p=>p.edition==="classic-2.1").map(p=>({...p,classicBazaarMode:"draft"}));}

export function enumerateFlyingSheepProfiles(){return [...enumerateSheepProfiles(),...enumerateSheepRiverInnsProfiles(),...enumerateSheepTraderProfiles(),...enumerateSheepDragonProfiles(),...enumerateSheepTowerProfiles(),...enumerateSheepCivicProfiles()].map(p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true}));}

export function enumerateFlyingCircusProfiles(){return [...enumerateCircusProfiles(),...enumerateCircusTraderProfiles(),...enumerateCircusDragonProfiles(),...enumerateCircusTowerProfiles(),...enumerateCircusCivicProfiles()].map(p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true}));}

// Full Flying combination index reuses already gated large-expansion selectors.
// The four partitions are neither permutations nor a claim of completed tests.
const withFlying=p=>({...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true});
const withDraft=rows=>rows.filter(p=>p.edition==="classic-2.1").map(p=>({...p,classicBazaarMode:"draft"}));
export function enumerateFlyingComplexProfiles(group){
 const mixed={
  BC:()=>[...enumerateBuildingsCountProfiles(),...withDraft(enumerateBuildingsCountProfiles())],
  BJ:enumerateBuildingsJoustProfiles,BS:enumerateBuildingsSiegeProfiles,
  SC:enumerateSheepCountProfiles,SJ:enumerateSheepJoustProfiles,SS:enumerateSheepSiegeProfiles,
  SB:()=>[...enumerateSheepBuildingProfiles(),...enumerateSheepBuildingDraftProfiles()],
  SBC:()=>[...enumerateSheepBuildingCountProfiles(),...withDraft(enumerateSheepBuildingCountProfiles())],
  SBJ:enumerateSheepBuildingJoustProfiles,SBS:enumerateSheepBuildingSiegeProfiles,
  CC:enumerateCircusCountProfiles,CJ:enumerateCircusJoustProfiles,CS:enumerateCircusSiegeProfiles,
  CB:()=>[...enumerateCircusBuildingProfiles(),...withDraft(enumerateCircusBuildingProfiles())],
  CBC:()=>[...enumerateCircusBuildingCountProfiles(),...withDraft(enumerateCircusBuildingCountProfiles())],
  CBJ:enumerateCircusBuildingJoustProfiles,CBS:enumerateCircusBuildingSiegeProfiles,
  CSH:enumerateCircusSheepProfiles,
  CSC:enumerateCircusSheepCountProfiles,CSJ:enumerateCircusSheepJoustProfiles,CSS:enumerateCircusSheepSiegeProfiles,
  CSB:()=>[...enumerateCircusSheepBuildingProfiles(),...enumerateCircusSheepBuildingDraftProfiles()],
  CSBC:()=>[...enumerateCircusSheepBuildingCountProfiles(),...withDraft(enumerateCircusSheepBuildingCountProfiles())],
  CSBJ:enumerateCircusSheepBuildingJoustProfiles,CSBS:enumerateCircusSheepBuildingSiegeProfiles
 };
 if(!Object.hasOwn(mixed,group))throw new RangeError("Unknown Flying combination group");
 return mixed[group]().map(withFlying);
}
export const FLYING_COMPLEX_GROUPS=Object.freeze({
 BC:12672,BJ:576,BS:864,SC:6336,SJ:576,SS:864,SB:1728,SBC:12672,SBJ:576,SBS:864,
 CC:6336,CJ:576,CS:864,CB:1728,CBC:12672,CBJ:576,CBS:864,CSH:1152,
 CSC:6336,CSJ:576,CSS:864,CSB:1728,CSBC:12672,CSBJ:576,CSBS:864
});

export function enumerateMessageProfiles(){return enumerateFlyingProfiles().map(p=>({...p,expansions:p.expansions.map(x=>x==="flying-machines"?"messages-mini":x),experimentalFlying:false,experimentalMessages:true}));}

export function enumerateMessageFlyingProfiles(){return enumerateFlyingProfiles().map(p=>({...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true}));}

export function enumerateMessageTraderProfiles(){return [...enumerateMessageProfiles(),...enumerateMessageFlyingProfiles()].map(p=>({...p,expansions:[...p.expansions,"traders-builders"]}));}

export function enumerateMessageDragonProfiles(){return [...enumerateMessageProfiles(),...enumerateMessageFlyingProfiles(),...enumerateMessageTraderProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"princess-dragon":"dragon-fairy"],...(p.edition==="modern-2025"&&p.expansions.includes("river")?{experimentalDoubleRiver:true}:{})}));}

export function enumerateMessageModernTowerProfiles(){return [...enumerateMessageProfiles(),...enumerateMessageFlyingProfiles(),...enumerateMessageTraderProfiles(),...enumerateMessageDragonProfiles()].filter(p=>p.edition==="modern-2025").map(p=>({...p,expansions:[...p.expansions,"towers-thieves"],experimentalTowerSupply:true}));}

export function enumerateMessageCivicProfiles(){return [...enumerateMessageProfiles(),...enumerateMessageFlyingProfiles(),...enumerateMessageTraderProfiles(),...enumerateMessageDragonProfiles(),...enumerateMessageModernTowerProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"abbey-mayor":"messengers-mayors"],...(p.edition==="classic-2.1"?{experimentalClassicAbbeyEnd:true}:{experimentalModernCivic:true})}));}

export function enumerateMessageCountProfiles(){return [...enumerateClassicKingRobberCandidates(),...enumerateClassicCultistsCandidates(),...enumerateClassicRiverIICandidates(),...enumerateClassicCountCityCandidates(),...enumerateClassicCountCivicCandidates()].filter(p=>!p.expansions.includes("tower")).flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateMessageJoustProfiles(){return [...enumerateModernJoustBaseCandidates(),...enumerateModernJoustTraderCandidates(),...enumerateModernJoustRiverCandidates(),...enumerateModernJoustDragonCandidates(),...enumerateModernJoustTowerCandidates(),...enumerateModernJoustCivicCandidates()].flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateMessageSiegeProfiles(){return [...enumerateModernSiegeCandidates(),...enumerateModernSiegeDoubleCandidates(),...enumerateModernSiegeJoustCandidates()].flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateMessageModernBuildingProfiles(){return [...enumerateBuildingsProfiles(),...enumerateBuildingsDragonProfiles(),...enumerateBuildingsDoubleRiverProfiles(),...enumerateBuildingsTowerProfiles(),...enumerateBuildingsCivicProfiles()].filter(p=>p.edition==="modern-2025").flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateMessageClassicDraftProfiles(){return enumerateBuildingsBazaarDraftProfiles().filter(p=>!p.expansions.includes("tower")).flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateMessageBuildingComplexProfiles(group){
 const rows=group==="BC"?enumerateBuildingsCountProfiles().filter(p=>!p.expansions.includes("tower")).map(p=>({...p,classicBazaarMode:"draft"})):group==="BJ"?enumerateBuildingsJoustProfiles():group==="BS"?enumerateBuildingsSiegeProfiles():null;
 if(!rows)throw new RangeError("Unknown Message Buildings complex group");
 return rows.flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);
}

export function enumerateMessageSheepProfiles(){return [...enumerateSheepProfiles(),...enumerateSheepRiverInnsProfiles(),...enumerateSheepTraderProfiles(),...enumerateSheepDragonProfiles(),...enumerateSheepTowerProfiles(),...enumerateSheepCivicProfiles()].filter(p=>!p.expansions.includes("tower")).flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateMessageCircusProfiles(){return [...enumerateCircusProfiles(),...enumerateCircusTraderProfiles(),...enumerateCircusDragonProfiles(),...enumerateCircusTowerProfiles(),...enumerateCircusCivicProfiles()].filter(p=>!p.expansions.includes("tower")).flatMap(p=>[{...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},{...p,expansions:[...p.expansions,"messages-mini","flying-machines"],experimentalMessages:true,experimentalFlying:true}]);}

export function enumerateFerryProfiles(){return enumerateFlyingProfiles().map(p=>({...p,expansions:p.expansions.map(x=>x==="flying-machines"?"ferries":x),experimentalFlying:false,experimentalFerries:true}));}

export function enumerateFerryTraderProfiles(){return enumerateFerryProfiles().map(p=>({...p,expansions:[...p.expansions,"traders-builders"]}));}

export function enumerateFerryMiniProfiles(){return [...enumerateFerryProfiles(),...enumerateFerryTraderProfiles()].flatMap(p=>[
 {...p,expansions:[...p.expansions,"flying-machines"],experimentalFlying:true},
 {...p,expansions:[...p.expansions,"messages-mini"],experimentalMessages:true},
 {...p,expansions:[...p.expansions,"flying-machines","messages-mini"],experimentalFlying:true,experimentalMessages:true}
]);}

// No classic Tower or paid Bazaar until two-marker payment is resolved.
export function enumerateMessageComplexProfiles(group){
 const unique=new Map();
 for(const p of enumerateFlyingComplexProfiles(group)){
  if(p.expansions.includes("tower")||(p.expansions.includes("bridges-castles-bazaars")&&p.classicBazaarMode!=="draft"))continue;
  for(const flying of [false,true]){
   const candidate={...p,expansions:[...p.expansions.filter(x=>flying||x!=="flying-machines"),"messages-mini"],experimentalMessages:true,experimentalFlying:flying};
   const key=JSON.stringify(canonical(normalizeRuleset(candidate)));
   unique.set(key,candidate);
  }
 }
 return [...unique.values()];
}

export function enumerateFerryDragonProfiles(){return [...enumerateFerryProfiles(),...enumerateFerryTraderProfiles(),...enumerateFerryMiniProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"princess-dragon":"dragon-fairy"],...(p.edition==="modern-2025"&&p.expansions.includes("river")?{experimentalDoubleRiver:true}:{})}));}

export function enumerateFerryTowerProfiles(){return [...enumerateFerryProfiles(),...enumerateFerryTraderProfiles(),...enumerateFerryMiniProfiles(),...enumerateFerryDragonProfiles()].filter(p=>p.edition==="modern-2025"||!p.expansions.includes("messages-mini")).map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"tower":"towers-thieves"],...(p.edition==="modern-2025"?{experimentalTowerSupply:true}:{})}));}

export function enumerateFerryCivicProfiles(){return [...enumerateFerryProfiles(),...enumerateFerryTraderProfiles(),...enumerateFerryMiniProfiles(),...enumerateFerryDragonProfiles(),...enumerateFerryTowerProfiles()].map(p=>({...p,expansions:[...p.expansions,p.edition==="classic-2.1"?"abbey-mayor":"messengers-mayors"],...(p.edition==="classic-2.1"?{experimentalClassicAbbeyEnd:true}:{experimentalModernCivic:true})}));}

export function enumerateFerryCountProfiles(){return [...enumerateClassicKingRobberCandidates(),...enumerateClassicCultistsCandidates(),...enumerateClassicRiverIICandidates(),...enumerateClassicCountCityCandidates(),...enumerateClassicCountCivicCandidates()].flatMap(p=>[false,true].flatMap(flying=>[false,true].filter(messages=>!messages||!p.expansions.includes("tower")).map(messages=>({...p,expansions:[...p.expansions,"ferries",...(flying?["flying-machines"]:[]),...(messages?["messages-mini"]:[])],experimentalFerries:true,experimentalFlying:flying,experimentalMessages:messages}))));}

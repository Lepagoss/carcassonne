// Design-stage, pure configuration contract. No engine or online code imports it yet.
export const EDITIONS = Object.freeze({
  classic: { id: "classic-2.1", label: "Классика (2015–2021)", year: 2015 },
  modern: { id: "modern-2025", label: "Новая редакция (2025)", year: 2025 },
});
const entry=(id,label,order,complexity)=>Object.freeze({id,label,order,complexity,status:"planned"});
const COMMON = [
  entry("river","Река",0,"low"),
  entry("abbot","Аббат",0,"low"),
  entry("inns-cathedrals","Таверны и соборы",1,"medium"),
  entry("traders-builders","Купцы и строители",2,"medium"),
];
const CLASSIC=Object.freeze([...COMMON,
  entry("princess-dragon","Принцесса и дракон",3,"high"),
  entry("tower","Башня",4,"high"),
  entry("abbey-mayor","Аббатство и мэр",5,"high"),
  entry("count-king-robber","Граф, король и разбойник",6,"high"),
  entry("bridges-castles-bazaars","Мосты, замки и базары",8,"high"),
  entry("hills-sheep","Холмы и овцы",9,"high"),
  entry("under-big-top","Цирк",10,"high"),
  entry("flying-machines","Летательные аппараты",11,"medium"),
  entry("messages-mini","Послания (мини №2)",12,"high"),
  entry("ferries","Паромы (мини №3)",13,"high"),
]);
const MODERN=Object.freeze([...COMMON,
  entry("dragon-fairy","Дракон и фея",3,"high"),
  entry("towers-thieves","Башни и воры",4,"high"),
  entry("messengers-mayors","Гонцы и мэры",5,"high"),
  entry("jousts-crests","Турниры и гербы",6,"high"),
  entry("sieges-defenders","Осада и защитники",7,"high"),
  entry("castles-bridges","Замки и мосты",8,"high"),
  entry("sheep-shepherds","Овцы и пастухи",9,"high"),
  entry("circus-artists","Цирк и артисты",10,"high"),
  entry("flying-machines","Летательные аппараты",11,"medium"),
  entry("messages-mini","Послания (мини №2)",12,"high"),
  entry("ferries","Паромы (мини №3)",13,"high"),
]);
const BY_EDITION=Object.freeze({"classic-2.1":CLASSIC,"modern-2025":MODERN});
export const INITIAL_MODULES=Object.freeze(["river","abbot","inns-cathedrals","traders-builders"]);
export function expansionCatalog(edition){
  if(!Object.hasOwn(BY_EDITION,edition))throw new RangeError("Unknown edition");
  return BY_EDITION[edition];
}
export function normalizeRuleset(input){
  if(!input||typeof input!=="object")throw new TypeError("Required ruleset");
  const {edition,playerCount,expansions=[],classicStart="standard",classicSixMode=null,classicCountFlags=true,classicBazaarMode="auction"}=input;
  const catalog=expansionCatalog(edition), ids=new Set(catalog.map(x=>x.id));
  if(!Number.isInteger(playerCount)||playerCount<2||playerCount>6)throw new RangeError("Player count 2–6");
  if(!Array.isArray(expansions)||expansions.some(id=>typeof id!=="string"||!ids.has(id)))throw new RangeError("Unknown or wrong-edition module");
  if(new Set(expansions).size!==expansions.length)throw new RangeError("Duplicate expansion");
  const selected=new Set(expansions);
  if(!["auction","draft"].includes(classicBazaarMode)||classicBazaarMode!=="auction"&&(edition!=="classic-2.1"||!selected.has("bridges-castles-bazaars")))throw new RangeError("Invalid classic Bazaar mode");
  if(playerCount===6&&!selected.has("inns-cathedrals"))throw new RangeError("Sixth player requires Inns & Cathedrals");
  if(!["standard","river-ii","river-i-ii","count-city"].includes(classicStart))throw new RangeError("Unknown start");
  if(classicStart!=="standard"){
    if(edition!=="classic-2.1"||!selected.has("count-king-robber"))throw new RangeError("Alternative start requires classic expansion 6");
    if(classicStart==="river-i-ii"&&!selected.has("river"))throw new RangeError("Combined Rivers requires River I");
    if(classicStart!=="river-i-ii"&&selected.has("river"))throw new RangeError("Use combined River I+II profile or remove River I; Count city excludes rivers");
  }
  if(classicSixMode!==null&&(!["king-robber","cultists","king-robber-cultists","river-only","count-city-only"].includes(classicSixMode)||edition!=="classic-2.1"||!selected.has("count-king-robber")||(classicSixMode==="count-city-only"&&classicStart!=="count-city")||(classicSixMode==="river-only"&&!["river-ii","river-i-ii"].includes(classicStart))))throw new RangeError("Unsupported classic #6 submodule selection");
  if(typeof classicCountFlags!=="boolean")throw new RangeError("Count flags must be boolean");
  // Design only: no combination is enabled for real online rooms until explicitly verified.
  const sorted=catalog.filter(x=>selected.has(x.id)).map(x=>x.id);
  return Object.freeze({schema:"tilearena-ruleset-v2-draft",edition,playerCount,expansions:Object.freeze(sorted),
    start:classicStart!=="standard"?classicStart:selected.has("river")?"river-i":"standard",
    ...(classicSixMode?{classicSixMode}:{}),...(classicBazaarMode!=="auction"?{classicBazaarMode}:{}),...(classicStart==="count-city"?{classicCountFlags}:{}),farmers:true,unplaceableTile:"discard",status:"planned",playable:false});
}
export function rulesetKey(selection){
  const s=normalizeRuleset(selection);
  return [s.schema,s.edition,s.playerCount,s.start,...(s.start==="count-city"?[s.classicCountFlags?"flags":"plain"]:[]),...(s.classicSixMode?[s.classicSixMode]:[]),...(s.classicBazaarMode?[s.classicBazaarMode]:[]),s.expansions.join("+")||"base"].join(":");
}
export function initialCurriculum(edition,{sixthPlayer=false}={}){
  expansionCatalog(edition);
  const out=[];
  for(let mask=0;mask<2**INITIAL_MODULES.length;mask++){
    const expansions=INITIAL_MODULES.filter((_,i)=>mask&(1<<i));
    for(let n=2;n<=(sixthPlayer&&expansions.includes("inns-cathedrals")?6:5);n++){
      out.push(normalizeRuleset({edition,playerCount:n,expansions}));
    }
  }
  return out;
}

// Keep exact reviewed combinations. Pair support does not imply triple support.
export function validateFerryCombination({edition,expansions}){
  if(!expansions.includes("ferries"))return;
  const classic=edition==="classic-2.1";
  const sheep=classic?"hills-sheep":"sheep-shepherds";
  const circus=classic?"under-big-top":"circus-artists";
  if(expansions.includes(sheep)&&expansions.includes(circus)){
    throw new RangeError("Ferries + Sheep + Circus: joint flock and spectator timing unverified");
  }
  const restricted=[sheep,circus,...(classic?[]:["jousts-crests"])].find(id=>expansions.includes(id));
  const allowed=restricted?["ferries",restricted,"inns-cathedrals"]:
    ["ferries","abbot","river","inns-cathedrals","traders-builders","flying-machines","messages-mini","princess-dragon","dragon-fairy","tower","towers-thieves","abbey-mayor","messengers-mayors","count-king-robber"];
  const extra=expansions.filter(id=>!allowed.includes(id));
  if(extra.length)throw new RangeError("Unverified Ferries combination: "+[restricted,...extra].filter(Boolean).join(" + "));
}

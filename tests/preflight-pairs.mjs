import assert from "node:assert/strict";

// Reuse the complete seeded game and replay drivers, including custody checks.
export function pairProfiles(profiles){
 const baseline=process.env.PREFLIGHT_BASE==="1";
 const pairs=profiles.filter(p=>p.expansions.filter(id=>id!=="inns-cathedrals").length===(baseline?1:2) &&
   (!p.classicSixMode||(p.classicSixMode==="king-robber"&&!p.classicStart)||(p.classicSixMode==="count-city-only"&&p.classicCountFlags&&p.expansions.includes("abbey-mayor"))));
 const groups=new Map();
 for(const p of pairs){
  const key=[p.edition,...p.expansions.filter(id=>id!=="inns-cathedrals")].join("/");
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(p.playerCount+(p.expansions.includes("inns-cathedrals")?"+":""));
 }
 assert.equal(groups.size,Number(process.env.PREFLIGHT_PAIRS));
 for(const [key,seats] of groups){
  assert.deepEqual(seats.sort(),["2","2+","3","3+","4","4+","5","5+","6+"],key);
  console.log("preflight",key,seats.length);
 }
 return pairs;
}

// Offline experiment identity. No admission into the live lobby or model training.
import { normalizeRuleset } from "./ruleset-config.js";
import { tileDefinitions } from "./tile-registry.js";
const modules=["river","abbot","inns-cathedrals","traders-builders"];
export const OFFLINE_ENGINE_VERSION="official-offline-v2.2";
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==="object"?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export function offlineProfile(selection){
 const profile=normalizeRuleset(selection);
 if(profile.expansions.some(x=>!modules.includes(x))||!["standard","river-i"].includes(profile.start))
   throw new RangeError("Ruleset not implemented in the offline engine");
 const tiles=[...tileDefinitions({version:2,ruleset:profile}).values()].sort((a,b)=>a.id.localeCompare(b.id,"en"));
 const tileManifest=canonical(tiles);
 return {profile,engine:OFFLINE_ENGINE_VERSION,tileManifest,trainingEligible:false,
   reason:"Physical tile/interaction review and signed-off per-profile evidence are not complete"};
}
export async function profileDigest(selection){
 const spec=offlineProfile(selection);
 const data=new TextEncoder().encode(JSON.stringify(canonical({engine:spec.engine,profile:spec.profile,tileManifest:spec.tileManifest})));
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",data)),b=>b.toString(16).padStart(2,"0")).join("");
}
export function enumerateOfflineProfiles(){
 const out=[];
 for(const edition of ["classic-2.1","modern-2025"])for(let mask=0;mask<16;mask++){
  const expansions=modules.filter((_,i)=>mask&(1<<i));
  for(let playerCount=2;playerCount<=(expansions.includes("inns-cathedrals")?6:5);playerCount++)
   out.push({edition,expansions,playerCount});
 }
 return out;
}

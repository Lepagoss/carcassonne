// Seeded utility local to AI layer. Does not access engine deck internals.
export function seededRandom(seed){
  let s=2166136261;for(const c of String(seed))s=Math.imul(s^c.charCodeAt(0),16777619);
  return ()=>{s=(s+0x6d2b79f5)|0;let n=Math.imul(s^(s>>>15),s|1);n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;};
}
export function shuffle(items,r){
  for(let i=items.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
  return items;
}

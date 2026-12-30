// Abstract inventory, no copyrighted artwork. Official Big Box rules:
// classic pp.15-16; modern 3.1 p.16. Physical card numbers 1/2 differ.
const common=["smallest-monastery","extra-turn","coat-of-arms","knights","farmers","score-return"];
const cards=(first,second)=>[first,second,...common].map((action,i)=>Object.freeze({id:i+1,action,fallback:2}));
export const CLASSIC_MESSAGE_CARDS=Object.freeze(cards("smallest-road","smallest-city"));
export const MODERN_MESSAGE_CARDS=Object.freeze(cards("smallest-city","smallest-road"));
export const messageCards=edition=>edition==="classic-2.1"?CLASSIC_MESSAGE_CARDS:edition==="modern-2025"?MODERN_MESSAGE_CARDS:(()=>{throw new RangeError("Unknown Message edition");})();

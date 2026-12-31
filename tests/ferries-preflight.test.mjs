import assert from "node:assert/strict";
import {createOfficialSession} from "../src/engine/official-session.js";
import {offlineProfile} from "../src/engine/official-profile.js";

// Assert both boundaries reject unreviewed combinations even with all flags on.
for(const classic of [true,false])for(let n=2;n<=6;n++){
 const edition=classic?"classic-2.1":"modern-2025";
 const players=Array.from({length:n},(_,i)=>({id:"p"+i,name:"P"+i}));
 const sheep=classic?"hills-sheep":"sheep-shepherds";
 const circus=classic?"under-big-top":"circus-artists";
 const six=classic?"count-king-robber":"jousts-crests";
 const civic=classic?"abbey-mayor":"messengers-mayors";
 for(const ids of [[sheep,circus],[six,sheep],[six,circus],[civic,sheep],[civic,circus],...classic?[]:[[six,civic]]]){
  const config={edition,players,seed:7,experimentalFerries:true,
   expansions:["ferries",...ids,...n===6?["inns-cathedrals"]:[]],
   experimentalSheep:ids.includes(sheep),experimentalCircus:ids.includes(circus),
   experimentalJousts:!classic&&ids.includes(six),
   experimentalClassicAbbeyEnd:classic&&ids.includes(civic),
   experimentalModernCivic:!classic&&ids.includes(civic),
   classicSixMode:classic&&ids.includes(six)?"king-robber":null};
  const reason=ids.includes(sheep)&&ids.includes(circus)?/joint flock and spectator timing unverified/:/Unverified Ferries combination/;
  assert.throws(()=>createOfficialSession(config),reason);
  assert.throws(()=>offlineProfile({...config,playerCount:n}),reason);
 }
}

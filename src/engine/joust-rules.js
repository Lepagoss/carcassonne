// Modern #6 isolated primitives. Rulebook Jousts & Crests 2025 pp.2–8.
// Hidden emblem/prize ownership must be redacted before profile admission.
import {buildFeatures,segmentKey} from "./dsu.js";
import {tileDefinitions} from "./tile-registry.js";
import {coordKey} from "./geometry.js";
import {followersAt} from "./pieces.js";
const fail=code=>{throw new RangeError(code);};
// Official 2025 FAQ charts pp.10–11; buckets are rounded down to the
// greatest listed threshold. Tuple: land stacks, prizes per later stack, crown.
const charts={
 0:[[6,2,"road"],[6,2,"road"],[5,2,"road"],[4,3,"city"],[3,3,"field"]],
 20:[[10,1,"city"],[6,2,"road"],[6,2,"road"],[4,3,"city"],[3,3,"field"]],
 40:[[12,1,"field"],[9,1,"field"],[6,2,"road"],[6,2,"road"],[4,3,"city"]],
 60:[[12,1,"field"],[10,1,"city"],[6,2,"road"],[6,2,"road"],[4,3,"city"]],
 80:[[12,1,"field"],[12,1,"field"],[9,1,"field"],[6,2,"road"],[6,2,"road"]],
 100:[[12,1,"field"],[12,1,"field"],[10,1,"city"],[9,1,"field"],[6,2,"road"]],
 140:[[12,1,"field"],[12,1,"field"],[12,1,"field"],[9,1,"field"],[9,1,"field"]],
 180:[[12,1,"field"],[12,1,"field"],[12,1,"field"],[10,1,"city"],[9,1,"field"]],
 220:[[12,1,"field"],[12,1,"field"],[12,1,"field"],[12,1,"field"],[10,1,"city"]],
 260:Array.from({length:5},()=>[12,1,"field"]),
};
export function tournamentSetup(players,additionalLandTiles=0){
 if(!Number.isInteger(players)||players<2||players>6||!Number.isInteger(additionalLandTiles)||additionalLandTiles<0)fail("INVALID_TOURNAMENT_SETUP");
 const threshold=Math.max(...Object.keys(charts).map(Number).filter(n=>n<=additionalLandTiles));
 const [stacks,prizes,crownRole]=charts[threshold][players-2];return {stacks,prizes,crownRole,threshold};
}
const roleOrder=["road","city","field"];
export const EMBLEM_VALUES=Object.freeze([0,1,2,3,5]);
export function partitionTournamentStacks(land,prizes,players,additionalLandTiles=0){
 if(!Array.isArray(land)||!Array.isArray(prizes)||prizes.length!==12)fail("INVALID_TOURNAMENT_SETUP");
 const {stacks:n,prizes:k}=tournamentSetup(players,additionalLandTiles),per=Math.floor(land.length/n),extra=land.length%n;
 let li=0,pi=0;
 const stacks=Array.from({length:n},(_,i)=>{
  const size=per+(i===0?extra:0),cards=land.slice(li,li+size);li+=size;
  const rewards=i===0?[]:prizes.slice(pi,pi+k);pi+=rewards.length;
  return {land:cards,prizes:rewards};
 });
 return {stacks,finalPrizes:prizes.slice(pi)};
}
export function initJoustState(s,{land,prizes,crownRole,additionalLandTiles=0}={}){
 crownRole??=tournamentSetup(s.players.length,additionalLandTiles).crownRole;
 if(!roleOrder.includes(crownRole))fail("INVALID_CROWN_SETUP");
 const next=structuredClone(s);
 next.joust={...partitionTournamentStacks(land,prizes,next.players.length,additionalLandTiles),stackIndex:0,crownRole,nominations:[],statues:[],awarded:[],discardedEmblems:[],emblemsByPlayer:Object.fromEntries(next.players.map(p=>[p.id,[...EMBLEM_VALUES]]))};
 return next;
}
export function advanceCrown(role){if(!roleOrder.includes(role))fail("INVALID_CROWN");return roleOrder[(roleOrder.indexOf(role)+1)%roleOrder.length];}
const tileAt=(s,x,y)=>s.board[coordKey(x,y)];
function fieldRing(s,x,y,r,defs){
 let occupied=0,score=0;
 for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)if(Math.max(Math.abs(a),Math.abs(b))===r){
  const cell=tileAt(s,x+a,y+b);if(cell){occupied++;if(!defs.get(cell.tileId)?.townHall)score++;}
 }
 return {occupied,score};
}
export function tournamentValue(s,nomination,index=buildFeatures(s.board,tileDefinitions(s)),defs=tileDefinitions(s)){
 if(!EMBLEM_VALUES.includes(nomination.emblem)||!roleOrder.includes(nomination.type))fail("INVALID_EMBLEM");
 if(nomination.type==="field"){
  const first=fieldRing(s,nomination.x,nomination.y,1,defs);
  return nomination.emblem+first.score+(first.occupied===8?fieldRing(s,nomination.x,nomination.y,2,defs).score:0);
 }
 const f=index.features.get(index.bySegment.get(segmentKey(nomination.x,nomination.y,nomination.segmentId)));
 if(!f||f.type!==nomination.type)fail("INVALID_TOURNAMENT_FEATURE");
 return nomination.emblem+new Set(f.segments.filter(p=>!defs.get(tileAt(s,p.x,p.y)?.tileId)?.townHall).map(p=>coordKey(p.x,p.y))).size;
}
// Reveal values only after their respective owner has chosen privately. Prizes
// at a tied boundary are all-or-nothing. Clockwise order decides prize draws,
// never a winner in a highest-value tie.
export function rankTournament(entries,playerIds,activePlayerId,prizeCount){
 if(!playerIds.includes(activePlayerId)||!Number.isInteger(prizeCount)||prizeCount<0||entries.some(e=>!playerIds.includes(e.playerId)||!Number.isFinite(e.value))||new Set(entries.map(e=>e.playerId)).size!==entries.length)fail("INVALID_TOURNAMENT_ENTRIES");
 const distance=id=>(playerIds.indexOf(id)-playerIds.indexOf(activePlayerId)+playerIds.length)%playerIds.length;
 const ordered=[...entries].sort((a,b)=>b.value-a.value||distance(a.playerId)-distance(b.playerId));
 const rankLimit=playerIds.length>=5?3:2,winners=[];
 for(let i=0,rank=0;i<ordered.length&&rank<rankLimit&&winners.length<prizeCount;rank++){
  let j=i+1;while(j<ordered.length&&ordered[j].value===ordered[i].value)j++;
  if(winners.length+(j-i)>prizeCount)break;
  winners.push(...ordered.slice(i,j));i=j;
 }
 const soleTop=ordered.length&&(!ordered[1]||ordered[0].value>ordered[1].value)?ordered[0].playerId:null;
 return {ordered,winners:winners.map(e=>({...e,keepEmblem:e.playerId===soleTop})),unusedPrizes:prizeCount-winners.length};
}
export function nominationOptions(before,after,placed,playerId,defs=tileDefinitions(after)){
 const nextIndex=buildFeatures(after.board,defs),nominated=after.joust?.nominations??[];
 const coords=Array.isArray(placed)?placed:[placed];
 if(coords.every(p=>defs.get(tileAt(after,p.x,p.y)?.tileId)?.townHall))return [];
 const out=[];
 for(const cell of Object.values(before.board))for(const m of followersAt(cell)){
  const role=m.type,eligiblePiece=!m.piece||m.piece==="big"||(m.piece==="scarecrow"&&m.lying&&role==="field");
  if(m.playerId!==playerId||m.barnId||!roleOrder.includes(role)||!eligiblePiece)continue;
  if(role==="field"&&fieldRing(before,cell.x,cell.y,1,defs).occupied===8)continue;
  if(nominated.some(n=>n.playerId===playerId&&n.x===cell.x&&n.y===cell.y&&n.segmentId===m.segmentId&&n.uid===m.uid))continue;
  const f=nextIndex.features.get(nextIndex.bySegment.get(segmentKey(cell.x,cell.y,m.segmentId)));
  if(f?.segments.some(p=>coords.some(c=>p.x===c.x&&p.y===c.y)))out.push({playerId,x:cell.x,y:cell.y,type:role,segmentId:m.segmentId,...(m.uid?{uid:m.uid}:{})});
 }
 return out;
}
export function statueBonus(s,id,defs=tileDefinitions(s)){
 const i=buildFeatures(s.board,defs);let n=0;
 for(const marker of s.joust.statues.filter(m=>m.playerId===id)){
  const f=i.features.get(i.bySegment.get(segmentKey(marker.x,marker.y,marker.segmentId)));if(!f||f.type!=="city")fail("INVALID_STATUE_GEOMETRY");
  for(const p of f.segments){const city=defs.get(tileAt(s,p.x,p.y).tileId)?.cities.find(c=>c.id===p.segmentId);n+=3*(city?.shieldCount??(city?.shield?1:0));}
 }
 return n;
}

import {removeAcrobat,ringmasterBonus} from "./circus-rules.js";
import {removeShepherd} from "./sheep-rules.js";
// Mini #2, isolated rule kernel. Authoritative turn integration lives outside
// this module; never admit a profile just because the kernel tests pass.
import {cleanupSpecials,classicPigBonus} from "./traders.js";
import {buildFeatures} from "./dsu.js";
import {tileDefinitions} from "./tile-registry.js";
import {messageCards} from "../../data/message-mini-cards.js";
import {seededRandom,shuffle} from "./deck.js";
import {inspectFeatures} from "./scoring.js";
import {coordKey} from "./geometry.js";
import {followersAt,matchesFollowerReference,removeFollower,returnFollowerToSupply,identityFields} from "./pieces.js";
const classic=s=>s.ruleset.edition==="classic-2.1";
const fail=()=>{throw new RangeError("INVALID_MESSAGE_DECISION");};
const player=(s,id)=>s.players.find(p=>p.id===id);
const markers=["main","courier"];
const current=s=>s.players[s.currentPlayerIndex].id;
const own=(f,id)=>f.followers.filter(q=>q.playerId===id);
const featureId=f=>f.segments.map(p=>[p.x,p.y,p.segmentId].join(",")).sort().join("|");
const ref=f=>({x:f.x,y:f.y,segmentId:f.segmentId,...(f.piece?{piece:f.piece}:{}),...identityFields(f)});
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.segmentId===b?.segmentId&&a?.uid===b?.uid&&a?.piece===b?.piece&&a?.castleId===b?.castleId&&a?.shepherdId===b?.shepherdId&&a?.acrobatUid===b?.acrobatUid;
export function initMessageMini(s,{seed}={}){
 const next=structuredClone(s);
 next.messages={deck:shuffle(messageCards(s.ruleset.edition).map(c=>c.id),seededRandom("messages:"+String(seed??"default"))),
  markers:Object.fromEntries(s.players.map(p=>[p.id,{main:p.score,courier:0}])),pending:null,stage:null,turnExtra:false,queuedExtra:0,awards:[],finalized:false};
 return next;
}
export function publicMessageMini(s){
 if(!s.messages)return null;
 const {markers,pending,stage,deck,turnExtra,finalized}=s.messages;
 return structuredClone({markers,pending,cardCount:deck.length+(stage?.activeCard?1:0),turnExtra,finalized});
}
const dark=value=>value%5===0;
const alone=(s,id,value)=>!s.players.some(p=>p.id!==id&&markers.some(k=>s.messages.markers[p.id][k]%50===value%50));
const eligibleFigures=s=>[...inspectFeatures(s)].filter(f=>f.followers.length);
export function messageActionOptions(s,id,cardId){
 const card=messageCards(s.ruleset.edition).find(c=>c.id===cardId);if(!card||!player(s,id))fail();
 const features=eligibleFigures(s),mine=features.filter(f=>own(f,id).length),fallback={kind:"fallback"};
 const options=[fallback];
 if(card.action.startsWith("smallest-")){
  const role=card.action.split("-")[1],eligible=mine.filter(f=>f.type===role);
  if(eligible.length){const min=Math.min(...eligible.map(f=>f.points));for(const f of eligible.filter(f=>f.points===min))options.push({kind:"score-feature",feature:featureId(f),points:f.points});}
 }else if(card.action==="extra-turn"){
  if(s.deck.length||s.river?.deck?.length)options.push({kind:"extra-turn"});
 }else if(card.action==="coat-of-arms"||card.action==="knights"||card.action==="farmers"){
  let points=0;
  if(card.action==="coat-of-arms")points=2*mine.filter(f=>f.type==="city").reduce((n,f)=>n+f.shields,0);
  else points=2*mine.filter(f=>f.type===(card.action==="knights"?"city":"field")).reduce((n,f)=>n+own(f,id).filter(m=>(m.piece!=="scarecrow"||m.lying===true)&&!(card.action==="farmers"&&!classic(s)&&m.piece==="ringmaster")).length,0);
  options.push({kind:"score-count",points});
 }else if(card.action==="score-return"){
  // A feature can contain multiple followers owned by this player. Return
  // precisely the chosen figure; never implicitly remove other occupants.
  const allowed=mine.filter(f=>["road","city","monastery","field",...(classic(s)?["garden"]:[])].includes(f.type));
  const nonMajority=allowed.some(f=>!f.playerIds.includes(id));
  const graph=classic(s)&&s.ruleset.expansions.includes("traders-builders")?buildFeatures(s.board,tileDefinitions(s)):null;
  const returnPoints=(f,m)=>f.points+(m.piece==="ringmaster"?ringmasterBonus(s,m):0)+(graph?classicPigBonus(s,f,id,graph):0)+(s.fantasy?.fairy?.x===m.x&&s.fantasy?.fairy?.y===m.y&&matchesFollowerReference(m,s.fantasy.fairy)?3:0);
  for(const f of allowed)for(const m of own(f,id)){
   if(classic(s)||f.playerIds.includes(id))options.push({kind:"score-return",target:ref(m),feature:featureId(f),points:returnPoints(f,m)});
   if(classic(s)||nonMajority)options.push({kind:"return-only",target:ref(m),feature:featureId(f),points:0});
  }
  if(!classic(s)&&nonMajority){
   for(const f of mine.filter(f=>!allowed.includes(f)))for(const m of own(f,id))options.push({kind:"return-only",target:ref(m),feature:featureId(f),points:0});
   // The printed modern alternative says ANY one meeple in the play area.
   // Watchmen are not represented in inspectFeatures, but are ordinary meeples.
   if(s.tower)for(const c of Object.values(s.board))for(const m of followersAt(c).filter(q=>q.playerId===id&&q.type==="tower"))
    options.push({kind:"return-only",target:ref({...m,x:c.x,y:c.y}),feature:`tower:${c.x},${c.y}`,points:0});
   if(s.circus)for(const a of s.circus.acrobats.filter(a=>a.playerId===id))options.push({kind:"return-only",target:{acrobatUid:a.uid},feature:`acrobat:${a.uid}`,points:0});
   if(s.sheep)for(const h of s.sheep.shepherds.filter(h=>h.playerId===id))options.push({kind:"return-only",target:{shepherdId:h.id},feature:`shepherd:${h.id}`,points:0});
   if(s.buildings)for(const castle of s.buildings.castles.filter(c=>c.figure?.playerId===id))
    options.push({kind:"return-only",target:{castleId:castle.id},feature:`castle:${castle.id}`,points:0});
  }
 }
 return options;
}
function reveal(s){
 const m=s.messages,stage=m.stage;
 if(!m.deck.length||stage.activeCard)fail();
 const card=m.deck.shift();stage.activeCard=card;
 m.pending={kind:"message",actorId:stage.actorId,card,options:messageActionOptions(s,stage.actorId,card)};
 s.lastEvents.push({type:"message_revealed",playerId:stage.actorId,card});
}
function finishAllocation(s){
 const m=s.messages,v=m.stage;
 if(v.queue.length){const award=v.queue[0];m.pending={kind:"allocate",actorId:award.playerId,points:award.points,markers:[...markers]};return;}
 if(v.triggered){v.triggered=false;reveal(s);return;}
 m.pending=null;m.stage=null;
}
// Awards are already credited by the authoritative caller. Classic awards
// retain order (one per feature/bonus); modern aggregates once per player.
export function beginMessageScoring(s,awards){
 if(!s.messages||s.messages.finalized||s.messages.stage||s.messages.pending||!Array.isArray(awards))fail();
 const next=structuredClone(s),m=next.messages,id=current(next);
 for(const a of awards)if(!player(next,a.playerId)||!Number.isSafeInteger(a.points)||a.points<0)fail();
 const positive=awards.filter(a=>a.points>0);
 const expected=Object.fromEntries(next.players.map(p=>[p.id,p.score-m.markers[p.id].main-m.markers[p.id].courier]));
 for(const p of next.players)if(expected[p.id]!==positive.filter(a=>a.playerId===p.id).reduce((n,a)=>n+a.points,0))fail();
 const queue=classic(next)?positive:next.players.filter(p=>expected[p.id]>0).map(p=>({playerId:p.id,points:expected[p.id]}));
 m.awards=[];m.stage={actorId:id,queue:structuredClone(queue),triggered:false,baseDrawn:false,activeCard:null,chosenMarker:null,reward:false};
 finishAllocation(next);return next;
}
export function allocateMessageScore(s,id,marker){
 const m=s.messages,v=m?.stage,p=m?.pending;
 if(p?.kind!=="allocate"||p.actorId!==id||!markers.includes(marker)||v.queue[0]?.playerId!==id)fail();
 const next=structuredClone(s),n=next.messages,stage=n.stage,award=stage.queue.shift();
 n.markers[id][marker]+=award.points;
 next.lastEvents.push({type:"message_marker_moved",playerId:id,marker,points:award.points,total:n.markers[id][marker]});
 if(id===stage.actorId){
  stage.chosenMarker=marker;
  const destination=n.markers[id][marker];
  if(dark(destination)&&(classic(next)?alone(next,id,destination):!stage.reward)){
   if(stage.reward?classic(next):!stage.baseDrawn){stage.triggered=true;stage.baseDrawn=true;}
  }
 }
 finishAllocation(next);return next;
}
function chooseOption(s,id,choice){
 const p=s.messages?.pending;if(p?.kind!=="message"||id!==p.actorId||!choice||typeof choice!=="object"||Array.isArray(choice)||Object.keys(choice).some(k=>!["kind","feature","target","points"].includes(k))||choice.target&&Object.keys(choice.target).some(k=>!["x","y","segmentId","piece","uid","castleId","shepherdId","acrobatUid"].includes(k)))fail();
 return messageActionOptions(s,id,p.card).find(o=>o.kind===choice.kind&&o.feature===choice.feature&&(choice.points===undefined||o.points===choice.points)&&(o.target?same(o.target,choice.target):choice.target===undefined));
}
export function resolveMessageAction(s,id,choice){
 const option=chooseOption(s,id,choice);if(!option)fail();
 let next=structuredClone(s);if(option.target?.acrobatUid)next=removeAcrobat(next,option.target.acrobatUid);if(option.target?.shepherdId)next=removeShepherd(next,option.target.shepherdId);const m=next.messages,stage=m.stage,card=stage.activeCard;
 let points=option.kind==="fallback"?2:option.points??0;
 if(option.target?.castleId){
  const castle=next.buildings?.castles.find(c=>c.id===option.target.castleId);
  if(!castle?.figure||castle.figure.playerId!==id||classic(next))fail();
  returnFollowerToSupply(player(next,id),castle.figure.piece);castle.figure=null;
 }else if(option.target&&!option.target.shepherdId&&!option.target.acrobatUid){
  const cell=next.board[coordKey(option.target.x,option.target.y)],piece=followersAt(cell).find(q=>matchesFollowerReference(q,{...option.target,playerId:id}));
  if(!piece)fail();if(next.fantasy?.fairy?.x===cell.x&&next.fantasy?.fairy?.y===cell.y&&matchesFollowerReference(piece,next.fantasy.fairy)){
    // Card 8 values the exact returned figure as in final scoring; the
    // option has already accounted for its individual fairy bonus.
    next.fantasy.fairy=classic(next)?{x:cell.x,y:cell.y}:null;
  }
  if(piece.barnId){const barn=next.buildings?.barns.find(b=>b.id===piece.barnId);if(!barn?.scored)fail();barn.farmer=null;}
  removeFollower(cell,piece);returnFollowerToSupply(player(next,id),piece.piece);cleanupSpecials(next);
 }
 if(option.kind==="extra-turn"){m.queuedExtra=(m.queuedExtra??0)+1;m.turnExtra=true;}
 player(next,id).score+=points;
 next.lastEvents.push({type:"message_resolved",playerId:id,card,action:option.kind,points,...(option.target?{target:option.target}:{})});
 m.deck.push(card);stage.activeCard=null;
 if(points>0){
  if(classic(next)){stage.reward=true;stage.queue=[{playerId:id,points}];finishAllocation(next);return next;}
  // Modern: the single marker chosen for this turn also receives message
  // points. No chain draw in 3.1, even if it ends on another dark space.
  if(!markers.includes(stage.chosenMarker))fail();m.markers[id][stage.chosenMarker]+=points;
 }
 m.pending=null;m.stage=null;return next;
}
export function finalizeMessageMini(s){
 if(!s.messages)return s;
 if(s.messages.pending||s.messages.stage)fail();
 for(const p of s.players)s.messages.markers[p.id]={main:p.score,courier:0};
 s.messages.finalized=true;s.messages.turnExtra=false;s.messages.queuedExtra=0;s.messages.awards=[];return s;
}

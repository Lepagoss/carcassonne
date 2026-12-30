// Isolated 2025 tournament lifecycle: explicit private custody, nominations,
// mandatory reveal, stack unlock, prize redraw, statue and redacted views.
// This module is not yet attached to authoritative placement/session phases.
import {initJoustState,nominationOptions,tournamentValue,rankTournament,advanceCrown,EMBLEM_VALUES} from './joust-rules.js';
import {tileDefinitions} from './tile-registry.js';
import {coordKey} from './geometry.js';
import {followersAt,matchesFollowerReference} from './pieces.js';
const fail=()=>{throw new RangeError('INVALID_JOUST_DECISION');};
const same=(a,b)=>a?.playerId===b?.playerId&&a?.x===b?.x&&a?.y===b?.y&&a?.segmentId===b?.segmentId&&a?.uid===b?.uid;
const eligible=m=>!m.barnId&&['road','city','field'].includes(m.type)&&(!m.piece||m.piece==='big'||m.piece==='scarecrow'&&m.lying&&m.type==='field');
const discard=(j,id,value)=>{if(value!==undefined)j.discardedEmblems.push({playerId:id,emblem:value});};
const returnEmblem=(j,id,value)=>{j.emblemsByPlayer[id].push(value);j.emblemsByPlayer[id].sort((a,b)=>a-b);};
const playerExists=(s,id)=>s.players.some(p=>p.id===id);
export function initJoustProtocol(s,{land,prizes,additionalLandTiles=0}={}){
 const next=initJoustState(s,{land,prizes,additionalLandTiles});
 // The ordinary engine deck remains the only source of private normal draws.
 // Input land is in draw order; the engine's deck pops from the opposite end.
 next.deck=[...land].reverse();next.joust.stacks=next.joust.stacks.map(st=>({landRemaining:st.land.length,prizes:st.prizes}));
 Object.assign(next.joust,{nextFollowerUid:1,lastNominationTurn:{},pending:null,placedPrizes:[],finalResolved:false,finishedTournaments:0,lastTournament:null});return next;
}
export function nextJoustLand(s){
 const j=s.joust,st=j.stacks[j.stackIndex];if(j.pending||j.finalResolved||!st||!st.landRemaining)fail();
 const next=structuredClone(s),id=next.deck.pop();if(!id)fail();next.joust.stacks[j.stackIndex].landRemaining--;return {state:next,tileId:id};
}
export function reconcileJoustNominations(s){
 const next=structuredClone(s);if(!next.joust)return next;
 next.joust.nominations=next.joust.nominations.filter(n=>{const cell=next.board[coordKey(n.x,n.y)],m=followersAt(cell).find(m=>matchesFollowerReference(m,n)&&m.type===n.type&&eligible(m));if(m)return true;returnEmblem(next.joust,n.playerId,n.emblem);return false;});return next;
}
export function joustNominationOptions(before,after,placed,id,defs=tileDefinitions(after)){
 const j=after.joust;if(!j||!playerExists(after,id)||j.lastNominationTurn[id]===after.turnNumber||!j.emblemsByPlayer[id].length)return [];
 return nominationOptions(before,after,placed,id,defs).map(n=>({...n,emblems:[...j.emblemsByPlayer[id]]}));
}
export function nominateJoust(before,after,placed,id,choice,defs=tileDefinitions(after)){
 if(choice===null)return structuredClone(after);
 const options=joustNominationOptions(before,after,placed,id,defs),o=options.find(n=>same(n,{...choice,playerId:id}));
 if(!o||!o.emblems.includes(choice.emblem))fail();const next=structuredClone(after),j=next.joust,emblems=j.emblemsByPlayer[id];emblems.splice(emblems.indexOf(choice.emblem),1);
 const {emblems:_,...target}=o;j.nominations.push({...target,emblem:choice.emblem});j.lastNominationTurn[id]=after.turnNumber;
 // A nomination on a feature that scores in this same turn is legal; the
 // ordinary scoring pipeline returns that emblem during reconciliation.
 next.lastEvents.push({type:'joust_nomination',playerId:id,x:o.x,y:o.y,segmentId:o.segmentId,...(o.uid?{uid:o.uid}:{})});return next;
}
const orderFrom=(s,id)=>{const i=s.players.findIndex(p=>p.id===id);if(i<0)fail();return Array.from({length:s.players.length},(_,n)=>s.players[(i+n)%s.players.length].id);};
function matching(j,id,role){return j.nominations.filter(n=>n.playerId===id&&n.type===role);}
function finishTournament(s){
 const j=s.joust,p=j.pending;if(p?.kind!=='reveal'||p.cursor!==p.order.length)fail();const final=p.final,prizes=final?j.finalPrizes:j.stacks[j.stackIndex+1].prizes;
 const result=rankTournament(p.entries,s.players.map(x=>x.id),p.activeId,prizes.length),wins=new Map(result.winners.map(w=>[w.playerId,w]));
 for(const w of result.winners){const tileId=prizes.shift();if(!tileId)fail();j.awarded.push({playerId:w.playerId,tileId,...(w.keepEmblem?{emblem:w.emblem}:{})});}
 for(const e of p.entries)if(!wins.get(e.playerId)?.keepEmblem)discard(j,e.playerId,e.emblem);
 if(!final){j.finalPrizes=[...prizes,...j.finalPrizes];prizes.length=0;j.stackIndex++;}else j.finalResolved=true;
 j.lastTournament={role:p.role,entries:result.ordered.map(({playerId,value,emblem,x,y,segmentId})=>({playerId,value,emblem,x,y,segmentId})),winners:result.winners.map(w=>({playerId:w.playerId,keepEmblem:w.keepEmblem})),unusedPrizes:result.unusedPrizes,final};
 s.lastEvents.push({type:'joust_tournament',...structuredClone(j.lastTournament)});j.crownRole=advanceCrown(j.crownRole);j.finishedTournaments++;j.pending=null;return s;
}
function progressReveal(s){const j=s.joust,p=j.pending;while(p.cursor<p.order.length&&!matching(j,p.order[p.cursor],p.role).length)p.cursor++;return p.cursor===p.order.length?finishTournament(s):s;}
export function beginJoustTournament(s,id){
 const next=reconcileJoustNominations(s),j=next.joust;if(j.pending||j.finalResolved||j.stacks[j.stackIndex].landRemaining!==0||!playerExists(next,id))fail();
 j.pending={kind:'reveal',activeId:id,role:j.crownRole,order:orderFrom(next,id),cursor:0,entries:[],final:j.stackIndex===j.stacks.length-1};return progressReveal(next);
}
export function joustRevealOptions(s,viewerId=null){
 const j=s.joust,p=j?.pending;if(p?.kind!=='reveal')return null;const actorId=p.order[p.cursor];
 return {kind:'reveal',actorId,role:p.role,options:matching(j,actorId,p.role).map(n=>{const {emblem,...loc}=n;return viewerId===actorId?{...loc,emblem,value:tournamentValue(s,n)}:loc;}),revealed:structuredClone(p.entries),final:p.final};
}
export function revealJoustEmblem(s,id,choice,defs=tileDefinitions(s)){
 const p=s.joust?.pending;if(p?.kind!=='reveal'||p.order[p.cursor]!==id||!choice)fail();const next=structuredClone(s),j=next.joust,entry=j.pending,idx=j.nominations.findIndex(n=>n.type===entry.role&&same(n,{...choice,playerId:id}));if(idx<0)fail();
 const [n]=j.nominations.splice(idx,1);entry.entries.push({...n,value:tournamentValue(next,n,buildIndex(next,defs),defs)});entry.cursor++;return progressReveal(next);
}
// Lazily create the index only for a valid reveal (allows injected definitions
// for isolated topology fixtures without registering a playable ruleset).
import {buildFeatures} from './dsu.js';
const buildIndex=(s,defs)=>buildFeatures(s.board,defs);
// July 2026 annotated clarification: an unplaceable prize goes under the
// final stack; draw replacements from its top, at most each original copy once.
// If no prize is placeable, a retained emblem has no statue and is discarded
// (explicit candidate interpretation until confirmed directly).
export function prepareJoustPrize(s,id,canPlace){
 if(typeof canPlace!=='function'||!playerExists(s,id))fail();const next=structuredClone(s),j=next.joust,idx=j.awarded.findIndex(a=>a.playerId===id);if(idx<0)return {state:next,prize:null};
 const a=j.awarded[idx],fallbackCount=j.finalPrizes.length;let attempt=0;
 while(!canPlace(a.tileId)){
  j.finalPrizes.push(a.tileId);if(attempt>=fallbackCount){j.awarded.splice(idx,1);discard(j,id,a.emblem);next.lastEvents.push({type:'joust_prize_unplaceable',playerId:id});return {state:next,prize:null};}
  a.tileId=j.finalPrizes.shift();attempt++;
 }
 return {state:next,prize:{...a}};
}
export function recordJoustPrize(s,id,where,defs=tileDefinitions(s)){
 const next=structuredClone(s),j=next.joust,idx=j.awarded.findIndex(a=>a.playerId===id),cell=next.board[coordKey(where.x,where.y)],tile=defs.get(cell?.tileId);
 if(idx<0||!tile?.statueSegmentId||tile.id!==j.awarded[idx].tileId||j.placedPrizes.some(p=>p.x===where.x&&p.y===where.y))fail();
 const [a]=j.awarded.splice(idx,1);j.placedPrizes.push({playerId:id,tileId:a.tileId,x:where.x,y:where.y});
 if(a.emblem!==undefined)j.statues.push({playerId:id,x:where.x,y:where.y,segmentId:tile.statueSegmentId,emblem:a.emblem});
 return next;
}
export function finishJoustNominations(s){const next=structuredClone(s);for(const n of next.joust.nominations)returnEmblem(next.joust,n.playerId,n.emblem);next.joust.nominations=[];return next;}
export function publicJoustObservation(s,viewerId=null){
 const j=s.joust;if(!j)return null;
 const nominations=j.nominations.map(({emblem,...n})=>viewerId===n.playerId?{...n,emblem}:n);
 return {observationOnly:true,stackIndex:j.stackIndex,crownRole:j.crownRole,stacks:j.stacks.map(st=>({landRemaining:st.landRemaining,prizeCount:st.prizes.length})),finalPrizeCount:j.finalPrizes.length,nominations,
  emblemsByPlayer:Object.fromEntries(Object.entries(j.emblemsByPlayer).map(([id,a])=>[id,viewerId===id?[...a]:{count:a.length}])),
  awarded:j.awarded.map(a=>({playerId:a.playerId,hasEmblem:a.emblem!==undefined})),
  statues:j.statues.map(({emblem,...a})=>viewerId===a.playerId?{...a,emblem}:a),placedPrizes:structuredClone(j.placedPrizes),discardedEmblems:structuredClone(j.discardedEmblems),lastTournament:structuredClone(j.lastTournament),finalResolved:j.finalResolved,finishedTournaments:j.finishedTournaments,returnBuilderTo:j.returnBuilderTo??null,decision:joustRevealOptions(s,viewerId)};
}

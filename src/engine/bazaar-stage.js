import {personalTileOptions} from "./civic-rules.js";
import {tileDefinition} from "./tile-registry.js";
import {classicFairyStartBonus} from "./dragon-rules.js";
// Classic #8 authoritative auction and awarded-card round. German 2017
// rulebook p5: auction choices clockwise from previous auctioneer, placement
// begins after host, no new auction until the entire awarded round completes.
// The host's pre-existing builder continuation is deferred until that point.
import {beginClassicBazaar,selectBazaarCard,submitBazaarBid,settleBazaarChoice} from './bazaar-rules.js';
import {getValidPlacements} from './placements.js';
import {drawOfficialPlayableTile} from './deck.js';
const fail=()=>{throw new RangeError('INVALID_BAZAAR_DECISION');};
const idAt=(s,i)=>s.players[i].id;
const indexOf=(s,id)=>s.players.findIndex(p=>p.id===id);
const eligible=(s,id)=>!s.fantasy||!!s.fantasy.dragon||tileDefinition(s,id)?.symbol!=="dragon";
export function shouldStartBazaar(s,def){
 if(!s.buildings?.experimentalBuildings||s.ruleset.edition!=='classic-2.1'||s.bazaar||!def?.bazaar)return false;
 const count=Array.isArray(s.deck)?s.deck.filter(id=>eligible(s,id)).length:Object.entries(s.publicUnseenLand??{}).reduce((n,[id,c])=>n+(eligible(s,id)?c:0),0);
 return count>=s.players.length;
}
export function startBazaar(s){
 let prepared=structuredClone(s);
 // Before first volcano, apply the same face-up deferral to the public
 // auction reveal. Exact historical auction interaction is provisional.
 if(prepared.fantasy&&!prepared.fantasy.dragon){
  const reveal=[];
  while(reveal.length<prepared.players.length&&prepared.deck.length){
   const id=prepared.deck.pop();if(eligible(prepared,id))reveal.push(id);
   else{prepared.deferredDragonTiles.push(id);prepared.lastEvents.push({type:"dragon_tile_deferred",tileId:id,bazaar:true});}
  }
  if(reveal.length!==prepared.players.length)fail();prepared.deck.push(...reveal.reverse());
 }
 const next=beginClassicBazaar(prepared);if(!next.bazaar)fail();next.bazaar.hostBonus=next.pendingBonus===true;
 if(next.messages){next.bazaar.hostMessageExtras=next.messages.queuedExtra??0;next.messages.queuedExtra=0;next.messages.turnExtra=false;}
 if(next.fantasy)next.bazaar.hostFairyPaid=!!next.fantasy.fairyStartPaid;
 if(next.tower)next.bazaar.hostRansomPaid=next.tower.lastRansomTurn===next.turnNumber-(next.bonusTurn?1:0);
 next.pendingBonus=false;next.bonusTurn=false;
 if(next.ruleset.classicBazaarMode==="draft"){
  const b=next.bazaar,host=indexOf(next,b.host);b.variant="draft";b.ready=true;b.order=Array.from({length:next.players.length},(_,i)=>idAt(next,(host+i+1)%next.players.length));b.cursor=0;
  b.pending={kind:"draft",actorId:b.order[0],options:structuredClone(b.cards)};next.turnNumber++;
  next.lastEvents.push({type:"bazaar_draft_started",host:b.host});
 }
 return next;
}
export function chooseBazaar(s,id,action){
 const pending=s.bazaar?.pending;if(!pending||!action||typeof action!=='object'||Array.isArray(action)||pending.actorId!==id)fail();
 const keys=Object.keys(action);
 if(pending.kind==="draft"&&s.bazaar.variant==="draft"&&keys.length===1&&Object.hasOwn(action,'cardId')){
  const next=structuredClone(s),b=next.bazaar,idx=b.cards.findIndex(c=>c.cardId===action.cardId);if(idx<0)fail();
  const [card]=b.cards.splice(idx,1);b.awards.push({playerId:id,...card,bid:0,status:"reserved"});b.pending=null;
  next.lastEvents.push({type:"bazaar_card_selected",playerId:id,...card});return next;
 }
 if(pending.kind==='choose'&&keys.length===2&&Object.hasOwn(action,'cardId')&&Object.hasOwn(action,'bid'))return selectBazaarCard(s,id,action.cardId,action.bid);
 if(pending.kind==='bid'&&keys.length===1&&Object.hasOwn(action,'bid'))return submitBazaarBid(s,id,action.bid);
 if(pending.kind==='settle'&&keys.length===1&&Object.hasOwn(action,'buy'))return settleBazaarChoice(s,id,action.buy);
 fail();
}
// Returns a state and whether main deck draw must resume. Never consumes an
// unknown replacement as a substitute for an unplaceable awarded tile;
// this rare case is marked provisional pending publisher clarification.
function advanceAward(s){
 const b=s.bazaar;
 while(b.cursor<b.order.length){
  const id=b.order[b.cursor],award=b.awards.find(a=>a.playerId===id);
  if(!award&&b.variant==="draft"){b.active=null;b.pending={kind:"draft",actorId:id,options:structuredClone(b.cards)};s.currentTileId=null;return {state:s,resumeDraw:false};}
  if(!award||award.status!=='reserved')fail();
  s.currentPlayerIndex=indexOf(s,id);s.bonusTurn=false;s.pendingBonus=false;s.currentTileId=award.tileId;award.status='active';b.active={playerId:id,cardId:award.cardId,mode:'award'};
  if(getValidPlacements(s).length){if(s.fantasy)Object.assign(s,classicFairyStartBonus(s));s.lastEvents.push({type:'bazaar_placement_turn',playerId:id,tileId:award.tileId,cardId:award.cardId});return {state:s,resumeDraw:false};}
  s.discardedTiles.push(award.tileId);award.status='discarded';s.lastEvents.push({type:'bazaar_card_discarded',playerId:id,tileId:award.tileId,provisional:true});s.currentTileId=null;b.cursor++;s.turnNumber++;
 }
 const host=indexOf(s,b.host),hostBonus=b.hostBonus,hostMessageExtras=b.hostMessageExtras??0,hostFairyPaid=b.hostFairyPaid,hostRansomPaid=b.hostRansomPaid;s.lastEvents.push({type:'bazaar_finished',host:b.host,awards:structuredClone(b.awards)});
 delete s.bazaar;if(hostBonus&&s.fantasy)s.fantasy.fairyStartPaid=hostFairyPaid;if(hostBonus&&s.tower)s.tower.lastRansomTurn=hostRansomPaid?s.turnNumber-1:null;s.currentPlayerIndex=(hostBonus||hostMessageExtras>0)?host:(host+1)%s.players.length;if(s.messages){s.messages.queuedExtra=Math.max(0,hostMessageExtras-(hostBonus?0:1));s.messages.turnExtra=s.messages.queuedExtra>0;}s.pendingBonus=false;s.bonusTurn=hostBonus;s.currentTileId=null;
 return {state:s,resumeDraw:true};
}
export function beginBazaarPlacements(s){
 if(!s.bazaar?.ready||s.bazaar.order||s.bazaar.pending)fail();
 const next=structuredClone(s),b=next.bazaar,host=indexOf(next,b.host);
 if(b.awards.length!==next.players.length||host<0)fail();
 b.order=Array.from({length:next.players.length},(_,i)=>idAt(next,(host+i+1)%next.players.length));b.cursor=0;
 for(const a of b.awards)a.status='reserved';next.turnNumber++;return advanceAward(next);
}
export function completeBazaarPlacement(s,{discarded=false,drawBonus=drawOfficialPlayableTile}={}){
 const b=s.bazaar;if(!b?.active||b.pending)fail();
 const id=b.active.playerId,award=b.awards.find(a=>a.playerId===id);if(id!==idAt(s,s.currentPlayerIndex)||!award)fail();
 if(b.active.mode==='award'){
  if(award.status!=='active')fail();award.status=discarded?'discarded':'placed';
 }
 // Builder and message continuations belong to the current award owner,
 // never the next award. Ordinary extra draws remain inside the awarded
 // round; nested bazaars remain disabled. Host extras are stored separately.
 const builder=!discarded&&s.pendingBonus===true;
 const message=!discarded&&!builder&&(s.messages?.queuedExtra??0)>0;
 if(builder||message){
   s.pendingBonus=false;s.bonusTurn=builder;
   if(message){s.messages.queuedExtra--;s.messages.turnExtra=s.messages.queuedExtra>0;}
   const abbey=s.civic?personalTileOptions(s):[];
   if(abbey.length){
    s.turnNumber++;b.active.mode='bonus';s.currentTileId=null;if(s.fantasy)Object.assign(s,classicFairyStartBonus(s));
    s.civic.pending={kind:"personal",actorId:id,options:abbey,mustPlace:false};
    s.lastEvents.push({type:builder?'bazaar_builder_turn':'bazaar_message_turn',playerId:id,personalChoice:true});return {state:s,resumeDraw:false};
   }
   const draw=drawBonus(s);s.deck=draw.deck;s.discardedTiles.push(...draw.events.filter(e=>e.type==="tile_discarded").map(e=>e.tileId));s.lastEvents.push(...draw.events);
   if(draw.currentTileId){s.turnNumber++;s.currentTileId=draw.currentTileId;b.active.mode='bonus';if(s.fantasy)Object.assign(s,classicFairyStartBonus(s));s.lastEvents.push({type:builder?'bazaar_builder_turn':'bazaar_message_turn',playerId:id});return {state:s,resumeDraw:false};}
 }
 if(s.messages){s.messages.queuedExtra=0;s.messages.turnExtra=false;}
 s.currentTileId=null;s.pendingBonus=false;s.bonusTurn=false;s.turnNumber++;b.cursor++;return advanceAward(s);
}

// The bought tile cannot be replaced by an Abbey, but its own builder
// continuation can choose one. Declining that option draws normally without
// ending the whole game while reserved auction tiles still exist.
export function resumeBazaarBonus(s,drawBonus=drawOfficialPlayableTile){
 if(s.bazaar?.active?.mode!=="bonus"||s.currentTileId!==null)fail();
 const draw=drawBonus(s);s.deck=draw.deck;s.discardedTiles.push(...draw.events.filter(e=>e.type==="tile_discarded").map(e=>e.tileId));s.lastEvents.push(...draw.events);s.currentTileId=draw.currentTileId;
 if(s.currentTileId)return {state:s,resumeDraw:false};
 return completeBazaarPlacement(s,{discarded:true,drawBonus});
}

export function beginDraftAward(s){
 if(s.bazaar?.variant!=="draft"||s.bazaar.pending||!s.bazaar.order)fail();
 return advanceAward(s);
}

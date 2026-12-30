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
export function shouldStartBazaar(s,def){return !!s.buildings?.experimentalBuildings&&s.ruleset.edition==='classic-2.1'&&!s.bazaar&&def?.bazaar&&s.deck.length>=s.players.length;}
export function startBazaar(s){
 const next=beginClassicBazaar(s);if(!next.bazaar)fail();next.bazaar.hostBonus=next.pendingBonus===true;
 next.pendingBonus=false;next.bonusTurn=false;return next;
}
export function chooseBazaar(s,id,action){
 const pending=s.bazaar?.pending;if(!pending||!action||typeof action!=='object'||Array.isArray(action)||pending.actorId!==id)fail();
 const keys=Object.keys(action);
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
  const id=b.order[b.cursor],award=b.awards.find(a=>a.playerId===id);if(!award||award.status!=='reserved')fail();
  s.currentPlayerIndex=indexOf(s,id);s.bonusTurn=false;s.pendingBonus=false;s.currentTileId=award.tileId;award.status='active';b.active={playerId:id,cardId:award.cardId,mode:'award'};
  if(getValidPlacements(s).length){s.lastEvents.push({type:'bazaar_placement_turn',playerId:id,tileId:award.tileId,cardId:award.cardId});return {state:s,resumeDraw:false};}
  s.discardedTiles.push(award.tileId);award.status='discarded';s.lastEvents.push({type:'bazaar_card_discarded',playerId:id,tileId:award.tileId,provisional:true});s.currentTileId=null;b.cursor++;s.turnNumber++;
 }
 const host=indexOf(s,b.host),hostBonus=b.hostBonus;s.lastEvents.push({type:'bazaar_finished',host:b.host,awards:structuredClone(b.awards)});
 delete s.bazaar;s.currentPlayerIndex=hostBonus?host:(host+1)%s.players.length;s.pendingBonus=false;s.bonusTurn=hostBonus;s.currentTileId=null;
 return {state:s,resumeDraw:true};
}
export function beginBazaarPlacements(s){
 if(!s.bazaar?.ready||s.bazaar.order||s.bazaar.pending)fail();
 const next=structuredClone(s),b=next.bazaar,host=indexOf(next,b.host);
 if(b.awards.length!==next.players.length||host<0)fail();
 b.order=Array.from({length:next.players.length},(_,i)=>idAt(next,(host+i+1)%next.players.length));b.cursor=0;
 for(const a of b.awards)a.status='reserved';next.turnNumber++;return advanceAward(next);
}
export function completeBazaarPlacement(s,{discarded=false}={}){
 const b=s.bazaar;if(!b?.active||b.pending)fail();
 const id=b.active.playerId,award=b.awards.find(a=>a.playerId===id);if(id!==idAt(s,s.currentPlayerIndex)||!award)fail();
 if(b.active.mode==='award'){
  if(award.status!=='active')fail();award.status=discarded?'discarded':'placed';
  if(!discarded&&s.pendingBonus===true){
   // Any builder continuation is an ordinary draw but cannot trigger a
   // nested auction while the awarded round is active.
   s.pendingBonus=false;s.bonusTurn=true;
   const draw=drawOfficialPlayableTile(s);s.deck=draw.deck;s.discardedTiles.push(...draw.events.map(e=>e.tileId));s.lastEvents.push(...draw.events);
   if(draw.currentTileId){s.turnNumber++;s.currentTileId=draw.currentTileId;b.active.mode='bonus';s.lastEvents.push({type:'bazaar_builder_turn',playerId:id});return {state:s,resumeDraw:false};}
  }
 }
 s.currentTileId=null;s.pendingBonus=false;s.bonusTurn=false;s.turnNumber++;b.cursor++;return advanceAward(s);
}

// Classic #8 auction economics and public-card custody. Placement sequence,
// recursion guard and builder/dragon phases will be attached separately.
const fail=()=>{throw new RangeError('INVALID_BAZAAR_DECISION');};
const idAt=(s,i)=>s.players[i].id,player=(s,id)=>s.players.find(p=>p.id===id);
const clockwise=(s,id)=>{const i=s.players.findIndex(p=>p.id===id);if(i<0)fail();return Array.from({length:s.players.length-1},(_,n)=>idAt(s,(i+n+1)%s.players.length));};
function available(s,id){return !s.bazaar.awards.some(a=>a.playerId===id);}
function nextAuction(s,previousChooser){
 const b=s.bazaar,remaining=s.players.map(p=>p.id).filter(id=>available(s,id));
 if(remaining.length!==b.cards.length)fail();
 if(!remaining.length){b.pending=null;b.ready=true;return s;}
 if(remaining.length===1){const card=b.cards.pop();b.awards.push({playerId:remaining[0],...card,bid:0});b.pending=null;b.ready=true;return s;}
 const chooser=clockwise(s,previousChooser).find(id=>remaining.includes(id));if(!chooser)fail();
 b.pending={kind:'choose',actorId:chooser,options:structuredClone(b.cards)};return s;
}
export function beginClassicBazaar(s){
 if(s.ruleset?.edition!=='classic-2.1'||s.bazaar||s.currentTileId!==null)fail();
 if(s.deck.length<s.players.length)return structuredClone(s);
 const next=structuredClone(s),host=idAt(next,next.currentPlayerIndex);
 next.bazaar={host,awards:[],cards:Array.from({length:next.players.length},(_,i)=>({cardId:i,tileId:next.deck.pop()})),pending:null,ready:false};
 next.lastEvents.push({type:'bazaar_started',host,cards:structuredClone(next.bazaar.cards)});return nextAuction(next,host);
}
const validBid=(s,n)=>Number.isSafeInteger(n)&&n>=0&&s.players.every(p=>Number.isSafeInteger(p.score+n)&&Number.isSafeInteger(p.score-n));
export function selectBazaarCard(s,id,cardId,bid){
 const b=s.bazaar,d=b?.pending;if(d?.kind!=='choose'||d.actorId!==id||!validBid(s,bid)||!b.cards.some(c=>c.cardId===cardId))fail();
 const next=structuredClone(s),order=clockwise(next,id).filter(p=>available(next,p));
 next.bazaar.pending={kind:'bid',actorId:order[0],chooser:id,cardId,bid,highBidder:id,order,cursor:0};return next;
}
export function submitBazaarBid(s,id,bid){
 const d=s.bazaar?.pending;if(d?.kind!=='bid'||d.actorId!==id||(bid!==null&&(!validBid(s,bid)||bid<=d.bid)))fail();
 let next=structuredClone(s),p=next.bazaar.pending;
 if(bid!==null){p.bid=bid;p.highBidder=id;}
 p.cursor++;
 if(p.cursor<p.order.length){p.actorId=p.order[p.cursor];return next;}
 if(p.highBidder===p.chooser)return settleBazaar(next,p.chooser,null);
 p.kind='settle';p.actorId=p.chooser;delete p.order;delete p.cursor;return next;
}
function settleBazaar(next,buyer,seller){
 const b=next.bazaar,d=b.pending,c=b.cards.find(c=>c.cardId===d.cardId);if(!c||!available(next,buyer))fail();
 player(next,buyer).score-=d.bid;if(seller!==null)player(next,seller).score+=d.bid;
 b.cards=b.cards.filter(a=>a.cardId!==c.cardId);b.awards.push({playerId:buyer,...c,bid:d.bid,seller});
 next.lastEvents.push({type:'bazaar_awarded',buyer,seller,bid:d.bid,cardId:c.cardId,tileId:c.tileId});return nextAuction(next,d.chooser);
}
export function settleBazaarChoice(s,id,buy){
 const d=s.bazaar?.pending;if(d?.kind!=='settle'||d.actorId!==id||typeof buy!=='boolean')fail();
 const next=structuredClone(s);return buy?settleBazaar(next,id,d.highBidder):settleBazaar(next,d.highBidder,id);
}

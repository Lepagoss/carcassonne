// Rebuild historical views from the server's *public, accepted* move journal.
// No draw order, commands, requests or authoritative state are changed.
import { BASE_TILES } from '../../data/tiles-base.js';
import { mountReplayReview } from './replay-review.js';

const tileIds = new Set(BASE_TILES.map(t=>t.id));
const key = (x,y)=>x+','+y;
const check = value => { if(!value) throw new Error('REPLAY_HISTORY_INCOMPLETE'); };
const sameMeeple = (a,b) => !a&&!b || !!a&&!!b&&a.playerId===b.playerId&&a.type===b.type&&a.segmentId===b.segmentId;
function sameBoard(a,b){
  return Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,t])=>{
    const v=b[k];return !!v&&t.tileId===v.tileId&&t.x===v.x&&t.y===v.y&&t.rotation===v.rotation&&sameMeeple(t.meeple,v.meeple);
  });
}

export function buildReplayFrames(final, history) {
  check(final?.phase==='finished'&&Number.isInteger(final.revision)&&final.revision>=0&&final.revision<=71&&Array.isArray(history)&&history.length===final.revision);
  const players=final.players.map(({id,name,color})=>({id,name,color,score:0,meeplesLeft:7}));
  const start=BASE_TILES.find(t=>t.isStart);
  let frame={phase:'playing',revision:0,turnNumber:1,currentPlayerIndex:0,players,board:{'0,0':{tileId:start.id,x:0,y:0,rotation:0,meeple:null}},winnerIds:[],lastMove:null,lastEvents:[],timePenalties:Object.fromEntries(players.map(p=>[p.id,0]))};
  const frames=[frame];
  for(let i=0;i<history.length;i++){
    const row=history[i],move=row?.move;
    check(row?.revision===i&&row.playerId===players[i%players.length].id&&Array.isArray(row.events));
    const placed=row.events.find(e=>e.type==='tile_placed');
    check(move&&placed&&placed.playerId===row.playerId&&tileIds.has(placed.tileId)&&Number.isInteger(move.x)&&Number.isInteger(move.y)&&[0,1,2,3].includes(move.rotation)&&placed.x===move.x&&placed.y===move.y&&placed.rotation===move.rotation&&!frame.board[key(move.x,move.y)]);
    const board={...frame.board},nextPlayers=frame.players.map(p=>({...p})),byId=new Map(nextPlayers.map(p=>[p.id,p])),penalties={...frame.timePenalties};
    const meeple=move.meeple?{type:move.meeple.type,segmentId:move.meeple.segmentId,playerId:row.playerId}:null;
    const placement={tileId:placed.tileId,x:move.x,y:move.y,rotation:move.rotation};
    board[key(move.x,move.y)]={...placement,meeple};
    if(meeple){const p=byId.get(row.playerId);check(p.meeplesLeft>0);p.meeplesLeft--;}
    for(const ev of row.events){
      if(ev.type==='feature_scored'){
        check(Number.isInteger(ev.points)&&ev.points>=0&&Array.isArray(ev.playerIds)&&Array.isArray(ev.returnedMeeples));
        for(const id of ev.playerIds){check(byId.has(id));byId.get(id).score+=ev.points;}
        for(const m of ev.returnedMeeples){
          const k=key(m.x,m.y),t=board[k];check(t?.meeple&&t.meeple.playerId===m.playerId&&byId.has(m.playerId));
          board[k]={...t,meeple:null};byId.get(m.playerId).meeplesLeft++;
        }
      } else if(ev.type==='time_penalty'){
        check(byId.has(ev.playerId)&&Number.isInteger(ev.points)&&ev.points>0&&ev.points<=5);
        penalties[ev.playerId]+=ev.points;
      }
    }
    frame={...frame,revision:i+1,turnNumber:i+2,currentPlayerIndex:(i+1)%players.length,players:nextPlayers,board,lastMove:{...placement,playerId:row.playerId,meeple:move.meeple||null},lastEvents:row.events,timePenalties:penalties};
    frames.push(frame);
  }
  // Old/incomplete journals must fail rather than manufacture a plausible replay.
  check(sameBoard(frame.board,final.board)&&frame.players.every(p=>{
    const f=final.players.find(q=>q.id===p.id);
    return f&&p.meeplesLeft===f.meeplesLeft&&p.score===final.finalBreakdown?.[p.id]?.completed&&frame.timePenalties[p.id]===(final.timePenalties?.[p.id]||0);
  }));
  const terminal={...frame,phase:'finished',players:final.players.map(p=>({...p})),winnerIds:[...final.winnerIds],
    finalBreakdown:final.finalBreakdown,technicalResult:final.technicalResult||null,lastEvents:final.lastEvents||[],timePenalties:{...frame.timePenalties}};
  // A forfeit ends the match without consuming a move or placing a tile.
  if(final.technicalResult)frames.push(terminal);
  else frames[frames.length-1]=terminal;
  mountReplayReview(players, history, frames);
  return frames;
}

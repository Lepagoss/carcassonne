import {recordMessageAward} from "./message-ledger.js";
import {finalizeMessageMini} from "./message-mini.js";
import {ringmasterBonus,finishCircus} from "./circus-rules.js";
import {hillTieWinners,vineyardBonus} from "./sheep-rules.js";
import {classicCastleFarmBonus,finalizeClassicCastles} from "./buildings-rules.js";
import {bridgeRoadPoints} from "./bridge-overlay.js";
import {statueBonus} from "./joust-rules.js";
// @ts-check
import { tileDefinitions } from "./tile-registry.js";
import { buildFeatures } from "./dsu.js";
import { hasTraders,classicPigBonus,goodsBonus } from "./traders.js";
import { followersAt,removeFollower,identityFields,matchesFollowerReference,returnFollowerToSupply } from "./pieces.js";
import {watchmenFinalBonus} from "./tower-rules.js";
import { fairyScoreBonus,fairyFinalBonus } from "./dragon-rules.js";
import {civicMajority,barnFinalBonus} from "./civic-rules.js";
import {kingRobberBonus,resolveCompletedShrineChallenges} from "./count-rules.js";
import { coordKey } from "./geometry.js";

/** @typedef {import("./types.js").GameState} State */

const categories = /** @type {const} */ ({
  city: "cities", field: "fields", road: "roads", monastery: "monasteries", garden: "gardens",
});

/** @param {State["board"]} board */
function* objects(board, { features }, tiles, abbot, classic) {
  for (const { type, segments, openEdges, cities } of features.values()) {
    const complete = type !== "field" && openEdges === 0;
    let points = 0;
    let shields = 0;
    let hasInn=false,hasCathedral=false,hasBridge=false;
    if (type === "field") {
      for (const city of cities) if (features.get(city)?.openEdges === 0) points += 3;
    } else {
      const cells = new Set();
      for (const { x, y, segmentId } of segments) {
        const key = coordKey(x, y);
        cells.add(key);
        const tile=tiles.get(board[key].tileId);
        if(type==="city"){
          const city=tile?.cities.find(c=>c.id===segmentId);
          shields+=city?.shieldCount??(city?.shield?1:0);
          if(city?.cathedral)hasCathedral=true;
        }
        if(type==="road"){const road=tile?.roads.find(r=>r.id===segmentId);if(road?.inn)hasInn=true;if(road?.bridge)hasBridge=true;}
      }
      points += (type==="road"&&!classic&&hasBridge?bridgeRoadPoints({segments},board,tiles,complete,true,hasInn):cells.size) + shields;
      if(complete && type==="city")points*=hasCathedral?3:2;
      if(complete && type==="road" && hasInn && (classic||!hasBridge))points*=2;
      if(!complete && classic && (hasInn||hasCathedral))points=0;
    }
    yield { type, segments, complete, points, shields, openEdges, cities };
  }
  for (const { x, y, tileId } of Object.values(board)) {
    const tile=tiles.get(tileId);
    const types=[...((tile?.monastery||tile?.shrine)?["monastery"]:[]),...(abbot&&tile?.garden?["garden"]:[])];
    if(!types.length)continue;
    const missing = [];
    let points = 0;
    for (let i = x - 1; i <= x + 1; i++) {
      for (let j = y - 1; j <= y + 1; j++) {
        const neighbor=board[coordKey(i,j)];
        if(neighbor){if(!tiles.get(neighbor.tileId)?.townHall)points++;}
        else missing.push({ x: i, y: j });
      }
    }
    for(const type of types)yield { type, missing, segments: [{ x, y, segmentId:type }],complete: missing.length === 0, points };
  }
}

/** @param {State} state @param {boolean} [completed] */
export function* inspectFeatures(state, completed, index = buildFeatures(state.board,tileDefinitions(state))) {
  for (const object of objects(state.board, index,tileDefinitions(state),state.ruleset?.expansions.includes("abbot"),state.ruleset?.edition==="classic-2.1")) {
    if (completed !== undefined && object.complete !== completed) continue;
    if(object.type==="field"&&state.buildings&&state.ruleset.edition==="classic-2.1")object.points+=classicCastleFarmBonus(state,index,object);
    const counts = new Map();
    const followers = [], civicFollowers=[];
    for (const segment of object.segments) {
      const { x, y, segmentId } = segment;
      for(const m of followersAt(state.board[coordKey(x,y)])){
        if(m.segmentId!==segmentId||m.type!==object.type)continue;
        counts.set(m.playerId,(counts.get(m.playerId)??0)+(m.piece==="big"?2:1));
        civicFollowers.push(m);
        followers.push({...segment,playerId:m.playerId,featureType:m.type,...(m.piece?{piece:m.piece}:{}),...identityFields(m),...(m.lying!==undefined?{lying:m.lying}:{})});
      }
    }
    if (completed !== undefined && !followers.length) continue;
    const max = Math.max(...counts.values());
    const leaders = state.civic?civicMajority(state,object,civicFollowers):state.players.map(p => p.id).filter(id => counts.get(id) === max);
    const playerIds=state.sheep?hillTieWinners(state,object,leaders):leaders;
    if(state.sheep&&["monastery","garden"].includes(object.type))object.points+=vineyardBonus(state,object.segments[0],object.type,{complete:object.complete,final:state.phase==="finished"});
    yield { ...object, followers, playerIds };
  }
}

/** Only modifies the private copy prepared by applyMove.
 * @param {State} draft */
export function scoreCompleted(draft) {
  if(["cultists","king-robber-cultists"].includes(draft.ruleset?.classicSixMode))resolveCompletedShrineChallenges(draft);
  for (const { type, segments, points, followers, playerIds } of inspectFeatures(draft, true)) {
    for (const p of draft.players) {
      if (playerIds.includes(p.id)){p.score += points;recordMessageAward(draft,p.id,points);}
      for(const follower of followers)if(follower.playerId===p.id&&!(draft.civic&&(follower.piece==="wagon"||(follower.piece==="messenger"&&type==="road"))))returnFollowerToSupply(p,follower.piece);
    }
    for(const f of followers){
      const cell=draft.board[coordKey(f.x,f.y)],m=followersAt(cell).find(x=>matchesFollowerReference(x,f));
      if(draft.fantasy)fairyScoreBonus(draft,cell,m);
      if(draft.circus&&m.piece==="ringmaster"){const n=ringmasterBonus(draft,cell);draft.players.find(p=>p.id===m.playerId).score+=n;recordMessageAward(draft,m.playerId,n);draft.lastEvents.push({type:"ringmaster_scored",playerId:m.playerId,x:cell.x,y:cell.y,points:n});}
      if(draft.civic&&(m.piece==="wagon"||(m.piece==="messenger"&&type==="road")))draft.civic.transfers.push({piece:{...m},origin:{x:f.x,y:f.y},segments:structuredClone(segments)});
      removeFollower(cell,m);
    }
    draft.lastEvents.push({ type: "feature_scored", featureType: type, points,
      segments, playerIds, returnedMeeples: followers });
  }
}

/** @param {State} state */
export function getScores(state) {
  const isFinal = state.phase === "finished";
  const byPlayer = Object.fromEntries(state.players.map(({ id, score }) => [id, {
    confirmed: score, total: score, pending: { roads: 0, cities: 0, monasteries: 0, fields: 0, ...(state.ruleset?.expansions.includes("abbot")?{gardens:0}:{}),...(state.joust?{statues:0}:{}),...(state.siege?{defenders:0}:{}),...(state.circus?{circus:0}:{}), ...(hasTraders(state)?{goods:0}:{}),...(state.fantasy?{fairy:0}:{}),...(state.tower&&state.ruleset.edition==="modern-2025"?{towers:0}:{}),...(["king-robber","king-robber-cultists"].includes(state.ruleset?.classicSixMode)?{king:0,robber:0}:{}) },
  }]));
  if (!isFinal) {
    const index=buildFeatures(state.board,tileDefinitions(state));
    for (const feature of inspectFeatures(state, false,index)) {
      for (const id of feature.playerIds) {
        const points=feature.points+classicPigBonus(state,feature,id,index);
        byPlayer[id].pending[categories[feature.type]] += points;
        byPlayer[id].total += points;
      }
    }
    if(state.civic&&state.ruleset.edition==="classic-2.1")for(const player of state.players){
      const points=barnFinalBonus(state,player.id);byPlayer[player.id].pending.fields+=points;byPlayer[player.id].total+=points;
    }
    if(state.tower&&state.ruleset.edition==="modern-2025")for(const player of state.players){
      const points=watchmenFinalBonus(state,player.id);byPlayer[player.id].pending.towers=points;byPlayer[player.id].total+=points;
    }
    if(state.fantasy)for(const player of state.players){
      const points=fairyFinalBonus(state,player.id);
      byPlayer[player.id].pending.fairy=points;
      byPlayer[player.id].total+=points;
    }
    if(["king-robber","king-robber-cultists"].includes(state.ruleset?.classicSixMode))for(const player of state.players){
      const bonus=kingRobberBonus(state,player.id);Object.assign(byPlayer[player.id].pending,bonus);byPlayer[player.id].total+=bonus.king+bonus.robber;
    }
    if(state.siege&&!state.siege.finalized)for(const player of state.players){
      const points=3*Object.entries(state.siege.posts).filter(([id])=>!(state.siege.pending?.kind==="remove"&&state.siege.pending.post===id)).flatMap(([,post])=>[...post.row,...post.farmers]).filter(id=>id===player.id).length;
      byPlayer[player.id].pending.defenders=points;byPlayer[player.id].total+=points;
    }
    if(state.circus)for(const player of state.players){const n=Object.values(state.board).reduce((sum,c)=>sum+followersAt(c).filter(m=>m.playerId===player.id&&m.piece==="ringmaster"&&["road","city","field","monastery"].includes(m.type)).length*ringmasterBonus(state,c),0)+5*state.circus.acrobats.filter(a=>a.playerId===player.id).length;byPlayer[player.id].pending.circus=n;byPlayer[player.id].total+=n;}
    if(state.joust)for(const player of state.players){const points=statueBonus(state,player.id);byPlayer[player.id].pending.statues=points;byPlayer[player.id].total+=points;}
    if(hasTraders(state))for(const player of state.players){
      const points=goodsBonus(state,player);
      byPlayer[player.id].pending.goods=points;
      byPlayer[player.id].total+=points;
    }
  }
  return { isFinal, byPlayer };
}

/** @param {State} draft Private copy, still in playing phase. */
export function finishGame(draft) {
  if(draft.circus&&!draft.circus.finalized)Object.assign(draft,finishCircus(draft));
  if(draft.buildings&&draft.ruleset.edition==="classic-2.1")finalizeClassicCastles(draft);
  const { byPlayer } = getScores(draft);
  draft.finalBreakdown = Object.fromEntries(draft.players.map(p => {
    const report = byPlayer[p.id];
    p.score = report.total;
    return [p.id, { completed: report.confirmed, ...report.pending }];
  }));
  const best = Math.max(...draft.players.map(p => p.score));
  draft.winnerIds = draft.players.filter(p => p.score === best).map(p => p.id);
  if(draft.messages)finalizeMessageMini(draft);
  draft.phase = "finished";
  draft.lastEvents.push({ type: "game_finished" });
}

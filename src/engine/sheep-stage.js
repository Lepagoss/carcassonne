// #9 staging adapter for the authoritative rules pipeline. Caller supplies an
// already validated placement and applies ordinary follower action itself.
// No registry/session admission until both full physical manifests are audited.
import {sheepTurnPlan,growFlock,herdFlock,placeShepherd,farmerAllowedByShepherd,fieldEnclosed} from './sheep-rules.js';
import {buildFeatures,segmentKey} from './dsu.js';
import {tileDefinitions} from './tile-registry.js';
const classic=s=>s.ruleset.edition==='classic-2.1',fail=()=>{throw new RangeError('INVALID_SHEEP_PHASE');};
const root=(i,h)=>i.bySegment.get(segmentKey(h.x,h.y,h.segmentId));
const living=(s,id)=>s.sheep.shepherds.some(h=>h.id===id);
export function beginSheepPlacement(before,after,placed,id,defs=tileDefinitions(after)){
 if(!after.sheep||after.sheep.stage||after.sheep.completedTurn===after.turnNumber||id!==after.players[after.currentPlayerIndex].id||before.turnNumber!==after.turnNumber||!Array.isArray(after.lastEvents))fail();
 const next=structuredClone(after),plan=sheepTurnPlan(before,after,placed,id,defs);
 next.sheep.stage={actorId:id,turn:after.turnNumber,phase:!classic(after)&&plan.choice?'choice':'follower',plan,placed:structuredClone(Array.isArray(placed)?placed:[placed]),pendingHerd:null};
 return next;
}
export function sheepDecision(s){
 const p=s.sheep?.stage;if(!p||p.phase!=='choice')return null;
 return {actorId:p.actorId,kind:'flock',shepherdId:p.plan.choice.shepherdId,options:[...p.plan.choice.options]};
}
export function applySheepDecision(s,id,choice,defs=tileDefinitions(s)){
 const p=s.sheep?.stage,o=sheepDecision(s);if(!o||id!==o.actorId||!o.options.includes(choice))fail();
 let next=structuredClone(s);
 if(choice==='grow')next=growFlock(next,o.shepherdId,defs);
 else next.sheep.stage.pendingHerd=o.shepherdId;
 next.sheep.stage.phase=classic(next)?'score':'follower';return next;
}
// Validate this AFTER modern Step 1 growth: a wolf may have returned the shepherd
// to supply, allowing a different legal farmer or shepherd placement in Step 2.
export function finishSheepFollower(s,id,{shepherd=null,farmer=null,ordinaryFollower=false,portal=false}={},defs=tileDefinitions(s)){
 const p=s.sheep?.stage;if(!p||p.phase!=='follower'||id!==p.actorId||shepherd&&(farmer||ordinaryFollower))fail();
 if(shepherd&&portal&&classic(s))fail();
 if(shepherd&&!portal&&!p.placed.some(q=>q.x===shepherd.x&&q.y===shepherd.y))fail();
 if(farmer&&!farmerAllowedByShepherd(s,farmer,defs))fail();
 let next=structuredClone(s);
 if(shepherd){
  next=placeShepherd(next,id,shepherd,defs);
  if(classic(next)){
    const h=next.sheep.shepherds.find(h=>h.playerId===id&&h.createdTurn===s.turnNumber);
    if(h){const i=buildFeatures(next.board,defs);if(fieldEnclosed(next,i.features.get(root(i,h)),defs))next.sheep.stage.plan.autoHerd.push(h.id);}
  }
 }
 next.sheep.stage.phase=classic(next)&&p.plan.choice&&living(next,p.plan.choice.shepherdId)?'choice':'score';
 return next;
}
export function finishSheepScoring(s,defs=tileDefinitions(s)){
 const p=s.sheep?.stage;if(!p||p.phase!=='score')fail();
 let next=structuredClone(s);
 if(p.pendingHerd&&living(next,p.pendingHerd))next=herdFlock(next,p.pendingHerd,p.actorId,defs);
 if(classic(next))for(const id of p.plan.autoHerd)if(living(next,id))next=herdFlock(next,id,p.actorId,defs);
 next.sheep.completedTurn=p.turn;delete next.sheep.stage;return next;
}

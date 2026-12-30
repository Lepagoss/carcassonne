import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getValidPlacements,getValidMeepleSpots,getOfficialBuildingOptions,getRemainingTiles,getScores,previewMove} from '../src/engine/index.js';
import {createOfficialSession,submitOfficialMove,saveOfficialSession,replayOfficialSession,publicOfficialState} from '../src/engine/official-session.js';
import {sampleOfficialLand} from '../src/engine/official-observation.js';
import {offlineProfile} from '../src/engine/official-profile.js';
import {seededRandom} from '../src/engine/deck.js';
import {followersAt,specialsAt} from '../src/engine/pieces.js';
const p=(x,y,tileId,rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const fresh=(extra=[])=>createOfficialBaseGame({edition:'modern-2025',expansions:['castles-bridges',...extra],experimentalBuildings:true,seed:1});
let state=fresh();state.board={'0,0':p(0,0,'E')};state.currentTileId='E';state.deck=['B','B','B','B'];
let m={x:0,y:-1,rotation:2},o=getOfficialBuildingOptions(state,m);
assert.equal(o.castles.length,1);const building={kind:'castle',target:o.castles[0].cells[0]};
assert.ok(!getValidMeepleSpots(state,{...m,building}).some(s=>s.type==='city'));assert.throws(()=>applyMove(state,{...m,building,meeple:{type:'city',segmentId:'c1'}}));
let move={...m,building,maiden:'place'},preview=previewMove(state,move);
state=applyMove(state,move);assert.deepEqual(preview.buildings,state.buildings);assert.equal(state.players[0].score,0);assert.equal(state.players[0].meeplesLeft,6);assert.equal(state.buildings.castlesLeft,5);
const castleId=state.buildings.castles[0].id;
// Rival cannot redeem; after an intervening move, owner can from any tile.
m=getValidPlacements(state).find(p=>!p.bridge);assert.ok(m);assert.throws(()=>applyMove(state,{...m,maiden:{redeemCastleId:castleId}}));
state=applyMove(state,{...m,meeple:null});m=getValidPlacements(state).find(p=>!p.bridge);
assert.ok(getOfficialBuildingOptions(state,m).redeemMaidens.includes(castleId));assert.throws(()=>applyMove(state,{...m,maiden:{redeemCastleId:castleId},meeple:{type:'field',segmentId:'f1'}}));
state=applyMove(state,{...m,maiden:{redeemCastleId:castleId}});assert.equal(state.players[0].score,1);assert.equal(state.players[0].meeplesLeft,7);
// Former rival knight is converted before scoring. The player retaining its
// custody can redeem it on a later turn; the city never scores ordinary points.
state=fresh();state.board={'0,0':p(0,0,'E',0,{playerId:'p2',type:'city',segmentId:'c1'})};state.players[1].meeplesLeft--;state.currentTileId='E';state.deck=['B','B'];
m={x:0,y:-1,rotation:2};o=getOfficialBuildingOptions(state,m);const castle={kind:'castle',target:o.castles[0].cells[0]};
assert.throws(()=>applyMove(state,{...m,building:castle,maiden:'place'}));state=applyMove(state,{...m,building:castle});
assert.equal(state.players[1].score,0);assert.equal(state.buildings.castles[0].figure.playerId,'p2');assert.equal(state.board['0,0'].meeple,null);
assert.equal(state.players[1].meeplesLeft,6);
// Barn village: existing own farmer moved, pig returned; all farmers scored
// including rival. It remains a farmer occupying the same component.
state=fresh(['traders-builders']);state.board={'0,0':p(0,0,'B',0,{playerId:'p1',type:'field',segmentId:'f1'}),'1,0':p(1,0,'B'),'0,1':p(0,1,'B'),'10,10':p(10,10,'B',0,{playerId:'p2',type:'field',segmentId:'f1'})};state.players[0].meeplesLeft--;state.players[1].meeplesLeft--;state.players[0].pigLeft=0;state.board['0,0'].special={type:'pig',playerId:'p1',segmentId:'f1'};
state.currentTileId='B';state.deck=['A','A'];m={x:1,y:1,rotation:0};o=getOfficialBuildingOptions(state,m);assert.equal(o.barns.length,1);const barn={kind:'barn',vertex:{x:o.barns[0].x,y:o.barns[0].y},farmer:o.barns[0].farmers[0]};
delete barn.farmer.playerId;state=applyMove(state,{...m,building:barn});assert.equal(state.buildings.barnsLeft,5);assert.equal(state.players[0].pigLeft,1);assert.equal(state.players[0].score,2);assert.equal(state.board['0,0'].meeple.barnId,state.buildings.barns[0].id);assert.equal(state.buildings.barns[0].scored,true);
assert.throws(()=>createOfficialBaseGame({edition:'modern-2025',expansions:['castles-bridges']}));
assert.throws(()=>offlineProfile({edition:'modern-2025',expansions:['castles-bridges'],playerCount:2}));
assert.equal(offlineProfile({edition:'modern-2025',expansions:['castles-bridges'],playerCount:2,experimentalBuildings:true}).trainingEligible,false);
let games=0,bridges=0,castles=0,barns=0,maidens=0,redeemed=0;
for(const players of (process.env.BUILDINGS_INNS?[2,3,4,5,6]:[2,3,4,5]))for(const mask of [0,1,2,3]){
 if(process.env.BUILDINGS_LIMIT&&games>=Number(process.env.BUILDINGS_LIMIT))continue;
 const expansions=['castles-bridges',...['abbot','traders-builders'].filter((_,i)=>mask&(1<<i)),...(process.env.BUILDINGS_INNS?['inns-cathedrals']:[]),...(process.env.BUILDINGS_RIVER?['river']:[])],seed='MB'+players+mask,random=seededRandom(seed),names=Array.from({length:players},(_,i)=>({name:'P'+i}));
 let session=createOfficialSession({edition:'modern-2025',experimentalBuildings:true,expansions,players:names,seed});
 for(let turn=0;session.state.phase==='playing'&&turn<180;turn++){
  const s=session.state,id=s.players[s.currentPlayerIndex].id,choices=getValidPlacements(s);assert.ok(choices.length);
  const order=[...choices];for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  let pick=order[0],option=null,b=null,maiden=null;
  // Encourage all building types; select first usable candidate after a
  // seeded shuffle, without relying on hidden stack or future information.
  for(const candidate of order.slice(0,40)){
   if(candidate.bridge){if(random()<0.45){pick=candidate;break;}continue;}
   const opt=getOfficialBuildingOptions(s,candidate);
   if(opt.castles.length){pick=candidate;option=opt;const c=opt.castles[0];b={kind:'castle',target:c.cells[0]};if(!c.figure&&s.players[s.currentPlayerIndex].meeplesLeft>0){maiden='place';maidens++;}break;}
   if(opt.barns.length){pick=candidate;option=opt;const q=opt.barns[0],f=q.farmers[0];b={kind:'barn',vertex:{x:q.x,y:q.y},farmer:{x:f.x,y:f.y,segmentId:f.segmentId,...(f.uid?{uid:f.uid}:{})}};break;}
  }
  option??=getOfficialBuildingOptions(s,pick);
  if(!maiden&&option.redeemMaidens.length&&random()<0.62){maiden={redeemCastleId:option.redeemMaidens[0]};redeemed++;}
  const action={...pick,...(b?{building:b}:{}),...(maiden?{maiden}:{})};
  const spots=getValidMeepleSpots(s,action),field=spots.find(s=>s.type==='field');
  const meeple=maiden?null:field&&random()<0.4?field:spots.length&&random()<0.55?spots[Math.floor(random()*spots.length)]:null;
  session=submitOfficialMove(session,id,{...action,meeple});
  const now=session.state;
  if(pick.bridge)bridges++;if(b?.kind==='castle')castles++;if(b?.kind==='barn')barns++;
  assert.equal(now.buildings.bridgesLeft+now.buildings.bridges.length,12);assert.equal(now.buildings.castlesLeft+now.buildings.castles.length,6);assert.equal(now.buildings.barnsLeft+now.buildings.barns.length,6);
  for(const player of now.players){const pieces=Object.values(now.board).flatMap(followersAt).filter(p=>p.playerId===player.id&&!p.piece).length,castled=now.buildings.castles.filter(c=>c.figure?.playerId===player.id).length;assert.equal(player.meeplesLeft+pieces+castled,7);if(expansions.includes("inns-cathedrals"))assert.equal(player.bigLeft+Object.values(now.board).flatMap(followersAt).filter(p=>p.playerId===player.id&&p.piece==="big").length,1);}
  assert.ok(Object.values(getRemainingTiles(now)).every(n=>Number.isSafeInteger(n)&&n>=0));const view=publicOfficialState(session,id);assert.ok(view.buildings);
  if(now.phase==='playing')assert.equal(sampleOfficialLand(view,turn).deck.length,now.deck.length);
 }
 if(process.env.BUILDINGS_RIVER)assert.equal(session.state.river.tip,null);assert.equal(session.state.phase,'finished');assert.deepEqual(replayOfficialSession(saveOfficialSession(session)).state,session.state);games++;
}
if(!process.env.BUILDINGS_LIMIT)assert.ok(bridges>0&&castles>0&&barns>0&&maidens>0&&redeemed>0);
console.log(games+' modern #8 full seeded games/replays: '+bridges+' bridges, '+castles+' castles, '+barns+' barns, '+maidens+' maiden placements, '+redeemed+' redemptions; base/Abbot/Traders only; no training.');

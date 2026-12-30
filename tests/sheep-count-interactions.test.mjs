import assert from 'node:assert/strict';
import {createOfficialBaseGame,applyMove,getOfficialSheepOptions,applyOfficialSheepFollower,getValidPlacements} from '../src/engine/index.js';
// River II fork is an ordinary staged placement, but restoration must roll
// back both tips and the fork flag before revalidation. Same player continues
// after volcanic terminal without offering an ordinary meeple or shepherd.
let s=createOfficialBaseGame({edition:'classic-2.1',expansions:['hills-sheep','count-king-robber'],experimentalSheep:true,classicSixMode:'river-only',classicStart:'river-ii',experimentalClassicRiverII:true,seed:1});
assert.equal(s.currentTileId,'RIII');const p=getValidPlacements(s)[0];s=applyMove(s,p);assert.equal(s.river.forkPlaced,true);assert.equal(s.river.tips.length,2);assert.equal(getOfficialSheepOptions(s).kind,'follower');s=applyOfficialSheepFollower(s,'p1',{});assert.equal(s.river.forkPlaced,true);assert.equal(s.river.tips.length,2);
let sawLake=false;while(s.river.tip){const previous=s.players[s.currentPlayerIndex].id,id=s.currentTileId,move=getValidPlacements(s)[0];assert.ok(move);s=applyMove(s,move);const o=getOfficialSheepOptions(s);if(id==='RIIL'){assert.equal(o.meeples.length,0);assert.equal(o.shepherds.length,0);sawLake=true;}s=applyOfficialSheepFollower(s,previous,{});if(id==='RIIL')assert.equal(s.players[s.currentPlayerIndex].id,previous);}
assert.equal(sawLake,true);
console.log('Sheep stage restores River II fork and both tips; terminal volcano forbids figures and retains next ordinary turn.');

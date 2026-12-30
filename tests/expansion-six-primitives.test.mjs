import assert from "node:assert/strict";
import {createOfficialBaseGame} from "../src/engine/index.js";
import {initCountState,updateKingRobber,kingRobberBonus,countEntryAllowed,countDistrictOptions,placeCountFigure,countReleaseOptions,countReleaseOrder,releaseCountFigures,returnCountScored,validShrineAdjacency,resolveShrineChallenge} from "../src/engine/count-rules.js";
import {initJoustState,partitionTournamentStacks,advanceCrown,tournamentValue,rankTournament,nominationOptions,statueBonus} from "../src/engine/joust-rules.js";
import {tileDefinitions} from "../src/engine/tile-registry.js";
const c=(x,y,tileId="B",rotation=0,meeple=null)=>({x,y,tileId,rotation,meeple});
const game=(edition,n=2)=>createOfficialBaseGame({edition,expansions:["inns-cathedrals"],players:Array.from({length:n},(_,i)=>({name:"P"+i})),seed:1});
let before=initCountState(game("classic-2.1"),{cityEnabled:true});before.board={"0,0":c(0,0,"E")};
let after=structuredClone(before);after.board["0,-1"]=c(0,-1,"E",2);
after=updateKingRobber(before,after,"p2");assert.equal(after.count.king.playerId,"p2");assert.equal(after.count.king.size,2);
assert.deepEqual(kingRobberBonus(after,"p2"),{king:1,robber:0});
// Ties do not steal the marker. Newly closed roads need no follower.
let after2=structuredClone(after);after2.board["4,0"]=c(4,0,"E");after2.board["4,-1"]=c(4,-1,"E",2);
after2=updateKingRobber(after,after2,"p1");assert.equal(after2.count.king.playerId,"p2");assert.equal(kingRobberBonus(after2,"p2").king,2);
let road=structuredClone(after2);road.board["6,0"]=c(6,0,"A");road.board["6,1"]=c(6,1,"A",2);
road=updateKingRobber(after2,road,"p1");assert.equal(road.count.robber.playerId,"p1");assert.equal(kingRobberBonus(road,"p1").robber,1);
const ledger=[{playerId:"p2",points:4,completedFeature:true}];
assert.ok(countEntryAllowed(road,"p1",ledger));assert.equal(countEntryAllowed(road,"p1",[...ledger,{playerId:"p1",points:1,completedFeature:true}]),false);
assert.ok(countDistrictOptions(road,"p1").some(o=>o.district==="castle"&&o.piece==="big"));
road=placeCountFigure(road,"p1",{district:"castle",piece:"big"},ledger,{moveCountTo:"market"});
assert.equal(road.players[0].bigLeft,0);assert.equal(countEntryAllowed(road,"p1",ledger),false);
assert.deepEqual(countReleaseOrder(road,"p1"),["p2","p1"]);
const opts=countReleaseOptions(road,"city","p1");assert.equal(opts.length,1);
const released=releaseCountFigures(road,"p1","city",[opts[0].uid]);assert.equal(released.state.count.districts.castle.length,0);
road=returnCountScored(released.state,released.figures);assert.equal(road.players[0].bigLeft,1);
const defs=new Map(tileDefinitions(road));defs.set("SH",{id:"SH",shrine:true});
let shr={board:{"-1,0":c(-1,0),"1,0":c(1,0)}};
assert.equal(validShrineAdjacency(shr,{x:0,y:0},defs.get("SH"),defs),false);
assert.deepEqual(resolveShrineChallenge({complete:true,points:9},{complete:false,points:8}),{monasteryPoints:9,shrinePoints:0,returnBoth:true});
assert.deepEqual(resolveShrineChallenge({complete:true,points:9},{complete:true,points:9}),{monasteryPoints:9,shrinePoints:9,returnBoth:true});
assert.deepEqual(resolveShrineChallenge({complete:false,points:5},{complete:false,points:4},{final:true}),{monasteryPoints:5,shrinePoints:4,returnBoth:false});
const land=Array.from({length:73},(_,i)=>"L"+i),prizes=Array.from({length:12},(_,i)=>"P"+i);
for(const [n,stacks,prizePer] of [[2,6,2],[3,6,2],[4,5,2],[5,4,3],[6,3,3]]){
 const z=partitionTournamentStacks(land,prizes,n);assert.equal(z.stacks.length,stacks);assert.equal(z.stacks[0].land.length,Math.floor(73/stacks)+73%stacks);assert.equal(z.stacks[1].prizes.length,prizePer);assert.deepEqual(z.stacks.flatMap(s=>s.land),land);assert.deepEqual([...z.stacks.flatMap(s=>s.prizes),...z.finalPrizes],prizes);
 const j=initJoustState(game("modern-2025",n),{land,prizes});assert.equal(j.joust.crownRole,n<=4?"road":n===5?"city":"field");
}
assert.equal(advanceCrown("road"),"city");assert.equal(advanceCrown("city"),"field");assert.equal(advanceCrown("field"),"road");
const ids=["p1","p2","p3","p4"];
const entries=[{playerId:"p1",value:7},{playerId:"p2",value:5},{playerId:"p3",value:5},{playerId:"p4",value:3}];
assert.deepEqual(rankTournament(entries,ids,"p1",2).winners.map(e=>e.playerId),["p1"]);
assert.deepEqual(rankTournament(entries,ids,"p3",4).winners.map(e=>e.playerId),["p1","p3","p2"]);
const topTie=entries.map(e=>({...e,value:5}));assert.equal(rankTournament(topTie,ids,"p1",2).winners.length,0);
let t=initJoustState(game("modern-2025"),{land,prizes});t.board={"0,0":c(0,0,"E",0,{playerId:"p1",type:"city",segmentId:"c1"})};
let t2=structuredClone(t);t2.board["0,-1"]=c(0,-1,"E",2);
assert.equal(nominationOptions(t,t2,{x:0,y:-1},"p1").length,1);assert.equal(tournamentValue(t2,{type:"city",x:0,y:0,segmentId:"c1",emblem:3}),5);
t2.board={"0,0":c(0,0,"C")};t2.joust.statues=[{playerId:"p1",x:0,y:0,segmentId:"c1"},{playerId:"p1",x:0,y:0,segmentId:"c1"}];assert.equal(statueBonus(t2,"p1"),6);
console.log("Expansion #6 isolated records, Count supply/release, shrine challenges, tournament setup, ranking/ties, nomination and statue scoring passed.");
import {tournamentSetup} from "../src/engine/joust-rules.js";
assert.deepEqual(tournamentSetup(2,39),{stacks:10,prizes:1,crownRole:"city",threshold:20});
assert.deepEqual(tournamentSetup(4,119),{stacks:10,prizes:1,crownRole:"city",threshold:100});
assert.deepEqual(tournamentSetup(5,179),{stacks:9,prizes:1,crownRole:"field",threshold:140});
assert.deepEqual(tournamentSetup(6,250),{stacks:10,prizes:1,crownRole:"city",threshold:220});
assert.deepEqual(tournamentSetup(6,999),{stacks:12,prizes:1,crownRole:"field",threshold:260});
for(const n of [0,20,40,60,80,100,140,180,220,260])for(let players=2;players<=6;players++){
 const config=tournamentSetup(players,n),z=partitionTournamentStacks([...land,...Array.from({length:n},(_,i)=>"EX"+i)],prizes,players,n);
 assert.equal(z.stacks.length,config.stacks);assert.equal(z.stacks[1].prizes.length,config.prizes);
 assert.equal(z.stacks.flatMap(s=>s.prizes).length+z.finalPrizes.length,12);assert.ok(z.finalPrizes.length>0);
}
console.log("All 50 published Jousts setup chart rows preserve prize inventory; rounded thresholds checked.");

// Offline experiment only. No private histories. Fixed grouped split by game.
import { createGame, applyMove, getValidPlacements, getValidMeepleSpots, getScores } from "../src/engine/index.js";
import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
const n = Number(process.argv[2] || 600);
const dest = process.argv[3] || "/tmp/tilearena-value-pilot.json";
const rng = seed => () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const pick=(a,r)=>a[Math.floor(r()*a.length)];
const stages=new Set([6,12,18,24,30,36,42,48,54,60,66,70]);
const samples=[];let ties=0,numberMoves=0;
const start=performance.now();
for(let g=0;g<n;g++){
  let s=createGame({seed:g+17777});const r=rng(g+771345);
  const rows=[];
  // Synthetic opponents choose uniformly among placements; different meeple propensities for variety.
  const bias=[.65,.85][g%2];
  for(let turn=1;s.phase==="playing";turn++){
    if(stages.has(turn)){
      const a=s.players[0], b=s.players[1], score=getScores(s).byPlayer, pa=score[a.id], pb=score[b.id], progress=(turn-1)/71;
      const differences=[a.score-b.score,pa.pending.roads-pb.pending.roads,pa.pending.cities-pb.pending.cities,pa.pending.monasteries-pb.pending.monasteries,pa.pending.fields-pb.pending.fields,(a.meeplesLeft-b.meeplesLeft)*2,s.currentPlayerIndex===0?1:-1];
      rows.push({game:g,turn,progress,features:[...differences,...differences.map(x=>x*progress)],margin:pa.total-pb.total});
    }
    const p=pick(getValidPlacements(s),r);const spots=getValidMeepleSpots(s,p);
    const meeple=spots.length && r()<bias?pick(spots,r):null;
    s=applyMove(s,{...p,meeple});numberMoves++;
  }
  const scores=s.players.map(p=>p.score);
  const y=scores[0]>scores[1]?1:scores[0]<scores[1]?0:.5;
  ties+= y===.5;
  for(const row of rows)samples.push({...row,y});
  if((g+1)%100===0)console.log("generated",g+1,"seconds",((performance.now()-start)/1000).toFixed(1));
}
writeFileSync(dest,JSON.stringify({samples,numberMoves,ties,seconds:(performance.now()-start)/1000}));
console.log("finished",n,samples.length,numberMoves,ties,((performance.now()-start)/1000).toFixed(2));

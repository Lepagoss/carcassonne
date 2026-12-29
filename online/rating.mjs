// Pure prototype; not wired into the live game or used for actual accounts.
// The caller must supply a verified completed ranked match from the server ledger.
export const INITIAL_RATING=1000;
export const K=32;

export function ratingChanges(players) {
  if(!Array.isArray(players)||players.length<2||players.length>5||
    players.some(p=>!p||typeof p.id!=='string'||!p.id||
      !Number.isSafeInteger(p.rating)||Math.abs(p.rating)>100000||
      !Number.isSafeInteger(p.score)||p.score<0)||
    new Set(players.map(p=>p.id)).size!==players.length)throw new TypeError('Invalid players');
  const changes=players.map(p=>{
    const others=players.filter(q=>q.id!==p.id);
    let sum=0;
    for(const q of others){
      const expected=1/(1+10**((q.rating-p.rating)/400));
      const actual=p.score===q.score?0.5:p.score>q.score?1:0;
      sum+=actual-expected;
    }
    const raw=K*sum/others.length;
    return {id:p.id,raw,delta:Math.floor(raw)};
  });
  // Largest remainder: integer deltas conserve total rating, including ties.
  const remaining=-changes.reduce((n,x)=>n+x.delta,0);
  const order=[...changes].sort((a,b)=>(b.raw-b.delta)-(a.raw-a.delta)|| (a.id<b.id?-1:a.id>b.id?1:0));
  for(let i=0;i<remaining;i++)order[i].delta++;
  return Object.fromEntries(changes.map(x=>[x.id,x.delta]));
}

export function levelFromXp(xp) {
  if(!Number.isSafeInteger(xp)||xp<0)throw new TypeError('Invalid XP');
  // Level 1 starts at 0 XP; next step requires 100 × current level.
  let level=Math.floor((1+Math.sqrt(1+8*xp/100))/2);
  const floor=l=>50*l*(l-1);
  while(floor(level+1)<=xp)level++;
  while(floor(level)>xp)level--;
  return {level, xpIntoLevel:xp-floor(level), xpForNextLevel:100*level};
}

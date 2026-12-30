import assert from 'node:assert/strict';
import { ratingChanges, levelFromXp } from './rating.mjs';
const a={id:'a',rating:1000,score:50},b={id:'b',rating:1000,score:40};
assert.deepEqual(ratingChanges([a,b]),{a:16,b:-16});
assert.deepEqual(ratingChanges([a,{...b,score:50}]),{a:0,b:0});
assert.deepEqual(ratingChanges([{...a,rating:1400},b]),{a:3,b:-3});
const four=[a,b,{id:'c',rating:950,score:88},{id:'d',rating:1100,score:40}];
const result=ratingChanges(four);
assert.equal(Object.values(result).reduce((a,b)=>a+b,0),0);
assert.deepEqual(ratingChanges([...four].reverse()),result);
assert.throws(()=>ratingChanges([a,a]),TypeError);
assert.deepEqual(levelFromXp(0),{level:1,xpIntoLevel:0,xpForNextLevel:100});
assert.deepEqual(levelFromXp(100),{level:2,xpIntoLevel:0,xpForNextLevel:200});
assert.deepEqual(levelFromXp(299),{level:2,xpIntoLevel:199,xpForNextLevel:200});
assert.equal(levelFromXp(300).level,3);
console.log('Rating prototype OK: balanced points, ties, upset weighting, order independence, XP levels');

// AFK proposal: neutral comparison between non-offending players; zero-sum.
const {forfeitRatingChanges}=await import('./rating.mjs');
const balanced=forfeitRatingChanges([{id:'a',rating:1000},{id:'b',rating:1000},{id:'c',rating:1000}],'c');
assert.deepEqual(balanced,{a:8,b:8,c:-16});
const low=forfeitRatingChanges([{id:'a',rating:1000},{id:'b',rating:1000},{id:'c',rating:600}],'c');
assert.ok(low.a>=0&&low.b>=0&&low.a+low.b<=4&&low.c===-(low.a+low.b));
const different=forfeitRatingChanges([{id:'a',rating:1800},{id:'b',rating:1000},{id:'c',rating:600}],'c');
assert.ok(different.a>=0&&different.b>=0&&different.c===-(different.a+different.b));
assert.deepEqual(forfeitRatingChanges([{id:'b',rating:1000},{id:'c',rating:600},{id:'a',rating:1800}],'c'),different);
console.log('AFK ranked proposal OK: unequal survivors cannot lose points; low-ranked offender gives small gain; zero-sum');

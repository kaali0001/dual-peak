// Run from the project directory with node tests/streak.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const rules = fs.readFileSync('frontend/js/streak-rules.js','utf8');
const streak = vm.runInThisContext(rules+'\ncalculateStreak');
const today = new Date(2026,11,18,12).getTime();
const record = (...mins) => ({times: Object.fromEntries(mins.entries())});
const data = {
  '2026-12-14':record(60),
  '2026-12-15':record(20,40),
  '2026-12-16':record(59),
  '2026-12-17':record(90),
  '2026-12-18':record(10,49),
  '2026-12-19':record(100),
  sessions:[{saved:today,minutes:60,parts:[{start:today-3600000,end:today}]}],
  goal:400
};
assert.deepEqual(streak(data,today),{current:1,best:2,earned:false,freezes:0,protectedDates:[]});
data['2026-12-18']=record(10,50);
assert.deepEqual(streak(data,today),{current:2,best:2,earned:true,freezes:0,protectedDates:[]});
data['2026-12-16']=record(180);
assert.deepEqual(streak(data,today),{current:5,best:5,earned:true,freezes:0,protectedDates:[]});
data['2026-12-17']=record();
data['2026-12-18']=record(59);
assert.deepEqual(streak(data,today),{current:0,best:3,earned:false,freezes:0,protectedDates:[]});
assert.equal(streak({'2026-12-31':record(60),'2027-01-01':record(70)},new Date(2027,0,1,12)).current,2);
console.log('Daily totals, 59/60, edits, gaps, duplicate prevention and year rollover passed');

// Start in December to check the calendar-year boundary as well.
const at=i=>new Date(2026,11,1+i,12);
const key=i=>localDateKey(at(i));
const run=n=>Object.fromEntries(Array.from({length:n},(_,i)=>[key(i),record(60)]));
const twenty=run(20);
assert.equal(streak(run(19),at(18)).freezes,0);
assert.equal(streak(twenty,at(19)).freezes,1);
twenty[key(20)]=record(59);
assert.equal(streak(twenty,at(20)).freezes,1);
const protectedDay=streak(twenty,at(21));
assert.deepEqual(protectedDay,{current:20,best:20,earned:false,freezes:0,protectedDates:[key(20)]});
assert.deepEqual(streak(JSON.parse(JSON.stringify(twenty)),at(21)),protectedDay);
assert.equal(streak(twenty,at(22)).current,0);
twenty[key(20)]=record(60);
assert.equal(streak(twenty,at(21)).freezes,1);
const full=run(120);
assert.equal(streak(full,at(119)).freezes,5);
assert.equal(streak(full,at(125)).current,120);
assert.equal(streak(full,at(125)).freezes,0);
assert.equal(streak(full,at(126)).current,0);
for(let i=121;i<=140;i++)full[key(i)]=record(60);
assert.equal(streak(full,at(139)).freezes,4);
assert.equal(streak(full,at(140)).freezes,5);
assert.equal(streak(full,at(140)).current,140);
const gap=run(19);
gap[key(20)]=record(60);
assert.equal(streak(gap,at(20)).current,1);
assert.equal(streak(gap,at(20)).freezes,0);
console.log('Freeze timing, refill, cap, consecutive gaps, restoration and replay passed');

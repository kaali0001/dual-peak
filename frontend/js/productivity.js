// Recorded activity indicator, not a measure of ability or personal worth.
// Completed calendar days plus today only if it has recorded activity.
function productivityScore(store, dates, today, target) {
  const goal = Number.isFinite(Number(target)) && Number(target)>0 ? Number(target) : 120;
  const eligible = [...new Set(dates)].filter(d => d < today || (d === today && dailyMinutes(store,d)>0));
  const minutes = eligible.map(d=>dailyMinutes(store,d));
  const count = minutes.length;
  if (!count) return {score:null,progress:0,consistency:0,days:0,active:0};
  const active = minutes.filter(m=>m>0).length;
  const progress = minutes.reduce((sum,m)=>sum+Math.min(1,m/goal),0)/count;
  const consistency = active/count;
  return {score:Math.round(100*(0.7*progress+0.3*consistency)),progress:Math.round(progress*100),consistency:Math.round(consistency*100),days:count,active};
}
function productivityMonthDates(today) {
  const [y,m]=today.split('-').map(Number);
  return Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>`${today.slice(0,7)}-${String(i+1).padStart(2,'0')}`);
}
function renderProductivity(store, dates, today, goal) {
  const selected=productivityScore(store,dates,today,goal);
  const monthly=productivityScore(store,productivityMonthDates(today),today,goal);
  const el=id=>document.getElementById(id);
  const display=s=>s.score===null?'—':`${s.score}/100`;
  el('productivityScore').textContent=display(selected);
  paintBird('analyticsBird',selected.score);paintBird('timerBird',monthly.score);
  el('productivityProgress').textContent=selected.days?`${selected.progress}%`:'—';
  el('productivityConsistency').textContent=selected.days?`${selected.active} / ${selected.days} days`:'—';
  el('productivityMeter').value=selected.score??0;
  el('productivityTimerScore').textContent=display(monthly);
  el('productivityTimerMonth').textContent=new Date(today+'T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
}

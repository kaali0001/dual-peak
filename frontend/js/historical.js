// External monthly metadata is kept apart from daily activity totals.
function prepareHistoricalImport(state, data, today) {
  if(data?.format !== 'historical_daily_totals_v1' || !Array.isArray(data.months) || !data.months.length) throw Error('Choose a StudyGroup historical daily totals JSON.');
  const next=structuredClone(state), seen=new Set(), months=new Set();
  const archive=next.historicalActivity??={};
  const id='historical-study-group';
  let added=0, minutes=0, skipped=0, zero=0, metadata=0;
  const validInt=(v,max=1440)=>Number.isInteger(v)&&v>=0&&v<=max;
  for(const m of data.months){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month)||months.has(m.month)||!Array.isArray(m.daily_records))throw Error('Invalid or duplicate month.');
    months.add(m.month);
    if(!validInt(m.productivity_score,100)||m.productivity_score_max!==100||typeof m.productivity_label!=='string'||!validInt(m.reported_sessions,100000)||!validInt(m.reported_total_minutes,44640))throw Error('Invalid monthly statistics.');
    const subjects=m.subject_totals_minutes;
    if(subjects!==null && (!subjects||typeof subjects!=='object'||Array.isArray(subjects)||Object.values(subjects).some(v=>!validInt(v,44640))))throw Error('Invalid subject totals.');
    let sum=0;
    for(const r of m.daily_records){
      const d=r.date, parsed=new Date(d+'T00:00:00Z');
      if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==d||d.slice(0,7)!==m.month||d>today||seen.has(d)||!validInt(r.minutes))throw Error('Invalid, future or duplicate daily record.');
      seen.add(d);sum+=r.minutes;
      if(Object.keys(next[d]?.times||{}).length){skipped++;continue;}
      const record=next[d]??={times:{},checks:{}};
      record.times??={};record.times[id]=r.minutes;
      if(r.minutes){added++;minutes+=r.minutes;}else zero++;
    }
    if(sum!==m.extracted_total_minutes)throw Error('Daily totals do not match the declared month: '+m.month);
    if(!Object.hasOwn(archive,m.month)){archive[m.month]={source:'GroupStudyTimer',reported_total_minutes:m.reported_total_minutes,reported_sessions:m.reported_sessions,extracted_total_minutes:sum,productivity_score:m.productivity_score,productivity_label:m.productivity_label,subject_totals_minutes:structuredClone(subjects)};metadata++;}
  }
  next.activityNames??={};next.activityNames[id]='Historical Study (GroupStudyTimer)';
  return {next,added,minutes,skipped,zero,metadata};
}
function renderHistoricalActivity(store,dates){
  const host=document.getElementById('historicalStats');host.replaceChildren();
  const months=new Set(dates.map(d=>d.slice(0,7)));
  for(const [month,m] of Object.entries(store.historicalActivity||{}).sort()){
    if(!months.has(month))continue;
    const card=document.createElement('article');card.className='historicalMonth';
    const title=document.createElement('h3');title.textContent=month;card.append(title);
    const stats=document.createElement('div');stats.className='historicalTiles';
    for(const [label,value] of [['Original StudyGroup score',`${m.productivity_score}/100 · ${m.productivity_label}`],['Reported sessions',m.reported_sessions]]){const tile=document.createElement('div');const small=document.createElement('small');small.textContent=label;const strong=document.createElement('strong');strong.textContent=value;tile.append(small,strong);stats.append(tile);}card.append(stats);
    if(m.subject_totals_minutes===null){const p=document.createElement('small');p.textContent='Monthly subject totals unavailable.';card.append(p);}else{const sum=Object.values(m.subject_totals_minutes).reduce((a,b)=>a+b,0);for(const [name,v] of Object.entries(m.subject_totals_minutes)){const tile=document.createElement('div');tile.className='historicalSubject';tile.dataset.subject=['Entrance','Career','Book'].includes(name)?name:'Other';const row=document.createElement('div');row.className='row';const label=document.createElement('strong');label.textContent=name;const time=document.createElement('strong');time.textContent=`${Math.floor(v/60)}h ${v%60}m`;row.append(label,time);const bar=document.createElement('progress');bar.max=100;bar.value=sum?v/sum*100:0;bar.setAttribute('aria-label',name+' share of reported subject time');tile.append(row,bar);card.append(tile);}}host.append(card);
  }
  if(!host.childNodes.length)host.textContent='No imported monthly statistics in this period.';
}

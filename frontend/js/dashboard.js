
(async()=>{

const $=id=>document.getElementById(id), day=()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const workspace = await openWorkspace();
const store = workspace.state;
const persist = workspace.save;
mountRoadmap(store,persist);
const fmt=m=>`${Math.floor(m/60)}h ${m%60}m`; $('today').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});if(store.theme==='light')document.body.classList.add('light');
$('theme').onclick=()=>{document.body.classList.toggle('light');store.theme=document.body.classList.contains('light')?'light':'dark';persist()};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('section,[data-tab]').forEach(x=>x.classList.remove('active'));
$(b.dataset.tab).classList.add('active');try{sessionStorage.setItem('dualPeakActiveTab',b.dataset.tab)}catch{};
document.querySelectorAll('#nav [data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===b.dataset.tab))});
const defaultSlots=[["00:00–08:00", "Rest", "Adjust sleep to your needs."], ["08:00–09:00", "Morning routine", "Breakfast and planning."], ["09:00–12:00", "Work or study", "Choose priorities and take breaks."], ["12:00–13:00", "Lunch", "Take a break."], ["13:00–16:00", "Flexible commitments", "Work, study or errands."], ["16:00–18:00", "Personal time", "Relax or enjoy a hobby."], ["18:00–20:00", "Dinner and free time", "Adjust as needed."], ["20:00–00:00", "Evening routine", "Relax and prepare for tomorrow."]];
let slots=store.slots??structuredClone(defaultSlots);
function updateSummary(){
  const now = new Date();
  const {current, next} = routineSummary(slots, now.getHours()*60 + now.getMinutes());
  $('nowName').textContent = current?.name ?? 'Open time';
  $('nowTime').textContent = current?.time ?? 'No scheduled activity';
  $('nextName').textContent = next?.name ?? 'No timed blocks';
  $('nextTime').textContent = next ? (next.tomorrow ? 'Tomorrow · ' : '') + next.time : 'Use HH:MM–HH:MM in the schedule editor';
  $('dayTime').textContent = fmt(totalFor(day()));
  $('dayGoal').textContent = 'Daily target · ' + fmt(Number(store.goal)||120);
}
function renderTimeline(){
  updateSummary();
$('timeline').replaceChildren();slots.forEach(([t,n,d])=>{let row=document.createElement('div');row.className='slot';
let time=document.createElement('time');time.textContent=t;
let det=document.createElement('details'),sum=document.createElement('summary'),p=document.createElement('p');sum.textContent=n;p.textContent=d;det.append(sum,p);row.append(time,det);
$('timeline').append(row)});}renderTimeline();
const defaults=["Study", "Project work", "Reading", "Personal learning"];
let activities=store.activities??defaults.map((name,i)=>({id:"sample-"+i,name}));
// One activity editor. IDs keep records stable when a task is renamed.
let trackDate=day();
$('trackDate').value=trackDate;
const picker=$('trackActivity'), hours=$('trackHours'), minutes=$('trackMinutes');
function totalFor(d){return dailyMinutes(store,d)}
function sum(){$('total').textContent=fmt(totalFor(trackDate))}
function loadActivity(){
  const value=Number(store[trackDate]?.times?.[picker.value])||0;
  hours.value=Math.floor(value/60);
  minutes.value=value%60;
  $('timeStatus').textContent='';
  sum();
}
function renderTime(){
  const selected=picker.value;
  picker.replaceChildren();
  const empty=activities.length===0;
  for(const activity of activities)picker.append(new Option(activity.name,activity.id));
  if(empty)picker.append(new Option('No activities yet',''));
  picker.value=activities.find(a=>a.id===selected)?.id??activities[0]?.id??'';
  picker.disabled=hours.disabled=minutes.disabled=$('saveTime').disabled=empty;
  $('trackHelp').textContent=empty
    ?'Add activities in Edit routine → Activity tracker editor.'
    :'Enter the activity’s total for this date, including timer sessions. Changes save automatically.';
  loadActivity();
}
function saveActivity(){
  const task=activities.find(a=>a.id===picker.value);
  if(!task)return;
  const h=Number(hours.value),m=Number(minutes.value);
  if(hours.value===''||minutes.value===''||!Number.isInteger(h)||!Number.isInteger(m)||
      h<0||m<0||m>59||h*60+m>1440){
    $('timeStatus').textContent='Not saved. Use 0–59 minutes and a maximum of 24 hours.';
    return;
  }
  const record=store[trackDate]??={times:{},checks:{}};
  const value=h*60+m;
  if(record.times[task.id]!==value){
    if(value===0 && record.times[task.id]>0 && !confirm('Clear the recorded time for '+task.name+' on '+trackDate+'? This recalculates your streak and freezes.')){
      loadActivity();return;
    }
    record.times[task.id]=value;
    store.activityNames??={};
    store.activityNames[task.id]=task.name;
    persist();sum();refreshAnalytics();streakCity.update();notifyUser(value?'Activity time updated · '+fmt(value):'Activity time cleared',value?'success':'remove');
  }
  $('timeStatus').textContent=task.name+' · '+fmt(value)+' on '+trackDate;
}
picker.onchange=loadActivity;
hours.onchange=minutes.onchange=$('saveTime').onclick=saveActivity;
$('trackDate').onchange=()=>{
  trackDate=$('trackDate').value||day();
  $('trackDate').value=trackDate;
  loadActivity();
};
$('resetTime').onclick=()=>{
  if(totalFor(trackDate)===0&&!Object.keys(store[trackDate]?.times||{}).length)return;
  if(confirm('Clear all activity totals for '+trackDate+'? This also recalculates your streak.')){
    store[trackDate].times={};
    persist();renderTime();refreshAnalytics();streakCity.update();notifyUser('Activity totals cleared · '+trackDate,'remove');
  }
};
renderTime();
const fields=['morning','afternoon','evening','quality','bed','wake','notes'];for(let id of fields.slice(0,4))$(id).innerHTML=['Not recorded','Low','Moderate','Good','Very good'].map(x=>`<option>${x}</option>`).join('');store.journal??={};
$('date').value=day();
function load(){let e=store.journal[$('date').value]||{};fields.forEach(id=>$(id).value=e[id]??(fields.slice(0,4).includes(id)?'Not recorded':''));
$('status').textContent=''}$('date').onchange=load;
function entries(){$('entries').replaceChildren();Object.keys(store.journal).sort().reverse().forEach(d=>{let e=store.journal[d],div=document.createElement('div');div.className='slot';
let b=document.createElement('button');b.textContent=d;b.onclick=()=>{$('date').value=d;load();
$('date').scrollIntoView({behavior:'smooth'})};
let p=document.createElement('span');p.textContent=`Morning: ${e.morning} · Evening: ${e.evening} · Sleep: ${e.quality} ${e.notes?' — '+e.notes:''}`;div.append(b,p);
$('entries').append(div)});if(!$('entries').children.length)$('entries').textContent='No observations yet.'} $('save').onclick=()=>{if(!$('date').value)return;store.journal[$('date').value]=Object.fromEntries(fields.map(id=>[id,$(id).value]));
$('status').textContent='Entry saved';persist();entries();notifyUser('Journal entry updated')};
$('export').onclick=()=>{let u=URL.createObjectURL(new Blob([JSON.stringify(store.journal,null,2)],{type:'application/json'}));
let a=document.createElement('a');a.href=u;a.download='dual-peak-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};load();entries();

const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
$('exportRoutine').onclick=()=>downloadData('dual-peak-routine.json',{format:'dual_peak_routine_v1',slots,activities,goal:store.goal||120});
$('sampleRoutine').onclick=()=>downloadData('dual-peak-sample-routine.json',{format:'dual_peak_routine_v1',slots:defaultSlots,activities:defaults.map((name,i)=>({id:'sample-'+i,name})),goal:120});
let draftSlots=structuredClone(slots),draftActivities=structuredClone(activities);
function input(value,type='text'){let e=document.createElement('input');e.type=type;e.value=value;return e}function btn(label,fn){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b}function renderEditors(){ $('slotEditor').replaceChildren();draftSlots.forEach((r,i)=>{let row=document.createElement('div');row.className='editrow';['Time range','Activity','Details'].forEach((label,j)=>{let l=document.createElement('label');l.className='field';l.textContent=label;
let e=input(r[j]);e.oninput=()=>r[j]=e.value;l.append(e);row.append(l)});row.append(btn('↑',()=>{if(i){[draftSlots[i-1],draftSlots[i]]=[draftSlots[i],draftSlots[i-1]];renderEditors()}}),btn('Remove',()=>{if(!confirm('Remove '+r[1]+' from the schedule?'))return;draftSlots.splice(i,1);notifyUser('Removed from draft · Save schedule to apply','remove');renderEditors()}));
$('slotEditor').append(row)});
$('activityEditor').replaceChildren();draftActivities.forEach((a,i)=>{let row=document.createElement('div');row.className='row';
let e=input(a.name);e.oninput=()=>a.name=e.value;row.append(e,btn('Remove',()=>{if(!confirm('Remove '+a.name+' from the tracker? Past records will be kept.'))return;draftActivities.splice(i,1);notifyUser('Removed from draft · Save tracker to apply','remove');renderEditors()}));
$('activityEditor').append(row)})}renderEditors();
$('addSlot').onclick=()=>{draftSlots.push(['09:00–10:00','New activity','']);renderEditors()};
$('saveSlots').onclick=()=>{if(draftSlots.some(r=>!r[0].trim()||!r[1].trim()))return $('editStatus').textContent='Time and activity are required.';slots=structuredClone(draftSlots);store.slots=slots;persist();renderTimeline();
$('editStatus').textContent='Schedule saved.';notifyUser('Schedule updated')};
$('defaultSlots').onclick=()=>{if(confirm('Restore default schedule?')){draftSlots=structuredClone(defaultSlots);renderEditors();
$('saveSlots').click()}};
$('addActivity').onclick=()=>{draftActivities.push({id:uid(),name:'New activity'});renderEditors()};
$('saveActivities').onclick=()=>{if(draftActivities.some(a=>!a.name.trim()))return $('editStatus').textContent='Activity names are required.';store.activityNames??={};activities.forEach(a=>store.activityNames[a.id]=a.name);activities=structuredClone(draftActivities);activities.forEach(a=>store.activityNames[a.id]=a.name);store.activities=activities;persist();renderTime();refreshAnalytics();
$('editStatus').textContent='Tracker saved.';notifyUser('Activity list updated')};
store.reminders??=[];
let editing=null;
for(const [id,count] of [['remHour',24],['remMinute',60]]){
  for(let i=0;i<count;i++){
    const option=document.createElement('option');
    option.value=option.textContent=String(i).padStart(2,'0');
    $(id).append(option);
  }
}
function reminderTime(){return $('remHour').value+':'+$('remMinute').value}
function previewReminder(){
  const first=occurrence({date:$('remDate').value,time:reminderTime(),repeat:$('remRepeat').value});
  const lead=reminderLead({lead:$('remLead').value});
  $('remPreview').textContent=!Number.isFinite(+first)?'' : lead ?
    'First alerts · '+reminderStamp(new Date(+first-lead*60000))+' and '+reminderStamp(first) :
    'At the scheduled time · '+reminderTime();
}
$('remForm').oninput=previewReminder;
function clearRem(){
  editing=null;
  $('remForm').reset();
  $('remDate').value=day();
  $('remHour').value='09';
  $('remMinute').value='00';
  $('remLead').value='';
  previewReminder();
}
clearRem();
$('cancelRem').onclick=clearRem;
function renderRem(){for(let id of ['remList','checks'])$(id).replaceChildren();if(!store.reminders.length){$('remList').textContent='No reminders yet. Add your first task above.';
$('checks').textContent='No reminders yet.'}store.reminders.forEach(r=>{let d=occurrence(r),row=document.createElement('div');row.className='remrow';
let title=document.createElement('strong');title.textContent=r.title;
let meta=document.createElement('p');meta.textContent=reminderStamp(nextOccurrence(r))+' · '+r.repeat+' · '+(reminderLead(r)?'At time and '+reminderLead(r)+' min before':'At scheduled time');row.append(title,meta,btn('Edit',()=>{editing=r.id;
$('remTitle').value=r.title;
$('remDate').value=r.date;
[$('remHour').value,$('remMinute').value]=r.time.split(':');
$('remRepeat').value=r.repeat;
$('remLead').value=reminderLead(r)||'';
previewReminder();
$('remForm').scrollIntoView({behavior:'smooth'})}),btn('Delete',()=>{if(confirm('Delete reminder “'+r.title+'” and its future occurrences?')){store.reminders=store.reminders.filter(x=>x.id!==r.id);if(editing===r.id)clearRem();persist();renderRem();notifyUser('Reminder deleted','remove')}}));
$('remList').append(row);if(d.toDateString()===new Date().toDateString()||r.repeat==='none'&&d<new Date()&&r.done!==key(d)){let l=document.createElement('label');l.className='check';
let c=input('','checkbox');c.checked=r.done===key(d);c.onchange=()=>{r.done=c.checked?key(d):null;persist();notifyUser(c.checked?'Reminder completed':'Reminder reopened')};
let t=document.createElement('span');t.textContent=r.title+' · '+reminderClock(d);l.append(c,t);
$('checks').append(l)}});if(!$('checks').children.length&&store.reminders.length)$('checks').textContent='No reminders due today.'} $('remForm').onsubmit=e=>{e.preventDefault();
const old=store.reminders.find(item=>item.id===editing);
const r={id:editing||uid(),title:$('remTitle').value.trim(),date:$('remDate').value,
  time:reminderTime(),repeat:$('remRepeat').value,lead:Number($('remLead').value)||0};
if(!r.title)return;
if(old && old.date===r.date && old.time===r.time && old.repeat===r.repeat){
  r.done=old.done;
  r.sentDue=old.sentDue;
  if(reminderLead(old)===r.lead){r.sentEarly=old.sentEarly;r.sent=old.sent}
}
store.reminders=store.reminders.filter(x=>x.id!==r.id);
store.reminders.push(r);
persist();
notifyUser(editing?'Reminder updated':'Reminder added');
clearRem();
renderRem();
$('remStatus').textContent='Reminder saved.';
checkNotifications();
};
function checkNotifications(){
  const now=new Date();
  let changed=false;
  for(const r of store.reminders){
    for(const {due,minutes} of takeReminderAlerts(r,now)){
      const msg=(minutes?'Upcoming · ':'Due now · ')+r.title+' · '+reminderStamp(due);
      $('remStatus').textContent=msg;
      notifyUser(msg,'reminder');
      const banner=document.createElement('div');
      banner.className='card reminderBanner';
      banner.textContent=msg+' ';
      banner.append(btn('Dismiss',()=>banner.remove()));
      $('nav').after(banner);
      changed=true;
    }
  }
  if(changed)persist();
}
function reminderTick(){
  checkNotifications();
  setTimeout(reminderTick,60000-Date.now()%60000);
}
renderRem();
reminderTick();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkNotifications()});
window.addEventListener('pageshow',checkNotifications);
let activeDay=day();setInterval(()=>{updateSummary();if(day()!==activeDay){if(trackDate===activeDay){trackDate=day();
$("trackDate").value=trackDate}activeDay=day();renderTime();renderTimeline();renderRem();
$('today').textContent=new Date().toLocaleDateString();refreshAnalytics()}},30000);

let period='week';
$('anchor').value=day();
function showGoal(){let g=store.goal||120;
$('goalHours').value=Math.floor(g/60);
$('goalMinutes').value=g%60}showGoal();
function localKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function bounds(){let d=new Date(($('anchor').value||day())+'T12:00:00'),a=new Date(d),b=new Date(d);if(period==='week'){a.setDate(a.getDate()-(a.getDay()+6)%7);b=new Date(a);b.setDate(b.getDate()+6)}if(period==='month'){a.setDate(1);b=new Date(d.getFullYear(),d.getMonth()+1,0,12)}if(period==='year'){a=new Date(d.getFullYear(),0,1,12);b=new Date(d.getFullYear(),11,31,12)}return [a,b]}
function refreshAnalytics(){updateSummary();if(!$('anchor').value)return;
let [a,b]=bounds(),dates=[];for(let d=new Date(a);d<=b;d.setDate(d.getDate()+1))dates.push(localKey(d));
let goal=Number(store.goal)||120, logged=dates.filter(d=>Object.keys(store[d]?.times||{}).length), total=dates.reduce((n,d)=>n+totalFor(d),0), reached=logged.filter(d=>totalFor(d)>=goal).length; $('range').textContent=localKey(a)+' — '+localKey(b);
renderProductivity(store,dates,day(),goal);
renderHistoricalActivity(store,dates);
renderComparison(store,dates,period,day(),goal);
$('metrics').replaceChildren();for(let [label,value] of [['Total invested',fmt(total)],['Average per logged day',fmt(logged.length?Math.round(total/logged.length):0)],['Days target reached',reached+' / '+logged.length],['Days recorded',logged.length+' / '+dates.length]]){let c=document.createElement('div');c.className='card';
let l=document.createElement('small');l.textContent=label;
let v=document.createElement('div');v.className='metric';v.textContent=value;c.append(l,v);
$('metrics').append(c)}let groups={};for(let d of dates){let k=period==='year'?d.slice(0,7):d;groups[k]=(groups[k]||0)+totalFor(d)}if(period==='day'){groups={};for(let [id,v] of Object.entries(store[dates[0]]?.times||{}))groups[activities.find(x=>x.id===id)?.name||store.activityNames?.[id]||id]=Number(v)||0}let max=Math.max(1,...Object.values(groups));
$('chart').replaceChildren();for(let [k,v] of Object.entries(groups)){let c=document.createElement('div');c.className='column';c.title=k+': '+fmt(v);
let bar=document.createElement('i');bar.style.height=(v/max*85)+'%';
let l=document.createElement('small');l.textContent=period==='day'?k.slice(0,12):k.slice(-2);c.append(bar,l);
$('chart').append(c)}let totals={};for(let d of dates)for(let [id,v] of Object.entries(store[d]?.times||{}))totals[id]=(totals[id]||0)+Number(v);
const taskCount = Object.keys(totals).length;
$('activityCount').textContent = taskCount + (taskCount === 1 ? ' task' : ' tasks');
$('historyCount').textContent = logged.length + (logged.length === 1 ? ' day' : ' days');
$('recordScroll').scrollTop = $('breakdown').scrollTop = 0;
$('breakdown').replaceChildren();for(let [id,v] of Object.entries(totals).sort((a,b)=>b[1]-a[1])){let p=document.createElement('p');p.textContent=(activities.find(x=>x.id===id)?.name||store.activityNames?.[id]||'Archived activity '+id)+' · '+fmt(v);
let bar=document.createElement('div');bar.className='bar';
let i=document.createElement('i');i.style.width=(total?v/total*100:0)+'%';bar.append(i);
$('breakdown').append(p,bar)}if(!total)$('breakdown').textContent='No recorded time in this period.';
$('history').replaceChildren();
if (!logged.length) {
  const row = document.createElement('tr'), cell = document.createElement('td');
  cell.colSpan = 3;
  cell.textContent = 'No daily records in this period.';
  row.append(cell);
  $('history').append(row);
}
for(let d of logged.reverse()){let tr=document.createElement('tr');for(let t of [d,fmt(totalFor(d)),Math.round(totalFor(d)/goal*100)+'%']){let td=document.createElement('td');td.textContent=t;tr.append(td)}tr.onclick=()=>{$('trackDate').value=d;
$('trackDate').onchange();
document.querySelector('[data-tab="daily"]').click()};tr.style.cursor='pointer';
$('history').append(tr)};extraAnalytics(dates,totals,total,goal)}

function extraAnalytics(dates,totals,total,goal){
const colors=['#65dfb5','#8daaff','#c49afa','#e8b75c','#54c9e8','#ed8caa'];
const today=totalFor(day());
$('todayGoal').textContent=fmt(today)+' / '+fmt(goal);
$('todayFill').style.width=Math.min(100,today/goal*100)+'%';
$('todayNote').textContent=Math.round(today/goal*100)+'% of reference target · rest days are welcome';
let entries=Object.entries(totals).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),pos=0,stops=[];
$('legend').replaceChildren();
$('activityBars').replaceChildren();entries.forEach(([id,v],i)=>{let c=colors[i%colors.length],next=pos+v/total*100;stops.push(c+' '+pos+'% '+next+'%');pos=next;
let name=activities.find(x=>x.id===id)?.name||store.activityNames?.[id]||id;
let row=document.createElement('div');row.className='legendrow';
let dot=document.createElement('i');dot.style.background=c;
let label=document.createElement('span');label.textContent=name;
let val=document.createElement('strong');val.textContent=Math.round(v/total*100)+'%';row.append(dot,label,val);
$('legend').append(row);
let p=document.createElement('p');p.textContent=name+' · '+fmt(v);
let bar=document.createElement('div');bar.className='bar';
let fill=document.createElement('i');fill.style.background=c;fill.style.width=v/entries[0][1]*100+'%';bar.append(fill);
$('activityBars').append(p,bar)});
$('donut').style.background=stops.length?'conic-gradient('+stops.join(',')+')':'var(--line)';
$('donutTotal').textContent=fmt(total);if(!entries.length)$('activityBars').textContent='No recorded activity yet.';
let anchor=new Date($('anchor').value+'T12:00:00'),y=anchor.getFullYear(),m=anchor.getMonth(),first=new Date(y,m,1,12),last=new Date(y,m+1,0,12),week=new Date(anchor);week.setDate(week.getDate()-(week.getDay()+6)%7);
const recorded=k=>Object.keys(store[k]?.times||{}).length>0;
const seq=(a,n)=>Array.from({length:n},(_,i)=>{let d=new Date(a);d.setDate(d.getDate()+i);
let k=localKey(d);return {label:String(d.getDate()),v:recorded(k)?totalFor(k):null,key:k}});
let month=seq(first,last.getDate());
function trend(id,arr){let max=Math.max(60,...arr.map(x=>x.v||0)),w=320,h=150,dx=280/Math.max(1,arr.length-1),xy=(x,i)=>[30+i*dx,120-(x.v||0)/max*100];
let ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 330 150');
function el(tag,attrs,text){let e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text!==undefined)e.textContent=text;svg.append(e);return e}for(let i=0;i<=4;i++){let yy=120-i*25;el('line',{x1:30,x2:310,y1:yy,y2:yy,stroke:'currentColor',opacity:.12});el('text',{x:25,y:yy+3,'text-anchor':'end',fill:'currentColor','font-size':8},(max*i/240).toFixed(1)+'h')}arr.forEach((x,i)=>{let [cx,cy]=xy(x,i);if(i===0||i===arr.length-1||i%Math.ceil(arr.length/7)===0)el('text',{x:cx,y:140,'text-anchor':'middle',fill:'currentColor','font-size':9},x.label);if(x.v===null)return;if(i&&arr[i-1].v!==null){let [px,py]=xy(arr[i-1],i-1);el('line',{x1:px,y1:py,x2:cx,y2:cy,stroke:'#65dfb5','stroke-width':2.5})}let c=el('circle',{cx,cy,r:3.5,fill:'#65dfb5'});
let t=document.createElementNS(ns,'title');t.textContent=x.key+': '+fmt(x.v);c.append(t)});
$(id).replaceChildren(svg);if(!arr.some(x=>x.v!==null)){let p=document.createElement('small');p.textContent='No records for this period.';
$(id).append(p)}}
trend('weekTrend',seq(week,7));trend('monthTrend',month);trend('yearTrend',Array.from({length:12},(_,i)=>{let a=new Date(y,i,1,12),b=new Date(y,i+1,0,12),r=seq(a,b.getDate()).filter(x=>x.v!==null);return {label:a.toLocaleString('en',{month:'short'}),key:localKey(a).slice(0,7),v:r.length?r.reduce((n,x)=>n+x.v,0):null}}));
$('heatMonth').textContent=first.toLocaleString('en',{month:'long',year:'numeric'});
$('heat').replaceChildren();month.forEach(x=>{let b=document.createElement('button');b.textContent=x.label;
let sm=document.createElement('small');sm.textContent=x.v===null?'—':fmt(x.v);b.append(sm);if(x.v===null)b.style.borderStyle='dashed';else b.style.background='color-mix(in srgb, var(--accent) '+Math.min(45,5+x.v/goal*40)+'%, var(--panel))';b.onclick=()=>{$('anchor').value=x.key;
document.querySelector('[data-period="day"]').click()};
$('heat').append(b)});
}

$('anchor').onchange=refreshAnalytics;
document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;
document.querySelectorAll('[data-period]').forEach(x=>x.classList.toggle('active',x===b));refreshAnalytics()});
function move(n){let [a,b]=bounds();
let d=n<0?new Date(a):new Date(b);d.setDate(d.getDate()+n);
$('anchor').value=localKey(d);refreshAnalytics()}$('prevPeriod').onclick=()=>move(-1);
$('nextPeriod').onclick=()=>move(1);
$('goalHours').onchange=$('goalMinutes').onchange=()=>{store.goal=Math.max(1,Math.min(1440,Math.max(0,Math.round(Number($('goalHours').value)||0))*60+Math.min(59,Math.max(0,Math.round(Number($('goalMinutes').value)||0)))));showGoal();persist();refreshAnalytics()};
$('openProductivity').onclick=()=>{period='month';$('anchor').value=day();document.querySelectorAll('[data-period]').forEach(b=>b.classList.toggle('active',b.dataset.period==='month'));document.querySelector('[data-tab=analytics]').click();refreshAnalytics();$('productivityCard').scrollIntoView({block:'start'});};
refreshAnalytics();
let timer=store.liveTimer||null;store.sessions??=[];
function elapsed(){return timer?timer.parts.reduce((n,p)=>n+Math.max(0,p.end-p.start),0)+(timer.running?Math.max(0,Date.now()-timer.running):0):0}
function timerDraw(){let sec=Math.floor(elapsed()/1000);
$('clock').textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(x=>String(x).padStart(2,'0')).join(':');
$('timerActivity').textContent=timer?timer.name:'Choose an activity to begin';
$('timerState').textContent=timer?(timer.running?'Running':'Paused'):'Ready';
$('startTimer').textContent=timer?'Resume':'Start';
$('startTimer').disabled=!!timer?.running;
$('pauseTimer').disabled=!timer?.running;
$('saveTimer').disabled=!timer;
$('resetTimer').disabled=!timer}
function saveTimerState(){store.liveTimer=timer;persist();timerDraw()}
function pause(){if(timer?.running){timer.parts.push({start:timer.running,end:Date.now()});timer.running=null;saveTimerState()}}
$('startTimer').onclick=()=>{if(timer){timer.running=Date.now();saveTimerState();return} $('choices').replaceChildren();for(let a of activities){$('choices').append(btn(a.name,()=>{timer={id:uid(),activity:a.id,name:a.name,parts:[],running:Date.now()};
$('chooseActivity').close();saveTimerState()}))}if(!activities.length)$('choices').textContent='Add an activity in Edit routine first.';
$('chooseActivity').showModal()};
$('cancelChoice').onclick=()=>$('chooseActivity').close();
$('pauseTimer').onclick=pause;
$('resetTimer').onclick=()=>{if(confirm('Discard this unsaved session?')){timer=null;saveTimerState();notifyUser('Session discarded','remove')}};
function renderSessions(){$('sessionList').replaceChildren();for(let x of store.sessions.slice(-20).reverse()){let p=document.createElement('p');p.textContent=x.name+' · '+new Date(x.saved).toLocaleString()+' · '+fmt(x.minutes);
$('sessionList').append(p)}if(!store.sessions.length)$('sessionList').textContent='No saved sessions yet.'}
$('saveTimer').onclick=()=>{if(!timer)return;if(elapsed()<MIN_SESSION_MS){alert('You should learn for at least 10 minutes to save a session.');return;}pause();
let byDay={};for(let p of timer.parts){let t=p.start;while(t<p.end){let d=new Date(t),k=localKey(d),next=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime(),end=Math.min(next,p.end);byDay[k]=(byDay[k]||0)+end-t;t=end}}let minutes=0;for(let [d,ms] of Object.entries(byDay)){let v=Math.round(ms/60000);if(!v)continue;
let r=store[d]??={times:{},checks:{}};r.times??={};r.times[timer.activity]=(Number(r.times[timer.activity])||0)+v;minutes+=v}store.activityNames??={};store.activityNames[timer.activity]=timer.name;store.sessions.push({id:timer.id,activity:timer.activity,name:timer.name,parts:timer.parts,minutes,saved:Date.now(),creditDate:day()});timer=null;saveTimerState();renderTime();refreshAnalytics();renderSessions();streakCity.update();notifyUser('Session recorded · '+fmt(minutes));
$('timerMessage').textContent='Session saved: '+fmt(minutes)+' (daily totals rounded to nearest minute).'};
$('fullTimer').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.timerpanel').requestFullscreen()}catch{$('timerMessage').textContent='Full screen unavailable in this browser.'}};
setInterval(timerDraw,250);timerDraw();renderSessions();try{let tab=sessionStorage.getItem('dualPeakActiveTab');
let b=[...document.querySelectorAll('#nav [data-tab]')].find(x=>x.dataset.tab===tab);if(b)b.click()}catch{}

const streakCity = mountStreakCity(store);
document.querySelector('main').hidden=false;
$('gate').hidden=true;
})().catch(e=>{console.error(e);document.getElementById('gate').textContent='Unable to open workspace. Reload to reconnect or sign in.'});
const cityDisclosure=document.getElementById("streakCity");
try{cityDisclosure.open=sessionStorage.getItem("cityExpanded")==="true";cityDisclosure.addEventListener("toggle",()=>sessionStorage.setItem("cityExpanded",String(cityDisclosure.open)));}catch(e){}

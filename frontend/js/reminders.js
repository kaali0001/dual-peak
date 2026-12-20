// All scheduling follows the browser's local calendar. The two alerts have
// independent occurrence keys, even when the advance alert is a week earlier.
function reminderLead(r) {
  const minutes = Number(r.lead);
  return r.notify !== false && Number.isInteger(minutes) && minutes > 0 && minutes <= 10080 ? minutes : 0;
}
function reminderStamp(d) {
  return d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})+' · '+reminderClock(d);
}
function reminderClock(d) {
  return [d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
}
function key(d){return String(d.getTime())}

function occurrence(r, now = new Date()) {
  const start = new Date(r.date+'T'+r.time);
  if (!Number.isFinite(+start) || r.repeat==='none') return start;
  const today = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const d = new Date(Math.max(+start,+today));
  d.setHours(start.getHours(),start.getMinutes(),0,0);
  if (r.repeat==='weekdays') {
    if (d.getDay()===6) d.setDate(d.getDate()+2);
    if (d.getDay()===0) d.setDate(d.getDate()+1);
  } else if (r.repeat==='weekly') {
    d.setDate(d.getDate()+(start.getDay()-d.getDay()+7)%7);
  } else if (r.repeat==='monthly') {
    for (let offset=0;offset<2;offset++) {
      const last=new Date(d.getFullYear(),d.getMonth()+offset+1,0).getDate();
      const candidate=new Date(d.getFullYear(),d.getMonth()+offset,Math.min(start.getDate(),last),start.getHours(),start.getMinutes());
      if(candidate>=today) return candidate;
    }
  }
  return d;
}
function nextOccurrence(r,now=new Date()){
  const d=occurrence(r,now);
  if(r.repeat==='none'||now-d<60000) return d;
  return occurrence(r,new Date(now.getFullYear(),now.getMonth(),now.getDate()+1));
}
function takeReminderAlerts(r,now){
  const alerts=[];
  const lead=reminderLead(r);
  for(const minutes of (lead ? [lead,0] : [0])){
    const target=new Date(+now+minutes*60000);
    const due=occurrence(r,target);
    const delta=target-due;
    if(!(delta>=0 && delta<60000)) continue;
    const id=key(due);
    const field=minutes?'sentEarly':'sentDue';
    if(r.done===id || r[field]===id) continue;
    // V8.6 recorded a single send, normally the early alert.
    if(r.sent===id && Boolean(minutes)===Boolean(lead)) continue;
    r[field]=id;
    alerts.push({due,minutes});
  }
  return alerts;
}

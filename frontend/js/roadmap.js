const tracks = {engineering:'Engineering',academic:'Academics',language:'Language & international',personal:'Personal'};
const months = 'January February March April May June July August September October November December'.split(' ');
function monthKey(name){
  const [month,year]=name.split(' ');
  return year+'-'+String(months.indexOf(month)+1).padStart(2,'0');
}
// Dates are calendar values. Never convert them to the device's local time zone.
function validTaskDate(value){
  if(typeof value!=='string'||!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value))return false;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===value;
}
function taskWhen(row){
  return row.date ? Number(row.date.slice(-2))+' '+row.month : row.month;
}
function sortKey(row){return row.date || monthKey(row.month)+'-99'}
function validateRoadmap(value){
  if(!Array.isArray(value?.tasks)||value.tasks.length>1000||(value.notes!=null&&(typeof value.notes!=='string'||value.notes.length>100000)))throw Error('Invalid roadmap.');
  if(typeof value.name!=='string'||!value.name.trim()||value.name.length>100)throw Error('Enter a roadmap name of 1–100 characters.');
  if(!Array.isArray(value.milestones)||value.milestones.length>500||value.milestones.some(m=>
    !Array.isArray(m)||m.length!==3||m.some(x=>typeof x!=='string'||x.length>1500)||!m[1].trim()))
    throw Error('Each milestone needs a time label, a title and a description.');
  const ids=new Set();
  for(const row of value.tasks){
    if(typeof row?.id!=='string'||!row.id||row.id.length>100||ids.has(row.id)||
       typeof row.title!=='string'||!row.title.trim()||row.title.length>200||
       typeof row.track!=='string'||!Object.hasOwn(tracks,row.track)||typeof row.done!=='boolean'||typeof row.custom!=='boolean'||
       typeof row.month!=='string'||!months.includes(row.month.split(' ')[0])||!/^\w+ [1-9]\d{3}$/.test(row.month))throw Error('Invalid task in roadmap backup.');
    if(row.date!=null && (!validTaskDate(row.date)||row.date.slice(0,7)!==monthKey(row.month)))
      throw Error('Invalid date or month mismatch in roadmap backup.');
    ids.add(row.id);
  }
}
function mountRoadmap(store,save){
  const el=id=>document.getElementById('rm'+id);
  const node=(tag,text='',style='')=>{
    const n=document.createElement(tag);
    n.textContent=text;n.className=style;
    return n;
  };
  let archiveIndex=-1;
  const plan=()=>archiveIndex<0 ? store.roadmap : store.roadmapArchive[archiveIndex];
  const archived=()=>archiveIndex>=0;
  const count=items=>items.filter(t=>t.done).length;
  const pct=items=>items.length?Math.round(100*count(items)/items.length):0;
  let editing=null,opened=new Set();
  const sorted=()=>[...plan().tasks].sort((a,b)=>sortKey(a).localeCompare(sortKey(b)));
  function initialMonth(){
    const items=sorted();
    opened=new Set([(items.find(t=>!t.done)||items[0])?.month]);
  }
  function switchView(name){
    document.querySelectorAll('#roadmap [data-view]').forEach(b=>{
      const active=b.dataset.view===name;
      b.classList.toggle('active',active);
      el(b.dataset.view[0].toUpperCase()+b.dataset.view.slice(1)).hidden=!active;
    });
  }
  document.querySelectorAll('#roadmap [data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
  for(const [k,name] of Object.entries(tracks)){
    for(const id of ['Track','Filter'])el(id).append(new Option(name,k));
  }
  function render(){
    const old=archived();
    el('Chooser').replaceChildren();
    for(const [i,entry] of [store.roadmap,...store.roadmapArchive].entries()){
      const label=(i?'Archive '+i:'Active')+' · '+entry.name;
      el('Chooser').append(new Option(label,String(i-1)));
    }
    el('Chooser').value=String(archiveIndex);
    el('Restore').hidden=!old;
    el('Add').hidden=el('Reset').hidden=el('Rename').hidden=old;
    el('Mode').textContent=old?'Archive · Read only':'Active roadmap';
    el('PlanName').textContent=plan().name;
    el('Timeline').replaceChildren();
    for(const [date,title,desc] of plan().milestones){
      const card=node('div','','rmPoint');
      card.append(node('small',date),node('h3',title),node('p',desc));
      el('Timeline').append(card);
    }
    if(!plan().milestones.length)el('Timeline').append(node('p','This roadmap has no milestones.'));
    const all=sorted(),next=all.find(t=>!t.done);
    el('Ring').style.setProperty('--progress',pct(all)+'%');
    el('Pct').textContent=pct(all)+'%';
    el('Count').textContent=count(all)+' of '+all.length+' complete';
    el('Next').textContent=next?.title||(all.length?'All tasks complete':'Add your first task');
    el('Where').textContent=next?(old?'Unfinished · ':'Up next · ')+taskWhen(next)+' · '+tracks[next.track]:'';
    el('Tracks').replaceChildren();
    for(const [key,title] of Object.entries(tracks)){
      const rows=all.filter(r=>r.track===key), button=node('button','','rmGroup '+key);
      const bar=node('div','','rmBar'),fill=node('i');
      fill.style.width=pct(rows)+'%';bar.append(fill);
      button.append(node('span',title),node('strong',count(rows)+' / '+rows.length),bar);
      button.onclick=()=>{el('Filter').value=el('Filter').value===key?'':key;switchView('plan');filter()};
      button.classList.toggle('selected',el('Filter').value===key);
      el('Tracks').append(button);
    }
    const query=el('Search').value.toLowerCase().trim(),track=el('Filter').value,status=el('Done').value;
    const visible=all.filter(t=>(!track||t.track===track)&&(!status||t.done===(status==='done'))&&
      (t.title+' '+taskWhen(t)+' '+(t.date||'')).toLowerCase().includes(query));
    el('List').replaceChildren();
    if(!visible.length)el('List').append(node('p',all.length?'No matching tasks. Try another filter.':'No tasks yet. Import a roadmap or add a task.'));
    for(const month of new Set(visible.map(t=>t.month))){
      const rows=visible.filter(t=>t.month===month);
      const group=node('details'),summary=node('summary');
      group.open=opened.has(month);
      group.ontoggle=()=>{if(group.isConnected)group.open?opened.add(month):opened.delete(month)};
      summary.append(node('strong',month),node('small',count(rows)+' / '+rows.length));
      group.append(summary);
      for(const task of rows){
        const row=node('div','','rmTask '+task.track),check=node('input'),title=node('label',task.title);
        check.disabled=old;check.type='checkbox';check.checked=task.done;title.prepend(check);
        check.onchange=()=>{task.done=check.checked;save();render();notifyUser(task.done?'Task completed':'Task reopened')};
        const edit=node('button','Edit');
        edit.hidden=old;edit.setAttribute('aria-label','Edit '+task.title);edit.onclick=()=>editor(task);
        const info=node('div','','rmDetails');
        if(task.date){
          const stamp=node('time',taskWhen(task),'rmStamp');
          stamp.dateTime=task.date;
          info.append(stamp);
        }
        info.append(node('small',tracks[task.track]));
        row.append(title,info,edit);group.append(row);
      }
      el('List').append(group);
    }
  }
  function filter(){opened=new Set(plan().tasks.map(t=>t.month));render()}
  for(const key of ['Search','Filter','Done'])el(key).oninput=filter;
  el('Expand').onclick=filter;
  el('Collapse').onclick=()=>{opened.clear();render()};
  function scheduleFields(){
    const exact=el('Precision').value==='date';
    el('DateRow').hidden=el('Date').disabled=!exact;
    el('MonthRow').hidden=el('Month').disabled=exact;
    el('Date').required=exact;
    el('Month').required=!exact;
  }
  el('Precision').onchange=()=>{
    if(el('Precision').value==='date'){
      const month=el('Month').value;
      if(month!==el('Date').value.slice(0,7)){
        const today=localDateKey(Date.now());
        el('Date').value=month===today.slice(0,7)?today:month+'-01';
      }
    }else if(el('Date').value) el('Month').value=el('Date').value.slice(0,7);
    scheduleFields();
  };
  function editor(task){
    editing=task;
    el('Heading').textContent=task?'Edit task':'New task';
    el('Title').value=task?.title||'';
    el('Track').value=task?.track||el('Filter').value||'engineering';
    el('Month').value=task?monthKey(task.month):localDateKey(Date.now()).slice(0,7);
    el('Precision').value=task?.date?'date':'month';
    el('Date').value=task?.date||'';
    scheduleFields();
    el('Delete').hidden=!task;
    el('Dialog').showModal();
    el('Title').focus();
  }
  el('Add').onclick=()=>editor(null);
  el('Cancel').onclick=()=>el('Dialog').close();
  el('Delete').onclick=()=>{
    if(!editing||!confirm('Delete task “'+editing.title+'”?'))return;
    plan().tasks=plan().tasks.filter(r=>r!==editing);
    el('Dialog').close();save();render();notifyUser('Task deleted','remove');
  };
  function clearFilters(){for(const key of ['Search','Filter','Done'])el(key).value=''}
  el('Form').onsubmit=e=>{
    e.preventDefault();
    const date=el('Precision').value==='date'?el('Date').value:null;
    if(date!==null&&!validTaskDate(date))return alert('Choose a valid calendar date.');
    const title=el('Title').value.trim(),value=date?date.slice(0,7):el('Month').value;
    if(!title||!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value))return alert('Enter a task and a valid month.');
    const month=months[Number(value.slice(-2))-1]+' '+value.slice(0,4);
    const data={title,month,date,track:el('Track').value};
    if(editing)Object.assign(editing,data);
    else{
      if(plan().tasks.length>=1000)return alert('The roadmap has reached its 1,000 task limit.');
      plan().tasks.push({...data,id:crypto.randomUUID(),done:false,custom:true});
    }
    notifyUser(editing?'Task updated':'Task added');clearFilters();opened.add(month);el('Dialog').close();
    switchView('plan');save();render();
    [...el('List').children].find(g=>g.querySelector('strong')?.textContent===month)?.scrollIntoView({block:'center'});
  };
  function showPlan(index){
    archiveIndex=index;
    clearFilters();initialMonth();render();switchView('plan');
  }
  el('Chooser').onchange=()=>showPlan(Number(el('Chooser').value));
  el('Restore').onclick=()=>{
    if(!archived()||!confirm('Activate this roadmap and archive the current one?'))return;
    const chosen=store.roadmapArchive.splice(archiveIndex,1)[0];
    store.roadmapArchive.unshift(store.roadmap);
    store.roadmap=chosen;
    save();showPlan(-1);notifyUser('Roadmap activated');
  };
  el('Rename').onclick=()=>{
    const name=prompt('Roadmap name',plan().name)?.trim();
    if(!name||archived())return;
    if(name.length>100)return alert('Use up to 100 characters.');
    plan().name=name;save();render();notifyUser('Roadmap renamed');
  };
  el('Export').onclick=()=>{
    const {name,tasks,milestones}=plan();
    downloadData('roadmap-'+name.replace(/[^a-z0-9]+/gi,'-')+'.json',{name,tasks,milestones});
  };
  el('Sample').onclick=el('Example').onclick=()=>downloadData('roadmap-template.json',examplePlan());
  let candidate=null;
  el('New').onclick=()=>{
    candidate=null;
    el('Confirm').disabled=true;
    el('Import').value=el('NewName').value=el('Summary').textContent='';
    el('Explain').textContent='The new plan will become active. Your current plan, “'+store.roadmap.name+'”, will be kept unless it is empty.';
    el('ImportBox').showModal();
  };
  el('Close').onclick=()=>el('ImportBox').close();
  el('Import').onchange=async e=>{
    const file=e.target.files[0];
    candidate=null;el('Confirm').disabled=true;
    if(!file)return;
    try{
      if(file.size>4000000)throw Error('Choose a plan under 4 MB.');
      const data=JSON.parse(await file.text());
      if(e.target.files[0]!==file)return;
      const incoming=preparePlan(data,file.name.replace(/\.json$/i,'').slice(0,100));
      if(!incoming.tasks.length&&!incoming.milestones.length)throw Error('Add at least one task or milestone.');
      el('NewName').value=incoming.name;
      el('Summary').textContent=incoming.tasks.length+' tasks · '+count(incoming.tasks)+' complete · '+incoming.milestones.length+' milestones';
      candidate=incoming;el('Confirm').disabled=false;
    }catch(err){el('Summary').textContent='Import failed. '+err.message}
  };
  el('Confirm').onclick=()=>{
    if(!candidate)return;
    const name=el('NewName').value.trim();
    if(!name)return el('NewName').focus();
    const old=store.roadmap;
    const history=[...store.roadmapArchive];
    if(old.tasks.length||old.milestones.length||old.notes)history.unshift(old);
    const next={...candidate,name};
    const bytes=new Blob([JSON.stringify({state:{...store,roadmap:next,roadmapArchive:history}})]).size;
    if(bytes>9900000)return alert('The workspace would exceed the 10 MB save limit. Your current plan is unchanged.');
    store.roadmapArchive=history;
    store.roadmap=next;
    candidate=null;
    el('ImportBox').close();save();showPlan(-1);notifyUser('Roadmap activated');
  };
  el('Reset').onclick=()=>{
    if(archived()||!confirm('Clear the checkmarks on this active plan?'))return;
    plan().tasks.forEach(t=>t.done=false);save();render();notifyUser('Checkmarks cleared','remove');
  };
  initialMonth();render();
}

// Accept both V8.1 exports and concise, hand-written yearly plans.
function preparePlan(data,fallback){
  if(!Array.isArray(data?.tasks))throw Error('Choose a roadmap JSON file with a tasks array.');
  const tasks=data.tasks.map((t,i)=>{
    let month=t.month;
    const raw=month??t.date?.slice(0,7);
    if(typeof raw==='string'&&/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(raw))
      month=months[Number(raw.slice(5))-1]+' '+raw.slice(0,4);
    return {id:t.id??'import-'+i,title:t.title,month,date:t.date??null,
      track:t.track??'personal',done:t.done??false,custom:t.custom??true};
  });
  const value={name:data.name??fallback,tasks,milestones:data.milestones??[]};
  if(data.notes)value.notes=data.notes;
  validateRoadmap(value);
  return value;
}
function examplePlan(){
  return {
    name:'2028 study plan',
    tasks:[
      {title:'Plan a cloud project',month:'2028-01',track:'engineering'},
      {title:'Take a practice test',date:'2028-02-15',track:'academic'}
    ],
    milestones:[['February 2028','First review','Review the project and practice test results.']]
  };
}

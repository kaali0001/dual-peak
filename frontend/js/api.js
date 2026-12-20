function downloadData(name,data) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

async function openWorkspace() {
  const el=id=>document.getElementById(id);
  const initial=await fetch('/api/state',{cache:'no-store'});
  if(initial.status===401) location.replace('/');
  if(!initial.ok) throw Error('Login required');
  let {email,state,revision,csrf}=await initial.json();
  let dirty=false, saving=false, delay, blocked=false;
  el('account').textContent=email;
  function status(message,error=false){
    if(error)notifyUser(message,'error');
    for(const key of ['cloud','syncStatus']) el(key).textContent=message;
    el('retrySave').hidden=!error||blocked;
    el('rescue').hidden=!error;
  }
  function save(){
    dirty=true;
    if(blocked) return;
    status('Saving…');
    clearTimeout(delay);
    delay=setTimeout(flush,180);
  }
  async function write(snapshot) {
    const r=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},
      body:JSON.stringify({revision,state:snapshot})});
    if([401,403,409].includes(r.status)){
      blocked=true;
      throw Error(r.status===409?'Newer version saved elsewhere. Download a backup before reloading.':'Sign-in expired. Download a backup before reloading.');
    }
    if(!r.ok) throw Error('Could not save. Check the connection and backup format.');
    revision=(await r.json()).revision;
  }
  async function flush(){
    if(saving||blocked||!dirty)return;
    saving=true;
    try{
      while(dirty){dirty=false;await write(state)}
      status('Saved to account');
    } catch(e){dirty=true;status(e.message,true)}
    finally{saving=false}
  }
  el('retrySave').onclick=flush;
  el('rescue').onclick=el('exportAll').onclick=()=>downloadData('dual-peak-backup.json',state);
  el('importAll').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      if(!data||typeof data!=='object'||Array.isArray(data)||!data.journal||!Array.isArray(data.sessions)||!Array.isArray(data.reminders))throw Error('Choose a full Dual Peak V7 or V8 backup.');
      const full=Object.hasOwn(data,'roadmap');
      if(full){
        data.roadmap=preparePlan(data.roadmap,'Restored plan');
        if(data.roadmapArchive===undefined)data.roadmapArchive=state.roadmapArchive;
        if(!Array.isArray(data.roadmapArchive))throw Error('Invalid archive.');
        data.roadmapArchive=data.roadmapArchive.map(p=>preparePlan(p,'Archived plan'));
      }
      if(!confirm(full?'Replace this entire workspace, including active and archived roadmaps?':'Replace dashboard data and keep your current Roadmap?'))return;
      if(!full){data.roadmap=state.roadmap;data.roadmapArchive=state.roadmapArchive;}
      await flush();
      if(saving||dirty||blocked)throw Error('Resolve pending changes before importing.');
      document.querySelector('main').inert=true;
      await write(data);
      location.reload();
    }catch(error){document.querySelector('main').inert=false;alert(error.message)}
  };
  el('importRoutine').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    const main=document.querySelector('main');
    try{
      if(file.size>1000000)throw Error('Routine file too large.');
      const data=JSON.parse(await file.text());
      await flush();if(saving||dirty||blocked)throw Error('Resolve pending changes before importing.');
      if(state.liveTimer)throw Error('Finish or reset the active timer before importing.');
      main.inert=true;
      const next=prepareRoutineImport(state,data,()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));
      if(!confirm(`Replace schedule (${data.slots.length} rows), tracker (${data.activities.length} activities) and daily target (${data.goal} minutes)? Existing records are retained; unsaved editor drafts will be discarded.`))return;
      await write(next);location.reload();
    }catch(error){alert(error.message)}finally{main.inert=false;}
  };
  el('importHistorical').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    const main=document.querySelector('main');
    try{
      if(file.size>2000000)throw Error('Historical file too large.');
      const data=JSON.parse(await file.text());
      await flush();if(saving||dirty||blocked)throw Error('Resolve pending changes before importing.');
      main.inert=true;
      const result=prepareHistoricalImport(state,data,localDateKey(Date.now()));
      if(!confirm(`Import preview: ${result.added} active dates, ${result.minutes} minutes, ${result.zero} zero dates, ${result.skipped} existing dates skipped, ${result.metadata} new monthly summaries. Existing workspace data is preserved. Continue?`))return;
      await write(result.next);location.reload();
    }catch(error){alert(error.message)}finally{main.inert=false;}
  };
  el('logout').onclick=async()=>{
    await flush();
    if(dirty||saving)return alert('Wait for changes to save, or download a backup and reload.');
    const r=await fetch('/api/logout',{method:'POST',headers:{'X-CSRF-Token':csrf}});
    if(r.ok||r.status===401)location.replace('/');
    else alert('Sign out failed. Please reload.');
  };
  window.addEventListener('online',flush);
  window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=''}});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  status('Connected');
  return {state,save};
}

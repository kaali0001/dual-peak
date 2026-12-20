function prepareRoutineImport(state, data, uid) {
  if(data?.format !== 'dual_peak_routine_v1' || !Array.isArray(data.slots) || data.slots.length>200 || !Array.isArray(data.activities) || data.activities.length>200 || !Number.isInteger(data.goal) || data.goal<1 || data.goal>1440) throw Error('Choose a valid Dual Peak routine JSON.');
  if(data.slots.some(r=>!Array.isArray(r)||r.length!==3||r.some(v=>typeof v!=='string'||v.length>1500)||!r[0].trim()||!r[1].trim())) throw Error('Invalid schedule row.');
  const seen=new Set();
  for(const a of data.activities){if(!a||typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(a.id)||['__proto__','constructor','prototype'].includes(a.id)||seen.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>200)throw Error('Invalid or duplicate activity.');seen.add(a.id);}
  const next=structuredClone(state), names=Object.assign(Object.create(null),next.activityNames||{}), used=new Set(Object.keys(names));
  for(const a of next.activities||[]){names[a.id]=a.name;used.add(a.id);}
  for(const [k,r] of Object.entries(next))if(/^\d{4}-\d{2}-\d{2}$/.test(k))for(const id of Object.keys(r.times||{}))used.add(id);
  for(const r of [...(next.sessions||[]), ...(next.liveTimer?[next.liveTimer]:[])])if(r.activity){used.add(r.activity);if(!names[r.activity]&&r.name)names[r.activity]=r.name;}
  next.activities=data.activities.map(a=>{let id=a.id;if(used.has(id)&&names[id]!==a.name){do{id=uid()}while(used.has(id)||seen.has(id));}used.add(id);names[id]=a.name;return {id,name:a.name};});
  next.activityNames=names;next.slots=structuredClone(data.slots);next.goal=data.goal;return next;
}

// The preview changes only the Analytics illustration. Never write demo days to store.
function mountStreakCity(store) {
  const el = id => document.getElementById(id);
  const label = n => n + (n === 1 ? ' day' : ' days');
  const stageAt = n => stages.reduce((idx,stage,i)=>stage[0]<=n ? i : idx,0);
  let live, preview = null, playing = false, advanceAt = 0;
  let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time = 0, last = 0, date;
  const large = el('city'), small = el('tinyCity');

  function paint() {
    if (el('timer').classList.contains('active')) drawCity(small,live.current,time);
    if (el('analytics').classList.contains('active')) drawCity(large,preview ?? live.current,time);
  }

  function render() {
    const n = preview ?? live.current;
    const i = stageAt(n);
    const [start,title,description] = stages[i];
    const next = stages[i+1];
    el('sky').style.background = citySky(n);
    large.setAttribute('aria-label',title + ' · ' + description);
    el('streakLabel').textContent = preview === null ? 'Daily streak' : 'Milestone preview';
    el('cityCount').textContent = label(n);
    el('cityName').textContent = title;
    el('cityDesc').textContent = description;
    el('cityQuote').textContent = messages[start];
    el('cityProgress').value = next ? 100*(n-start)/(next[0]-start) : 100;
    el('cityNext').textContent = next ? (next[0]-n)+' days until '+next[1]+' · Day '+next[0] : 'All milestones unlocked';
    el('actual').textContent = 'Current · '+label(live.current)+'   /   Best · '+label(live.best);
    el('previewDay').value = n;
    el('backLive').hidden = preview === null;
    el('growth').textContent = playing ? 'Pause growth' : 'Play growth';
    el('motion').textContent = motion ? 'Pause motion' : 'Enable motion';
    [...el('milestones').children].forEach((b,j)=>b.classList.toggle('active',j===i));
    paint();
  }

  function update() {
    const before = live, priorDate = date;
    date = localDateKey(Date.now());
    live = calculateStreak(store);
    const [start,stageName] = stages[stageAt(live.current)];
    const balance = live.freezes+' / '+FREEZE_CAP;
    el('tinyFreeze').textContent = '❄ '+balance+' freezes';
    el('freezeBalance').textContent = 'Streak freezes · '+balance;
    const gems = el('freezeGems');
    gems.replaceChildren();
    for(let i=0;i<FREEZE_CAP;i++){
      const gem=document.createElement('span');
      gem.textContent='❄';
      if(i<live.freezes)gem.className='filled';
      gems.append(gem);
    }
    const left = FREEZE_INTERVAL - live.current % FREEZE_INTERVAL;
    el('freezeProgress').textContent = live.freezes===FREEZE_CAP ? 'Full · Extra freezes cannot be banked.' :
      label(left)+' of study until your next freeze';
    const last = live.protectedDates.at(-1);
    el('freezeUsed').hidden = !last;
    el('freezeUsed').textContent = last ? 'Last protected date · '+last : '';
    if(before){
      if(priorDate!==date){
        const used=live.protectedDates.filter(d=>d>=priorDate).length;
        if(used)notifyUser(used+' freeze'+(used===1?'':'s')+' used · '+balance+' remaining','ice');
      }
      if(live.earned && (!before.earned || priorDate!==date)){
        const milestone=start===live.current;
        notifyUser(milestone ? 'Day '+start+' · '+stageName+' unlocked!' :
          'Streak earned · '+label(live.current),'award');
        if(live.current%FREEZE_INTERVAL===0 && live.freezes>before.freezes)
          notifyUser('Freeze earned · '+balance+' available','ice');
      }
    }
    small.style.background = citySky(live.current);
    el('tinyCount').textContent = label(live.current);
    el('tinyQuote').textContent = messages[start];
    const duration = minutes => [Math.floor(minutes/60) + 'h', minutes%60 + 'm'].filter(v=>v!=='0h' && v!=='0m').join(' ') || '0m';
    const minutes = dailyMinutes(store, date);
    const status = live.earned ? 'Streak day earned ✓' : duration(DAILY_STREAK_MINUTES-minutes)+' left';
    el('dailyMinimum').textContent = duration(DAILY_STREAK_MINUTES);
    el('todayCredit').textContent = el('tinyCredit').textContent =
      'Today · '+duration(minutes)+' / '+duration(DAILY_STREAK_MINUTES)+' · '+status;
    preview = null;
    playing = false;
    render();
  }

  function select(n) {
    playing = false;
    preview = n;
    render();
  }
  for (const [n,name] of stages) {
    const button = document.createElement('button');
    const number = document.createElement('b');
    number.textContent = n;
    button.append(number,name);
    button.onclick = () => select(n);
    el('milestones').append(button);
  }
  el('previewDay').oninput = e => select(Number(e.target.value));
  el('backLive').onclick = () => select(null);
  el('explore').ontoggle = () => { if (!el('explore').open) select(null); };
  el('growth').onclick = () => {
    playing = !playing;
    if (playing) {
      if (preview === null || preview >= 500) preview = 0;
      advanceAt = performance.now()+1100;
    }
    render();
  };
  el('motion').onclick = () => { motion = !motion; render(); };
  el('cityBadge').onclick = () => {
    document.querySelector('#nav [data-tab="analytics"]').click();
    select(null);
    el('streakCity').open=true; el('streakCity').scrollIntoView({block:'start'});
  };
  document.querySelectorAll('[data-tab]').forEach(button =>
    button.addEventListener('click', () => {
      if (date !== localDateKey(Date.now())) update();
      if (button.dataset.tab !== 'analytics') select(null);
      else render();
    })
  );
  function checkDate() { if (date !== localDateKey(Date.now())) update(); }
  document.addEventListener('visibilitychange',checkDate);
  setInterval(checkDate,10000);
  function frame(now) {
    if (!document.hidden && now-last>=50) {
      if (playing && now>=advanceAt) {
        const target = stages[stageAt(preview)+1][0];
        preview = Math.min(target,preview+(preview<40?1:preview<100?3:6));
        if (preview>=500) playing=false;
        advanceAt = now+(preview===target?1750:125);
        render();
      }
      if (motion) {
        time+=Math.min(.12,(now-last)/1000);
        paint();
      }
      last=now;
    }
    requestAnimationFrame(frame);
  }
  update();
  requestAnimationFrame(frame);
  return {update};
}

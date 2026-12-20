// Separate thresholds for daily streak credit and saving individual timer sessions.
const DAILY_STREAK_MINUTES = 60;
const MIN_SESSION_MS = 10 * 60 * 1000;

function localDateKey(time) {
  const d = new Date(time);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'),
          String(d.getDate()).padStart(2,'0')].join('-');
}

// Use UTC for calendar arithmetic only, so a DST switch cannot break a streak.
function dayNumber(key) {
  return Date.parse(key + 'T00:00:00Z') / 86400000;
}

// Saved timer minutes already appear in the tracker. Do not add the session log again.
function dailyMinutes(store, key) {
  return Object.values(store[key]?.times || {}).reduce((total, value) => {
    const minutes = Number(value);
    return total + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0);
  }, 0);
}

const FREEZE_INTERVAL = 20, FREEZE_CAP = 5;
function calculateStreak(store, now = Date.now()) {
  const today = dayNumber(localDateKey(now));
  const dates = new Set();
  for (const key of Object.keys(store)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const n = dayNumber(key);
    if (Number.isInteger(n) && n <= today && dailyMinutes(store,key) >= DAILY_STREAK_MINUTES) {
      dates.add(n);
    }
  }
  // Replay the account's daily records. Reopening the page never spends twice.
  let best = 0, current = 0, previous = null, freezes = 0;
  const protectedDates = [];
  function coverGap(days) {
    if (!days) return;
    const used = Math.min(days, freezes);
    for (let i=1; i<=used; i++) {
      protectedDates.push(new Date((previous+i)*86400000).toISOString().slice(0,10));
    }
    freezes -= used;
    if (days > used) current = 0;
  }
  for (const n of [...dates].sort((a,b)=>a-b)) {
    if (previous !== null) coverGap(n-previous-1);
    current++;
    if (current % FREEZE_INTERVAL === 0 && freezes < FREEZE_CAP) freezes++;
    best = Math.max(best,current);
    previous = n;
  }
  // Today is still open. Only settle missed dates through yesterday.
  if (previous !== null && previous < today) coverGap(today-previous-1);
  return {current,best,earned:dates.has(today),freezes,protectedDates};
}

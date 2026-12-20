// Times without a clock range stay visible on the full timeline.
function routineSummary(slots, minute) {
  const range = /^\s*([01]?\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3]|24):([0-5]\d)\s*$/;
  let current, next;
  for (const [time, name] of slots) {
    const m = range.exec(time);
    if (!m || (m[3] === '24' && m[4] !== '00')) continue;
    const start = 60 * m[1] + Number(m[2]);
    const end = 60 * m[3] + Number(m[4]);
    if (start === end) continue;
    const elapsed = (minute - start + 1440) % 1440;
    const duration = end > start ? end - start : end + 1440 - start;
    if (elapsed < duration && (!current || elapsed < current.elapsed))
      current = {name, time, elapsed};
    const wait = 1440 - elapsed;
    if (!next || wait < next.wait)
      next = {name, time, wait, tomorrow: start <= minute};
  }
  return {current, next};
}

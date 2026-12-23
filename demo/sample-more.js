'use strict';
/* Sample workouts for the demo, for the last several weeks up to yesterday, so today's buttons are ready to try. */
DEMO.workouts = () => {
  const all = {}; let n = 0;
  const day = back => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const PLAN = [['treadmill', 'Treadmill', 30], ['walk', 'Walk Outside', 45], null, ['treadmill', 'Treadmill', 25], ['hike', 'Hike', 90], null, null, ['walk', 'Walk Outside', 20], ['other', 'Yoga', 40], null, ['treadmill', 'Treadmill', 35]];
  const add = (back, [move, name, mins]) => { const id = 'demo-' + String(++n).padStart(4, '0'); all[id] = {id, type: 'workout', date: day(back), move, name, mins, updated: 1}; };
  for (let back = 48; back > 0; back--) {
    const p = PLAN[back % PLAN.length];
    if (p) add(back, p);
    if (back % 13 === 0) add(back, ['other', 'Dancing', 15]);
  }
  return all;
};

'use strict';
/* Sample workouts for the demo, for the last several weeks up to today: some full miles, some partial days, some rest days.
   Miles are in hundredths. Today starts with 0.2 done, so the tour shows 0.8 left. */
DEMO.sample = DEMO.week + ' miles';   // change the word to give every demo fresh samples
DEMO.workouts = () => {
  const all = {}; let n = 0;
  const day = back => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const T = (mi, mins) => ['treadmill', 'Treadmill', mi, mins], W = (mi, mins) => ['walk', 'Walk Outside', mi, mins], H = (mi, mins) => ['hike', 'Hike', mi, mins], O = (name, mi, mins) => ['other', name, mi, mins];
  const PLAN = [[W(50, 10), T(50, 12)], [T(100, 22)], [], [W(60, 13)], [H(240, 70)], [O('Dancing', 30, 20), W(75, 16)], [], [T(125, 25)], [O('Yoga', 40, 30)], [W(100, 0)], [T(50, 11), W(25, 0), O('Stretching', 30, 15)]];
  const add = (back, [move, name, mi, mins]) => { const id = 'demo-' + String(++n).padStart(4, '0'); all[id] = {id, type: 'workout', date: day(back), move, name, mi, mins, updated: 1}; };
  for (let back = 48; back > 0; back--) PLAN[back % PLAN.length].forEach(x => add(back, x));
  add(0, O('Dancing', 20, 15));
  return all;
};

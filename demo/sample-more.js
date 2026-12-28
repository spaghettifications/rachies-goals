'use strict';
/* Sample workouts and kids' days for the demo, for the last several weeks up to today: some full miles, some partial days, some rest days.
   Miles are in hundredths. Today starts with 0.2 done, so the tour shows 0.8 left. */
DEMO.sample = DEMO.week + ' wordbook';   // change the word to give every demo fresh samples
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
/* Most days have all four, some miss one, and today starts with only New Word done. */
DEMO.kids = () => {
  const all = {};
  const day = back => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const WORDS = [['Thank you', 'Grateful'], ['More', 'Puddle, cloud'], ['Please', ''], ['Family', 'Cousin'], ['Water', 'River, ocean'], ['Friend', 'Kind'], ['Happy', 'Cheerful'], ['Book', 'Chapter'], ['Eat', 'Hungry, full'], ['Sorry', 'Forgive'], ['Help', 'Gentle']];
  const PLACES = ['Backyard', 'Park', '', 'Walk around the block', 'Backyard', 'Library, then the park', 'Playground'];
  const FAITH = [['saint', 'St. Nicholas'], ['scripture', 'Psalm 23'], ['teaching', 'Sharing with others'], ['saint', 'St. Lucy'], ['faith-other', 'Made an Advent wreath'], ['scripture', ''], ['teaching', 'Why we pray'], ['saint', '']];
  const add = (back, what, x) => { const date = day(back), id = `kid-${date}-${what}`; all[id] = {id, type: 'kid', date, what, sign: '', spoken: '', note: '', ...x, updated: 1}; };
  for (let back = 48; back >= 0; back--) {
    const [sign, spoken] = WORDS[back % WORDS.length], [what, note] = FAITH[back % FAITH.length];
    if (back % 9 !== 4) add(back, 'word', {sign, spoken});
    /* Some days have more than one, each saved on its own like the app does now. */
    if (back % 5 === 1) { const id = `kid-${day(back)}-word-more`; all[id] = {id, type: 'kid', date: day(back), what: 'word', sign: '', spoken: ['Ladder', 'Blanket', 'Triangle', 'Whisper'][back % 4], note: '', updated: 1}; }
    if (back && back % 8 !== 5) add(back, 'writing', {});
    if (back && back % 6 !== 5) add(back, 'outside', {note: PLACES[back % PLACES.length]});
    if (back && back % 10 !== 4) add(back, what, {note});
  }
  [['Mama', 1, 1], ['Dada', 1, 1], ['Milk', 1, 0], ['Ball', 0, 1], ['Dog', 1, 1], ['All done', 1, 0], ['Banana', 0, 1]].forEach(([text, signed, spoken], i) => { const id = 'demo-known-' + i; all[id] = {id, type: 'known', sign: signed ? text : '', spoken: spoken ? text : '', updated: 1}; });
  return all;
};

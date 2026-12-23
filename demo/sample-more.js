'use strict';
/* Sample workouts and food for the demo, for the last few weeks up to today. */
DEMO.more = () => {
  const all = {}; let n = 0;
  const day = back => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const add = x => { const id = 'demo-' + String(++n).padStart(4, '0'); all[id] = {id, updated: 1, ...x}; };
  const DONE = [['Walk', 30], ['Strength', 40], ['', 0], ['Run', 25], ['Yoga', 45], ['Walk', 0], ['', 0], ['Stretching', 15], ['Walk', 50]];
  const FOOD = [['Oatmeal with berries', 310], ['Turkey sandwich', 430], ['Chicken and rice', 560], ['Apple', 95], ['Eggs and toast', 340], ['Burrito bowl', 640], ['Salmon salad', 480], ['Yogurt', 140], ['Pancakes', 420], ['Tomato soup', 260], ['Pasta', 610], ['Trail mix', 170]];
  for (let back = 34; back >= 0; back--) {
    const [name, mins] = DONE[back % DONE.length];
    if (name) add({type: 'workout', date: day(back), name, mins});
    if (name && back % 4 === 0 && name !== 'Stretching') add({type: 'workout', date: day(back), name: 'Stretching', mins: 10});
    for (let i = 0; i < (back ? 4 : 2); i++) { const [food, kcal] = FOOD[(back * 4 + i) % FOOD.length]; add({type: 'food', date: day(back), name: food, kcal}); }
  }
  return all;
};

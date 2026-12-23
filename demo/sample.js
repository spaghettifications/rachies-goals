'use strict';
/* Sample weeks for the demo. They always lead up to today, so the tour never looks out of date. */
{
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const dow = new Date().getDay();

/* Groceries total for each past week, in cents, starting with last week.
   Under $100, $90, exactly $100, a little over, way over, on fire ($150+), and one week with no shopping. */
const PAST = [9000, 15420, 10000, 7845, 11260, 9635, 0, 6690, 13175, 8820, 21040, 9999, 4580, 9315];
const FOOD = [['Chicken thighs', 1149], ['Bananas', 189], ['Milk', 389], ['Eggs', 429], ['Strawberries', 499], ['Bread', 349], ['Ground beef', 1299], ['Rice', 649], ['Spinach', 329],
  ['', 700], ['Cheddar', 579], ['Yogurt', 545], ['Apples', 462], ['Salmon', 1487], ['Tortillas', 319], ['Avocados', 398], ['Coffee', 999], ['Cereal', 474], ['Pasta', 228], ['', 415], ['Butter', 527], ['Carrots', 199]];
const HOME = [['Paper towels', 1899], ['Dish soap', 397], ['Shampoo', 749], ['Light bulbs', 1088], ['Trash bags', 1249], ['Birthday card', 499], ['Laundry detergent', 1397], ['', 625], ['Candle', 899]];
const STORES = ['Costco', 'Target', 'Walmart', 'Trader Joe\'s', 'Costco', 'Target'];

function entries() {
  const all = {}; let n = 0, f = 0, h = 0;
  const add = (date, store, kind, name, cents) => { const id = 'demo-' + String(++n).padStart(4, '0'); all[id] = {id, date, store, kind, name, cents, updated: 1}; };
  /* Fill the visits with food that adds up to exactly the total. */
  const food = (visits, total) => {
    const list = [];
    while (total > 0) {
      const [name, price] = FOOD[f++ % FOOD.length];
      if (price + 150 > total) { list.push([total > 700 ? 'Snacks' : 'Fruit', total]); break; }
      list.push([name, price]); total -= price;
    }
    list.forEach(([name, price], i) => { const v = visits[Math.floor(i * visits.length / list.length)]; add(v[0], v[1], 'g', name, price); });
  };
  const other = ([date, store], count) => {
    let sum = 0;
    for (let i = 0; i < count; i++) { const [name, price] = HOME[h++ % HOME.length]; add(date, store, 'o', name, price); sum += price; }
    add(date, store, 't', '', Math.round(sum * .08) + 117);
  };
  for (let i = PAST.length; i > 0; i--) {
    if (!PAST[i - 1]) continue;
    const at = d => day(-dow - 7 * i + d), s = k => STORES[(i + k) % STORES.length];
    const visits = [[at(0), s(0)], [at(3), s(1)], [at(3), s(2)], [at(5), s(3)]].slice(0, PAST[i - 1] > 9500 ? 4 : 2);
    food(visits, PAST[i - 1]);
    visits.forEach((v, k) => { if ((i + k) % 2) other(v, 1 + (i + k) % 3); });
  }
  /* This week: a couple of earlier visits if the week has them, and one today. */
  const before = [];
  if (dow >= 2) before.push([day(-dow), 'Costco']);
  if (dow >= 3) before.push([day(-2), 'Target']);
  if (before.length) { food(before, 4135); other(before[0], 2); }
  add(day(0), 'Walmart', 'g', 'Oranges', 700); add(day(0), 'Walmart', 'g', 'Oatmeal', 389); add(day(0), 'Walmart', 'o', 'Sponges', 347);
  /* Next week: planned ahead. */
  add(day(7 - dow), 'Costco', 'g', 'Party snacks', 1850); add(day(7 - dow), 'Costco', 'o', 'Paper plates', 649);
  return all;
}
window.DEMO = {firstWeek: day(-dow - 7 * PAST.length), week: day(-dow), entries};
}

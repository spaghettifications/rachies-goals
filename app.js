'use strict';
{
/* ---------- Easy things to change ---------- */
const TROPHY = '<i class="trophy"></i>';   // turns and shines; the pictures are trophy-gold.webp and trophy-silver.webp
const PRIZES = {                    // on every finished week: picture, and what a screen reader says
  gold: [TROPHY, 'Gold trophy: everything within the goal'],      // Groceries and Other together at or under the goal
  silver: [TROPHY, 'Silver trophy: groceries within the goal'],   // only Groceries at or under the goal
  over: ['<i class="sad"><s></s><s></s><s></s><s></s></i>', 'Groceries went over the goal']
};
const GOAL = 10000;                 // weekly grocery goal, in cents
const STORES = ['Amazon', 'Costco', "Ridley's", 'Target', 'Walmart', 'WinCo'];   // always offered; stores she types are added to these
const FIRST_WEEK = window.DEMO?.firstWeek || '2026-11-29';    // a Sunday
const BILLS = 14;                   // falling dollar bills; 0 turns them off
/* ------------------------------------------- */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const money = c => '$' + (c / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const plain = c => (c / 100).toFixed(2);

/* ---------- Dates: plain local 'YYYY-MM-DD' strings ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plus = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const weekOf = s => plus(s, -toDate(s).getDay());
const gap = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const longDate = s => { const d = toDate(s); return `${d.toLocaleDateString('en-US', {weekday: 'long'})}, ${d.toLocaleDateString('en-US', {month: 'long'})} ${ord(d.getDate())}`; };
const shortDate = s => toDate(s).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
function dayTitle(s) {
  const n = gap(s, today());
  if (n === 0) return 'Today: ' + longDate(s);
  if (weekOf(s) !== weekOf(today())) return longDate(s);
  if (n < 0) return (n === -1 ? 'Tomorrow' : `In ${WORDS[-n]} Days`) + ': ' + longDate(s);
  return (n === 1 ? 'Yesterday' : WORDS[n] + ' Days Ago') + ': ' + longDate(s);
}
const weekName = w => {
  const n = gap(w, weekOf(today())) / 7, far = Math.abs(n);
  return n === 0 ? 'This Week' : n === 1 ? 'Last Week' : n === -1 ? 'Next Week' : n > 0 ? far + ' Weeks Ago' : `In ${far} Weeks`;
};
const weekSpan = w => [w, plus(w, 6)].map(s => { const d = toDate(s); return d.toLocaleDateString('en-US', {month: 'short'}) + ' ' + ord(d.getDate()); }).join(' - ');
const near = w => Math.abs(gap(w, weekOf(today()))) <= 7;   // this, last or next week
function weekDates(w) {   // 'December 13th - 19th, 2026', naming the second month only when it changes, so it always fits on one line
  const a = toDate(w), b = toDate(plus(w, 6)), month = d => d.toLocaleDateString('en-US', {month: 'long'});
  const newMonth = a.getMonth() !== b.getMonth();
  return `${month(a)} ${ord(a.getDate())} - ${newMonth ? month(b) + ' ' : ''}${ord(b.getDate())}, ${b.getFullYear()}`;
}

/* ---------- Saved data ---------- */
const KEY = window.DEMO ? 'rachies-goals-demo' : 'rachies-goals-v1';   // the demo never touches real items
let db = {entries: {}, visits: {}, dirty: {}, backup: '', synced: 0, waiting: 0};
let saveFailed = false;
try { db = {...db, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) { saveFailed = true; }
const loadDemo = () => { db = {...db, entries: DEMO.entries(), visits: {}, dirty: {}, week: DEMO.week}; save(); };
delete db.undo;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch (e) { saveFailed = true; }
}
if (window.DEMO && db.week !== DEMO.week) loadDemo();   // sample weeks always lead up to today
const live = () => Object.values(db.entries).filter(e => !e.deleted);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const tidy = s => s.trim().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').slice(0, 60);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const label = e => e.kind === 't' ? 'Tax' : e.name || (e.kind === 'g' ? 'Groceries' : 'Other');

function put(list) {
  for (const e of list) {
    const old = db.entries[e.id];
    const stamp = Math.max(Date.now(), (old?.updated || 0) + 1);
    db.entries[e.id] = {...e, updated: stamp};
    db.dirty[e.id] = stamp;
  }
  db.waiting = db.waiting || Date.now();
}
function change(list) { put(list); save(); syncSoon(); }
function sums(from, to) {
  let g = 0, o = 0, n = 0;
  for (const e of live()) if (e.date >= from && e.date <= to) { n++; e.kind === 'g' ? g += e.cents : o += e.cents; }
  return {g, o, t: g + o, n};
}
const weekSums = w => sums(w, plus(w, 6));
function pastStores() {
  const seen = new Map(STORES.map(s => [s.toLowerCase(), s]));
  for (const e of live().sort((a, b) => b.date.localeCompare(a.date) || b.updated - a.updated))
    if (!seen.has(e.store.toLowerCase())) seen.set(e.store.toLowerCase(), e.store);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
/* Stores visited on a day, oldest first, including one just picked with no items yet. */
function storesOn(day) {
  const out = [];
  const add = s => { if (!out.some(x => same(x, s))) out.push(s); };
  (db.visits[day] || []).forEach(add);
  live().filter(e => e.date === day).sort((a, b) => a.id.localeCompare(b.id)).forEach(e => add(e.store));
  return out;
}

/* ---------- Colour: green through exactly the goal, red past it ---------- */
const GREEN = '#0fab3c', RED = '#f01e2c';
const colour = cents => cents <= GOAL ? GREEN : RED;

/* ---------- The face ---------- */
const DROP = 'M0 0C6 9 7 12 7 15A7 7 0 0 1-7 15C-7 12-6 9 0 0Z';
const FLAME = 'M0 0C-17-3-19-20-9-32C-8-25-4-24-4-29C-5-40 0-48 7-54C5-42 18-34 17-17C16-6 10-1 0 0Z';
const flame = (x, y, r, s, delay) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><g class="flick" style="animation-delay:-${delay}s">
  <path d="${FLAME}" fill="#e8261c"/><path d="${FLAME}" fill="#ff8a12" transform="scale(.7)"/><path d="${FLAME}" fill="#ffe04a" transform="scale(.4)"/></g></g>`;
const drop = (x, y, i, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="drip" style="animation-delay:-${i * .55}s" d="${DROP}" fill="#5cc3f5" stroke="#2b8fc7" stroke-width="1.5"/></g>`;
function face(cents) {
  const p = cents / GOAL * 100, ink = '#173d28';
  if (cents <= GOAL) {
    const nervous = p >= 80, w = nervous ? .35 + .65 * clamp((p - 80) / 20) : 0;   // sweat starts at $20 left
    const eye = x => `<g class="blink"><ellipse cx="${x}" cy="84" rx="${7 + w}" ry="${10 + 2 * w}" fill="${ink}"/><circle cx="${x + 2.5}" cy="80" r="2.6" fill="#fff"/></g>`;
    const brow = w && `<g stroke="${ink}" stroke-width="4.5" stroke-linecap="round" opacity="${clamp(w * 2)}"><path d="M61 ${68 + 3 * w}L82 ${68 - 9 * w}M139 ${68 + 3 * w}L118 ${68 - 9 * w}"/></g>`;
    const y = 112, deep = 40 - 14 * w;
    const mouth = !nervous
      ? `<path d="M64 104Q100 113 136 104Q133 150 100 151Q67 150 64 104Z" fill="#5d1230" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="M78 141Q100 122 122 141Q113 149 100 149Q87 149 78 141Z" fill="#ff7d92"/>`
      : w < .6
      ? `<path d="M68 ${y}Q100 ${y + deep} 132 ${y}" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>`
      : `<path d="M66 ${y}Q100 ${y + 8} 134 ${y}Q130 ${y + 28} 100 ${y + 29}Q70 ${y + 28} 66 ${y}Z" fill="#fff" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="M70 ${y + 14}q7.5 6 15 2t15 2t15-2t15-2M85 ${y + 5}v20M100 ${y + 5}v23M115 ${y + 5}v20" fill="none" stroke="${ink}" stroke-width="2.5"/>`;
    const n = !nervous ? 0 : p >= 94 ? 3 : p >= 87 ? 2 : 1;
    return `<ellipse cx="54" cy="108" rx="10" ry="7" fill="#ff9dbb" opacity=".7"/><ellipse cx="146" cy="108" rx="10" ry="7" fill="#ff9dbb" opacity=".7"/>${brow || ''}${eye(74)}${eye(126)}${mouth}${[[146, 48], [50, 50], [158, 74]].slice(0, n).map((d, i) => drop(d[0], d[1], i)).join('')}`;
  }
  const t = clamp((p - 100) / 50), fire = p >= 150, r = 17 + 5 * t;
  const eye = x => `<circle cx="${x}" cy="84" r="${r}" fill="#fff" stroke="${ink}" stroke-width="4"/><g class="dart">${fire ? `<g transform="translate(${x} 98) scale(.5)"><g class="flick"><path d="${FLAME}" fill="#e8261c"/><path d="${FLAME}" fill="#ffb01f" transform="scale(.6)"/></g></g>` : `<circle cx="${x}" cy="84" r="${8 - 3 * t}" fill="${ink}"/>`}</g>`;
  const mouth = t < .4
    ? `<path d="M70 130q7.5-11 15 0t15 0t15 0t15 0" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<ellipse cx="100" cy="134" rx="${15 + 8 * t}" ry="${9 + 10 * t}" fill="#5d1230" stroke="${ink}" stroke-width="4"/><ellipse cx="100" cy="${138 + 7 * t}" rx="${8 + 4 * t}" ry="5" fill="#ff7d92"/>`;
  return `<g class="shake" style="--a:${1 + 3.5 * t};--d:${(1.5 - 1.05 * t).toFixed(2)}s;--d2:${(.5 - .36 * t).toFixed(2)}s">
    <path d="M56 ${62 - 4 * t}L82 ${50 - 6 * t}M144 ${62 - 4 * t}L118 ${50 - 6 * t}" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
    ${eye(72)}${eye(128)}${mouth}</g>
    ${[[152, 44], [46, 46], [40, 100], [160, 100]].slice(0, fire ? 2 : 2 + Math.round(2 * t)).map((d, i) => drop(d[0], d[1], i, 1)).join('')}
    ${t >= .5 && !fire ? [[60, -8], [100, -16], [140, -8]].map((d, i) => `<circle class="puff" style="animation-delay:-${i * .45}s" cx="${d[0]}" cy="${d[1]}" r="9" fill="#a9b8ad"/>`).join('') : ''}`;
}
const LEN = 2 * Math.PI * 86;
function drawRing(svg, cents) {
  if (!svg.firstChild) svg.innerHTML = `<g class="fl"></g><circle cx="100" cy="100" r="86" fill="#fff"/><circle class="track" cx="100" cy="100" r="86" fill="none" stroke-width="16"/><circle class="in" cx="100" cy="100" r="77" fill="none" stroke-width="2"/><circle class="in" cx="100" cy="100" r="95" fill="none" stroke-width="2"/><circle class="fill" cx="100" cy="100" r="86" fill="none" stroke-width="16" stroke-linecap="round" transform="rotate(-90 100 100)" stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}"/><g class="fc"></g>`;
  const fill = svg.querySelector('.fill'), fire = cents >= GOAL * 1.5;
  fill.getBoundingClientRect();
  fill.style.strokeDashoffset = LEN * (1 - clamp(cents / GOAL));
  fill.style.opacity = cents ? 1 : 0;
  if (svg.dataset.cents !== String(cents)) {
    svg.dataset.cents = cents;
    svg.querySelector('.fc').innerHTML = face(cents);
    svg.classList.toggle('fire', fire);
    svg.querySelector('.fl').innerHTML = fire ? Array.from({length: 18}, (_, i) => {
      const a = i * 20, k = a * Math.PI / 180, turn = a > 180 ? a - 360 : a;
      return flame((100 + 90 * Math.sin(k)).toFixed(1), (100 - 90 * Math.cos(k)).toFixed(1), (turn * .55).toFixed(0), (.95 + .3 * (i % 3) / 2).toFixed(2), (i * .13 % .5).toFixed(2));
    }).join('') : '';
  }
  svg.setAttribute('aria-label', fire ? 'Face on fire' : cents > GOAL ? 'Worried face' : 'Smiling face');
}
const leftText = c => c <= GOAL ? [money(GOAL - c), 'Left for the Week'] : [money(c - GOAL), 'Over for the Week'];

/* ---------- What is on screen ---------- */
const st = {view: 'home', week: weekOf(today()), day: today(), store: '', now: today()};
const blank = () => { st.kind = 'g'; st.amount = st.name = st.tax = st.err = st.typed = ''; st.taxOpen = st.picking = st.daysOpen = false; };
blank();
const isNow = () => st.week === weekOf(today());

function draw() {
  for (const v of ['home', 'add', 'weeks']) $(v).hidden = st.view !== v;
  document.documentElement.style.setProperty('--c', colour(weekSums(st.week).g));
  ({home: drawHome, add: drawAdd, weeks: drawWeeks})[st.view]();
}
function go(view) { st.view = view; draw(); if (view !== 'weeks') scrollTo(0, 0); }

/* The two big faces: groceries alone race for the silver trophy, everything together for the gold.
   All of it follows the current total, so taking an item off can win a trophy back. */
const METERS = [['silver', 'Groceries Only', 'g'], ['gold', 'Everything', 't']];
const CROSS = '<svg class="cross" viewBox="0 0 100 100" aria-hidden="true"><path d="M16 16 84 84M84 16 16 84" stroke="#fff" stroke-width="25" stroke-linecap="round"/><path d="M16 16 84 84M84 16 16 84" stroke="#e8101f" stroke-width="16" stroke-linecap="round"/></svg>';
function meterNote(prize, silver, gold, past) {
  if (prize === 'gold') return gold ? (past ? 'You won gold!' : '$100 or less wins gold') : past ? 'Missed gold' : 'Gold is out of reach';
  if (!silver) return past ? 'Missed silver' : 'Silver is out of reach';
  return gold ? (past ? 'Under $100 too!' : '$100 or less wins silver') : past ? 'You won silver!' : 'You can still win silver!';
}
function drawMeters(w) {
  const silver = w.g <= GOAL, gold = w.t <= GOAL, past = st.week < weekOf(today()) && w.n > 0, box = $('duo');
  if (!box.firstChild) box.innerHTML = METERS.map(([prize, name]) => `<div class="meter ${prize}"><div class="cup">${TROPHY}</div><h2>${name}</h2><p></p><svg class="ring" viewBox="0 0 200 200" role="img"></svg><b></b></div>`).join('');
  METERS.forEach(([prize, , key], i) => {
    const m = box.children[i], cents = w[key], out = cents > GOAL, cup = m.querySelector('.cup');
    m.style.setProperty('--c', colour(cents));
    if (m.classList.toggle('out', out) !== !!cup.querySelector('.cross')) out ? cup.insertAdjacentHTML('beforeend', CROSS) : cup.querySelector('.cross').remove();
    m.querySelector('p').textContent = meterNote(prize, silver, gold, past);
    m.querySelector('p').classList.toggle('go', !out && (!gold || past));
    m.querySelector('b').innerHTML = `${money(Math.abs(GOAL - cents))}<small>${out ? 'over' : 'left'}</small>`;
    drawRing(m.querySelector('.ring'), cents);
  });
  /* The card opens and closes in app.css, and the faces stay centered in whatever room is left.
     It only moves when this week's items change, not when she looks at another week. */
  const lost = $('lost'), still = lost.dataset.week !== st.week;
  lost.dataset.week = st.week;
  lost.classList.toggle('still', still);
  lost.getBoundingClientRect();   // starts from how it last looked, even if that was before the add screen
  if (!silver) lost.innerHTML = lost.innerHTML || `<div><section>${PRIZES.over[0]}<p></p></section></div>`;
  if (!silver) lost.querySelector('p').innerHTML = `<b>Boo-hoo! Both trophies got away.</b>${isNow() ? 'A fresh start comes Sunday.' : ''}`;
  lost.getBoundingClientRect();
  lost.classList.toggle('on', !silver);
}

function drawHome() {
  const w = weekSums(st.week), now = isNow();
  $('demo').hidden = !window.DEMO;
  $('demo').innerHTML = window.DEMO ? `Demo<button class="link" data-act="sky">Sky: ${Weather.previewName()}</button><button class="link" data-act="reset">Start Demo Over</button>` : '';
  $('add-item').textContent = '+ Add Item For ' + (near(st.week) ? weekName(st.week) : weekSpan(st.week));
  $('past').hidden = now;
  $('past').innerHTML = now ? '' : `<div><b>${weekName(st.week)}</b>${shortDate(st.week)} to ${shortDate(plus(st.week, 6))}</div><button class="pill" data-act="thisweek">This Week</button>`;
  drawMeters(w);
  $('pastlist').innerHTML = now ? '' : daysWithItems().map(x => daySection(x)).join('');
  const late = db.backup && db.waiting && Date.now() - db.waiting > 2 * 864e5;
  $('warn').hidden = !(saveFailed || late);
  $('warn').textContent = saveFailed ? "This phone can't save right now, so new items may be lost." : 'Backup has not gone through in a few days.';
}

const daysWithItems = () => [...new Set(live().filter(e => weekOf(e.date) === st.week).map(e => e.date))].sort().reverse();
const itemsOf = (day, store) => live().filter(e => e.date === day && same(e.store, store)).sort((a, b) => (a.kind === 't') - (b.kind === 't') || a.id.localeCompare(b.id));
const itemRow = e => `<button class="item" data-act="edit" data-id="${esc(e.id)}"><span>${esc(label(e))}${e.kind === 't' ? '<small>Counts in Other</small>' : e.kind === 'o' && e.name ? '<small>Other</small>' : ''}</span><b>${money(e.cents)}</b></button>`;
function storeCard(day, store, form = '') {
  const at = `data-day="${day}" data-store="${esc(store)}"`;
  return `<section class="store"><header><button class="name" data-act="rename" ${at} aria-label="Rename ${esc(store)}"><h3>${esc(store)}</h3></button>${form ? '' : `<button class="link" data-act="here" ${at}>+ Add</button>`}</header>${form || itemsOf(day, store).map(itemRow).join('')}</section>`;
}
const daySection = day => `<h2 class="day old">${dayTitle(day)}</h2>${storesOn(day).filter(s => itemsOf(day, s).length).map(s => storeCard(day, s)).join('')}`;

/* Under the form: everything in the week, last added first. Ids start with the time an item was added, so editing one doesn't move it. */
function recentList() {
  const list = live().filter(e => weekOf(e.date) === st.week).sort((a, b) => b.id.localeCompare(a.id));
  const when = d => d === today() ? 'Today' : toDate(d).toLocaleDateString('en-US', {weekday: 'long'});
  return !list.length ? '' : `<section class="store recent"><header><h3>${isNow() ? "This Week's Items" : 'Items That Week'}</h3></header>${list.map((e, i) =>
    `<button class="item" data-act="edit" data-id="${esc(e.id)}"><span>${esc(label(e))}${i ? '' : '<em>Most Recent</em>'}<small>${esc(e.store)}, ${when(e.date)}${e.kind === 't' ? ', counts in Other' : e.kind === 'o' && e.name ? ', Other' : ''}</small></span><b>${money(e.cents)}</b></button>`).join('')}</section>`;
}

const kindButtons = (k, act) => `<div class="kind" role="group" aria-label="Type">${[['g', 'Groceries'], ['o', 'Other']].map(([v, n]) => `<button type="button" data-act="${act}" data-k="${v}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`;
const moneyField = (id, v, text) => `<label for="${id}">${text} <em>*</em><span class="money"><input id="${id}" inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="10" value="${esc(v)}" aria-required="true"></span></label>`;
const nameField = (id, v) => `<label for="${id}"><i>Optional</i><input id="${id}" autocomplete="off" autocapitalize="words" maxlength="60" placeholder="Item name" value="${esc(v)}"></label>`;
const TAXNOTE = '<p class="note">Tax goes into your <b>Other</b> total, not Groceries.</p>';
const errLine = () => st.err ? `<p class="err" role="alert">${esc(st.err)}</p>` : '';

function addForm() {
  if (st.taxOpen) return `<form data-form="tax">${moneyField('tax', st.tax, 'Tax on the receipt')}${TAXNOTE}${errLine()}<div class="two"><button type="button" class="pill" data-act="notax">Cancel</button><button class="main s">Add Tax</button></div></form>`;
  return `<form data-form="item">${kindButtons(st.kind, 'kind')}${moneyField('amount', st.amount, 'Price')}${nameField('name', st.name)}${errLine()}<button class="main s">Add</button></form>
    <button class="link" data-act="tax" style="margin-top:8px">Done here? Add the receipt's tax</button>`;
}
const picks = () => pastStores().filter(s => s.toLowerCase().includes(tidy(st.typed).toLowerCase())).map(s => `<li><button type="button" data-act="pick" data-store="${esc(s)}">${esc(s)}</button></li>`).join('');
const askStore = () => st.day > today() ? 'What Store Are You Going To?' : st.day < today() ? 'What Store Were You At?' : 'What Store Are You At?';
const storeForm = () => `<section class="store"><form data-form="store" style="border:0"><label for="store">${askStore()}<input id="store" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="60" placeholder="Type a store" value="${esc(st.typed)}"></label><ul class="pick" id="picks">${picks()}</ul><button class="main s">Done</button></form></section>`;

function drawAdd() {
  const w = weekSums(st.week), [a, b] = leftText(w.g), stores = storesOn(st.day);
  if (!stores.some(s => same(s, st.store))) st.store = stores.at(-1) || '';
  const box = $('add');
  if (!box.firstChild) box.innerHTML = '<div class="bar"><div class="top"><button class="pill" data-act="home" id="add-back">Back</button><div class="mini"><span id="ml"></span><svg id="mr" class="ring" viewBox="0 0 200 200" role="img"></svg></div></div><h2 class="wk" id="wk"></h2><h2 class="day" id="dayt"></h2></div><div id="ab"></div>';
  $('ml').innerHTML = `${a}<br><small>${b}</small>`;
  drawRing($('mr'), w.g);
  const isToday = st.day === today(), title = dayTitle(st.day);
  $('wk').innerHTML = `<b>${weekName(st.week)}:</b> ${weekSpan(st.week)}`;
  $('dayt').textContent = title; $('dayt').style.setProperty('--n', title.length);   // sized to stay on one line
  const chips = Array.from({length: 7}, (_, i) => plus(st.week, i)).map(d => `<button data-act="day" data-day="${d}" class="${d === st.day ? 'on' : ''}" aria-pressed="${d === st.day}"><small>${toDate(d).toLocaleDateString('en-US', {weekday: 'short'})}</small>${toDate(d).getDate()}</button>`).join('');
  $('ab').innerHTML = `${st.daysOpen ? `<div class="days">${chips}</div>` : '<div class="mid"><button class="pill" data-act="days">Different day?</button></div>'}
    ${st.store && !st.picking ? storeCard(st.day, st.store, addForm()) : ''}
    ${st.picking ? storeForm() : `<button class="big" data-act="newstore">${!stores.length ? askStore() : isToday ? 'Going to Another Store Today?' : 'Add Another Store'}</button>`}
    ${recentList()}`;
}

let seen = null, lit = null;
function drawWeeks() {
  /* Newest first, starting with next week. Anything saved further ahead stays saved and shows up when its week gets close. */
  const now = weekOf(today());
  let html = '';
  for (let w = plus(now, 7); w >= FIRST_WEEK; w = plus(w, -7)) {
    const s = weekSums(w), prize = w < now && s.n > 0 ? (s.t <= GOAL ? 'gold' : s.g <= GOAL ? 'silver' : 'over') : '';
    const long = [s.g, s.o, s.t].some(c => c >= 100000) ? ' long' : '';
    html += `<button class="week${w === now ? ' now' : w > now ? ' next' : ''}${prize ? ' ' + prize : ''}" data-act="week" data-week="${w}">${prize === 'gold' || prize === 'silver' ? '<span class="shine"><u></u><u></u><u></u></span>' : ''}
      <div class="tags"><em class="${w < now ? 'ago' : ''}">${weekName(w)}</em>${prize ? `<span class="prize" role="img" aria-label="${PRIZES[prize][1]}">${PRIZES[prize][0]}</span>` : ''}</div>
      <div class="mo">${weekDates(w)}</div>
      <div class="nums${long}"><div><b><i style="background:${colour(s.g)}">${money(s.g)}</i></b><span>Groceries</span></div><div><b>${money(s.o)}</b><span>Other</span></div><div><b>${money(s.t)}</b><span>Total</span></div></div></button>`;
  }
  $('weeks').innerHTML = `<div class="bar"><div class="top"><button class="pill" data-act="thisweek">Back</button><h2>All Weeks</h2><span class="gap"></span></div></div>${html}<button class="main jump" id="jump" data-act="jump" hidden>Back to This Week</button>`;
  const here = $('weeks').querySelector('.now');
  seen?.disconnect();
  seen = new IntersectionObserver(([e]) => { if ($('jump')) $('jump').hidden = e.isIntersecting || st.view !== 'weeks'; });
  seen.observe(here);
  lit?.disconnect();
  lit = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('lit', e.isIntersecting)), {rootMargin: '80px'});
  $('weeks').querySelectorAll('.week').forEach(w => lit.observe(w));
}

/* For the Budgeting button on the opening screen (more.js), so its face always matches the ones in here. */
window.Budget = {GOAL, money, colour, drawRing, drop, week: () => weekSums(weekOf(today()))};

/* ---------- Pop-ups ---------- */
let ed = null;
function openDialog(html, focus) { $('dlg').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); if (focus) $(focus)?.focus(); }
function drawEdit() {
  openDialog(`<h2>${ed.kind === 't' ? 'Edit Tax' : 'Edit Item'}</h2><form data-form="edit">${ed.kind === 't' ? '' : kindButtons(ed.kind, 'ekind')}${moneyField('eamount', ed.amount, ed.kind === 't' ? 'Tax on the receipt' : 'Price')}${ed.kind === 't' ? TAXNOTE : nameField('ename', ed.name)}<p class="err" id="eerr" role="alert"></p><div class="two"><button type="button" class="del" data-act="delete">Delete</button><button class="main s">Save</button></div><button type="button" class="link" data-act="close">Cancel</button></form>`);
}
const wxRow = () => `<div class="wx"><h2>Weather</h2><p>${Weather.isOn() ? 'Your weather is showing in the background.' : 'The weather background is off.'}</p><button class="pill" data-act="${Weather.isOn() ? 'wxoff' : 'wxon'}">${Weather.isOn() ? 'Turn Weather Off' : 'Turn Weather On'}</button><p><a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a></p></div>`;
/* Backup Data opens from the opening screen (more.js) and covers every part of the app. window.Extra is more.js's share of it. */
function drawBackup(msg = '') {
  if (window.DEMO) return openDialog('<h2>Backup Data</h2><form><p>In the real app, this shows when Budgeting, Exercise and Kids were last backed up. The demo has nothing to back up.</p><button type="button" class="pill" data-act="close">Close</button></form>' + wxRow());
  const on = db.backup;
  const when = db.synced ? new Date(db.synced).toLocaleString('en-US', {weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : '';
  const parts = [['Budgeting', Object.keys(db.dirty).length], ...(window.Extra?.waiting() || [])], late = parts.some(x => x[1]);
  const list = on && when ? `<ul class="parts">${parts.map(([name, n]) => `<li><b>${name}</b><span class="${n ? 'late' : ''}">${n ? `${n} waiting` : 'Backed up'}</span></li>`).join('')}</ul>` : '';
  openDialog(`<h2>Backup Data</h2><form data-form="backup"><p>${on ? (when ? (late ? `The last backup was ${when}. Some things are still waiting.` : `Everything was last backed up ${when}.`) : 'Backup is set up but has not gone through yet.') : 'Backup is not set up yet. Everything is saved on this phone only.'}</p>${list}
    <label for="blink">${on ? 'Backup link' : 'Paste the backup link'}<input id="blink" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(on)}"></label>
    <p class="err" role="alert">${esc(msg)}</p><div class="two"><button type="button" class="pill" data-act="close">Close</button><button class="main s" style="background:var(--deep)">${on ? 'Back Up Now' : 'Turn On'}</button></div></form>` + wxRow());
}

/* ---------- Taps and typing ---------- */
function cents(text) {
  const s = text.replace(/[$,\s]/g, '');
  if (!/^(\d{1,5}(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return 0;
  return Math.round(parseFloat(s) * 100);
}
const NEED = 'Type a price, like 7 or 7.25.';
function chooseStore(name) {
  name = tidy(name);
  if (!name) { $('store')?.focus(); return; }
  name = [...storesOn(st.day), ...pastStores()].find(s => same(s, name)) || name;
  db.visits = {[st.day]: [...storesOn(st.day).filter(s => !same(s, name)), name]};
  save(); const keep = st.daysOpen; blank(); st.daysOpen = keep; st.store = name; draw(); $('amount')?.focus();
}
const acts = {
  back() { isNow() ? window.Extra.start() : acts.weeks(); },   // from this week to the opening screen, from any other week to the list
  weeks() { st.view = 'weeks'; draw(); scrollTo(0, 0); if (!isNow()) document.querySelector(`[data-week="${st.week}"]`)?.scrollIntoView({block: 'center'}); },
  home() { blank(); go('home'); },
  jump() { document.querySelector('.week.now').scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); },
  thisweek() { st.week = weekOf(today()); go('home'); },
  week(b) { st.week = b.dataset.week; go('home'); },
  add() {
    blank(); st.store = '';
    st.day = isNow() ? today() : daysWithItems()[0] || st.week;
    st.daysOpen = !isNow(); go('add');
  },
  days() { st.daysOpen = true; draw(); },
  day(b) { blank(); st.daysOpen = true; st.day = b.dataset.day; st.store = ''; draw(); },
  here(b) { blank(); st.day = b.dataset.day; st.week = weekOf(st.day); st.store = b.dataset.store; st.daysOpen = !isNow(); go('add'); $('amount')?.focus(); },
  newstore() { st.picking = true; st.typed = ''; st.err = ''; draw(); $('store').focus(); },
  pick(b) { chooseStore(b.dataset.store); },
  kind(b) { st.kind = b.dataset.k; draw(); $('amount').focus(); },
  tax() { st.taxOpen = true; st.err = ''; draw(); $('tax').focus(); },
  notax() { st.taxOpen = false; st.err = st.tax = ''; draw(); },
  edit(b) { const e = db.entries[b.dataset.id]; ed = {...e, amount: plain(e.cents)}; drawEdit(); },
  ekind(b) { ed.amount = $('eamount').value; ed.name = $('ename').value; ed.kind = b.dataset.k; drawEdit(); },
  delete() { const e = db.entries[ed.id]; change([{...e, deleted: true}]); acts.close(); draw(); },
  rename(b) { ed = {day: b.dataset.day, store: b.dataset.store}; openDialog(`<h2>Edit Store</h2><form data-form="rename"><label for="sname">Store name<input id="sname" autocomplete="off" autocapitalize="words" maxlength="60" value="${esc(ed.store)}"></label><div class="two"><button type="button" class="pill" data-act="close">Cancel</button><button class="main s">Save</button></div></form>`); },
  close() { $('dlg').close(); },
  tobackup() { drawBackup(); },
  sky() { Weather.next(); draw(); },
  async wxon(b) {
    b.disabled = true; b.textContent = 'One sec';
    st.wx = await Weather.turnOn();
    drawBackup(st.wx);
  },
  wxoff() { Weather.turnOff(); drawBackup(); },
  reset() { loadDemo(); acts.thisweek(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) acts[b.dataset.act](b);
  else if (e.target === $('dlg')) $('dlg').close();
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'amount' || id === 'name' || id === 'tax') st[id] = e.target.value;
  if (id === 'store') { st.typed = e.target.value; $('picks').innerHTML = picks(); }
});
const forms = {
  store() { chooseStore($('store').value); },
  item() {
    const c = cents(st.amount);
    if (!c) { st.err = NEED; draw(); $('amount').focus(); return; }
    const e = {id: newId(), date: st.day, store: st.store, kind: st.kind, name: tidy(st.name), cents: c};
    change([e]); acts.home();   // straight back to the two faces
  },
  tax() {
    const c = cents(st.tax);
    if (!c) { st.err = 'Type the tax amount, like 2.15.'; draw(); $('tax').focus(); return; }
    change([{id: newId(), date: st.day, store: st.store, kind: 't', name: '', cents: c}]);
    acts.home();
  },
  edit() {
    const c = cents($('eamount').value), was = db.entries[ed.id];
    if (!c) { $('eerr').textContent = NEED; $('eamount').focus(); return; }
    const e = {...was, kind: ed.kind, cents: c, name: $('ename') ? tidy($('ename').value) : ''};
    if (e.kind !== was.kind || e.cents !== was.cents || e.name !== was.name) change([e]);
    acts.close(); draw();
  },
  rename() {
    const name = tidy($('sname').value), {day, store} = ed;
    if (!name) { $('sname').focus(); return; }
    const list = itemsOf(day, store).map(e => ({...e, store: name}));
    if (db.visits[day]) db.visits[day] = db.visits[day].map(s => same(s, store) ? name : s);
    if (same(st.store, store)) st.store = name;
    if (list.length && name !== store) change(list); else save();
    acts.close(); draw();
  },
  async backup() {
    const u = $('blink').value.trim();
    if (!okLink(u)) { drawBackup("That doesn't look like the backup link. It starts with https://script.google.com and ends with /exec."); return; }
    connect(u);
    const [ok, rest] = await Promise.all([sync(), window.Extra?.sync() ?? 'ok']);
    if ($('blink')) drawBackup(!ok || rest === 'failed' ? "Couldn't reach the backup. Check the signal and try again." : rest === 'old' ? 'The backup script in the Google Sheet needs its update.' : '');
    if (ok) { draw(); window.Extra?.draw(); }
  }
};
document.addEventListener('submit', e => { e.preventDefault(); forms[e.target.dataset.form]?.(); });

/* ---------- Backup: a private Google Sheet, through its own script link ---------- */
const okLink = u => /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(u);
function connect(u) {
  if (db.backup === u) return;
  db.backup = u; db.synced = 0; db.waiting = Date.now();
  for (const e of Object.values(db.entries)) db.dirty[e.id] = e.updated;   // a new backup gets everything
  save();
}
let timer = 0, running = null;
function syncSoon() { clearTimeout(timer); timer = setTimeout(sync, 1200); }
function sync() { return running ||= doSync().finally(() => running = null); }
async function doSync() {
  if (!db.backup) return false;
  const sent = {...db.dirty}, stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    const r = await fetch(db.backup, {method: 'POST', body: JSON.stringify({entries: Object.keys(sent).map(id => db.entries[id]).filter(Boolean)}), signal: stop.signal});
    const got = await r.json();
    if (!got.ok || !Array.isArray(got.entries)) throw 0;
    let fresh = false;
    for (const e of got.entries) {
      if (!e || !e.id || !/^\d{4}-\d\d-\d\d$/.test(e.date) || !Number.isInteger(e.cents) || !'got'.includes(e.kind)) continue;
      const mine = db.entries[e.id];
      if (!mine || e.updated > mine.updated) { db.entries[e.id] = {id: String(e.id), date: e.date, store: String(e.store), kind: e.kind, name: String(e.name || ''), cents: e.cents, deleted: !!e.deleted, updated: +e.updated}; fresh = true; }
    }
    for (const id in sent) if (db.dirty[id] === sent[id]) delete db.dirty[id];
    db.synced = Date.now(); db.waiting = Object.keys(db.dirty).length ? Date.now() : 0;
    save();
    if (db.waiting) syncSoon();
    if (fresh && !document.activeElement?.matches('input')) draw();
    return true;
  } catch (e) { return false; } finally { clearTimeout(t); }
}

/* ---------- Falling dollar bills ---------- */
const BILL = `<svg viewBox="0 0 120 56"><rect x="1.5" y="1.5" width="117" height="53" rx="6" fill="#a9dcae" stroke="#5fae6b" stroke-width="3"/><rect x="8" y="8" width="104" height="40" rx="4" fill="none" stroke="#5fae6b" stroke-width="2"/><g fill="#3f8f4e" font-family="system-ui,sans-serif" font-weight="800" font-size="17"><text x="14" y="34">$</text><text x="96" y="34">$</text></g><circle cx="60" cy="28" r="18" fill="#ffd93b" stroke="#e0a90a" stroke-width="2"/><circle cx="54" cy="24" r="2.6" fill="#5a3d00"/><circle cx="66" cy="24" r="2.6" fill="#5a3d00"/><path d="M51 31Q60 41 69 31" fill="none" stroke="#5a3d00" stroke-width="2.6" stroke-linecap="round"/></svg>`;
$('bills').innerHTML = Array.from({length: BILLS}, (_, i) => {
  const t = 11 + (i * 5) % 9;   // seconds to fall; the negative delay starts each bill part-way down
  return `<i style="--x:${(i * 37) % 92 - 4}%;--w:${54 + (i * 13) % 30}px;--t:${t}s;--s:${(1.6 + (i % 5) * .35).toFixed(2)}s;animation-delay:-${(i * 7.3 % t).toFixed(1)}s">${BILL}</i>`;
}).join('');

/* ---------- Start ---------- */
function wake() {
  if (st.now !== today()) {                       // a new day (or week) began while the app was open
    const wasNow = st.week === weekOf(st.now), wasToday = st.day === st.now;
    st.now = today();
    if (wasNow) st.week = weekOf(st.now);
    if (wasToday && !$('add').hidden && wasNow) { st.day = st.now; st.store = ''; }
    draw();
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); sync(); Weather.refresh(); } });
addEventListener('online', () => { sync(); Weather.refresh(); });
setInterval(() => { if (!document.hidden) Weather.refresh(); }, 5 * 60e3);
setInterval(wake, 30000);
/* A link ending in #backup=<script id> turns the backup on by itself. */
const id = location.hash.match(/^#backup=([\w-]{20,})$/)?.[1];
if (id && !db.backup && !window.DEMO) connect(`https://script.google.com/macros/s/${id}/exec`);
draw(); sync(); Weather.start();
navigator.storage?.persist?.().catch(() => {});
try { navigator.serviceWorker?.register(window.DEMO ? '../sw.js' : 'sw.js').catch(() => {}); } catch (e) { /* works without it, just not offline */ }
}

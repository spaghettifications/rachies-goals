'use strict';
/* The opening screen and Exercise. Budgeting is app.js, which knows nothing about this file.
   Buttons here use data-go, because app.js answers every data-act. */
{
/* ---------- Easy things to change ---------- */
const NAME = 'Rachie';
const MOVES = [   // id, name, picture, color. Keep an id once it's in use, because saved workouts point to it.
  ['treadmill', 'Treadmill', '🏃‍♀️', '#ffc2e2'],
  ['walk', 'Walk Outside', '🌳', '#b9efbf'],
  ['hike', 'Hike', '🥾', '#ffd9a0'],
  ['other', 'Other', '🤸‍♀️', '#b8dcff']
];
const QUICK = [15, 30, 45, 60];       // minutes she can tap instead of typing
const PRIZE = '🏆💪';                 // on every day with a workout, the same as good weeks in Budgeting
const FALLING = ['👟', '💪', '🏆', '💜', '⭐'];
/* ------------------------------------------- */

const HERE = new URL('.', document.currentScript.src).href;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tidy = s => s.trim().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').slice(0, 60);
const comma = n => n.toLocaleString('en-US');
const many = (n, word) => `${comma(n)} ${word}${n === 1 ? '' : 's'}`;

/* ---------- Dates: plain local 'YYYY-MM-DD' strings, the same as Budgeting ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plus = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const weekOf = s => plus(s, -toDate(s).getDay());
const gap = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const say = (s, o) => toDate(s).toLocaleDateString('en-US', o);
const dayTitle = s => ({0: 'Today: ', 1: 'Yesterday: '}[gap(s, today())] || '') + say(s, {weekday: 'long', month: 'long', day: 'numeric'});
const weekName = w => { const n = gap(w, weekOf(today())) / 7; return n === 0 ? 'This Week' : n === 1 ? 'Last Week' : n + ' Weeks Ago'; };

/* ---------- Saved data: its own place on the phone, apart from the Budgeting items ----------
   items: {id, type: 'workout', date, move (an id from MOVES), name, mins (0 if not given), updated, deleted} */
const KEY = window.DEMO ? 'rachies-goals-exercise-demo' : 'rachies-goals-exercise-v1';
const BUDGET = window.DEMO ? 'rachies-goals-demo' : 'rachies-goals-v1';
let db = {items: {}, dirty: {}, link: '', synced: 0, oldScript: false};
let saveFailed = false;
try { db = {...db, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) { saveFailed = true; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch (e) { saveFailed = true; } }
const loadDemo = () => { db = {...db, items: DEMO.workouts(), dirty: {}, week: DEMO.week}; save(); };
if (window.DEMO && db.week !== DEMO.week) loadDemo();

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const live = () => Object.values(db.items).filter(x => x.type === 'workout' && !x.deleted);
const on = day => live().filter(x => x.date === day);
const moveOf = x => MOVES.find(m => m[0] === x.move) || MOVES.at(-1);
const minutes = list => list.reduce((n, x) => n + x.mins, 0);
const totals = list => many(list.length, 'workout') + (minutes(list) ? `, ${many(minutes(list), 'minute')}` : '');
function put(x) {
  const stamp = Math.max(Date.now(), (db.items[x.id]?.updated || 0) + 1);
  db.items[x.id] = {...x, updated: stamp};
  db.dirty[x.id] = stamp;
  save(); syncSoon();
}
const budgetData = () => { try { return JSON.parse(localStorage.getItem(BUDGET) || '{}'); } catch (e) { return {}; } };

/* ---------- Screens ---------- */
const st = {tab: 'start', now: today(), fresh: ''};
$('home').insertAdjacentHTML('beforebegin', '<main id="start" class="screen more" hidden></main><main id="exercise" class="screen more" hidden></main>');
document.body.insertAdjacentHTML('beforeend', '<div id="fun" aria-hidden="true"></div><dialog id="pop" class="more pop"></dialog>');
document.querySelector('#home h1').insertAdjacentHTML('beforeend', '<button id="to-start" data-go="start" aria-label="Back to the opening screen"><span><svg viewBox="0 0 24 24" fill="none" stroke="#1f6b3d" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11.5 12 4l9 7.5M6 10v10h12V10"/></svg></span></button>');
$('fun').innerHTML = Array.from({length: 12}, (_, i) => {
  const t = 12 + (i * 5) % 9;
  return `<i style="--x:${(i * 37) % 92}%;--t:${t}s;--s:${(1.6 + (i % 5) * .35).toFixed(2)}s;animation-delay:-${(i * 7.3 % t).toFixed(1)}s"><span>${FALLING[i % FALLING.length]}</span></i>`;
}).join('');

function open(tab) { st.tab = tab; draw(); scrollTo(0, 0); if (tab === 'start') sync(); }
function draw() {
  document.body.dataset.tab = st.tab;
  for (const t of ['start', 'exercise']) $(t).hidden = st.tab !== t;
  ({start: drawStart, exercise: drawExercise})[st.tab]?.();
}
const warnings = () => (saveFailed ? '<p class="note warn">This phone can\'t save right now, so new workouts may be lost.</p>' : '') +
  (db.oldScript ? '<p class="note warn">Workouts are saved on this phone, but not backed up yet. The backup script in the Google Sheet needs its update.</p>' : '');

const FACE = (x, y) => `<g class="blink" fill="#173d28"><ellipse cx="${x - 11}" cy="${y}" rx="4" ry="5.5"/><ellipse cx="${x + 11}" cy="${y}" rx="4" ry="5.5"/></g><path d="M${x - 12} ${y + 9}Q${x} ${y + 12} ${x + 12} ${y + 9}Q${x + 10} ${y + 24} ${x} ${y + 24}Q${x - 10} ${y + 24} ${x - 12} ${y + 9}Z" fill="#5d1230"/><path d="M${x - 6} ${y + 20}Q${x} ${y + 15} ${x + 6} ${y + 20}Q${x} ${y + 26} ${x - 6} ${y + 20}Z" fill="#ff7d92"/><g fill="#ff7fae" opacity=".7"><ellipse cx="${x - 21}" cy="${y + 9}" rx="5" ry="3.5"/><ellipse cx="${x + 21}" cy="${y + 9}" rx="5" ry="3.5"/></g>`;
const BUDDY = {
  budget: `<svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="70" cy="113" rx="40" ry="5" fill="#0002"/><g class="hop"><g fill="none" stroke="#2f8f45" stroke-width="6" stroke-linecap="round"><path d="M54 84v22h-8M86 84v22h8M14 56Q4 62 6 74"/><path class="wave" style="transform-origin:0 100%" d="M126 52Q136 42 134 28"/></g><rect x="12" y="20" width="116" height="68" rx="12" fill="#eafbe9" stroke="#2f8f45" stroke-width="5"/><rect x="21" y="29" width="98" height="50" rx="7" fill="none" stroke="#7fcf8d" stroke-width="3"/><g fill="#2f8f45" font-family="system-ui,sans-serif" font-weight="800" font-size="20"><text x="25" y="62">$</text><text x="103" y="62">$</text></g><circle cx="70" cy="54" r="29" fill="#ffd93b" stroke="#e0a90a" stroke-width="3"/>${FACE(70, 48)}</g></svg>`,
  exercise: `<svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="74" cy="113" rx="46" ry="5" fill="#0002"/><g fill="#fff"><circle class="dust" cx="12" cy="100" r="7"/><circle class="dust" style="animation-delay:-.45s" cx="18" cy="88" r="5"/></g><g class="hop"><path d="M22 26Q20 18 30 18H54Q62 18 64 26Q68 42 86 46L112 54Q132 60 132 82V90H20Q16 60 22 26Z" fill="#8f4be8" stroke="#4d1f96" stroke-width="5" stroke-linejoin="round"/><path d="M98 50Q100 72 131 78Q128 60 112 54Z" fill="#ff8fc8"/><path d="M14 86H134Q138 104 126 104H22Q12 104 14 86Z" fill="#fff" stroke="#4d1f96" stroke-width="5" stroke-linejoin="round"/><path d="M62 40l16-9M70 48l16-9M80 53l15-9" stroke="#fff" stroke-width="5" stroke-linecap="round"/><ellipse cx="55" cy="66" rx="29" ry="19" fill="#ffd93b"/>${FACE(55, 57)}</g></svg>`
};
function drawStart() {
  const hour = new Date().getHours(), w = weekOf(today()), end = plus(w, 6), week = live().filter(x => weekOf(x.date) === w);
  /* The same sum as the Budgeting screen: groceries this week, out of $100. */
  const left = 10000 - Object.values(budgetData().entries || {}).reduce((n, e) => n + (!e.deleted && e.kind === 'g' && e.date >= w && e.date <= end ? e.cents : 0), 0);
  const cash = '$' + (Math.abs(left) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  $('start').innerHTML = `<h1><img src="${HERE}logo.svg" alt="Rachie's Goals"></h1><p class="hi">${hour < 4 || hour >= 17 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon'}, ${NAME}!</p>${warnings()}
    <button class="tab budget" data-go="budget">${BUDDY.budget}<span><b>Budgeting</b><small class="${left < 0 ? 'over' : ''}">${cash} ${left < 0 ? 'over' : 'left'} this week</small></span></button>
    <button class="tab exercise" data-go="exercise">${BUDDY.exercise}<span><b>Exercise</b><small>${week.length ? totals(week) + ' this week' : 'Ready when you are'}</small></span></button>${window.DEMO ? '<p class="demo">Demo</p>' : ''}`;
}

/* ---------- Exercise ---------- */
const TICK = '<span class="tick"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 10 18 20 6"/></svg></span>';
/* The four big buttons, for today on the main screen and for any day in its pop-up. */
const moves = day => `<div class="moves">${MOVES.map(m => {
  const x = on(day).find(y => moveOf(y) === m);
  return `<button class="move${x ? ' did' : ''}" style="--m:${m[3]}" data-go="move" data-day="${day}" data-move="${m[0]}">${x ? TICK : ''}<i aria-hidden="true">${m[2]}</i>${esc(x ? x.name : m[1])}<small>${x ? (x.mins ? comma(x.mins) + ' min' : 'Done') : ''}</small></button>`;
}).join('')}</div>`;
function weekCard(w) {
  const list = live().filter(x => weekOf(x.date) === w), short = {month: 'short', day: 'numeric'}, now = w === weekOf(today());
  const days = Array.from({length: 7}, (_, i) => plus(w, i)).map(d => {
    const did = on(d);
    return `<button class="${did.length ? 'did' : ''}${d === today() ? ' today' : ''}${d === st.fresh ? ' pop-in' : ''}" data-go="day" data-day="${d}" aria-label="${say(d, {weekday: 'long', month: 'long', day: 'numeric'})}${did.length ? ', ' + totals(did) : ''}"${d > today() ? ' disabled' : ''}><small>${say(d, {weekday: 'short'})}</small>${toDate(d).getDate()}${did.length ? `${TICK}<u>${PRIZE}</u>` : ''}</button>`;
  }).join('');
  /* One bubble for each kind of workout, with its minutes for the week. */
  const kinds = new Map();
  for (const x of list) { const k = x.name.toLowerCase(), was = kinds.get(k) || {x, mins: 0, n: 0}; kinds.set(k, {x, mins: was.mins + x.mins, n: was.n + 1}); }
  const each = [...kinds.values()].sort((a, b) => b.mins - a.mins).map(({x, mins, n}) => `<span style="--m:${moveOf(x)[3]}">${moveOf(x)[2]} ${esc(x.name)} ${mins ? comma(mins) + ' min' : n + 'x'}</span>`).join('');
  return `<section class="wkcard${now ? ' now' : ''}"><header><b>${weekName(w)}</b>${say(w, short)} - ${say(plus(w, 6), short)}</header><div class="cal">${days}</div><p class="sum">${list.length ? totals(list) : now ? 'No workouts yet' : 'No workouts'}</p>${each ? `<div class="did-list">${each}</div>` : ''}</section>`;
}
function drawExercise() {
  const now = weekOf(today()), first = live().reduce((m, x) => x.date < m ? x.date : m, plus(now, -21));
  let weeks = '';
  for (let w = now; w >= weekOf(first); w = plus(w, -7)) weeks += weekCard(w);
  $('exercise').innerHTML = `<div class="bar"><div class="top"><button class="pill" data-go="start">Back</button><h2>Exercise</h2><span class="gap"></span></div></div>${warnings()}
    <section class="ask"><h2>What did you do today?</h2>${moves(today())}</section>${weeks}`;
}
function yay() {
  const box = document.createElement('div'); box.className = 'yay'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({length: 26}, (_, i) => {
    const a = i / 26 * 2 * Math.PI, far = 120 + (i * 53) % 170;
    return `<i style="--dx:${Math.round(Math.cos(a) * far)}px;--dy:${Math.round(Math.sin(a) * far * 1.3)}px;--r:${(i * 97) % 360 - 180}deg;--z:${22 + (i * 7) % 20}px">${['🏆', '💪', '🎉', '💜', '⭐'][i % 5]}</i>`;
  }).join('');
  document.body.append(box); setTimeout(() => box.remove(), 1600);
}

/* ---------- Pop-ups ---------- */
function pop(html) { $('pop').innerHTML = html; if (!$('pop').open) $('pop').showModal(); }
let ed = null;   // the workout being added or changed
function drawMinutes() {
  const [id, name, icon] = MOVES.find(m => m[0] === ed.move);
  pop(`<h2>${icon} ${name}</h2><p>${dayTitle(ed.date)}</p><form data-more="workout">
    ${id === 'other' ? `<label for="m-name"><i>Optional</i><input id="m-name" autocomplete="off" autocapitalize="words" maxlength="60" placeholder="What was it?" value="${esc(ed.name === name ? '' : ed.name)}"></label>` : ''}
    <label for="m-mins">How many minutes?<input id="m-mins" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="Like 30" value="${ed.mins || ''}"></label>
    <div class="quick">${QUICK.map(n => `<button type="button" data-go="quick" data-n="${n}" aria-label="${n} minutes">${n}</button>`).join('')}</div>
    <p class="err" id="m-err" role="alert"></p>
    <div class="two">${ed.id ? '<button type="button" class="del" data-go="delete">Delete</button>' : '<button type="button" class="pill" data-go="close">Cancel</button>'}<button class="main s">Done</button></div>${ed.id ? '<button type="button" class="link" data-go="close">Cancel</button>' : ''}</form>`);
  $('m-mins').focus();
}

/* ---------- Taps and typing ---------- */
const go = {
  start() { open('start'); }, budget() { open('budget'); }, exercise() { open('exercise'); },
  move(b) {
    const {day, move} = b.dataset, was = on(day).find(x => moveOf(x)[0] === move);
    ed = was ? {...was, move} : {type: 'workout', date: day, move, name: '', mins: 0};
    drawMinutes();
  },
  day(b) { pop(`<h2>${dayTitle(b.dataset.day)}</h2>${moves(b.dataset.day)}<button class="link" data-go="close" style="width:100%;margin-top:8px">Close</button>`); },
  quick(b) { $('m-mins').value = b.dataset.n; },
  delete() { put({...ed, deleted: true}); $('pop').close(); draw(); },
  close() { $('pop').close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) go[b.dataset.go](b);
  else if (e.target === $('pop')) $('pop').close();
  else if (window.DEMO && e.target.closest('[data-act=reset]')) loadDemo();   // Start Demo Over, on the Budgeting screen
});
document.addEventListener('submit', e => {
  if (e.target.dataset.more !== 'workout') return;
  e.preventDefault();
  const text = $('m-mins').value.replace(/[,\s]/g, '');   // minutes can be left empty; the day still gets its check
  if (text && !/^[1-9]\d{0,3}$/.test(text)) { $('m-err').textContent = 'Type the minutes, like 30.'; $('m-mins').focus(); return; }
  const added = !ed.id, name = ed.move === 'other' && tidy($('m-name').value) || MOVES.find(m => m[0] === ed.move)[1];
  put({...ed, id: ed.id || newId(), name, mins: +text});
  $('pop').close();
  if (added) { st.fresh = ed.date; yay(); }
  draw(); st.fresh = '';
});

/* ---------- Backup: the same Google Sheet and link as Budgeting, on a tab of its own ---------- */
const backupLink = () => window.DEMO ? '' : budgetData().backup || '';
let timer = 0, running = null;
function syncSoon() { clearTimeout(timer); timer = setTimeout(sync, 1500); }
function sync() { return running ||= doSync().finally(() => running = null); }
async function doSync() {
  const link = backupLink();
  if (!link) return;
  if (link !== db.link) { db.link = link; db.synced = 0; for (const x of Object.values(db.items)) db.dirty[x.id] = x.updated; save(); }   // a new backup gets everything
  const sent = {...db.dirty}, pull = !db.synced;   // everything is only read back once, for a new phone
  if (!pull && !Object.keys(sent).length) return;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    const r = await fetch(link, {method: 'POST', body: JSON.stringify({more: Object.keys(sent).map(id => db.items[id]).filter(Boolean), pull}), signal: stop.signal});
    const got = await r.json();
    if (!got.ok) return;
    const old = !Array.isArray(got.more), news = old !== db.oldScript;
    db.oldScript = old;   // the script in the sheet is from before Exercise, so nothing was kept
    if (!old) {
      for (const x of got.more) if (x?.id && !(db.items[x.id]?.updated >= x.updated)) db.items[x.id] = x;
      for (const id in sent) if (db.dirty[id] === sent[id]) delete db.dirty[id];
      db.synced = Date.now();
      if (Object.keys(db.dirty).length) syncSoon();
    }
    save();
    if (news || got.more?.length) draw();
  } catch (e) { /* no signal: tried again next time */ } finally { clearTimeout(t); }
}

/* ---------- Start ---------- */
function wake() {
  if (st.now === today()) return;
  st.now = today(); draw();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); sync(); } });
addEventListener('online', sync);
setInterval(wake, 30000);
draw(); sync();
}

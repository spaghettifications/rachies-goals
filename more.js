'use strict';
/* The opening screen and Exercise. Budgeting is app.js, which knows nothing about this file.
   Buttons here use data-go, because app.js answers every data-act. */
{
/* ---------- Easy things to change ---------- */
const NAME = 'Rachie';
const GOAL = 100;                     // miles a day, in hundredths of a mile
const MOVES = [   // id, name, picture, color. Keep an id once it's in use, because saved workouts point to it.
  ['treadmill', 'Treadmill', '🏃‍♀️', '#ffc2e2'],
  ['walk', 'Walk Outside', '🌳', '#b9efbf'],
  ['hike', 'Hike', '🥾', '#ffd9a0'],
  ['other', 'Other', '🤸‍♀️', '#b8dcff']
];
const QUICK = [25, 50, 75, 100];      // miles she can tap instead of typing, in hundredths
const PRIZE = '🏆💪';                 // on every day that reaches the goal, the same as good weeks in Budgeting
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
   items: {id, type: 'workout', date, move (an id from MOVES), name, mi (hundredths of a mile), mins (0 if not given), updated, deleted} */
const KEY = window.DEMO ? 'rachies-goals-exercise-demo' : 'rachies-goals-exercise-v1';
const BUDGET = window.DEMO ? 'rachies-goals-demo' : 'rachies-goals-v1';
let db = {items: {}, dirty: {}, link: '', synced: 0, oldScript: false};
let saveFailed = false;
try { db = {...db, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) { saveFailed = true; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch (e) { saveFailed = true; } }
const loadDemo = () => { db = {...db, items: DEMO.workouts(), dirty: {}, week: DEMO.sample}; save(); };
if (window.DEMO && db.week !== DEMO.sample) loadDemo();

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const live = () => Object.values(db.items).filter(x => x.type === 'workout' && !x.deleted);
const on = day => live().filter(x => x.date === day).sort((a, b) => a.id.localeCompare(b.id));
const moveOf = x => MOVES.find(m => m[0] === x.move) || MOVES.at(-1);
const add = (list, key) => list.reduce((n, x) => n + (x[key] || 0), 0);
const miles = n => String(n / 100);                                  // 80 -> '0.8'
const mi = n => `${miles(n)} ${n === 100 ? 'mile' : 'miles'}`;
const made = day => add(on(day), 'mi') >= GOAL;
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
  const hour = new Date().getHours(), w = weekOf(today()), end = plus(w, 6), todo = GOAL - add(on(today()), 'mi');
  /* The same sum as the Budgeting screen: groceries this week, out of $100. */
  const left = 10000 - Object.values(budgetData().entries || {}).reduce((n, e) => n + (!e.deleted && e.kind === 'g' && e.date >= w && e.date <= end ? e.cents : 0), 0);
  const cash = '$' + (Math.abs(left) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  $('start').innerHTML = `<h1><img src="${HERE}logo.svg" alt="Rachie's Goals"></h1><p class="hi">${hour < 4 || hour >= 17 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon'}, ${NAME}!</p>${warnings()}
    <button class="tab budget" data-go="budget">${BUDDY.budget}<span><b>Budgeting</b><small class="${left < 0 ? 'over' : ''}">${cash} ${left < 0 ? 'over' : 'left'} this week</small></span></button>
    <button class="tab exercise" data-go="exercise">${BUDDY.exercise}<span><b>Exercise</b><small>${todo > 0 ? mi(todo) + ' left today' : `Mile done! ${PRIZE}`}</small></span></button>${window.DEMO ? '<p class="demo">Demo</p>' : ''}`;
}

/* ---------- Exercise ---------- */
const TICK = '<span class="tick"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 10 18 20 6"/></svg></span>';
/* The four big buttons, for today on the main screen and for any day in its pop-up. Each tap adds to the day. */
const moves = day => `<div class="moves">${MOVES.map(m => `<button class="move" style="--m:${m[3]}" data-go="move" data-day="${day}" data-move="${m[0]}"><i aria-hidden="true">${m[2]}</i>${m[1]}</button>`).join('')}</div>`;
/* What she has put in for a day. Tapping one changes or deletes it. */
const entries = day => on(day).map(x => `<button class="entry" style="--m:${moveOf(x)[3]}" data-go="edit" data-id="${esc(x.id)}"><span>${moveOf(x)[2]} ${esc(x.name)}${x.mins ? `<small>${many(x.mins, 'minute')}</small>` : ''}</span><b>${miles(x.mi || 0)} mi</b></button>`).join('');
/* The big circle. It starts from where it last was, so she sees it fill. */
const LEN = 2 * Math.PI * 86;
let shown = 0;
function goal() {
  const done = add(on(today()), 'mi'), left = GOAL - done, at = n => LEN * (1 - Math.min(1, n / GOAL)), from = at(shown);
  shown = done;
  const words = left > 0
    ? `<text x="100" y="${done ? 106 : 112}" class="big-n">${miles(left)}</text><text x="100" y="${done ? 130 : 138}" class="big-w">${left === 100 ? 'mile' : 'miles'} left today</text>${done ? `<text x="100" y="150" class="big-s">${miles(done)} done</text>` : ''}`
    : `<text x="100" y="84" class="big-e">${PRIZE}</text><text x="100" y="122" class="big-d">Mile done!</text><text x="100" y="146" class="big-w">${mi(done)}</text>`;
  return `<svg class="goal${left > 0 ? '' : ' done'}" viewBox="0 0 200 200" role="img" aria-label="${left > 0 ? `${mi(left)} left today` : `Mile done. ${mi(done)} today`}"><circle cx="100" cy="100" r="86" class="g-track"/><circle cx="100" cy="100" r="86" class="g-fill" transform="rotate(-90 100 100)" style="stroke-dasharray:${LEN};stroke-dashoffset:${at(done)};--from:${from};opacity:${done ? 1 : 0}"/>${words}</svg>`;
}
function weekCard(w) {
  const list = live().filter(x => weekOf(x.date) === w), short = {month: 'short', day: 'numeric'}, now = w === weekOf(today());
  const week = Array.from({length: 7}, (_, i) => plus(w, i)), good = week.filter(made).length;
  const days = week.map(d => {
    const sum = add(on(d), 'mi'), full = sum >= GOAL;
    return `<button class="${full ? 'did' : sum ? 'some' : ''}${d === today() ? ' today' : ''}${d === st.fresh ? ' pop-in' : ''}" style="--p:${Math.min(100, sum / GOAL * 100)}%" data-go="day" data-day="${d}" aria-label="${say(d, {weekday: 'long', month: 'long', day: 'numeric'})}${sum ? ', ' + mi(sum) + (full ? ', goal reached' : '') : ''}"${d > today() ? ' disabled' : ''}><small>${say(d, {weekday: 'short'})}</small>${toDate(d).getDate()}${full ? `${TICK}<u>${PRIZE}</u>` : ''}${sum ? `<em>${miles(sum)}</em>` : ''}</button>`;
  }).join('');
  /* One bubble for each kind of workout, with its miles for the week. */
  const kinds = new Map();
  for (const x of list) { const k = x.name.toLowerCase(), was = kinds.get(k) || {x, mi: 0}; kinds.set(k, {x, mi: was.mi + (x.mi || 0)}); }
  const each = [...kinds.values()].sort((a, b) => b.mi - a.mi).map(k => `<span style="--m:${moveOf(k.x)[3]}">${moveOf(k.x)[2]} ${esc(k.x.name)} ${miles(k.mi)} mi</span>`).join('');
  const mins = add(list, 'mins');
  return `<section class="wkcard${now ? ' now' : ''}"><header><b>${weekName(w)}</b>${say(w, short)} - ${say(plus(w, 6), short)}</header><div class="cal">${days}</div><p class="sum">${list.length ? `${mi(add(list, 'mi'))}${mins ? `, ${many(mins, 'minute')}` : ''}<small>${good ? `Goal reached on ${many(good, 'day')}` : ''}</small>` : now ? 'Nothing yet this week' : 'No workouts'}</p>${each ? `<div class="did-list">${each}</div>` : ''}</section>`;
}
function drawExercise() {
  const now = weekOf(today()), first = live().reduce((m, x) => x.date < m ? x.date : m, plus(now, -21));
  let weeks = '';
  for (let w = now; w >= weekOf(first); w = plus(w, -7)) weeks += weekCard(w);
  $('exercise').innerHTML = `<div class="bar"><div class="top"><button class="pill" data-go="start">Back</button><h2>Exercise</h2><span class="gap"></span></div></div>${warnings()}
    <section class="ask">${goal()}<h2>What did you do today?</h2>${moves(today())}${entries(today())}</section>${weeks}`;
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
function drawWorkout() {
  const [, name, icon] = MOVES.find(m => m[0] === ed.move), other = ed.move === 'other';
  const how = other
    ? `<label for="m-name"><i>Optional</i><input id="m-name" autocomplete="off" autocapitalize="words" maxlength="60" placeholder="What was it?" value="${esc(ed.name === name ? '' : ed.name)}"></label>
      <label for="m-mi">About how far did it feel like? <em>*</em><select id="m-mi" aria-required="true"><option value="">Pick one</option>${Array.from({length: 10}, (_, i) => (i + 1) * 10).map(n => `<option value="${miles(n)}"${ed.mi === n ? ' selected' : ''}>${n === 100 ? '1 mile or more' : miles(n) + ' miles'}</option>`).join('')}</select></label>`
    : `<label for="m-mi">How many miles? <em>*</em><input id="m-mi" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="Like 0.5" value="${ed.mi ? miles(ed.mi) : ''}" aria-required="true"></label>
      <div class="quick">${QUICK.map(n => `<button type="button" data-go="quick" data-n="${miles(n)}" aria-label="${mi(n)}">${miles(n)}</button>`).join('')}</div>`;
  pop(`<h2>${icon} ${name}</h2><p>${dayTitle(ed.date)}</p><form data-more="workout">${how}
    <label for="m-mins"><i>Minutes (optional)</i><input id="m-mins" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="Like 30" value="${ed.mins || ''}"></label>
    <p class="err" id="m-err" role="alert"></p>
    <div class="two">${ed.id ? '<button type="button" class="del" data-go="delete">Delete</button>' : '<button type="button" class="pill" data-go="close">Cancel</button>'}<button class="main s">Done</button></div>${ed.id ? '<button type="button" class="link" data-go="close">Cancel</button>' : ''}</form>`);
  if (!other) $('m-mi').focus();
}

/* ---------- Taps and typing ---------- */
const go = {
  start() { open('start'); }, budget() { open('budget'); }, exercise() { open('exercise'); },
  move(b) { ed = {type: 'workout', date: b.dataset.day, move: b.dataset.move, name: '', mi: 0, mins: 0}; drawWorkout(); },
  edit(b) { const x = db.items[b.dataset.id]; ed = {...x, move: moveOf(x)[0]}; drawWorkout(); },
  day(b) {
    const d = b.dataset.day, sum = add(on(d), 'mi');
    pop(`<h2>${dayTitle(d)}</h2><p>${sum >= GOAL ? `${mi(sum)} ${PRIZE}` : sum ? `${mi(sum)} done, ${miles(GOAL - sum)} to go` : 'Nothing yet. What did you do?'}</p>${entries(d)}${moves(d)}<button class="link" data-go="close" style="width:100%;margin-top:8px">Close</button>`);
  },
  quick(b) { $('m-mi').value = b.dataset.n; },
  delete() { put({...ed, deleted: true}); $('pop').close(); draw(); },
  close() { $('pop').close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) go[b.dataset.go](b);
  else if (e.target === $('pop')) $('pop').close();
  else if (window.DEMO && e.target.closest('[data-act=reset]')) loadDemo();   // Start Demo Over, on the Budgeting screen
});
document.addEventListener('input', e => { if (e.target.closest('#pop')) $('m-err').textContent = ''; });
document.addEventListener('submit', e => {
  if (e.target.dataset.more !== 'workout') return;
  e.preventDefault();
  const oops = (text, id) => { $('m-err').textContent = text; $(id).focus(); };
  const far = $('m-mi').value.replace(/\s/g, ''), time = $('m-mins').value.replace(/[,\s]/g, '');
  const dist = /^(\d{1,2}(\.\d*)?|\.\d+)$/.test(far) ? Math.round(parseFloat(far) * 100) : 0;
  if (!dist) return oops(ed.move === 'other' ? 'Pick about how far it felt like.' : 'Type the miles, like 0.5.', 'm-mi');
  if (time && !/^[1-9]\d{0,3}$/.test(time)) return oops('Type the minutes, like 30, or leave them empty.', 'm-mins');
  const before = made(ed.date), name = ed.move === 'other' && tidy($('m-name').value) || MOVES.find(m => m[0] === ed.move)[1];
  put({...ed, id: ed.id || newId(), name, mi: dist, mins: +time});
  $('pop').close();
  if (!before && made(ed.date)) { st.fresh = ed.date; yay(); }   // the party is for reaching the mile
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

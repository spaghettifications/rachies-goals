'use strict';
/* The opening screen, Exercise and Kids. Budgeting is app.js, which knows nothing about this file.
   Buttons here use data-go, because app.js answers every data-act. Backup Data is app.js's, so its button uses data-act. */
{
const TALK = '<svg class="ico" aria-hidden="true" viewBox="0 0 100 100"><g fill="none" stroke="#111" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"><path fill="#fff" d="M52 96 51 88C38 91 28 88 28 80 28 77 31 76 31 74L42 70 29 66C27 64 28 62 28 60 20 60 18 54 22 51 25 48 26 45 25 41 24 22 40 11 60 11 82 11 96 25 96 44 96 60 88 69 77 76L78 96Z"/><path d="M29 27C38 34 50 33 57 29 58 37 60 42 65 47M60 11C58 6 62 2 67 4M60 11C56 9 52 6 53 3M66 55C65 46 78 44 79 54 80 61 74 67 69 63M18 65 8 60M17 73H4M18 81 8 86"/></g><circle cx="38" cy="48" r="4.2" fill="#111"/><ellipse cx="49" cy="61" rx="6" ry="4" fill="#ff9dbb"/></svg>';   // a toddler talking, for Speech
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
const DAILY = [   // Kids: all of these are needed every day. id, name, picture, color, and the choices where any one is enough
  ['faith', 'Faith', '🙏', '#dccbff', ['saint', 'scripture', 'teaching', 'faith-other']],
  ['word', 'Speech', TALK, '#b8dcff'],
  ['writing', 'Writing', '✏️', '#ffc9dd'],
  ['outside', 'Outside', '🌳', '#ffe08a']
];
const WRITING_FROM = window.DEMO ? '' : '2026-12-28';   // Writing was added then, so earlier days don't ask for it
const ASK = {   // Kids: the things she taps. Keep an id once it's in use, because saved days point to it.
  word: {name: 'Speech', icon: TALK},   // has a list of its own, see Words
  writing: {name: 'Writing', icon: '✏️', simple: true},   // simple: a tap checks or unchecks it, with nothing to type
  outside: {name: 'Outside', icon: '🌳', ask: 'Where did you go?', hint: 'Like the zoo', quick: ['Backyard', 'Park']},
  saint: {name: 'Saint of the Day', icon: '😇', ask: 'Which saint?', hint: 'Like St. Francis'},
  scripture: {name: 'Scripture', icon: '📖', ask: 'Which passage?', hint: 'Like Psalm 23'},
  teaching: {name: 'Teaching', icon: '💬', ask: 'What was it about?', hint: 'Like forgiveness'},
  'faith-other': {name: 'Other', icon: '✨', ask: 'What was it?', hint: 'Like a family rosary', must: true}
};
const isBreak = day => toDate(day).getDay() === 0;   // Sundays are a rest day in Exercise and Kids
const FALLING = {exercise: ['👟', '💪', '🏆', '💜', '⭐'], kids: [TALK, '🌳', '🙏', '✏️', '🧸', '⭐']};
/* ------------------------------------------- */

const HERE = new URL('.', document.currentScript.src).href;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tidy = (s, max = 60) => s.trim().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').slice(0, max);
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
const dayTitle = s => ({'-1': 'Tomorrow: ', 0: 'Today: ', 1: 'Yesterday: '}[gap(s, today())] || '') + say(s, {weekday: 'long', month: 'long', day: 'numeric'});
const weekName = w => { const n = gap(w, weekOf(today())) / 7; return n === 0 ? 'This Week' : n === 1 ? 'Last Week' : n === -1 ? 'Next Week' : n + ' Weeks Ago'; };

/* ---------- Saved data: its own place on the phone, apart from the Budgeting items ----------
   items: {id, type: 'workout', date, move (an id from MOVES), name, mi (hundredths of a mile), mins (0 if not given), updated, deleted}
   and {id, type: 'kid', date, what (an id from ASK), sign, spoken, note, updated, deleted}, one for each thing on each day and one for each word,
   and {id, type: 'known', sign, spoken, updated, deleted} for a word they knew before the app */
const KEY = window.DEMO ? 'rachies-goals-exercise-demo' : 'rachies-goals-exercise-v1';
const BUDGET = window.DEMO ? 'rachies-goals-demo' : 'rachies-goals-v1';
let db = {items: {}, dirty: {}, link: '', synced: 0, oldScript: false};
let saveFailed = false;
try { db = {...db, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) { saveFailed = true; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch (e) { saveFailed = true; } }
const loadDemo = () => { db = {...db, items: {...DEMO.workouts(), ...DEMO.kids()}, dirty: {}, week: DEMO.sample}; save(); };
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
const st = {tab: 'start', weeks: false, book: false, find: '', now: today(), fresh: ''};   // weeks: looking at All Weeks in Exercise or Kids. book: in the Word Book, with find typed in its search
$('home').insertAdjacentHTML('beforebegin', '<main id="start" class="screen more" hidden></main><main id="exercise" class="screen more" hidden></main><main id="kids" class="screen more" hidden></main>');
document.body.insertAdjacentHTML('beforeend', '<div id="fun" aria-hidden="true"></div><dialog id="pop" class="more pop"></dialog>');
const rain = tab => Array.from({length: 12}, (_, i) => {
  const t = 12 + (i * 5) % 9;
  return `<i style="--x:${(i * 37) % 92}%;--t:${t}s;--s:${(1.6 + (i % 5) * .35).toFixed(2)}s;animation-delay:-${(i * 7.3 % t).toFixed(1)}s"><span>${FALLING[tab][i % FALLING[tab].length]}</span></i>`;
}).join('');

function open(tab, weeks = false, book = false) { st.tab = tab; st.weeks = weeks; st.book = book; st.find = ''; if (tab === 'kids') $('kids').innerHTML = ''; $('fun').innerHTML = FALLING[tab] ? rain(tab) : ''; draw(); scrollTo(0, 0); if (tab === 'start') sync(); }
function draw() {
  document.body.dataset.tab = st.tab;
  for (const t of ['start', 'exercise', 'kids']) $(t).hidden = st.tab !== t;
  ({start: drawStart, exercise: drawExercise, kids: drawKids})[st.tab]?.();
}
/* The same top as Budgeting, for a main screen and for its All Weeks. */
const topBar = name => `<div class="bar"><div class="top">${st.weeks || st.book
  ? `<button class="pill" data-go="${st.tab}">Back</button><h2>${st.book ? 'Word Book' : 'All Weeks'}</h2><span class="gap"></span>`
  : `<button class="pill" data-go="start">Back</button><h2>${name}</h2><button class="pill" data-go="weeks">View All Weeks</button>`}</div></div>`;
const warnings = () => (saveFailed ? '<p class="note warn">This phone can\'t save right now, so anything new may be lost.</p>' : '') +
  (db.oldScript ? '<p class="note warn">Everything is saved on this phone, but some of it is not backed up yet. The backup script in the Google Sheet needs its update.</p>' : '');

const FACE = (x, y) => `<g class="blink" fill="#173d28"><ellipse cx="${x - 11}" cy="${y}" rx="4" ry="5.5"/><ellipse cx="${x + 11}" cy="${y}" rx="4" ry="5.5"/></g><path d="M${x - 12} ${y + 9}Q${x} ${y + 12} ${x + 12} ${y + 9}Q${x + 10} ${y + 24} ${x} ${y + 24}Q${x - 10} ${y + 24} ${x - 12} ${y + 9}Z" fill="#5d1230"/><path d="M${x - 6} ${y + 20}Q${x} ${y + 15} ${x + 6} ${y + 20}Q${x} ${y + 26} ${x - 6} ${y + 20}Z" fill="#ff7d92"/><g fill="#ff7fae" opacity=".7"><ellipse cx="${x - 21}" cy="${y + 9}" rx="5" ry="3.5"/><ellipse cx="${x + 21}" cy="${y + 9}" rx="5" ry="3.5"/></g>`;
const BUDDY = {
  budget: `<svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="70" cy="113" rx="40" ry="5" fill="#0002"/><g class="hop"><g fill="none" stroke="#2f8f45" stroke-width="6" stroke-linecap="round"><path d="M54 84v22h-8M86 84v22h8M14 56Q4 62 6 74"/><path class="wave" style="transform-origin:0 100%" d="M126 52Q136 42 134 28"/></g><rect x="12" y="20" width="116" height="68" rx="12" fill="#eafbe9" stroke="#2f8f45" stroke-width="5"/><rect x="21" y="29" width="98" height="50" rx="7" fill="none" stroke="#7fcf8d" stroke-width="3"/><g fill="#2f8f45" font-family="system-ui,sans-serif" font-weight="800" font-size="20"><text x="25" y="62">$</text><text x="103" y="62">$</text></g><!--face--></g></svg>`,
  exercise: `<svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="74" cy="113" rx="46" ry="5" fill="#0002"/><g fill="#fff"><circle class="dust" cx="12" cy="100" r="7"/><circle class="dust" style="animation-delay:-.45s" cx="18" cy="88" r="5"/></g><g class="hop"><path d="M22 26Q20 18 30 18H54Q62 18 64 26Q68 42 86 46L112 54Q132 60 132 82V90H20Q16 60 22 26Z" fill="#8f4be8" stroke="#4d1f96" stroke-width="5" stroke-linejoin="round"/><path d="M98 50Q100 72 131 78Q128 60 112 54Z" fill="#ff8fc8"/><path d="M14 86H134Q138 104 126 104H22Q12 104 14 86Z" fill="#fff" stroke="#4d1f96" stroke-width="5" stroke-linejoin="round"/><path d="M62 40l16-9M70 48l16-9M80 53l15-9" stroke="#fff" stroke-width="5" stroke-linecap="round"/><ellipse cx="55" cy="66" rx="29" ry="19" fill="#ffd93b"/>${FACE(55, 57)}</g></svg>`,
  kids: `<svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="70" cy="113" rx="40" ry="5" fill="#0002"/><g class="hop"><g fill="#c98546" stroke="#7a4517" stroke-width="5"><path class="wave" style="transform-origin:0 100%" d="M104 82Q112 58 124 58Q136 64 126 80Q118 94 106 96Z" stroke-linejoin="round"/><circle cx="38" cy="24" r="15"/><circle cx="102" cy="24" r="15"/><path d="M34 78Q16 84 18 98Q28 106 42 94Z" stroke-linejoin="round"/><path d="M34 106Q28 74 70 74Q112 74 106 106Z" stroke-linejoin="round"/><ellipse cx="70" cy="48" rx="42" ry="37"/></g><g fill="#ffc9a3"><circle cx="38" cy="24" r="6"/><circle cx="102" cy="24" r="6"/></g><ellipse cx="70" cy="55" rx="28" ry="22" fill="#ffe9cf"/><path d="M58 92l12 7 12-7v15l-12-7-12 7Z" fill="#ff5f9e" stroke="#b3245f" stroke-width="3" stroke-linejoin="round"/>${FACE(70, 45)}</g></svg>`
};
function drawStart() {
  const hour = new Date().getHours(), w = weekOf(today()), end = plus(w, 6), todo = GOAL - add(on(today()), 'mi');
  /* The same faces as inside Budgeting: the gold one while gold is possible, then the silver one, then crying Boo. */
  const {GOAL: most, money, week, colour, drawRing, drop} = window.Budget, b = week(), over = b.g > most, gold = b.t <= most, cents = gold ? b.t : b.g;
  const face = over ? `<image href="${HERE}over-goal.webp" x="30" y="4" width="82" height="82"/>${[[68, 38, 0], [68, 38, 1.6], [94, 37, .8], [94, 37, 2.4]].map(([x, y, i]) => drop(x, y, i, .28)).join('')}` : `<g id="bill-face" class="ring" style="--c:${colour(cents)}" transform="translate(32 16) scale(.38)"></g>`;
  const news = `${money(Math.abs(most - cents))} ${over ? 'over this week' : `left this week.<br>${gold ? 'On track for gold!' : 'Silver is still in reach!'}`}`;
  $('start').innerHTML = `<h1><img src="${HERE}logo.svg" alt="Rachie's Goals"></h1><p class="hi">${hour < 4 || hour >= 17 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon'}, ${NAME}!</p>${warnings()}
    <button class="tab budget" data-go="budget">${BUDDY.budget.replace('<!--face-->', face)}<span><b>Budgeting</b><small class="${over ? 'over' : ''}">${news}</small></span></button>
    <button class="tab exercise" data-go="exercise">${BUDDY.exercise}<span><b>Exercise</b><small>${isBreak(today()) ? 'Break Day today' : todo > 0 ? mi(todo) + ' left today' : `Mile done! ${PRIZE}`}</small></span></button>
    <button class="tab kids" data-go="kids">${BUDDY.kids}<span><b>Kids</b><small>${isBreak(today()) ? 'Break Day today' : allDone(today()) ? `All done! ${PRIZE}` : `${count(today())} of ${tasks(today()).length} done today`}</small></span></button>
    <div class="low">${window.DEMO ? '<p class="demo">Demo</p>' : ''}<button class="backup" data-act="tobackup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.2 4 4 0 0 1 17.5 18M12 20v-8M9 14.5l3-3 3 3"/></svg>Backup Data</button></div>`;
  if (!over) drawRing($('bill-face'), cents);
}

/* ---------- Break Day ----------
   Nothing is asked for on Sundays. Anything she adds is still saved, and its miles and words still count for the week. */
const HAMMOCK = '<svg class="hammock" viewBox="0 0 80 56" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 53Q15 34 11 15M68 53Q65 34 69 15" stroke="#9a6234" stroke-width="4.5"/><path d="M11 15Q3 9 1 17M11 15Q9 4 2 6M11 15Q16 3 24 7M11 15Q21 11 25 18M69 15Q77 9 79 17M69 15Q71 4 78 6M69 15Q64 3 56 7M69 15Q59 11 55 18" stroke="#2f9e4c" stroke-width="4"/><path d="M13 26 21 31M67 26 59 31" stroke="#7a4517" stroke-width="2"/><path d="M20 30Q40 40 60 30 54 48 40 48 26 48 20 30Z" fill="#ffb02e" stroke="#c2571a" stroke-width="2.5"/><path d="M24 38Q40 46 56 38" stroke="#e8543f" stroke-width="3.5"/><path d="M23 30Q29 24 34 33" fill="#fff" stroke="#8aa9c9" stroke-width="2"/></g></svg>';
const breakCell = d => `<button class="rest${d === today() ? ' today' : ''}" data-go="${st.tab === 'kids' ? 'kidday' : 'day'}" data-day="${d}" aria-label="${say(d, {weekday: 'long', month: 'long', day: 'numeric'})}, Break Day"><small>${say(d, {weekday: 'short'})}</small>${toDate(d).getDate()}${HAMMOCK}<span>Break Day</span></button>`;
const breakTop = `<div class="break">${HAMMOCK}<h2>Break Day!</h2><p>Nothing to fill out today. Enjoy the rest!</p></div>`;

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
/* A week's bubble on a calendar, and All Weeks: next week, this week, then back to the first one used. */
const daysOf = w => Array.from({length: 7}, (_, i) => plus(w, i));
function weekFrame(w, days, below) {
  const short = {month: 'short', day: 'numeric'};
  return `<section class="wkcard${w === weekOf(today()) ? ' now' : w > today() ? ' next' : ''}"><header><b>${weekName(w)}</b>${say(w, short)} - ${say(plus(w, 6), short)}</header><div class="cal">${days}</div>${below}</section>`;
}
function allWeeks(list, card) {
  const now = weekOf(today()), first = list.reduce((m, x) => x.date < m ? x.date : m, plus(now, -21));
  let weeks = '';
  for (let w = plus(now, 7); w >= weekOf(first); w = plus(w, -7)) weeks += card(w);
  return `<div class="all">${weeks}</div>` + '<button class="main jump" data-go="jump" hidden>Back to This Week</button>';
}
let seen = null;
function watchWeek() {   // offers the way back once this week is scrolled out of sight
  seen?.disconnect();
  if (!st.weeks) return;
  const box = $(st.tab), jump = box.querySelector('.jump');
  seen = new IntersectionObserver(([e]) => { jump.hidden = e.isIntersecting; });
  seen.observe(box.querySelector('.wkcard.now'));
}
function weekCard(w) {
  const list = live().filter(x => weekOf(x.date) === w), now = w === weekOf(today());
  const week = daysOf(w), good = week.filter(d => !isBreak(d) && made(d)).length;
  const days = week.map(d => {
    if (isBreak(d)) return breakCell(d);
    const sum = add(on(d), 'mi'), full = sum >= GOAL;
    return `<button class="${full ? 'did' : sum ? 'some' : ''}${d === today() ? ' today' : ''}${d === st.fresh ? ' pop-in' : ''}" style="--p:${Math.min(100, sum / GOAL * 100)}%" data-go="day" data-day="${d}" aria-label="${say(d, {weekday: 'long', month: 'long', day: 'numeric'})}${sum ? ', ' + mi(sum) + (full ? ', goal reached' : '') : ''}"><small>${say(d, {weekday: 'short'})}</small>${toDate(d).getDate()}${full ? `${TICK}<u>${PRIZE}</u>` : ''}${sum ? `<em>${miles(sum)}</em>` : ''}</button>`;
  }).join('');
  /* One bubble for each kind of workout, with its miles for the week. */
  const kinds = new Map();
  for (const x of list) { const k = x.name.toLowerCase(), was = kinds.get(k) || {x, mi: 0}; kinds.set(k, {x, mi: was.mi + (x.mi || 0)}); }
  const each = [...kinds.values()].sort((a, b) => b.mi - a.mi).map(k => `<span style="--m:${moveOf(k.x)[3]}">${moveOf(k.x)[2]} ${esc(k.x.name)} ${miles(k.mi)} mi</span>`).join('');
  const mins = add(list, 'mins');
  return weekFrame(w, days, `<p class="sum">${list.length ? `${mi(add(list, 'mi'))}${mins ? `, ${many(mins, 'minute')}` : ''}<small>${good ? `Goal reached on ${many(good, 'day')}` : ''}</small>` : now ? 'Nothing yet this week' : w > today() ? 'Nothing yet' : 'No workouts'}</p>${each ? `<div class="did-list">${each}</div>` : ''}`);
}
function drawExercise() {
  $('exercise').innerHTML = topBar('Exercise') + warnings() + (st.weeks ? allWeeks(live(), weekCard) : `
    <section class="ask">${isBreak(today()) ? breakTop + '<h2>Did something anyway?</h2>' : goal() + '<h2>What did you do today?</h2>'}${moves(today())}${entries(today())}</section>${weekCard(weekOf(today()))}`);
  watchWeek();
}
function yay(bits) {
  const box = document.createElement('div'); box.className = 'yay'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({length: 26}, (_, i) => {
    const a = i / 26 * 2 * Math.PI, far = 120 + (i * 53) % 170;
    return `<i style="--dx:${Math.round(Math.cos(a) * far)}px;--dy:${Math.round(Math.sin(a) * far * 1.3)}px;--r:${(i * 97) % 360 - 180}deg;--z:${22 + (i * 7) % 20}px">${bits[i % bits.length]}</i>`;
  }).join('');
  document.body.append(box); setTimeout(() => box.remove(), 1600);
}

/* ---------- Kids: Faith, Speech, Writing and Outside, every day ---------- */
const kidId = (day, what) => `kid-${day}-${what}`;
const wordItems = day => liveKids().filter(x => x.what === 'word' && x.date === day).sort((a, b) => a.id.localeCompare(b.id));
const kid = (day, what) => { if (what === 'word') return wordItems(day)[0] || null; const x = db.items[kidId(day, what)]; return x && !x.deleted ? x : null; };
const liveKids = () => Object.values(db.items).filter(x => x.type === 'kid' && !x.deleted);
const done = (day, t) => (t[4] || [t[0]]).some(what => kid(day, what));
/* Days from before Writing was added only ask for the other three, so the ones she finished stay finished.
   The day it reached this phone is kept: if that day was already finished, Writing starts the day after. */
const REST = DAILY.filter(t => t[0] !== 'writing');
if (!window.DEMO && !db.writingFrom) {
  const start = !liveKids().length ? WRITING_FROM : REST.every(t => done(today(), t)) ? plus(today(), 1) : today();
  db.writingFrom = start > WRITING_FROM ? start : WRITING_FROM; save();
}
const tasks = day => day >= (db.writingFrom || WRITING_FROM) ? DAILY : REST;
const count = day => tasks(day).filter(t => done(day, t)).length;
const allDone = day => count(day) === tasks(day).length;
const wrote = x => esc(x.note);
/* The things for a day, on the main screen and in any day's pop-up. Each turns green when it's done. */
function choice(day, what) {   // one of Faith's choices
  const a = ASK[what], x = kid(day, what);
  return `<button class="choice${x ? ' ok' : ''}" data-go="kid" data-day="${day}" data-what="${what}" aria-label="${a.name}${x ? ', done' : ''}"><i aria-hidden="true">${a.icon}</i><span>${a.name}${x && wrote(x) ? `<small>${wrote(x)}</small>` : ''}</span>${x ? TICK : ''}</button>`;
}
function checks(day) {
  return `<div class="checks">${tasks(day).map(t => {
    const ok = done(day, t), x = !t[4] && kid(day, t[0]), said = x && (t[0] === 'word' ? many(dayWords(day).length, 'word') + (day === today() ? ' today' : '') : wrote(x));
    return `<button class="check${ok ? ' ok' : ''}" style="--m:${t[3]}" data-go="${t[4] ? 'faith' : 'kid'}" data-day="${day}" data-what="${t[0]}" aria-label="${t[1]}${ok ? ', done' : ''}"><i aria-hidden="true">${t[2]}</i><span>${t[1]}${said ? `<small>${said}</small>` : ''}</span>${ok ? TICK : '<span class="tick empty"></span>'}</button>`;
  }).join('')}</div>`;
}
const progress = day => allDone(day) ? `All done! ${PRIZE}` : `${count(day)} of ${tasks(day).length} done`;
function kidWeek(w) {
  const week = daysOf(w), work = week.filter(d => !isBreak(d)), good = work.filter(allDone).length, now = w === weekOf(today());
  const days = week.map(d => {
    if (isBreak(d)) return breakCell(d);
    const n = count(d), full = allDone(d), names = tasks(d).filter(t => done(d, t));
    return `<button class="${full ? 'did' : n ? 'some' : ''}${d === today() ? ' today' : ''}${d === st.fresh ? ' pop-in' : ''}" style="--p:${n / tasks(d).length * 100}%" data-go="kidday" data-day="${d}" aria-label="${say(d, {weekday: 'long', month: 'long', day: 'numeric'})}${n ? `, ${full ? 'all done' : names.map(t => t[1]).join(' and ') + ' done'}` : ''}"><small>${say(d, {weekday: 'short'})}</small>${toDate(d).getDate()}${full ? `${TICK}<u>${PRIZE}</u>` : names.map(t => `<s>${t[2]}</s>`).join('')}</button>`;
  }).join('');
  const each = DAILY.map(t => [t, work.filter(d => done(d, t)).length]).filter(x => x[1]).map(([t, n]) => `<span style="--m:${t[3]}">${t[2]} ${t[1]} ${many(n, 'day')}</span>`).join('');
  /* The words from the week, so they're easy to go back over with the kids. Only in All Weeks, to keep the main screen simple. */
  const words = !st.weeks ? [] : [...new Map(week.flatMap(dayWords).map(w => [low(w.text), w.text])).values()];
  return weekFrame(w, days, `<p class="sum">${good ? `All done on ${many(good, 'day')}` : each ? 'No full days yet' : now ? 'Nothing yet this week' : w > today() ? 'Nothing yet' : 'Nothing this week'}</p>${each ? `<div class="did-list">${each}</div>` : ''}${words.length ? `<p class="words"><b>Words learned</b>${words.map(esc).join(', ')}</p>` : ''}`);
}
function drawKids() {
  if (st.book) return drawBook();
  $('kids').innerHTML = topBar('Kids') + warnings() + (st.weeks ? allWeeks(liveKids(), kidWeek) : `
    <section class="ask">${isBreak(today()) ? breakTop + '<h2>Did something anyway?</h2>' : `<h2>What did you do today?</h2><p class="prog" role="status">${progress(today())}</p>`}${checks(today())}</section>${kidWeek(weekOf(today()))}`);
  watchWeek();
}
function kidDay(day) {
  pop(`<h2>${dayTitle(day)}</h2><p class="prog">${isBreak(day) ? 'Break Day, nothing needed' : progress(day)}</p>${checks(day)}<button class="link" data-go="close" style="width:100%;margin-top:8px">Close</button>`);
}
/* Faith's four choices. Any one is enough, and the ones she did have a check. */
function faithList() {
  const t = DAILY.find(t => t[4]);
  pop(`<h2>${t[2]} ${t[1]}</h2><p>${dayTitle(kd.date)}</p><p class="prog">${done(kd.date, t) ? 'Done for the day!' : 'Pick any one'}</p><div class="choices">${t[4].map(what => choice(kd.date, what)).join('')}</div><button class="link" data-go="faithback" style="width:100%;margin-top:8px">Close</button>`);
}
const inFaith = what => DAILY.some(t => t[4]?.includes(what));
let kd = null;   // the thing being checked off or changed, and if she came from a day's pop-up
function drawKid() {
  const a = ASK[kd.what], was = kid(kd.date, kd.what);
  pop(`<h2>${a.icon} ${a.name}</h2><p>${dayTitle(kd.date)}</p><form data-more="kid"><label for="k-note">${a.ask} ${a.must ? '<em>*</em>' : '<i>(optional)</i>'}<input id="k-note" autocomplete="off" autocapitalize="words" maxlength="120" placeholder="${a.hint}" value="${esc(was?.note)}"></label>${a.quick ? `<div class="quick two">${a.quick.map(n => `<button type="button" data-go="kidquick" data-n="${n}">${n}</button>`).join('')}</div>` : ''}
    <p class="err" id="m-err" role="alert"></p>
    <div class="two">${was ? '<button type="button" class="del" data-go="kidundo">Uncheck</button>' : '<button type="button" class="pill" data-go="kidback">Cancel</button>'}<button class="main s">Done</button></div>${was ? '<button type="button" class="link" data-go="kidback">Cancel</button>' : ''}</form>`);
  if (a.must) $('k-note').focus();
  else document.activeElement?.blur();   // the note is optional, so the keyboard stays out of the way
}
function saveKid() {
  const note = tidy($('k-note').value, 120);
  if (ASK[kd.what].must && !note) { $('m-err').textContent = 'Type what it was to check this off.'; $('k-note').focus(); return; }
  checkOff({note});
}
function checkOff(words) {
  const before = allDone(kd.date);
  put({id: kidId(kd.date, kd.what), type: 'kid', date: kd.date, what: kd.what, sign: '', spoken: '', note: '', ...words});
  if (!party(before)) kd.back ? kidDay(kd.date) : $('pop').close();
  draw(); st.fresh = '';
}
/* Celebrates when the last thing for a day gets done. The draw() after it shows the day popping in. */
function party(before) {
  if (before || !allDone(kd.date) || isBreak(kd.date) || kd.date > today()) return false;
  st.fresh = kd.date; $('pop').close(); yay(['🏆', '💪', '🎉', '🧸', '⭐']);
  return true;
}

/* ---------- Words ----------
   A day's words are items of type 'kid' with what 'word', as many as she likes. Words they knew before the app are type 'known', with no date.
   An item holds its words in sign, spoken or both. Older ones can hold several, with commas between them, so each word is read out on its own. */
const cut = s => (s || '').split(',').map(w => tidy(w, 120)).filter(Boolean);
const low = s => s.toLowerCase();
function wordsOf(x) {
  const all = new Map();
  for (const how of ['sign', 'spoken']) for (const text of cut(x[how])) all.set(low(text), {text, ...all.get(low(text)), [how]: true});
  return [...all.values()].map((w, i) => ({...w, id: x.id, i, date: x.date || ''}));
}
const allWords = () => Object.values(db.items).filter(x => !x.deleted && (x.type === 'known' || x.type === 'kid' && x.what === 'word' && x.date <= today()))
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updated - a.updated).flatMap(wordsOf);
const dayWords = day => wordItems(day).flatMap(wordsOf);
const different = list => new Set(list.map(w => low(w.text))).size;   // a word learned both ways, or twice, is one word
const SIGNED = '<i aria-hidden="true">👌</i>Signed', SPOKEN = TALK + 'Spoken';
const wordRow = (w, note = '') => `<button class="word" data-go="word" data-id="${esc(w.id)}" data-i="${w.i}"><b>${esc(w.text)}${note && `<small>${note}</small>`}</b>${w.sign ? `<span class="signed">${SIGNED}</span>` : ''}${w.spoken ? `<span>${SPOKEN}</span>` : ''}</button>`;
/* A day's words, from its Speech box. */
function drawWords() {
  const list = dayWords(kd.date);
  pop(`<h2>${TALK} Speech</h2><p>${dayTitle(kd.date)}</p><div class="wordlist">${list.map(w => wordRow(w)).join('')}</div><p class="tip">${list.length ? 'Tap a word to fix or delete it.' : 'No words yet for this day.'}</p><button class="main s" data-go="addword">+ Add a Word He Learned <u>${kd.date === today() ? 'Today' : 'That Day'}</u></button><button class="bookbtn" data-go="book"><i aria-hidden="true">📚</i><span>View/Edit All Words He’s Learned<small>${many(different(allWords()), 'word')} learned so far</small></span></button><button class="link" data-go="wordsback" style="width:100%;margin-top:8px">Close</button>`);
}
/* The Word Book: every word, newest day first and then the ones they already knew, or all together from A to Z. Her choice is remembered. */
function drawBook() {
  if (!$('book-list')) $('kids').innerHTML = topBar('Kids') + `<section class="ask book"><h2>Words Zeek knows</h2><div class="count" id="book-count"></div><button class="big" data-go="addknown">Does Zeek already know some words? <span>+ Add them here!</span></button><input id="book-find" type="search" autocomplete="off" autocapitalize="none" aria-label="Search the words" placeholder="Search the words" value="${esc(st.find)}"><div class="kind" id="book-sort" role="group" aria-label="Sort the words"></div></section><div id="book-list"></div>`;
  const all = allWords(), find = low(tidy(st.find)), list = all.filter(w => low(w.text).includes(find)), days = [...new Set(list.map(w => w.date))];
  /* A word he both signs and says counts in each of those, and once in the total. */
  $('book-count').innerHTML = [[SIGNED, all.filter(w => w.sign)], [SPOKEN, all.filter(w => w.spoken)], ['Total', all]].map(([name, these]) => `<div><b>${comma(different(these))}</b><span>${name}</span></div>`).join('');
  const year = d => d.slice(0, 4) === today().slice(0, 4) ? '' : ', ' + d.slice(0, 4);
  const card = (title, these, row, known) => `<section class="wkcard${known ? ' known' : ''}"><header><b>${title}</b>${these.length}</header><div class="wordlist">${these.map(row).join('')}</div></section>`;
  const az = db.sort === 'az', letter = w => /^\p{L}/u.test(w.text) ? w.text[0].normalize('NFD')[0].toUpperCase() : '#';
  $('book-sort').innerHTML = [['new', 'Most Recent'], ['az', 'A to Z']].map(([id, name]) => `<button data-go="sort" data-sort="${id}" aria-pressed="${az === (id === 'az')}">${name}</button>`).join('');
  $('book-list').innerHTML = (az
    ? [...new Set(list.sort((a, b) => a.text.localeCompare(b.text, 'en', {sensitivity: 'base'})).map(letter))].map(l => card(l, list.filter(w => letter(w) === l), w => wordRow(w, w.date ? say(w.date, {month: 'short', day: 'numeric'}) + year(w.date) : 'Already known')))
    : days.map(d => card(d ? dayTitle(d) + year(d) : 'Already Known', list.filter(w => w.date === d), w => wordRow(w), !d))).join('')
    || `<p class="note warn">${find ? 'No words match that.' : 'No words yet. Add one in Speech, or add the ones they already know here.'}</p>`;
}
let wd = null;   // the word being added or changed. from: 'day', 'known' or 'book'
let how = {sign: false, spoken: true};   // starts the way the last word was added
function drawWordForm() {
  const was = wd.id && wordsOf(db.items[wd.id])[wd.i], known = wd.from === 'known', on = was || how;
  const mark = (id, name) => `<button type="button" data-go="mark" id="w-${id}" aria-pressed="${!!on[id]}">${name}</button>`;
  pop(`<h2>${TALK} ${was ? 'Edit Word' : known ? 'Words Zeek Knows' : 'Add Word'}</h2><p>${known ? 'Add words Zeek already knew before this app, as many as you like.' : was && !was.date ? 'Already Known' : dayTitle(was ? was.date : kd.date)}</p>
    <form data-more="word"><label for="w-text">What word? <em>*</em><input id="w-text" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="120" placeholder="Like Thank you" value="${esc(was?.text)}" aria-required="true"></label>
    <div><b class="ways">How do they know it? Pick one or both.</b><div class="kind" role="group" aria-label="How they know it">${mark('sign', SIGNED)}${mark('spoken', SPOKEN)}</div></div>
    <p class="err" id="m-err" role="alert"></p>${known ? `<p class="added" role="status">${wd.added.length ? `<b>Added:</b> ${wd.added.map(esc).join(', ')}` : ''}</p>` : ''}
    <div class="two">${was ? '<button type="button" class="del" data-go="worddel">Delete</button>' : `<button type="button" class="pill" data-go="wordback">${known ? 'Done' : 'Cancel'}</button>`}<button class="main s">${was ? 'Save' : 'Add'}</button></div>${was ? '<button type="button" class="link" data-go="wordback">Cancel</button>' : ''}</form>`);
  if (!was) $('w-text').focus();
}
const keep = (x, list) => put({...x, sign: list.filter(w => w.sign).map(w => w.text).join(', '), spoken: list.filter(w => w.spoken).map(w => w.text).join(', '), deleted: !list.length});
function saveWord() {
  const oops = text => { $('m-err').textContent = text; if (!cut($('w-text').value).length) $('w-text').focus(); };
  const sign = $('w-sign').getAttribute('aria-pressed') === 'true', spoken = $('w-spoken').getAttribute('aria-pressed') === 'true';
  const texts = [...new Map(cut($('w-text').value).map(t => [low(t), t])).values()];
  if (!texts.length) return oops('Type a word.');
  if (!sign && !spoken) return oops('Pick signed, spoken or both.');
  if (wd.id) {
    const x = db.items[wd.id], list = wordsOf(x);
    list.splice(wd.i, 1, ...texts.map(text => ({text, sign, spoken}))); keep(x, list);
    return wordDone();
  }
  how = {sign, spoken};
  /* A word that's already there the same way isn't added twice: on that day for Speech, anywhere for Already Known. */
  const there = wd.from === 'known' ? allWords() : dayWords(kd.date);
  const fresh = texts.filter(t => !there.some(w => low(w.text) === low(t) && (w.sign || !sign) && (w.spoken || !spoken)));
  if (!fresh.length) return oops(`${texts.join(', ')} ${texts.length > 1 ? 'are' : 'is'} already ${wd.from === 'known' ? 'in the Word Book' : 'on the list'}.`);
  const make = text => ({id: newId(), type: 'known', sign: sign ? text : '', spoken: spoken ? text : ''});
  if (wd.from === 'known') { fresh.forEach(t => put(make(t))); wd.added.push(...fresh); draw(); return drawWordForm(); }
  const before = allDone(kd.date);
  const now = Date.now().toString(36);   // a day's words sort by id, so words typed together are numbered to stay in order
  fresh.forEach((t, i) => put({...make(t), id: `${kidId(kd.date, 'word')}-${now}${String(i).padStart(2, '0')}${newId().slice(-6)}`, type: 'kid', date: kd.date, what: 'word', note: ''}));
  if (!party(before)) drawWords();
  draw(); st.fresh = '';
}
function wordDone() { draw(); go.wordback(); }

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
  start() { open('start'); }, weeks() { open(st.tab, true); }, book() { $('pop').close(); open('kids', false, true); },
  jump() { $(st.tab).querySelector('.wkcard.now').scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); },
  budget() { open('budget'); }, exercise() { open('exercise'); }, kids() { open('kids'); },
  move(b) { ed = {type: 'workout', date: b.dataset.day, move: b.dataset.move, name: '', mi: 0, mins: 0}; drawWorkout(); },
  edit(b) { const x = db.items[b.dataset.id]; ed = {...x, move: moveOf(x)[0]}; drawWorkout(); },
  day(b) {
    const d = b.dataset.day, sum = add(on(d), 'mi');
    pop(`<h2>${dayTitle(d)}</h2><p>${isBreak(d) ? `Break Day, nothing needed.${sum ? ` ${mi(sum)} done.` : ''}` : sum >= GOAL ? `${mi(sum)} ${PRIZE}` : sum ? `${mi(sum)} done, ${miles(GOAL - sum)} to go` : d > today() ? 'Nothing yet.' : 'Nothing yet. What did you do?'}</p>${entries(d)}${moves(d)}<button class="link" data-go="close" style="width:100%;margin-top:8px">Close</button>`);
  },
  quick(b) { $('m-mi').value = b.dataset.n; },
  delete() { put({...ed, deleted: true}); $('pop').close(); draw(); },
  word(b) { wd = {id: b.dataset.id, i: +b.dataset.i, from: b.closest('#pop') ? 'day' : 'book'}; drawWordForm(); },
  sort(b) { db.sort = b.dataset.sort; save(); drawBook(); },
  addword() { wd = {from: 'day'}; drawWordForm(); },
  addknown() { wd = {from: 'known', added: []}; drawWordForm(); },
  mark(b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); $('m-err').textContent = ''; },
  worddel() { const x = db.items[wd.id]; keep(x, wordsOf(x).filter((w, i) => i !== wd.i)); wordDone(); },
  wordback() { if (wd.from === 'day') drawWords(); else $('pop').close(); },
  wordsback() { if (kd.back) kidDay(kd.date); else $('pop').close(); },
  kidday(b) { kidDay(b.dataset.day); },
  kid(b) { kd = {date: b.dataset.day, what: b.dataset.what, back: b.closest('.choices') ? kd.back : !!b.closest('#pop')};
    if (kd.what === 'word') return drawWords();
    if (!ASK[kd.what].simple) return drawKid();
    if (kid(kd.date, kd.what)) go.kidundo(); else checkOff({});
  },
  faith(b) { kd = {date: b.dataset.day, back: !!b.closest('#pop')}; faithList(); },
  faithback() { if (kd.back) kidDay(kd.date); else $('pop').close(); },
  kidquick(b) { $('k-note').value = b.dataset.n; },
  kidundo() { put({...kid(kd.date, kd.what), deleted: true}); go.kidback(); draw(); },
  kidback() { if (inFaith(kd.what)) faithList(); else if (kd.back) kidDay(kd.date); else $('pop').close(); },
  close() { $('pop').close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) go[b.dataset.go](b);
  else if (e.target === $('pop')) $('pop').close();
  else if (window.DEMO && e.target.closest('[data-act=reset]')) loadDemo();   // Start Demo Over, on the Budgeting screen
});
document.addEventListener('input', e => {
  if (e.target.id === 'book-find') { st.find = e.target.value; return drawBook(); }
  if (e.target.closest('#pop') && $('m-err')) $('m-err').textContent = ''; });
document.addEventListener('submit', e => {
  if (!e.target.dataset.more) return;
  e.preventDefault();
  if (e.target.dataset.more === 'kid') return saveKid();
  if (e.target.dataset.more === 'word') return saveWord();
  const oops = (text, id) => { $('m-err').textContent = text; $(id).focus(); };
  const far = $('m-mi').value.replace(/\s/g, ''), time = $('m-mins').value.replace(/[,\s]/g, '');
  const dist = /^(\d{1,2}(\.\d*)?|\.\d+)$/.test(far) ? Math.round(parseFloat(far) * 100) : 0;
  if (!dist) return oops(ed.move === 'other' ? 'Pick about how far it felt like.' : 'Type the miles, like 0.5.', 'm-mi');
  if (time && !/^[1-9]\d{0,3}$/.test(time)) return oops('Type the minutes, like 30, or leave them empty.', 'm-mins');
  const before = made(ed.date), name = ed.move === 'other' && tidy($('m-name').value) || MOVES.find(m => m[0] === ed.move)[1];
  put({...ed, id: ed.id || newId(), name, mi: dist, mins: +time});
  $('pop').close();
  if (!before && made(ed.date) && !isBreak(ed.date) && ed.date <= today()) { st.fresh = ed.date; yay(['🏆', '💪', '🎉', '💜', '⭐']); }   // the party is for reaching the mile
  draw(); st.fresh = '';
});

/* ---------- Backup: the same Google Sheet and link as Budgeting, on tabs of their own ----------
   SHEETS says how each type of item looks in the sheet. The script builds the tabs from this, so a new type
   or column only needs adding here and the script never needs replacing. */
const SHEETS = {
  workout: {tab: 'Exercise', row: x => ({Date: x.date, Workout: x.name, Miles: (x.mi || 0) / 100, Minutes: x.mins || ''})},
  known: {tab: 'Kids', row: x => ({Date: '', Item: 'Already Known Word', 'Sign Language': x.sign || '', 'Spoken Words': x.spoken || '', Notes: ''})},
  kid: {tab: 'Kids', row: x => ({Date: x.date, Item: (inFaith(x.what) ? 'Faith: ' : '') + (ASK[x.what]?.name || x.what), 'Sign Language': x.sign || '', 'Spoken Words': x.spoken || '', Notes: x.note || ''})}
};
const backupLink = () => window.DEMO ? '' : budgetData().backup || '';
let timer = 0, running = null;
function syncSoon() { clearTimeout(timer); timer = setTimeout(sync, 1500); }
function sync() { return running ||= doSync().finally(() => running = null); }
async function doSync() {   // 'ok', 'failed', or 'old' when the script in the sheet can't keep everything
  const link = backupLink();
  if (!link) return 'ok';
  if (link !== db.link) { db.link = link; db.synced = 0; for (const x of Object.values(db.items)) db.dirty[x.id] = x.updated; save(); }   // a new backup gets everything
  const sent = {...db.dirty}, pull = !db.synced;   // everything is only read back once, for a new phone
  if (!pull && !Object.keys(sent).length) return 'ok';
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    const more = Object.keys(sent).map(id => db.items[id]).filter(Boolean);
    const rows = more.map(x => ({tab: SHEETS[x.type].tab, cells: SHEETS[x.type].row(x)}));
    const r = await fetch(link, {method: 'POST', body: JSON.stringify({more, rows, pull}), signal: stop.signal});
    const got = await r.json();
    if (!got.ok) return 'failed';
    /* The current script names what it kept. The one before it kept only workouts, and the first one kept nothing here. */
    const reads = Array.isArray(got.more), kept = new Set(got.saved || (reads ? more.filter(x => x.type === 'workout').map(x => x.id) : []));
    const old = !reads || more.some(x => !kept.has(x.id)), news = old !== db.oldScript;
    db.oldScript = old;
    if (reads) {
      for (const x of got.more) if (x?.id && !(db.items[x.id]?.updated >= x.updated)) db.items[x.id] = x;
      for (const id in sent) if (kept.has(id) && db.dirty[id] === sent[id]) delete db.dirty[id];
      db.synced = Date.now();
      if (Object.keys(db.dirty).some(id => db.dirty[id] !== sent[id])) syncSoon();   // changed while sending
    }
    save();
    if (news || got.more?.length) draw();
    return old ? 'old' : 'ok';
  } catch (e) { return 'failed'; /* no signal: tried again next time */ } finally { clearTimeout(t); }
}

/* For Backup Data in app.js: how many things in each part are still waiting to be backed up. */
const waiting = type => Object.keys(db.dirty).filter(id => db.items[id]?.type === type).length;
window.Extra = {sync, draw, start: () => open('start'), waiting: () => [['Exercise', waiting('workout')], ['Kids', waiting('kid') + waiting('known')]]};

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

'use strict';
/* The opening screen, Exercise and Calories. Budgeting is app.js, which knows nothing about this file.
   Buttons here use data-go, because app.js answers every data-act. */
{
/* ---------- Easy things to change ---------- */
const WORKOUTS = ['Walk', 'Run', 'Strength', 'Yoga', 'Stretching'];   // to start with; she can change the list in the app
/* ------------------------------------------- */

const HERE = new URL('.', document.currentScript.src).href;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tidy = s => s.trim().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').slice(0, 60);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const comma = n => n.toLocaleString('en-US');
const many = (n, word) => `${comma(n)} ${word}${n === 1 ? '' : 's'}`;
/* '1.5' -> 1.5; anything that isn't a plain positive number -> 0 */
const num = s => { s = s.replace(/[,\s]/g, ''); return /^(\d{1,5}(\.\d*)?|\.\d+)$/.test(s) ? parseFloat(s) : 0; };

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
   items: {id, type, date, ...}, where type is
     workout: name, mins (0 if not given)
     food:    name, kcal, and when it was scanned: code, amt, unit, sk (calories in a serving), sg (its size), ml (a drink)
     list:    names, her list of workouts (one item, id 'workouts') */
const KEY = window.DEMO ? 'rachies-goals-more-demo' : 'rachies-goals-more-v1';
const BUDGET = 'rachies-goals-v1';
let db = {items: {}, dirty: {}, link: '', synced: 0, oldScript: false};
let saveFailed = false;
try { db = {...db, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) { saveFailed = true; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch (e) { saveFailed = true; } }
const loadDemo = () => { db = {...db, items: DEMO.more(), dirty: {}, week: DEMO.week}; save(); };
if (window.DEMO && db.week !== DEMO.week) loadDemo();

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const live = type => Object.values(db.items).filter(x => x.type === type && !x.deleted);
const on = (type, day) => live(type).filter(x => x.date === day).sort((a, b) => a.id.localeCompare(b.id));
const kcalOn = day => on('food', day).reduce((n, x) => n + x.kcal, 0);
const myWorkouts = () => db.items.workouts?.names || WORKOUTS;
function put(x) {
  const stamp = Math.max(Date.now(), (db.items[x.id]?.updated || 0) + 1);
  db.items[x.id] = {...x, updated: stamp};
  db.dirty[x.id] = stamp;
  save(); syncSoon();
}

/* ---------- Screens ---------- */
const st = {tab: 'start', day: today(), now: today()};
$('home').insertAdjacentHTML('beforebegin', '<main id="start" class="screen more" hidden></main><main id="exercise" class="screen more" hidden></main><main id="calories" class="screen more" hidden></main>');
document.body.insertAdjacentHTML('beforeend', '<dialog id="pop" class="more pop"></dialog>');
document.querySelector('#home h1').insertAdjacentHTML('beforeend', '<button id="to-start" data-go="start" aria-label="Back to the opening screen"><span><svg viewBox="0 0 24 24" fill="none" stroke="#1f6b3d" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11.5 12 4l9 7.5M6 10v10h12V10"/></svg></span></button>');

function open(tab) { st.tab = tab; st.day = today(); draw(); scrollTo(0, 0); if (tab === 'start') sync(); }
function draw() {
  document.body.dataset.tab = st.tab;
  for (const t of ['start', 'exercise', 'calories']) $(t).hidden = st.tab !== t;
  ({start: drawStart, exercise: drawExercise, calories: drawCalories})[st.tab]?.();
}
const warnings = () => (saveFailed ? '<p class="note warn">This phone can\'t save right now, so new entries may be lost.</p>' : '') +
  (db.oldScript ? '<p class="note warn">Exercise and Calories are saved on this phone, but not backed up yet. The backup script in the Google Sheet needs its update.</p>' : '');
function drawStart() {
  $('start').innerHTML = `<h1><img src="${HERE}logo.svg" alt="Rachie's Goals"></h1>${window.DEMO ? '<div class="note warn">Demo</div>' : ''}${warnings()}` +
    [['budget', '💵', 'Budgeting'], ['exercise', '💪', 'Exercise'], ['calories', '🍎', 'Calories']].map(([t, icon, name]) => `<button class="tab" data-go="${t}"><span aria-hidden="true">${icon}</span>${name}</button>`).join('');
}
/* Shared top: Back, the week with arrows, and its seven days with a small mark under each. */
function top(title, mark) {
  const w = weekOf(st.day), short = {month: 'short', day: 'numeric'};
  const days = Array.from({length: 7}, (_, i) => plus(w, i)).map(d => `<button data-go="day" data-day="${d}" class="${d === st.day ? 'on' : ''}" aria-pressed="${d === st.day}"${d > today() ? ' disabled' : ''}><small>${say(d, {weekday: 'short'})}</small>${toDate(d).getDate()}<u>${mark(d)}</u></button>`).join('');
  return `<div class="bar"><div class="top"><button class="pill" data-go="start">Back</button><h2>${title}</h2><span class="gap"></span></div></div>
    <div class="weekbar"><button data-go="shift" data-n="-7" aria-label="Week before">‹</button><div><b>${weekName(w)}</b>${say(w, short)} - ${say(plus(w, 6), short)}</div><button data-go="shift" data-n="7" aria-label="Week after"${w >= weekOf(today()) ? ' disabled' : ''}>›</button></div>
    <div class="days">${days}</div><h2 class="day">${dayTitle(st.day)}</h2>${warnings()}`;
}

/* ---------- Exercise ---------- */
const TICK = '<span class="box"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 10 18 20 6"/></svg></span>';
function drawExercise() {
  const w = weekOf(st.day), done = on('workout', st.day);
  const week = live('workout').filter(x => weekOf(x.date) === w), mins = week.reduce((n, x) => n + x.mins, 0);
  /* A workout she has since taken off her list still shows on the days she did it. */
  const names = [...myWorkouts(), ...done.map(x => x.name).filter(n => !myWorkouts().some(m => same(m, n)))];
  $('exercise').innerHTML = top('Exercise', d => { const n = on('workout', d).length; return n ? '✓' + (n > 1 ? n : '') : ''; }) +
    names.map(n => {
      const x = done.find(y => same(y.name, n));
      return `<div class="check${x ? ' on' : ''}"><button data-go="tick" data-name="${esc(n)}" role="checkbox" aria-checked="${!!x}">${TICK}${esc(n)}</button>${x ? `<button class="link" data-go="mins" data-id="${esc(x.id)}">${x.mins ? comma(x.mins) + ' min' : '+ Minutes'}</button>` : ''}</div>`;
    }).join('') +
    `<div class="total"><b>${comma(week.length)}</b>${week.length === 1 ? 'Workout' : 'Workouts'} ${w === weekOf(today()) ? 'This Week' : 'That Week'}${mins ? `<br>${many(mins, 'minute')}` : ''}</div>
    <button class="big" data-go="list">Change My Workouts</button>`;
}
function drawList(msg = '') {
  pop(`<h2>My Workouts</h2>${myWorkouts().map(n => `<div class="list"><span>${esc(n)}</span><button data-go="unlist" data-name="${esc(n)}" aria-label="Remove ${esc(n)}">Remove</button></div>`).join('')}
    <form data-more="list"><label for="m-new">Add a workout<input id="m-new" autocomplete="off" autocapitalize="words" maxlength="60" placeholder="Like Swimming"></label><p class="err" role="alert">${msg}</p>
    <div class="two"><button type="button" class="pill" data-go="close">Done</button><button class="main s" style="margin:0">Add</button></div></form>`);
}
const setList = names => put({id: 'workouts', type: 'list', date: '', names});

/* ---------- Calories ---------- */
const per = f => f.ml ? 'mL' : 'g';
const units = f => [['s', 'Servings', 1], ['g', f.ml ? 'mL' : 'Grams', 0], ['oz', f.ml ? 'Fl oz' : 'Ounces', 0]];
const servings = f => f.unit === 's' ? f.amt : f.sg ? f.amt * (f.unit === 'oz' ? (f.ml ? 29.5735 : 28.3495) : 1) / f.sg : 0;
const total = f => Math.round(servings(f) * f.sk);
const portion = x => !x.unit ? '' : `${+x.amt.toFixed(2)} ${x.unit === 's' ? (x.amt === 1 ? 'serving' : 'servings') : x.unit === 'oz' ? (x.ml ? 'fl oz' : 'oz') : per(x)}`;
function drawCalories() {
  const list = on('food', st.day);
  $('calories').innerHTML = top('Calories', d => { const k = kcalOn(d); return k ? comma(k) : ''; }) +
    `<div class="total"><b>${comma(kcalOn(st.day))}</b>${st.day === today() ? 'Calories Today' : 'Calories'}</div>
    <button class="main" data-go="scan">Scan Barcode</button><button class="big" data-go="type">Type It In</button>
    <section class="store" ${list.length ? '' : 'hidden'}><header><h3>Food</h3></header>${list.map(x => `<button class="item" data-go="food" data-id="${esc(x.id)}"><span>${esc(x.name || 'Food')}${x.unit ? `<small>${portion(x)}</small>` : ''}</span><b>${comma(x.kcal)}</b></button>`).join('')}</section>
    <p class="credit">Scanned foods come from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a></p>`;
}

/* ---------- Pop-ups ---------- */
function pop(html, focus) { stopCamera(); $('pop').innerHTML = html; if (!$('pop').open) $('pop').showModal(); if (focus) $(focus)?.focus(); }
const field = (id, text, v, place, need = true) => `<label for="${id}">${text} ${need ? '<em>*</em>' : ''}<input id="${id}" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="${place}" value="${esc(v || '')}"${need ? ' aria-required="true"' : ''}></label>`;
const nameBox = v => `<label for="m-name"><i>Optional</i><input id="m-name" autocomplete="off" autocapitalize="words" maxlength="60" placeholder="Food name" value="${esc(v)}"></label>`;
const ends = (id, text) => `<p class="err" id="m-err" role="alert"></p><div class="two">${id ? `<button type="button" class="del" data-go="delete" data-id="${esc(id)}">Delete</button>` : '<button type="button" class="pill" data-go="close">Cancel</button>'}<button class="main s" style="margin:0">${text}</button></div>${id ? '<button type="button" class="link" data-go="close">Cancel</button>' : ''}`;
const oops = (text, id) => { $('m-err').textContent = text; $(id)?.focus(); };

let f = null;   // the food being added or changed
function drawTyped() { pop(`<h2>${f.id ? 'Edit Food' : 'Add Food'}</h2><form data-more="typed">${field('m-kcal', 'Calories', f.kcal, 'Like 250')}${nameBox(f.name)}${ends(f.id, f.id ? 'Save' : 'Add')}</form>`, f.id ? '' : 'm-kcal'); }
/* A scanned food: what the label says, then how much she had. */
function drawFood(note = '') {
  const about = f.fix
    ? `${nameBox(f.name)}${field('m-sk', 'Calories in one serving', f.sk, 'From the label')}${field('m-sg', `Serving size in ${f.ml ? 'mL' : 'grams'}`, f.sg, 'Like 30', false)}`
    : `<p>${comma(Math.round(f.sk))} calories in ${f.per100 ? `100 ${per(f)}` : `a serving${f.sg ? ` (${+f.sg.toFixed(1)} ${per(f)})` : ''}`}. <button type="button" class="link" data-go="fix">Not right?</button></p>`;
  const can = units(f).filter(([u]) => u === 's' ? !f.per100 : f.sg || f.fix);
  pop(`<h2>${esc(!f.fix && f.name || (f.id ? 'Edit Food' : 'Add Food'))}</h2>${note ? `<p class="note">${note}</p>` : ''}<form data-more="food">${about}
    ${field('m-amt', 'How much?', f.amtText, 'Like 1.5')}
    <div class="kind${can.length === 3 ? ' three' : ''}" role="group" aria-label="Measured in">${can.map(([u, n]) => `<button type="button" data-go="unit" data-unit="${u}" aria-pressed="${f.unit === u}">${n}</button>`).join('')}</div>
    <p class="kcal" id="m-kc" role="status"></p>${ends(f.id, f.id ? 'Save' : 'Add')}</form>`);
  showTotal();
}
function readFood() {
  if ($('m-name')) f.name = tidy($('m-name').value);
  if ($('m-sk')) f.sk = num($('m-sk').value);
  if ($('m-sg')) f.sg = num($('m-sg').value);
  if ($('m-amt')) { f.amtText = $('m-amt').value; f.amt = num(f.amtText); }
}
function showTotal() { $('m-kc').innerHTML = `<b>${comma(total(f))}</b> calories`; }

/* ---------- Finding a scanned food ---------- */
/* UPC and EAN numbers end in a check digit, which catches most typing slips. */
function goodCode(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  return [...c].reverse().reduce((n, d, i) => n + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
}
const pad = c => c.length === 8 ? c : c.padStart(13, '0');   // a US code read as 12 or 13 digits is the same food
let asked = 0;   // so an answer that comes after Cancel, or after another scan, is ignored
async function lookUp(code) {
  code = pad(code);
  const mine = ++asked;
  /* Food she has had before: her own last version of it, which also works with no signal. */
  const had = live('food').filter(x => x.code === code && x.sk).sort((a, b) => b.updated - a.updated)[0];
  if (had) { const {name, sk, sg, ml, per100} = had; return startFood({code, name, sk, sg, ml, per100}); }
  pop('<h2>Looking it up...</h2><form><button type="button" class="pill" data-go="close">Cancel</button></form>');
  const got = await fetchFood(code);
  if (mine !== asked || !$('pop').open) return;
  if (got.problem) return pop(`<h2>Couldn't Look It Up</h2><form><p>${got.problem}</p><button type="button" class="main s" style="margin:0" data-go="again" data-code="${code}">Try Again</button><button type="button" class="big" style="margin:0" data-go="type">Type It In</button><button type="button" class="link" data-go="close">Cancel</button></form>`);
  startFood({code, ...got}, got.sk ? '' : 'The free food list doesn\'t have calories for this one. Copy them from the label once, and the app will remember it for next time.');
}
function startFood(food, note) {
  f = {type: 'food', name: '', sk: 0, sg: 0, ml: false, per100: false, ...food};
  f.fix = !f.sk; f.unit = f.per100 ? 'g' : 's'; f.amtText = f.per100 ? '' : '1'; f.amt = num(f.amtText);
  drawFood(note);
}
/* Sends only the barcode number. Returns {name, sk, sg, ml, per100}, with sk 0 if the food or its calories are missing, or {problem}. */
async function fetchFood(code) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity_unit`, {signal: stop.signal, referrerPolicy: 'no-referrer'});
    if (r.status === 404) return {};
    if (!r.ok) return {problem: 'The free food list is busy. Wait a minute and try again.'};
    return readProduct((await r.json()).product);
  } catch (e) {
    return {problem: 'The free food list didn\'t answer. Check the signal and try again.'};
  } finally { clearTimeout(t); }
}
function readProduct(p) {
  if (!p) return {};
  const n = p.nutriments || {}, pos = v => +v > 0 && isFinite(v) ? +v : 0;
  const brand = String(p.brands || '').split(',')[0].trim(), title = String(p.product_name_en || p.product_name || '').trim();
  const name = tidy(title && brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${title}` : title || brand);
  const ml = /^(ml|cl|l)$/i.test(p.serving_quantity_unit || p.product_quantity_unit || '');
  let k100 = pos(n['energy-kcal_100g']) || pos(n['energy_100g']) / 4.184, sg = pos(p.serving_quantity), sk = pos(n['energy-kcal_serving']);
  if (k100 > 905) k100 = sk = 0;   // more than pure fat, so the entry is wrong
  if (k100 && sg) sk = k100 * sg / 100;
  else if (k100 && sk) sg = sk / k100 * 100;
  else if (k100) return {name, ml, sk: k100, sg: 100, per100: true};
  return {name, ml, sk: Math.round(sk * 10) / 10, sg: Math.round(sg * 10) / 10};
}

/* ---------- Reading the barcode, all on the phone ---------- */
let reader = null, stream = null;
function loadReader() {
  return reader ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = HERE + 'barcode/zxing-reader.js'; s.onload = ok; s.onerror = no;
    document.head.append(s);
  }).then(() => ZXingWASM.prepareZXingModule({overrides: {locateFile: p => HERE + 'barcode/' + p}, fireImmediately: true}))
    .catch(e => { reader = null; throw e; });
}
async function read(image) {
  const got = await ZXingWASM.readBarcodes(image, {formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], maxNumberOfSymbols: 1, tryHarder: true});
  return got.filter(x => x.isValid).map(x => x.format === 'UPCE' ? wide(x.text) : x.text).find(goodCode) || '';
}
/* The short UPC-E code on small packages stands for a longer UPC-A number. */
function wide(c) {
  if (c.length !== 8) return c;
  const [n, a, b, d, e, g, last, check] = c;
  const mid = last <= '2' ? a + b + last + '0000' + d + e + g : last === '3' ? a + b + d + '00000' + e + g : last === '4' ? a + b + d + e + '00000' + g : a + b + d + e + g + '0000' + last;
  return n + mid + check;
}
function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
const otherWays = '<label class="file">Take a Photo Instead<input type="file" accept="image/*" capture="environment" id="m-photo"></label><button type="button" class="big" style="margin:0" data-go="digits">Type the Barcode Number</button><button type="button" class="link" data-go="close">Cancel</button>';
const scanProblem = text => pop(`<h2>Scan Barcode</h2><form><p class="note" role="alert">${text}</p>${otherWays}</form>`);
async function scan() {
  pop(`<h2>Scan Barcode</h2><div class="view"><video id="m-video" playsinline muted autoplay></video></div><form><p style="text-align:center" id="m-hint">Hold the barcode inside the box, about 8 inches away.</p>${otherWays}</form>`);
  const video = $('m-video'), here = () => video.isConnected && $('pop').open;
  const ready = loadReader(); ready.catch(() => {});
  let cam;
  try { cam = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: 'environment', width: {ideal: 1920}, height: {ideal: 1080}}}); }
  catch (e) { if (here()) scanProblem(e?.name === 'NotAllowedError' ? 'The camera is turned off for this app. You can take a photo of the barcode or type its number.' : 'The camera didn\'t open. You can take a photo of the barcode or type its number.'); return; }
  if (!here()) { cam.getTracks().forEach(t => t.stop()); return; }
  stream = cam; video.srcObject = cam; video.play().catch(() => {});
  try { await ready; } catch (e) { if (here()) scanProblem('The scanner didn\'t load. Check the signal and try again.'); return; }
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', {willReadFrequently: true});
  let last = '';
  while (here() && stream === cam) {
    if (video.videoWidth) {
      const k = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = video.videoWidth * k; canvas.height = video.videoHeight * k;
      pen.drawImage(video, 0, 0, canvas.width, canvas.height);
      const code = await read(pen.getImageData(0, 0, canvas.width, canvas.height)).catch(() => '');
      if (!here() || stream !== cam) return;
      if (code && code === last) return lookUp(code);   // the same number twice, so a blurry misread can't slip in
      if (code) last = code;
    }
    await new Promise(r => setTimeout(r, 120));
  }
}
async function photo(file) {
  if (!file) return;
  pop('<h2>Reading the photo...</h2><form><button type="button" class="pill" data-go="close">Cancel</button></form>');
  const mine = ++asked;
  let code = '';
  try { await loadReader(); code = await read(file); } catch (e) { /* the same answer as no barcode found */ }
  if (mine !== asked || !$('pop').open) return;
  code ? lookUp(code) : scanProblem('No barcode found in that photo. Try again with the barcode flat, close and in good light.');
}

/* ---------- Taps and typing ---------- */
const go = {
  start() { open('start'); }, budget() { open('budget'); }, exercise() { open('exercise'); }, calories() { open('calories'); },
  day(b) { st.day = b.dataset.day; draw(); },
  shift(b) { const d = plus(st.day, +b.dataset.n); st.day = d > today() ? today() : d; draw(); },
  tick(b) {
    const name = b.dataset.name, all = Object.values(db.items).filter(x => x.type === 'workout' && x.date === st.day && same(x.name, name));
    const x = all.find(y => !y.deleted) || all[0];
    put(x ? {...x, deleted: !x.deleted} : {id: newId(), type: 'workout', date: st.day, name, mins: 0});
    draw(); [...document.querySelectorAll('[data-go=tick]')].find(y => y.dataset.name === name)?.focus({preventScroll: true});
  },
  mins(b) { const x = db.items[b.dataset.id]; f = {...x}; pop(`<h2>${esc(x.name)}</h2><form data-more="mins">${field('m-mins', 'How many minutes?', x.mins, 'Like 30', false)}<p class="err" id="m-err" role="alert"></p><div class="two"><button type="button" class="pill" data-go="close">Cancel</button><button class="main s" style="margin:0">Save</button></div></form>`, 'm-mins'); },
  list() { drawList(); },
  unlist(b) { setList(myWorkouts().filter(n => n !== b.dataset.name)); drawList(); draw(); },
  type() { f = {type: 'food', name: '', kcal: 0}; drawTyped(); },
  food(b) { f = {...db.items[b.dataset.id]}; if (!f.unit) return drawTyped(); f.fix = false; f.amtText = String(f.amt); drawFood(); },
  scan() { scan(); },
  digits() { pop('<h2>Barcode Number</h2><form data-more="digits"><label for="m-code">Every number under the bars<input id="m-code" inputmode="numeric" autocomplete="off" maxlength="20"></label><p class="err" id="m-err" role="alert"></p><div class="two"><button type="button" class="pill" data-go="close">Cancel</button><button class="main s" style="margin:0">Find</button></div></form>', 'm-code'); },
  again(b) { lookUp(b.dataset.code); },
  fix() { readFood(); f.fix = true; f.per100 = false; drawFood(); },
  unit(b) { readFood(); f.unit = b.dataset.unit; drawFood(); $('m-amt').focus(); },
  delete(b) { put({...db.items[b.dataset.id], deleted: true}); $('pop').close(); draw(); },
  close() { $('pop').close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) go[b.dataset.go](b);
  else if (e.target === $('pop')) $('pop').close();
  else if (window.DEMO && e.target.closest('[data-act=reset]')) loadDemo();   // Start Demo Over, on the Budgeting screen
});
$('pop').addEventListener('close', () => { asked++; stopCamera(); $('pop').innerHTML = ''; });
document.addEventListener('input', e => { if (e.target.closest('[data-more=food]')) { readFood(); showTotal(); } });
document.addEventListener('change', e => { if (e.target.id === 'm-photo') photo(e.target.files[0]); });
const forms = {
  typed() {
    const kcal = Math.round(num($('m-kcal').value));
    if (!kcal) return oops('Type the calories, like 250.', 'm-kcal');
    put({...f, id: f.id || newId(), date: f.date || st.day, kcal, name: tidy($('m-name').value)});
    $('pop').close(); draw();
  },
  food() {
    readFood();
    if (!f.sk) return oops('Type the calories in one serving.', 'm-sk');
    if (!f.amt) return oops('Type how much, like 1 or 1.5.', 'm-amt');
    if (f.unit !== 's' && !f.sg) return oops('To measure by weight, fill in the serving size too.', 'm-sg');
    const {fix, amtText, ...x} = f;
    put({...x, id: f.id || newId(), date: f.date || st.day, kcal: total(f)});
    $('pop').close(); draw();
  },
  digits() {
    const c = $('m-code').value.replace(/\D/g, ''), code = goodCode(c) ? c : c.length === 8 && goodCode(wide(c)) ? wide(c) : '';
    code ? lookUp(code) : oops('That number doesn\'t look right. Check each digit, including the small ones at the ends.', 'm-code');
  },
  mins() {
    const text = $('m-mins').value.trim(), mins = Math.round(num(text));
    if (text && !mins) return oops('Type the minutes, like 30.', 'm-mins');
    put({...f, mins}); $('pop').close(); draw();
  },
  list() {
    const name = tidy($('m-new').value);
    if (!name) return $('m-new').focus();
    if (myWorkouts().some(n => same(n, name))) return drawList('That one is already on the list.');
    setList([...myWorkouts(), name]); drawList(); draw();
  }
};
document.addEventListener('submit', e => { const n = e.target.dataset.more; if (n) { e.preventDefault(); forms[n](); } });

/* ---------- Backup: the same Google Sheet and link as Budgeting, on tabs of its own ---------- */
const backupLink = () => { try { return window.DEMO ? '' : JSON.parse(localStorage.getItem(BUDGET) || '{}').backup || ''; } catch (e) { return ''; } };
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
    db.oldScript = old;   // the script in the sheet is from before Exercise and Calories, so nothing was kept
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
  if (st.day === st.now) st.day = today();
  st.now = today(); draw();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (stream) $('pop').close(); } else { wake(); sync(); }
});
addEventListener('online', sync);
setInterval(wake, 30000);
draw(); sync();
}

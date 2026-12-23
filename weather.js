'use strict';
/* The sky behind the app. Asks for her location once, keeps only a rough spot (about 5 miles) on this phone,
   and gets current conditions from Open-Meteo (free, no key). With no weather, the plain light green stays. */
const Weather = (() => {
const KEY = 'rachies-goals-weather', FRESH = 20 * 60e3, STALE = 3 * 3600e3;
let w = {on: null};   // null = not asked yet
try { w = {...w, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (e) {} };

/* World Meteorological Organization weather codes */
const sceneFor = c => c <= 1 ? 'sunny' : c === 2 ? 'partly' : c === 3 ? 'cloudy' : c <= 48 ? 'fog' : c <= 57 ? 'drizzle'
  : [65, 67, 82].includes(c) ? 'pour' : c <= 67 || c === 80 || c === 81 ? 'rain' : c <= 86 ? 'snow' : 'storm';
const NAMES = {sunny: 'Sunny', partly: 'Part sun', cloudy: 'Cloudy', fog: 'Foggy', drizzle: 'Drizzle', rain: 'Rain', pour: 'Pouring', storm: 'Storm', snow: 'Snow', night: 'Clear night'};
const CLOUDS = {partly: 3, cloudy: 7, fog: 4, drizzle: 6, rain: 7, pour: 9, storm: 9, snow: 6};
const TOP = {sunny: '#58bdff', partly: '#7cc8f7', cloudy: '#a9b8c4', fog: '#c3cccf', drizzle: '#9fb1bf', rain: '#8497a6', pour: '#5f7080', storm: '#434d63', snow: '#b9cbe0', night: '#17224f'};
const CLOUD = '<svg viewBox="0 0 200 100"><path d="M40 90a30 30 0 0 1-2-60 44 44 0 0 1 82-12 34 34 0 0 1 48 28 23 23 0 0 1-6 44Z" fill="currentColor"/></svg>';
const SUN = `<svg class="sun" viewBox="0 0 200 200"><g class="rays" stroke="#ffd21f" stroke-width="10" stroke-linecap="round">${Array.from({length: 12}, (_, i) => `<path d="M100 14v22" transform="rotate(${i * 30} 100 100)"/>`).join('')}</g><circle cx="100" cy="100" r="54" fill="#ffd21f" stroke="#ffb700" stroke-width="5"/></svg>`;
const MOON = `<svg class="sun" viewBox="0 0 200 200"><path d="M128 40a64 64 0 1 0 32 92 54 54 0 0 1-32-92Z" fill="#fff3bf"/></svg>`;

let shown = '', preview = '';
function current() {   // [scene, is it night]
  if (preview) return preview === 'night' ? ['sunny', true] : [preview, false];
  if (!w.on || !w.at || Date.now() - w.at > STALE) return ['', false];
  return [sceneFor(w.code), !w.day];
}
function paint() {
  const [scene, night] = current(), key = scene + night, sky = document.getElementById('sky');
  if (key === shown) return;
  shown = key;
  sky.className = scene + (night ? ' night' : '');
  const wet = {drizzle: 1, rain: 1, pour: 1, storm: 1}[scene];
  sky.innerHTML = !scene ? '' :
    (night && scene === 'sunny' ? '<div class="stars"></div>' : '') +
    (scene === 'sunny' || scene === 'partly' ? (night ? MOON : SUN) : '') +
    Array.from({length: CLOUDS[scene] || 0}, (_, i) => `<i class="cloud" style="top:${(i * 17) % 52 - 5}%;width:${170 + (i * 53) % 130}px;--t:${70 + (i * 23) % 50}s;animation-delay:-${(i * 31) % 70 + 8}s">${CLOUD}</i>`).join('') +
    (wet ? (scene === 'pour' || scene === 'storm' ? '<div class="fall mid"></div>' : '') + '<div class="fall far"></div><div class="fall"></div>' : scene === 'snow' ? '<div class="flakes far"></div><div class="flakes"></div>' : '') +
    (scene === 'storm' ? '<div class="flash"></div>' : '');
  const top = !scene ? '#dcf5e0' : night ? TOP.night : TOP[scene];
  document.documentElement.style.setProperty('--sky', top);
  document.querySelector('meta[name=theme-color]').content = top;
}
let busy = false;
async function refresh() {
  paint();
  if (!w.on || w.lat == null || busy || Date.now() - (w.at || 0) < FRESH) return;
  busy = true;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${w.lat}&longitude=${w.lon}&current=weather_code,is_day`);
    const c = (await r.json()).current;
    if (Number.isInteger(c?.weather_code) && w.on) { w.code = c.weather_code; w.day = c.is_day !== 0; w.at = Date.now(); save(); }
  } catch (e) { /* no signal: keep the last sky for a few hours */ }
  busy = false;
  paint();
}
/* The iPhone shows its own location question. Resolves to '' or a problem to show. */
const turnOn = () => new Promise(done => {
  const fail = e => done(e?.code === 1 ? 'Location is turned off for this app, so the weather can\'t load.' : 'Couldn\'t find your location. Try again in a bit.');
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(async p => {
    w = {on: true, lat: +p.coords.latitude.toFixed(1), lon: +p.coords.longitude.toFixed(1)};
    save(); await refresh(); done('');
  }, fail, {timeout: 15000, maximumAge: 36e5});
});
const turnOff = () => { w = {on: false}; save(); paint(); };
const ORDER = ['', ...Object.keys(NAMES)];
/* First open only: go straight to the iPhone's location question. A no is remembered; anything else tries again next time. */
function start() {
  if (w.on !== null) return refresh();
  turnOn().then(problem => { if (problem.startsWith('Location is turned off')) { w = {on: false}; save(); } });
}
return {
  start, refresh, turnOn, turnOff,
  isOn: () => !!w.on,
  next() { preview = ORDER[(ORDER.indexOf(preview) + 1) % ORDER.length]; paint(); },   // demo only
  previewName: () => preview ? NAMES[preview] : 'Live'
};
})();

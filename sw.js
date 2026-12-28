// Keeps a copy of the app on the phone so it opens with no signal.
const CACHE = 'rachies-goals';
const FILES = ['./', 'app.css', 'app.js', 'more.css', 'more.js', 'logo.svg', 'weather.js', 'demo/', 'demo/sample.js', 'demo/sample-more.js', 'manifest.webmanifest', 'logo-icon-180.png', 'logo-icon-512.png', 'trophy-gold.webp', 'trophy-silver.webp', 'week-over.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Open instantly from the saved copy, and fetch any newer version for next time.
  // 'no-cache' asks the site every time; otherwise the phone may reuse its own copy for 10 minutes and miss an update.
  e.respondWith(caches.open(CACHE).then(async c => {
    const key = e.request.url.split(/[?#]/)[0].replace(/index\.html$/, '');
    const saved = await c.match(key);
    const fresh = fetch(e.request, {cache: 'no-cache'}).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    if (saved) { e.waitUntil(fresh.catch(() => {})); return saved; }
    return fresh;
  }));
});

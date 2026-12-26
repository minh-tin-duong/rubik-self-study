// The network comes first, so a new version is seen at once. The copy is used when there is no connection, or a very slow one.
const NAME = 'rubik-self-study-4', FILES = ['./', 'style.css', 'cube.js', 'solver.js', 'big.js', 'worker.js', 'view.js', 'photo.js', 'photobig.js', 'text.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'voice/index.json', 'voice/vi.mp3', 'voice/en.mp3', 'voice/big.json', 'voice/vi-big.mp3', 'voice/en-big.mp3', ...['be-vietnam-pro', 'baloo-2'].flatMap(f => ['latin', 'vietnamese'].flatMap(s => [500, 700].map(w => `fonts/${f}-${s}-${w}.woff2`)))];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('rubik-self-study-') && k !== NAME).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.origin + u.pathname, copy = () => caches.open(NAME).then(c => c.match(key)), live = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const twin = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(key, twin))); } return r; });
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(copy).then(r => r || live);
  e.respondWith(Promise.race([live, slow]).catch(() => copy().then(r => r || Response.error())));
});

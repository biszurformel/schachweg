// Offline-Speicher für Schachweg
const VERSION = 'schachweg-1';
const FILES = ['./', 'index.html', 'style.css', 'chess-core.js', 'engine.js', 'engine-worker.js', 'openings.js', 'lessons.js', 'board.js', 'coach.js', 'app.js',
  'ui-lernen.js', 'ui-raetsel.js', 'ui-eroeffnungen.js', 'ui-spielen.js', 'ui-analyse.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return; // Lichess/Chess.com immer live
  // Netz zuerst (immer aktuell), bei Fehler die gespeicherte Fassung
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r.ok ? r : caches.match(e.request).then(m => m || r);
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
});

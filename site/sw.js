/* Kilas Chat service worker: bisa dibuka offline + menerima file chat dari tombol "Bagikan" (Android). */
const V = 'kilas-v3';
const ASSETS = ['/', '/style.css', '/app.js', '/parser.js', '/zip.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== 'kilas-share').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname === '/share') {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const f = fd.getAll('chat').find((x) => x && typeof x !== 'string');
        if (f) {
          const c = await caches.open('kilas-share');
          await c.put('/shared-file', new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'chat.txt') } }));
        }
      } catch (err) { /* ditangani di halaman */ }
      return Response.redirect('/?shared=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  // jaringan dulu (biar selalu versi terbaru), cache kalau offline
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(V).then((c) => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('/'))));
});

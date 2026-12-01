// Müteahhit: Global Empire — servis çalışanı.
// Yalnız uygulama kabuğunu (HTML/JS/CSS/simge) önbelleğe alır. Oyun verisi (/api) asla önbelleğe alınmaz:
// sunucu otoriteli oyunda eski veri göstermek yanlış karar aldırır.
const CACHE = 'mge-kabuk-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Ağ öncelikli; bağlantı yoksa son kabuk
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok && (url.pathname === '/' || url.pathname.startsWith('/assets/') || url.pathname.endsWith('.png') || url.pathname.endsWith('.svg'))) {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('/')))
  );
});

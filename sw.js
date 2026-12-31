// SnapVault: bewaart de app zelf, zodat hij ook zonder internet opent.
// Je items staan hier niet in; die staan in IndexedDB.
const CACHE = 'snapvault-app-v1';
const FILES = ['./', './icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('snapvault-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Eerst internet, zodat updates direct doorkomen; na 3 seconden of offline de bewaarde versie.
async function page(event) {
  const cache = await caches.open(CACHE);
  const online = fetch(event.request.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await cache.put('./', res.clone());
    return res;
  });
  event.waitUntil(online.catch(() => {}));
  const slow = new Promise(ok => setTimeout(ok, 3000));
  const res = await Promise.race([online, slow]).catch(() => null);
  if (res && res.ok) return res;
  return (await cache.match('./')) || online;
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), root = new URL('./', self.location).href;
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate' && [root, root + 'index.html'].includes(url.origin + url.pathname)) e.respondWith(page(e));
  else if (url.href === root + 'icon.png') e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});

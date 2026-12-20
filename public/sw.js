// Offline / speed helper. Nothing is listed by hand: files are cached as they are used.
//  - built files under /assets have hashed names, so a cached copy is always correct: cache first
//  - the page itself: show the cached copy at once and refresh it in the background
//  - the API and other sites' files (dish photos) are never touched
const C = 'shell-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;

  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.open(C).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(C).then(async c => {
      const hit = await c.match('./index.html');
      const refresh = fetch(req).then(res => { if (res.ok) c.put('./index.html', res.clone()); return res; });
      return hit || refresh.catch(() => Response.error());
    }));
  }
});

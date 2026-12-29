// Keeps the app and its fonts on the device. Online, the newest version always wins.
const CACHE = 'masri-2', FONTS = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800&family=Noto+Naskh+Arabic:wght@500&display=swap';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'verbs.js', 'b1.js', 'b2.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
async function fonts(cache) {
  const css = await fetch(FONTS); await cache.put(FONTS, css.clone());
  const urls = [...(await css.text()).matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
  await cache.addAll([...new Set(urls)]);
}
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(async c => { await c.addAll(FILES); await fonts(c).catch(() => {}); self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('masri-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(caches.match(e.request.url).then(r => r || fetch(e.request)));
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

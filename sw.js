/* PAMPINK offline support: caches the app shell so the site opens quickly and works offline for browsing.
   Live data (products, orders, login) is never cached. */
const VERSION = 'pp-v4';
const SHELL = ['./', 'index.html', 'css/styles.css', 'js/config.js', 'js/core.js', 'js/shop.js', 'js/account.js', 'js/partners.js', 'js/care.js', 'js/pages.js', 'js/admin.js', 'js/boot.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo-dark.png', 'icons/logo-white.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // never touch the database or payment links
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
});

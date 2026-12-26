const CACHE_NAME = 'rentarent-v2.90';
const ASSETS = [
  './',
  './index.html',
  './app.html',
  './manifest.json',
  './favicon.ico',
  './favicon.png',
  './favicon-32x32.png',
  './icon-192.png',
  './icon-512.png',
  './icon-192.jpg',
  './rentarent_logo.jpg',
  './rentarent_logo.png',
  './css/app.bundle.css',
  './js/app.bundle.js',
  './js/vendor/chart.umd.min.js',
  './js/vendor/supabase.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        fetch(e.request)
          .then((res) => {
            if (res && res.ok) cache.put(e.request, res.clone());
            return res;
          })
          .catch(() => cache.match(e.request))
      )
    );
  } else {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
  }
});

const CACHE_NAME = 'equilibra-v13';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/amichas/isotipo.svg',
  './assets/amichas/favicon.svg',
  './assets/amichas/favicon.ico',
  './assets/amichas/apple-touch-icon.png',
  './assets/amichas/icon-192.png',
  './assets/amichas/icon-512.png',
  './css/styles.css',
  './js/store.js',
  './js/calculations.js',
  './js/charts.js',
  './js/export.js',
  './js/controls.js',
  './js/ui.js',
  './js/app.js', './js/sharing.js', './js/groups.js', './firebase-config.js', './compartido.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

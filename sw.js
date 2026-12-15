/* 思辨卡 · offline cache — network-first when online, cache fallback when offline */
const CACHE_NAME = 'philosophia-v1.0.0';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './fonts/fonts.css',
  './fonts/noto-sans-sc-subset.woff2',
  './fonts/noto-serif-sc-subset.woff2',
  './fonts/newsreader-subset.woff2',
  './fonts/newsreader-italic-subset.woff2',
  './fonts/dm-mono-subset.woff2',
  './assets/icons/regular.css',
  './assets/icons/fill.css',
  './assets/icons/Phosphor.woff2',
  './assets/icons/Phosphor-Fill.woff2',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './data/01-metaphysics.js',
  './data/02-epistemology.js',
  './data/03-ethics.js',
  './data/04-political.js',
  './data/05-mind-self.js',
  './data/06-language-science.js',
  './data/07-religion-aesthetics-existence.js',
  './data/08-contemporary.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          const cacheKey = request.mode === 'navigate' ? new Request(new URL('./index.html', self.registration.scope)) : request;
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
        }
        return response;
      })
      .catch(() => {
        const lookup = request.mode === 'navigate'
          ? new Request(new URL('./index.html', self.registration.scope))
          : request;
        return caches.match(lookup).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') return caches.match(new Request(new URL('./index.html', self.registration.scope)));
          return Response.error();
        });
      })
  );
});

/* TimeSave Social V20.3 – PWA Service Worker (Network-First, OAuth/API-sicher) */
const CACHE_NAME = 'timesave-social-shell-v24.06';
const SHELL_ASSETS = [
  '/manifest.webmanifest?v=24.06',
  '/static/icons/icon-192.png?v=24.06',
  '/static/icons/icon-512.png?v=24.06',
  '/static/icons/apple-touch-icon.png?v=24.06',
  '/static/icons/icon-maskable-512.png?v=24.06',
  '/favicon.ico?v=24.06'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('timesave-social-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Only public, versioned shell assets may use an offline cache fallback.
  // Never look up navigation, API, OAuth or private media in CacheStorage.
  if (!SHELL_ASSETS.includes(url.pathname + url.search)) return;

  event.respondWith(
    fetch(req).catch(() => caches.open(CACHE_NAME).then((cache) => cache.match(req)))
  );
});

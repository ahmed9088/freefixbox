// FreeFixBox service worker: offline support for pages already visited.
//
// Strategy, chosen so the site can never serve stale pages while online:
// - Navigations and ordinary requests are network-first. The cache is
//   only a fallback for when the connection drops, so a new deploy is
//   picked up immediately on the next online visit.
// - Hashed build assets under /_next/static/ are cache-first. Their
//   file names change with every build, so a cached copy is never stale.
// - Heavy engines (/ocr/, /pdfjs/, /qpdf/) are never stored here. They
//   are large, already covered by long HTTP cache headers, and caching
//   them again could fill the visitor's storage quota.
// Only same-origin GET requests are handled. Nothing a visitor types or
// selects in a tool ever passes through this worker: tool files are read
// locally in the page and are never fetched, so they are never cached.

const CACHE_NAME = 'freefixbox-v1';
const OFFLINE_URL = '/offline/';
const PRECACHE_URLS = [
  '/',
  '/tools/',
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
];
const NEVER_CACHE_PREFIXES = ['/ocr/', '/pdfjs/', '/qpdf/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // One failed precache entry must not block offline support.
      Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))),
    ).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name.startsWith('freefixbox-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ))
      .then(() => self.clients.claim()),
  );
});

function storeInCache(request, response) {
  if (!response || response.status !== 200) return;
  const copy = response.clone();
  caches.open(CACHE_NAME)
    .then((cache) => cache.put(request, copy))
    .catch(() => { /* storage full or unavailable: offline is best effort */ });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  // Partial responses cannot be stored in the cache.
  if (request.headers.has('range')) return;

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          storeInCache(request, response);
          return response;
        });
      }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        storeInCache(request, response);
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const offline = await caches.match(OFFLINE_URL);
          if (offline) return offline;
        }
        throw new Error('Offline and this page has not been visited yet.');
      }),
  );
});

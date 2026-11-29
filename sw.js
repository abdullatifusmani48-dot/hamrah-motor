
'use strict';

const CACHE_NAME = 'hamrah-motor-v11';
const BASE_URL = self.registration.scope;

const INDEX_URL = new URL('./index.html', BASE_URL).href;
const MANIFEST_URL = new URL('./manifest.json', BASE_URL).href;

const APP_FILES = [
  INDEX_URL,
  MANIFEST_URL
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    for (const url of APP_FILES) {
      try {
        const response = await fetch(url, {
          cache: 'reload'
        });

        if (response.ok) {
          await cache.put(url, response.clone());
        }
      } catch (error) {
        console.warn('Install cache error:', url, error);
      }
    }

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('hamrah-motor-') &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(INDEX_URL, response.clone());
        }

        return response;
      } catch (error) {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(INDEX_URL);

        if (cached) return cached;

        return new Response(
          'نسخه آفلاین برنامه موجود نیست. لطفاً یک‌بار با اینترنت برنامه را باز کنید.',
          {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    if (url.href === INDEX_URL || url.href === MANIFEST_URL) {
      try {
        const response = await fetch(request, {
          cache: 'no-cache'
        });

        if (response.ok) {
          await cache.put(url.href, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await cache.match(url.href);
        if (cached) return cached;

        return new Response('', { status: 503 });
      }
    }

    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response.ok) {
        await cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      return new Response('', { status: 503 });
    }
  })());
});

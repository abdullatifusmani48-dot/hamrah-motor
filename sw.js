
'use strict';

const CACHE_NAME = 'hamrah-motor-v9';

const BASE = self.registration.scope;

const APP_FILES = [
  new URL('./index.html', BASE).href,
  new URL('./manifest.json', BASE).href
];

const INDEX_URL = new URL('./index.html', BASE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // فایل‌ها جداگانه ذخیره می‌شوند؛
    // شکست یک فایل اختیاری مانع نصب برنامه نمی‌شود.
    await Promise.all(
      APP_FILES.map(async url => {
        try {
          const response = await fetch(url, {
            cache: 'reload'
          });

          if (response.ok) {
            await cache.put(url, response);
          }
        } catch (error) {
          console.warn('Cache file failed:', url, error);
        }
      })
    );

    // اگر index.html هنوز در حافظه نباشد،
    // نصب نسخه جدید متوقف نمی‌شود.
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

  // درخواست بازکردن صفحه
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
        const cached =
          await caches.match(request) ||
          await caches.match(INDEX_URL);

        if (cached) return cached;

        return new Response(
          'برنامه هنوز در حافظه آفلاین ذخیره نشده است. یک‌بار با اینترنت بازش کنید.',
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

  // فایل‌های دیگر برنامه
  event.respondWith((async () => {
    const cached = await caches.match(request);

    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      return new Response('', { status: 503 });
    }
  })());
});

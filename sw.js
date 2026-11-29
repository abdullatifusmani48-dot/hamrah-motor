
'use strict';

/* نسخه جدید کش برنامه */
const CACHE_NAME = 'hamrah-motor-v10';

/* مسیر اصلی برنامه در GitHub Pages */
const BASE_URL = self.registration.scope;

const INDEX_URL = new URL('./index.html', BASE_URL).href;
const MANIFEST_URL = new URL('./manifest.json', BASE_URL).href;

const APP_FILES = [
  INDEX_URL,
  MANIFEST_URL
];

/* نصب نسخه جدید */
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
        console.warn('Cache installation failed:', url, error);
      }
    }

    /* نسخه جدید فعال شود */
    await self.skipWaiting();
  })());
});

/* فعال‌سازی بدون حذف فوری کش‌های قبلی */
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();

    /* کش‌های قدیمی فعلاً حفظ می‌شوند.
       حذف آن‌ها بعد از اطمینان از سلامت نسخه جدید انجام شود. */
  })());
});

/* مدیریت درخواست‌ها و حالت آفلاین */
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  /* بازکردن صفحه اصلی */
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(
            INDEX_URL,
            response.clone()
          );
        }

        return response;

      } catch (error) {
        const cache = await caches.open(CACHE_NAME);

        const cached =
          await cache.match(INDEX_URL) ||
          await caches.match(request);

        if (cached) return cached;

        return new Response(
          'برنامه در حافظه آفلاین پیدا نشد. یک‌بار با اینترنت برنامه را باز کنید.',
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

  /* فایل‌های دیگر برنامه */
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    const cached = await cache.match(request);

    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response && response.ok) {
        await cache.put(request, response.clone());
      }

      return response;

    } catch (error) {
      const oldCached = await caches.match(request);

      if (oldCached) return oldCached;

      return new Response('', {
        status: 503
      });
    }
  })());
});

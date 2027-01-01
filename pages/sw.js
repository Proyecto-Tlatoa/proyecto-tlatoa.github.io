/**
 * Service Worker — Proyecto Tlatoa (Modo PWA Offline)
 * Versionado automáticamente en cada compilación por tools/build_pages_site.py.
 */

const CACHE_NAME = 'tlatoa-pages-5ebf48b0d7';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './404.html',
    './site.webmanifest',
    './assets/css/tokens.css',
    './assets/css/base.css',
    './assets/css/layout.css',
    './assets/css/components.css',
    './assets/js/ui/icons.js',
    './assets/js/ui/utils.js',
    './assets/js/ui/charts.js',
    './assets/js/ui/dialogs.js',
    './assets/js/ui/map-view.js',
    './assets/js/ui/catalog-view.js',
    './assets/js/ui/explorador-view.js',
    './assets/js/ui/sections-view.js',
    './assets/js/ui/portal-app.js',
    './assets/js/adapters/static-adapter.js',
    './assets/js/redirect404.js',
    './assets/banner.png',
    './assets/favicon.svg',
    './assets/favicon.ico',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/apple-touch-icon-180.png',
    './assets/img/tecolote.svg',
    './data/search_index.json',
    './data/mexico_paths.json',
    './data/estados.json',
    './data/presidentes.json',
    './data/comisiones.json'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => Promise.allSettled(
            ASSETS_TO_CACHE.map((asset) => cache.add(asset))
        ))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        ))
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const reqUrl = new URL(event.request.url);
    if (reqUrl.origin !== self.location.origin) return;

    const isDataOrNav =
        event.request.mode === 'navigate' ||
        reqUrl.pathname.endsWith('/index.html') ||
        reqUrl.pathname.includes('/data/');

    if (isDataOrNav) {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                    }
                    return response;
                })
                .catch(async () => {
                    const cached = await caches.match(event.request);
                    if (cached) return cached;
                    if (event.request.mode === 'navigate') return caches.match('./index.html');
                    return Response.error();
                })
        );
        return;
    }

    event.respondWith(
        caches.match(event.request).then((cached) => {
            if (cached) return cached;
            return fetch(event.request).then((response) => {
                if (response && response.ok && reqUrl.pathname.includes('/assets/')) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                }
                return response;
            });
        })
    );
});

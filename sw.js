/* مكتبتي — offline shell */
const CACHE = 'maktabti-shell-v13';
const ASSETS = [
    './',
    './index.html',
    './pdf.min.js',
    './pdf.worker.min.js',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './favicon-32.png',
    './apple-touch-icon.png',
];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await Promise.all(ASSETS.map(async url => {
            try { await cache.add(new Request(url, { cache: 'reload' })); } catch (err) { /* skip missing */ }
        }));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});

function isShell(url) {
    const path = new URL(url).pathname;
    return path.endsWith('/') || path.endsWith('/index.html');
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate' || isShell(request.url)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE);
            try {
                const fresh = await fetch(request, { cache: 'no-store' });
                if (fresh && fresh.ok) { cache.put('./index.html', fresh.clone()); return fresh; }
                throw new Error('bad');
            } catch (err) {
                const cached = (await cache.match('./index.html')) || (await cache.match('./'));
                if (cached) return cached;
                return new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
            }
        })());
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(request);
        if (hit) {
            fetch(request).then(res => { if (res && res.ok) cache.put(request, res.clone()); }).catch(() => {});
            return hit;
        }
        try {
            const res = await fetch(request);
            if (res && res.ok) cache.put(request, res.clone());
            return res;
        } catch (err) {
            return new Response('', { status: 504 });
        }
    })());
});

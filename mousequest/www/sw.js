// Network-first service worker: always tries to fetch the latest version,
// falls back to the cache when offline. Bump CACHE when adding files.
const CACHE = 'mousequest-v3';

const ASSETS = [
    './',
    './index.html',
    './style.css',
    './manifest.json',
    './icon.svg',
    './js/main.js',
    './js/config.js',
    './js/input.js',
    './js/touch.js',
    './js/audio.js',
    './js/gfx.js',
    './js/tiles.js',
    './js/background.js',
    './js/level.js',
    './js/levels.js',
    './js/entity.js',
    './js/player.js',
    './js/entities.js',
    './js/loot.js',
    './js/worldmap.js',
    './js/game.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    event.respondWith(
        fetch(event.request)
            .then((res) => {
                const copy = res.clone();
                caches.open(CACHE).then((cache) => cache.put(event.request, copy));
                return res;
            })
            .catch(() => caches.match(event.request))
    );
});

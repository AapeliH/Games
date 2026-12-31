// Network-first service worker: always tries to fetch the latest version,
// falls back to the cache when offline. Bump CACHE and list new files here
// (for example a new level in js/levels/) so they also work offline.
const CACHE = 'mousequest-v12';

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
    './js/levels/index.js',
    './js/levels/pieces.js',
    './js/levels/meadow.js',
    './js/levels/cave.js',
    './js/levels/hilltops.js',
    './js/levels/bigtree.js',
    './js/entity.js',
    './js/player.js',
    './js/entities.js',
    './js/loot.js',
    './js/items.js',
    './js/inventory.js',
    './js/ui.js',
    './js/boss.js',
  './js/anteater.js',
  './js/spells.js',
  './js/quests.js',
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

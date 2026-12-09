const CACHE = 'party-v10';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/fonts/Fredoka.ttf',
  './css/fonts/OFL.txt',
  './css/games/agent.css',
  './css/games/bingo.css',
  './css/games/charades.css',
  './css/games/checklist.css',
  './css/games/draw.css',
  './css/games/elephant.css',
  './css/games/hunt.css',
  './css/games/scatter.css',
  './css/games/slider.css',
  './css/games/trivia.css',
  './css/games/wordle.css',
  './css/print.css',
  './css/themes.css',
  './css/views-guest.css',
  './css/views-host.css',
  './css/wizard.css',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './js/app.js',
  './js/components/add-game.js',
  './js/components/controls.js',
  './js/components/list-editor.js',
  './js/components/modal.js',
  './js/components/parts.js',
  './js/components/qr.js',
  './js/components/rows.js',
  './js/components/share.js',
  './js/components/theme-picker.js',
  './js/components/toast.js',
  './js/components/wizard-logic.js',
  './js/components/wizard.js',
  './js/core/autosave.js',
  './js/core/base41.js',
  './js/core/compress.js',
  './js/core/confetti.js',
  './js/core/dom.js',
  './js/core/events.js',
  './js/core/files.js',
  './js/core/icons.js',
  './js/core/math.js',
  './js/core/smooth-height.js',
  './js/core/svg.js',
  './js/core/time.js',
  './js/core/wakelock.js',
  './js/data/codec.js',
  './js/data/juice.js',
  './js/data/party-store.js',
  './js/data/prefs.js',
  './js/data/session.js',
  './js/data/theme.js',
  './js/games/agent.js',
  './js/games/bingo-logic.js',
  './js/games/bingo.js',
  './js/games/charades-logic.js',
  './js/games/charades.js',
  './js/games/checklist.js',
  './js/games/draw-logic.js',
  './js/games/draw.js',
  './js/games/elephant-logic.js',
  './js/games/elephant.js',
  './js/games/hunt-logic.js',
  './js/games/hunt.js',
  './js/games/index.js',
  './js/games/scatter-logic.js',
  './js/games/scatter.js',
  './js/games/slider-logic.js',
  './js/games/slider.js',
  './js/games/trivia-logic.js',
  './js/games/trivia.js',
  './js/games/wordle-logic.js',
  './js/games/wordle.js',
  './js/routes.js',
  './js/strings.js',
  './js/vendor/jsQR.LICENSE.txt',
  './js/vendor/jsQR.js',
  './js/vendor/qrcode.js',
  './js/views/game.js',
  './js/views/home.js',
  './js/views/host-common.js',
  './js/views/host-guests.js',
  './js/views/host-keys.js',
  './js/views/host-qr.js',
  './js/views/host.js',
  './js/views/import.js',
  './js/views/join.js',
  './js/views/party.js',
  './js/views/wizard.js',
];

const URLS = ASSETS.map((path) => new URL(path, self.location.href).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(URLS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(request))
      .then((hit) => hit || fetch(request))
  );
});

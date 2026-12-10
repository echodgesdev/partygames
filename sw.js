const CACHE = 'party-v17';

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
  './css/games/crossword.css',
  './css/games/draw.css',
  './css/games/elephant.css',
  './css/games/headbands.css',
  './css/games/hunt.css',
  './css/games/mixer.css',
  './css/games/photobooth.css',
  './css/games/santa.css',
  './css/games/scatter.css',
  './css/games/slider.css',
  './css/games/spy.css',
  './css/games/trivia.css',
  './css/games/werewolf.css',
  './css/games/wheel.css',
  './css/games/wordle.css',
  './css/games/wordsearch.css',
  './css/games/wyr.css',
  './css/print.css',
  './css/themes.css',
  './css/views-guest.css',
  './css/views-host.css',
  './css/wizard.css',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './img/puzzles/bedroom.jpg',
  './img/puzzles/fireworks.jpg',
  './img/puzzles/lilies.jpg',
  './img/puzzles/picnic.jpg',
  './img/puzzles/snow.jpg',
  './img/puzzles/wave.jpg',
  './js/app.js',
  './js/components/add-game.js',
  './js/components/controls.js',
  './js/components/list-editor.js',
  './js/components/modal.js',
  './js/components/parties-logic.js',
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
  './js/data/backup.js',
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
  './js/games/crossword-logic.js',
  './js/games/crossword.js',
  './js/games/draw-logic.js',
  './js/games/draw.js',
  './js/games/elephant-logic.js',
  './js/games/elephant.js',
  './js/games/headbands-logic.js',
  './js/games/headbands.js',
  './js/games/hunt-logic.js',
  './js/games/hunt.js',
  './js/games/index.js',
  './js/games/mixer-logic.js',
  './js/games/mixer.js',
  './js/games/photobooth-logic.js',
  './js/games/photobooth.js',
  './js/games/santa-logic.js',
  './js/games/santa.js',
  './js/games/scatter-logic.js',
  './js/games/scatter.js',
  './js/games/slider-logic.js',
  './js/games/slider.js',
  './js/games/spy-logic.js',
  './js/games/spy.js',
  './js/games/trivia-logic.js',
  './js/games/trivia.js',
  './js/games/werewolf-logic.js',
  './js/games/werewolf.js',
  './js/games/wheel-logic.js',
  './js/games/wheel.js',
  './js/games/wordle-logic.js',
  './js/games/wordle.js',
  './js/games/wordsearch-logic.js',
  './js/games/wordsearch.js',
  './js/games/wyr-logic.js',
  './js/games/wyr.js',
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
  './js/views/parties.js',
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

// Offline cache for the whole app (bump CACHE when shipping changes).
const CACHE = 'gully-edge-v1';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon.svg',
  './js/app.js',
  './js/audio/mic.js',
  './js/audio/recorder.worklet.js',
  './js/audio/ring.js',
  './js/audio/wav.js',
  './js/classify/rules.js',
  './js/classify/templates.js',
  './js/config.js',
  './js/devices.js',
  './js/dsp/biquad.js',
  './js/dsp/envelope.js',
  './js/dsp/features.js',
  './js/dsp/fft.js',
  './js/dsp/harmonicity.js',
  './js/dsp/onsets.js',
  './js/dsp/spectralGate.js',
  './js/dsp/stats.js',
  './js/pipeline/analyse.js',
  './js/pipeline/check.js',
  './js/sim/scenes.js',
  './js/sim/sounds.js',
  './js/sim/video.js',
  './js/state.js',
  './js/store/history.js',
  './js/store/settings.js',
  './js/store/setup.js',
  './js/store/storage.js',
  './js/sync/clap.js',
  './js/sync/clock.js',
  './js/ui/check.js',
  './js/ui/demo.js',
  './js/ui/dom.js',
  './js/ui/help.js',
  './js/ui/history.js',
  './js/ui/live.js',
  './js/ui/result.js',
  './js/ui/settings.js',
  './js/ui/setup.js',
  './js/ui/snicko.js',
  './js/ui/speak.js',
  './js/video/camera.js',
  './js/video/frames.js',
  './js/video/motion.js',
  './js/wakeLock.js',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first (so updates arrive), falling back to the cache at the ground.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});

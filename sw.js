/**
 * sw.js — Offline-first Service Worker for the Starpath Celestial Navigation PWA.
 *
 * Strategy:
 *  - Pre-caches all HTML, CSS, JS, manifest, and icon assets on install so the
 *    entire suite (Star Chart, Form 104, Lunar Distance) works 100% offline at sea.
 *  - Network-first with cache update & automatic cache fallback on fetch, so online
 *    pushes to GitHub Pages appear immediately while offline launches stay instant.
 */
'use strict';

const CACHE_NAME = 'starpath-celnav-v3';

const PRECACHE_ASSETS = [
  './',
  './starchart.html',
  './index.html',
  './lunar.html',
  './styles.css',
  './starchart.css',
  './lunar.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/mathUtils.js',
  './js/stars.js',
  './js/ephemeris.js',
  './js/corrections.js',
  './js/sightReduction.js',
  './js/tableGen.js',
  './js/diagrams.js',
  './js/formulaDocs.js',
  './js/presets.js',
  './js/app.js',
  './js/lunarEngine.js',
  './js/lunarTableGen.js',
  './js/lunarFormulaDocs.js',
  './js/lunarDiagrams.js',
  './js/lunarPresets.js',
  './js/lunarApp.js',
  './js/starChartData.js',
  './js/starChartEngine.js',
  './js/starChartApp.js',
  './js/pwa.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith('starpath-celnav-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Normalize query string away for cache lookup (e.g. starchart.html?mobile=1 -> starchart.html)
  const cleanUrl = url.origin + url.pathname;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(cleanUrl, copy))
            .catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(cleanUrl).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./starchart.html') || caches.match('./index.html');
          }
          return Response.error();
        })
      )
  );
});

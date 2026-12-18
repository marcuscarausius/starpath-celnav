/**
 * pwa.js — Progressive Web App registration, standalone-mode detection, and
 * native Install App prompt wiring across Star Chart, Form 104, and Lunar Distance.
 *
 * Safely no-ops service worker registration when opened offline via file://.
 */
(function () {
  'use strict';

  const standaloneMql = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
  let deferredPrompt = null;

  function isStandalone() {
    return (standaloneMql && standaloneMql.matches) || window.navigator.standalone === true;
  }

  function syncStandaloneUI() {
    const standalone = isStandalone();
    if (document.body) {
      document.body.classList.toggle('is-pwa-standalone', standalone);
    }
    const canInstall = !standalone && !!deferredPrompt;
    document.querySelectorAll('[data-pwa-install]').forEach((btn) => {
      btn.hidden = !canInstall;
    });
  }

  function handleInstallClick() {
    if (!deferredPrompt) return;
    const promptEvt = deferredPrompt;
    deferredPrompt = null;
    syncStandaloneUI();
    Promise.resolve(promptEvt.prompt())
      .then(() => promptEvt.userChoice)
      .catch(() => {})
      .finally(syncStandaloneUI);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    syncStandaloneUI();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    syncStandaloneUI();
  });

  if (standaloneMql) {
    if (standaloneMql.addEventListener) standaloneMql.addEventListener('change', syncStandaloneUI);
    else if (standaloneMql.addListener) standaloneMql.addListener(syncStandaloneUI);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-pwa-install]').forEach((btn) => {
      btn.addEventListener('click', handleInstallClick);
    });
    syncStandaloneUI();
  });

  // Register offline Service Worker only on HTTPS or localhost (never errors on file://)
  const isSecureOrigin =
    window.location.protocol === 'https:'
    || window.location.hostname === 'localhost'
    || window.location.hostname === '127.0.0.1';

  if ('serviceWorker' in navigator && isSecureOrigin) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    });
  }
})();

# Offline, PWA and service worker (UC-GH-80 .. UC-GH-84)

Source: `sw.js` (cache `v1.27.0`), `platform/pwa.js`, `platform/register-sw.js`, `manifest.json`, `offline.html`.

## UC-GH-80 Install the app

- **Main flow:** every page declares the manifest and theme colour; when the browser fires `beforeinstallprompt`, the settings panel shows "Install the app" (Android and desktop). On iPhone it shows the hint "Share, then Add to Home Screen". Texts exist in six languages.
- **Acceptance criteria:** manifest returns 200 with name and icons; install button is at least 40 px tall.
- **Tests:** `tests/e2e/platform.spec.mjs` (UC-GH-80), `tests/front/pages.test.mjs` (F-PWA).

## UC-GH-81 Use the app without connection

- **Main flow:** the worker pre-caches the platform scripts, styles, fonts, `progreso.html` and `offline.html`. Pages and code use stale-while-revalidate, fonts and images cache-first. After one visit, a page opens offline.
- **Alternative flows:** a page never visited and offline: navigation falls back to `offline.html` ("Sin conexion", link back to the hub); when that is missing, `index.html`.
- **Error flows:** non-GET requests, other origins (Firebase) and `/sw.js` are never intercepted; a failed asset returns 503, never a crash.
- **Acceptance criteria:** with the worker controlling the page and the network off, the cached hub and a visited game render; an unvisited game shows the offline page.
- **Tests:** `tests/e2e/platform.spec.mjs` (UC-GH-81), `tests/front/nav.test.mjs`.

## UC-GH-82 Update after a deploy

- **Main flow:** a new `CACHE_VERSION` installs with `skipWaiting`, activates, deletes old caches and claims clients.
- **Tests:** manual (version bump checklist in `DEPLOY.md`).

## UC-GH-83 Progress while offline

- **Main flow:** games store progress locally; cloud sync happens when the connection returns.
- **Not covered by e2e:** sync after reconnect needs a real backend.

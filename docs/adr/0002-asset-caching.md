# ADR 0002: Static asset caching

Status: accepted (2026-12-14)

## Context

Hosting served JS and CSS with `no-cache` and everything else with the Firebase defaults (about 1 hour).
Fonts, icons and images almost never change, so every revalidation is wasted traffic. The service worker
(`sw.js`) already precaches a fixed list of paths (`/icons/icon-192.png`, `/fonts/fonts.css`, `/platform/*.js`,
...) and serves fonts and images cache-first, versioned by `CACHE_VERSION`.

## Options

1. Content-hash file names (`app.3f9a1c.js`) with a build step that rewrites every reference.
   Rejected for now: there is no build step (plain static files), the precache list in `sw.js` and the
   `<script>`/`<link>` references in every HTML page and game would all have to be rewritten and kept in sync,
   and a missed reference breaks offline mode. The risk is larger than the gain.
2. Query-string hashes (`?v=3f9a1c`). Same rewriting problem, and `sw.js` precache entries would no longer match.
3. Cache headers by file type, no renaming (chosen).

## Decision

`firebase.json` sets:

| Files | Cache-Control | Why |
| --- | --- | --- |
| `woff2`, `woff`, `ttf` | `public, max-age=31536000, immutable` | Fonts are versioned by name and never edited in place. |
| `png`, `jpg`, `webp`, `gif`, `svg`, `ico` (includes `/icons`) | `public, max-age=2592000` (30 days) | Names are not hashed, so a year with `immutable` could pin a replaced image. Thirty days is a safe middle. |
| `js`, `css` | `no-cache` (unchanged) | Not hashed: always revalidate (cheap 304). |
| `html` | default (unchanged) | Stale-while-revalidate in `sw.js`. |
| `sw.js` | `no-cache, no-store, must-revalidate` (unchanged) | The worker must always update. |

The CSP is not touched by this ADR.

## Consequences

- Returning visitors download fonts once a year and images once a month; the service worker keeps working because
  no path changes.
- Replacing an image under the same name takes up to 30 days to reach browsers that have it cached. If an image
  must change sooner, give it a new file name (and bump `CACHE_VERSION` in `sw.js`).

## Plan if hashing is wanted later

Add a build step that copies the site to `dist/`, renames `js`, `css` and images to `name.<hash>.ext`, rewrites
references in HTML/CSS/JS and generates the `sw.js` precache list from the manifest of renamed files. Then JS and CSS
can move to `immutable` as well. It needs an end-to-end offline test (install, go offline, reload) before shipping.

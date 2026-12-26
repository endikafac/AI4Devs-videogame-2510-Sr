# ADR 0006: Content Security Policy without inline scripts

Status: accepted, implemented in branch `claude/chore/audit-quality`. Date: 2026-12-20. Related: audit O-04, `docs/security/security-implementation-plan.md` (S2), SEC-WEB-02.

## Context
`script-src` carried `'unsafe-inline'`, so any injected markup with an inline script or `onclick` would run. 38 pages had one inline `<script>` each, two games built `onclick="..."` strings in JavaScript, and `offline.html` had one handler.

## Decision
1. Every inline script moves to a file next to its page, named `<page>.init.js`, loaded at the same position, so execution order and timing do not change.
2. Click handlers built in markup use `data-act` and `data-arg` with the delegated helper `platform/kit/actions.js`. Only own function properties of the game API can be called, never inherited ones, and disabled controls are ignored.
3. `script-src` becomes `'self' https://www.gstatic.com https://apis.google.com`. No hashes and no nonces are needed because nothing inline is left.
4. `style-src` keeps `'unsafe-inline'` for now. Element style properties set from script are allowed by CSP anyway; what remains is `style` attributes and `<style>` blocks in 10 pages and in generated markup. Impact is lower than for scripts (no code execution). Revisit with nonces when the pages are restructured.
5. The E2E static server now sends the production headers from `firebase.json`, so every run is under the real CSP and a violation appears as a console error that fails the test.
6. Unit tests (`tests/unit/csp-inline.test.mjs`) fail when a page gets an inline script, an event attribute or a `javascript:` URL, when a script builds an inline handler, or when `unsafe-inline` or `unsafe-eval` returns to `script-src`.

## Consequences
- A reflected or stored HTML injection can no longer execute script by itself; `innerHTML` clean-up (S3) still matters for markup injection and for `style` abuse.
- No report endpoint exists, so a missed case is visible only in the browser console. The E2E gate covers every page and every game, and the change is one commit that can be reverted as a whole.
- `geoQuiz-EFC/game.js` still contains inline handlers but is not loaded by any page (its page redirects to `mapas-EFC`). It is allowlisted in the test and should be deleted.
- Service worker cache version moved to v1.35.0 and `offline.init.js` is precached.

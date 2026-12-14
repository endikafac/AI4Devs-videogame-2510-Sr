# ADR 0003: Jakin-mina sync through a popup bridge

Status: accepted (2026-12-14). Builds on ADR 0001 (federate Jakin-mina, do not merge it).

## Context

ADR 0001 left open how Jakin-mina (static site on `https://endikafac.github.io/jakinmina/`, no accounts, progress in
`localStorage`) can optionally save progress in a Games Hub account or child profile. Firebase Auth does not work
across origins without adding the Jakin-mina origin to the authorized domains and sharing sessions, and an iframe would
need third party storage. Jakin-mina must keep working without any of this.

## Decision

A popup bridge on the Games Hub origin, talking to its opener with `postMessage` (protocol v1).

- Jakin-mina opens `<GH_ORIGIN>/jakinmina-sync.html?v=1`. `GH_ORIGIN` is one constant in `platform/jakinmina-sync.js`
  (default `https://gameshub-efc.web.app`, **unverified**; overridable on localhost only, for tests).
- The popup needs a signed in Games Hub adult (the normal Google sign in), lets the adult pick the target (the adult
  or one child, with the child PIN lock honoured) and shows what is shared. Nothing from the opener is read, merged or
  written before the user presses "Sync now".
- Messages: popup to opener `{type:'gh-sync:ready', v:1}` on load; opener to popup `{type:'jm:state', v:1, keys}`;
  popup to opener `{type:'gh-sync:merged', v:1, keys, at}` and close, or `{type:'gh-sync:error', v:1, code}`.
- The popup accepts a message only when `event.source` is its opener and `event.origin` is
  `https://endikafac.github.io` (plus `http://localhost:*` and `http://127.0.0.1:*` only when the page itself runs on
  localhost). Shape, `v === 1`, key whitelist and a size cap of 100000 characters per value are validated; the
  opener checks the Games Hub origin of replies. `targetOrigin` is never `*`.
- Whitelisted keys: `jm-prof`, `ing-v1`, `irak-v1`, `irak1-v1`..`irak6-v1`, `irake1-v1`..`irake4-v1`,
  `irakb1-v1`, `irakb2-v1`. Values are JSON strings.
- Storage: `users/{uid}/jakinmina/{key}` (adult) and `users/{uid}/players/{pid}/jakinmina/{key}` (child), documents
  with exactly `{ v: string (<= 100000), updatedAt: server timestamp }`. Rules: owner and edit guardians write, view
  guardians only read the child copy, the adult copy is owner only, the key must match the whitelist, the player must
  exist. Erasure (`eraseAccountData`, `deletePlayer`) and export (`exportData`) include these documents.
- Merge: pure functions that are commutative, associative and idempotent (property tested), so devices can sync in
  any order and repeatedly without drift:
  `jm-prof` xp max, days union with the max of each counter, streak = the latest day then the highest number;
  `ing-v1` per word the entry with the latest `due` (then the highest box), known union, weak derived from box 0;
  `irak*` results union by text, language and date keeping the best, newest 300, seen union.

## Consequences

- No Firebase authorized domain is needed for Jakin-mina, no iframe and no cross-origin cookies; sign in happens on
  the Games Hub origin only.
- Firebase Hosting sends `Cross-Origin-Opener-Policy: same-origin-allow-popups` on every path. A popup opened from a
  cross-origin page with that policy loses `window.opener`, so `/jakinmina-sync.html` needs its own header
  `Cross-Origin-Opener-Policy: unsafe-none` in `firebase.json` (see the integration notes of the delivery).
- Streak uses "latest wins" (as in Jakin-mina `docs/SPEC.md` section 7) instead of a plain max, so a broken streak is
  not resurrected by another device. Reading history keeps every attempt (deduplicated by text, language and date)
  rather than one result per text, so counts and averages stay what the child did.
- The last answer wins within a word only through `due`; a review done earlier on another device with a later due date
  can win. Accepted: it is the only ordering information the stored data has.
- Two copies exist (device and cloud) and the opener replaces its local values with the merged result; Jakin-mina
  keeps working offline and unsynced.

## Open points

- The real Games Hub origin must be confirmed before release.
- Jakin-mina side: button, popup handling and applying the merged keys (separate repository, same protocol).

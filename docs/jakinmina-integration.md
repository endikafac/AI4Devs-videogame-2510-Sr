# Jakin-mina and Games Hub: integration analysis

Decision: **federate, do not merge** (ADR 0001). Jakin-mina stays its own site and repo. Games Hub is the optional account and progress layer, and reusable mechanics are ported as Games Hub games.

## 1. The two products

| | Games Hub | Jakin-mina |
| --- | --- | --- |
| Purpose | short educational games, family accounts, child profiles, progress | study site by school year (1-6, ESO, Bachillerato): reading, English, orthography, maths |
| Hosting | Firebase Hosting | GitHub Pages (`endikafac.github.io/jakinmina`) |
| Users | Google account, child profiles with PIN, guardians, classes (not active) | none by design: no accounts, nothing leaves the device (SPEC section 4) |
| State | Firestore (Postgres backend prepared, not active) | `localStorage` keys, no sync |
| Size | about 13 MB working tree | main repo about 513 MB (1,542 mp3) plus 12 audio repos |
| Audio | none (Web Speech API in Dictado) | about 16,600 mp3 files, about 5.9 GB, in `jakinmina-audio-{1..6,b1,b2,e1..e4}` |

## 2. Why not copy everything into Games Hub

1. **Space.** About 6 GB of audio does not belong in a static Firebase Hosting site: every deploy would upload and keep it, storage and egress are billed beyond the free tier (check the current plan limits before relying on them), and the service worker precache logic of Games Hub is not built for it. GitHub Pages is free but the audio repos are close to its recommended 1 GB size: audio-5 904 MB, b1 733, b2 714, e4 681 (loose-object sizes, unpacked).
2. **Product fit.** Jakin-mina is a long, course-shaped study guide (about 1,900 reading texts in eu/es/en). Games Hub is a catalogue of short games. Merging breaks both navigations.
3. **Privacy promise.** Jakin-mina's "no accounts, no data" is a feature. Accounts must stay opt-in.
4. **Coupling.** Two repos with separate CI, content pipelines and service workers would become one release train.

## 3. What was built

### 3.1 Optional progress sync (popup bridge, ADR 0003)

- Jakin-mina (branch `claude/feat/gh-sync` in its repo, not pushed): a "save my progress" button in the points dialog, explainer, `assets/gh-sync.js`. No request to Games Hub happens before the click.
- Games Hub: `jakinmina-sync.html` and `platform/jakinmina-sync.js`. The user signs in, picks the adult account or a child profile, and presses Sync.
- Transport: `window.postMessage` between the Jakin-mina page and the popup, strict origin and source checks both ways, a whitelist of 15 storage keys, size caps, prototype-pollution rejection. No cross-origin Firebase Auth, no iframe, no extra authorized domains, no CSP relaxation.
- Merge: commutative, associative and idempotent (400-state property tests per merge). xp max; days unioned with max minutes; streak with the latest day wins (not plain max, so a broken streak is not resurrected); reading history unioned by text id, language and date, best result kept; English words by latest review. Jakin-mina re-applies a never-lower guard locally.
- Storage: `users/{uid}/players/{pid}/jakinmina/{key}` (and `users/{uid}/jakinmina/{key}` for the adult), fields `{v, updatedAt}` only, rules and 8 `HARD-JM` tests. Erasure and data export include it.
- Progress panel: a read-only Jakin-mina card per child when synced data exists, one extra query per child.

### 3.2 Ported games

Ortografia and Dictado, generated from Jakin-mina data by `scripts/export-jakinmina.mjs` (single source of content). English sets were not exported (image and audio based, different shape): candidate for the Ahorcado game in `docs/new-games.md`.

## 4. Users and access

| Case | Behaviour |
| --- | --- |
| Child on Jakin-mina, no account | works as today, everything local |
| Family wants cross-device progress | opts in, signs in to Games Hub in the popup, picks the child profile (PIN respected) |
| Guardian with view role | can read synced progress, cannot write |
| Teacher classes (Postgres phase, not active) | later: assign Jakin-mina courses; out of scope now |
| Erasure | account erasure removes Jakin-mina docs; local data on the device stays under the user's control |

## 5. Audio and space plan (ADR 0004)

1. Keep audio on GitHub Pages for now, behind one `AUDIO_BASE` constant per course (as today).
2. Before any audio repo passes about 900 MB, split it by language or semester, or move all audio to a single object store with no egress fee (for example Cloudflare R2) and change only `AUDIO_BASE`.
3. Never deploy audio through Games Hub hosting.
4. Re-pack audio repos (they are stored as loose objects); mp3 does not compress, so the gain is mostly in clone speed.

## 6. Open items for the owner

- Confirm the real Games Hub origin (`GH_ORIGIN` defaults to `https://gameshub-efc.web.app`, marked unverified in both repos).
- Verify on real Hosting that `/jakinmina-sync.html` keeps `window.opener` with `Cross-Origin-Opener-Policy: unsafe-none`.
- Native review of Basque text in the sync dialog, Ortografia and Dictado.
- On the Jakin-mina side, run `node tools/build-sw.mjs` in the normal checkout and confirm CI sees no diff (it was generated in a worktree by hand).
- Review the branch and push it yourself; it changes the live site.

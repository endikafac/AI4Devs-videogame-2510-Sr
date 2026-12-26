# Use cases of Games Hub

Every feature has its use cases written down here (actor, preconditions, main flow, alternative flows, error flows, acceptance criteria, linked tests). The browser tests in `tests/e2e/` take their names from these ids, so a failing test points to its use case: `UC-GH-NN <what it checks>`.

| File | Area | Ids |
|---|---|---|
| [01-hub-navigation.md](01-hub-navigation.md) | Hub, search, daily challenge, language, header, accessibility | UC-GH-01 .. 06 |
| [02-auth-family-account.md](02-auth-family-account.md) | Guest play, Google sign in, identity, family account | UC-GH-10 .. 14 |
| [03-child-profiles-pin.md](03-child-profiles-pin.md) | Child profiles, picker, PIN and lock | UC-GH-20 .. 25 |
| [04-guardians-invites.md](04-guardians-invites.md) | Guardians, invites, roles | UC-GH-30 .. 34 |
| [05-progress-panel.md](05-progress-panel.md) | Progress panel for adults | UC-GH-40 .. 42 |
| [06-repaso-srs.md](06-repaso-srs.md) | Daily review with spaced repetition | UC-GH-50 .. 53 |
| [07-leaderboard.md](07-leaderboard.md) | Friendly per-game ranking | UC-GH-60 .. 62 |
| [08-classes.md](08-classes.md) | Teachers and students (Postgres phase, **not active in production**) | UC-GH-70 .. 77 |
| [09-offline-pwa.md](09-offline-pwa.md) | Install, service worker, offline | UC-GH-80 .. 83 |
| [10-privacy-erasure.md](10-privacy-erasure.md) | Privacy notice, analytics, export, erasure | UC-GH-90 .. 94 |
| [11-games.md](11-games.md) | All 20 games plus cross-cutting cases and known issues | UC-GH-100 .. 130 |
| [13-jakinmina-sync.md](13-jakinmina-sync.md) | Jakin-mina popup bridge (save study progress) | UC-GH-150 .. 158 |
| [20-child-login.md](20-child-login.md) | Child sign in with username and PIN or phrase, limit of 3 children (Postgres phase, **not active in production**) | UC-GH-400 .. 408 |
| [17-reading-comfort.md](17-reading-comfort.md) | Reading comfort (presentation support, syllables, read-aloud) | UC-GH-330 .. 344 |
| [18-programming.md](18-programming.md) | Programa al robot (blocks, loops, colour tests, functions) | UC-GH-290 .. 304 |
| [19-spatial.md](19-spatial.md) | Gira y encaja (mental rotation, isometric figures) | UC-GH-210 .. 219 |
| [23-calculation.md](23-calculation.md) | Cálculo mental (strategies, estimation, number line, two players) | UC-GH-250 .. 263 |
| [21-learning-record.md](21-learning-record.md) | Attempt log, mastery, non-repeating practice, history screen (Postgres phase, **not active in production**) | UC-GH-370 .. 383 |

## How the tests map

- `tests/e2e/*.spec.mjs` (Playwright Test, run with `npx playwright test -c e2e/playwright.config.mjs` from `tests/`): browser tests per use case, on a local static server, with Firebase blocked (anonymous play needs no backend).
- `tests/front/*.test.mjs` (node:test + playwright-core): detailed component and game tests with a Firebase stub.
- `tests/unit`, `tests/back`, `tests/back-pg`: pure logic, Firestore rules, Postgres RLS.

Outputs of an e2e run: `tests/e2e/axe-report.json` (accessibility findings), `tests/e2e/.out/flaky.json` (tests that failed and then passed on retry), `tests/e2e/__screenshots__/` (visual baselines of the hub at 320, 768 and 1280 px).

## Conventions

- Test titles start with the use case id. A test that covers several ids lists the main one.
- Use cases that need a real Google account, a real backend or the class login service are covered with stubs in `tests/front` and marked "not covered by e2e".

# Dev flow and verification

One command checks the project before any commit:

```
node tests/verify.mjs
```

It runs, in order, lint, unit tests with the coverage gate, the PGlite back-end suite and the Firestore rules suite
(skipped with a clear message when Java, the emulator jar or the emulator port 8473 from `firebase.json` is not available). It prints a PASS / FAIL / SKIP
table and exits non-zero on any FAIL. E2E (Playwright + axe) is separate: `npm --prefix tests run test:e2e`.

## Commands (run from `tests/`, or use `npm --prefix tests run <name>`)

| Script | What it does |
| --- | --- |
| `lint` | ESLint flat config (`tests/eslint.config.mjs`) over the whole repo. 0 errors, warnings listed below. |
| `test:unit` | All unit suites, no gate. |
| `test:unit:coverage` | Unit suites with the native Node coverage gate (lines 83, branches 85). |
| `test:backpg` | PGlite back-end tests (migrations, RLS, runner). |
| `test:back` | Firestore rules in the emulator (needs Java). |
| `test:e2e` | Playwright specs (chromium) with axe checks. |
| `mutation` | Stryker (command runner on `node --test`), incremental, thresholds 90 / 80 / break 60. |
| `perf` | Lighthouse CI, mobile: LCP < 2500 ms, CLS < 0.1, TBT < 200 ms. Needs Chrome. |
| `load` | autocannon against a local static server; fails on p95 or JS bytes over `tests/perf/budgets.json`. |
| `audit` | `npm audit --omit=dev --audit-level=high`. |

## Coverage gate ladder

Measured baseline (2026-12-14), scope `platform/*.js`, `calcPath-EFC/engine.js`, `nonogram-EFC/engine.js`,
`tableMaster-EFC/tables.js`, `sudokuKids-EFC/game.js`, over the unit suites: **83.88 % lines, 86.00 % branches,
83.88 % functions** (223 tests). Files loaded only through `vm.runInContext` (for example `platform/firestore.js`,
`i18n-platform.js`) are not seen by Node coverage, and files never loaded do not appear at all, so the gate reflects
the measured scope only. Do not lower the gate; raise it when coverage rises.

| Step | Lines | Branches | How to get there |
| --- | --- | --- | --- |
| Now | 83 | 85 | baseline |
| Next | 85 | 87 | tests for `platform/agelevel.js` (60 % lines), `juice.js` (35 % branches), `interests.js` UI paths |
| Target | 90 | 90 | `progress-panel.js` render paths (lines 585-789), `analytics.js` |

Weakest files today: agelevel.js 60.5 %, interests.js 65.2 %, juice.js 76.7 % (34.9 % branches), progress-panel.js 76.0 %.

## Mutation testing

Stryker mutates in place (the unit tests read many repo files) and restores the files afterwards. Reports go to
`tests/reports/` (ignored by git). Fast run on one file with only its tests:

```
MUTATION_TESTS=tests/unit/agelevel.test.mjs npm --prefix tests run mutation -- --mutate platform/agelevel.js
```

First real result: `platform/agelevel.js` scores **44.87 %** (105 killed, 129 survived, 19 s), below the break
threshold of 60, which is the honest state: its tests cover 60 % of lines. Nightly CI runs the full scope.

## Load and performance budgets

`node tests/load/load.mjs` (10 connections, 5 s per endpoint, local static server, no cache). First run, 2026-12-14,
Windows, Node 26:

| Endpoint | req/s | p50 ms | p95 ms (p97.5) | p99 ms | Budget p95 ms |
| --- | --- | --- | --- | --- | --- |
| /index.html | 13260 | 0 | 1 | 1 | 150 |
| /sw.js | 17736 | 0 | 0 | 1 | 100 |
| /platform/platform-header.js | 2342 | 3 | 10 | 12 | 100 |
| /platform/progress-panel.js | 3068 | 3 | 5 | 5 | 100 |
| /sudokuKids-EFC/index.html | 2857 | 3 | 6 | 9 | 150 |

autocannon reports p50, p90, p97.5 and p99; the p97.5 value is used as a conservative p95. JS bytes per page (sum of
local `<script src>`, uncompressed): index.html 206,831 (budget 600,000); sudokuKids 241,772 (450,000); tableMaster
544,912 (600,000, tight: first page to trim).

## Lint

Result: 0 errors, 137 warnings. Choices that keep the gate meaningful:

- `no-undef` is **off** for browser classic scripts (platform and games), because they share globals across
  `<script>` tags (`Dyn`, `PlatformI18n`, ...). It is off for `tests/front` and `tests/e2e` too (page.evaluate
  callbacks use page globals). It stays on for node tooling and tests.
- `no-unused-vars` and `no-useless-assignment` are warnings (125 total).
- Kept as warnings instead of errors, to promote once fixed: `no-dupe-keys` (6 in `mathMaster-EFC/i18n.js`, real
  duplicated keys, worth fixing), `no-useless-escape` (`platform/platform-header.js`), `preserve-caught-error`
  (`scripts/gameshub-db-migrate.mjs`), `no-constant-condition` (`tableMaster-EFC/tables-ui.js`), `no-regex-spaces` (1).
- Ignored paths: `node_modules`, `fonts`, `icons`, `.firebase`, reports, `*.min.js`, `*.ts`.

## CI

`.github/workflows/ci.yml`: lint, unit-coverage, pglite, rules (setup-java), e2e (chromium), lighthouse (+ load),
audit, secret-scan (gitleaks) on push and pull request; mutation nightly (03:00 UTC) and on demand. Dependabot
(`.github/dependabot.yml`): npm in `/tests` and GitHub Actions, monthly, limit 2 open PRs, grouped, majors ignored.
Repo setting to enable by hand: `delete_branch_on_merge`.

Note: all current dependencies are dev dependencies, so `audit` (`--omit=dev`) has nothing to scan today; it starts
to matter if runtime dependencies appear. Run `npm audit --audit-level=high` for the tooling itself.

## Delivery rules

One agent, one tree (worktrees for parallel work). Verify green before each commit. `git add` by path after reading
`git status`. Applied migrations are immutable: a change is a new migration.

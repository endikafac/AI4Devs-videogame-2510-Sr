# Common account rollout: one account for Games Hub, Jakin-mina and PolyGo

Status: execution plan. Complements `docs/core-platform.md` (the decisions and the data model) and `docs/specs/06-learning-record.md`. Written 2026-12-19 so any session can pick it up.

## Target (what the user sees)
- A guardian signs up once, from any of the three apps. The sign-up screen is the same everywhere and creates the same account.
- The guardian registers children (maximum 3, a fourth by manual request). A child signs in with username and PIN or short password.
- With that account a person can use one, two, all three apps, or none. Signing up does not force using the others.
- Without an account, Games Hub and Jakin-mina still work with progress stored on the device. Signing in offers to merge it.
- Each app keeps its own progress; the history per child ("what I did") is shared in shape (spec 06).
- Zero cost for now.

## Where each product is today
| Product | Accounts today | Backend | Gap to target |
| --- | --- | --- | --- |
| Games Hub | Firebase Auth (Google, anonymous), PIN checked in the client | Firestore, plus a prepared Postgres schema `gameshub` (phase 1 done) | Migrate sign-in to Neon Auth, move PIN check to the server, migrate data |
| Jakin-mina | none (by design) | static site, GitHub Pages | Optional sign-in, history, guest merge. Popup bridge to Games Hub exists as a temporary step (branch `claude/feat/gh-sync`, pushed, not merged to main) |
| PolyGo | Neon Auth with Better Auth, own `child-access` | Neon Postgres | Adopt the common account and the common child login |

Note: `PolyGo/docs/03-arquitectura-tecnica.md` still describes Supabase; the code uses Neon. Update that document when PolyGo is touched.

## Already built (do not redo)
- Games Hub Postgres schema `gameshub` with RLS, guardians, invites, classes, rate limits (migrations 0001 to 0005, PGlite tests).
- Child login by username and PIN or phrase, 5 failures then a 15 minute lock, limit of 3 children enforced in the database (migration 0005, `scripts/child-login-handler.mjs`, UC-GH-400..408).
- Migration script Firestore to Postgres (`scripts/migrate-firestore-to-pg.mjs`, now copies `readingSupport`).
- Learning record spec 06: in progress in branch `claude/wt6-record` (migration 0006, mastery and pool modules, attempts client).
- Jakin-mina popup bridge (temporary).

## Decisions the owner must take before phase 2 (blocking)
1. Neon: one project for all three apps or one per app. Neon free is 0.5 GB per project; accounts and attempt logs are small, PolyGo content is large. Recommendation: accounts and attempts in one project (schema `core`), PolyGo content in its own project. Verify the free terms at the time.
2. Single origin: path routes under one host (recommended, free SSO) or a custom domain (about 10 EUR per year). Without one of them the sign-in cannot be shared by cookie and each app needs the token bridge.
3. Legal: family book process and minors data (GDPR art. 8, parental consent), privacy notice wording. Owner and legal review; the app must not store the family book scan.
4. Whether PolyGo exercises share the attempt log shape (recommended: yes).

## Phases, tasks and done criteria
Every phase ends with lint, unit coverage gate, back-pg, rules or RLS tests, E2E of what was touched, a report, then the owner deploys.

### Phase 2: sign-in and family in Games Hub
Tasks:
- Neon Auth sign-in (email and password, Google) in Games Hub; session cookie; sign-out.
- Family screens on the server: guardian creates a child (generates or picks username, sets PIN or password), edits, locks and unlocks, ends sessions, switches profile.
- Child sign-in screen calling the child login service; the PIN check leaves the client.
- Rate limits per IP in the service (not built yet; audit finding O-09).
- Data migration run: `migrate-firestore-to-pg.mjs --dry-run`, review the report, then apply with the owner present. Keep Firestore read-only for a rollback window.
- Feature flag so Firebase and Postgres paths can be switched back.
Done when: a guardian can register, add 3 children, a 4th is refused with the request flow, a child signs in with the PIN, lock after 5 failures works, IDOR tests between families pass, existing Games Hub E2E still pass on both paths.

### Phase 3: attempt log and mastery in Games Hub
Tasks: finish spec 06 (SQL, RLS, tests), wire every game that records stats to write attempts, history screen ("what I did") for child and guardian, repeat on request, readings leave the pool when done well.
Done when: UC-GH-370..399 pass, mutation score on mastery and pool at least 80 percent, offline queue syncs idempotently.

### Phase 4: Jakin-mina sign-in
Tasks: sign-in button using the same account, history per child, guest merge (local progress offered to the account), then remove the popup bridge. Port Ortografia and Dictado content export script (Jakin-mina stays the single source of content).
Done when: a child signs in inside Jakin-mina without opening Games Hub, progress appears in both, the site still works with no account.

### Phase 5: PolyGo on the common account
Tasks: replace PolyGo own sign-in and `child-access` with the common account and child login, map existing PolyGo users, shared single origin, audio storage decision (ADR).
Done when: the same child signs in to all three apps with the same credentials and each app shows only its own progress.

## Order and dependencies
Decisions 1 and 2 first, then phase 2, then 3 (can overlap once the schema is stable), then 4, then 5. Phase 4 can start earlier in a read-only way (history display) but the sign-in needs phase 2.

## Risks and mitigations
- Firestore to Postgres data loss: dry run, backup export, rollback window, flag.
- Child PIN brute force: server lock, per IP limit, generic errors, guardian unlock.
- Minors data: no email for children, minimal fields, erasure function, no family book scan stored.
- Free tier limits: measure before launching to the public; plan a paid step only if usage grows.
- Single origin build complexity: start with Games Hub and Jakin-mina on one host, add PolyGo last.
- Security review by a person before opening to the public (not done).

## Open items outside this plan
Native Basque review of new texts; hidden cubes mode and Programa al robot extra modes; Stryker on phase 1 files and the robot engine (run on a scratch copy, never in place); Lighthouse and real Neon runs.

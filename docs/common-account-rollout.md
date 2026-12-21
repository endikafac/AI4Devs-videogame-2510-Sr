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

## Decisions taken by the owner (2026-12-20)
1. **Neon layout: one project `core` for accounts, children and attempts (schema `core`), one separate project per app for heavy content (PolyGo).** Reasoning: a single identity store gives one sign-in for all apps without syncing users between databases; Neon Free currently lists 100 projects with 1 GB each and a 20 GB combined cap (Neon FAQ, updated Nov 2026; older pages show lower numbers, so verify before launch), so splitting content is free. Supabase free pauses projects after a week without activity, which is bad for a children's app. Risk: when `core` passes 1 GB writes fail, so retention jobs and a 50/80 percent alert are required (security plan S6); attempts carry an `app` column so they can be moved to their own project later.
2. **No custom domain for now.** Consequence: apps stay on different hosts (Firebase Hosting, GitHub Pages, Vercel), so there is no shared cookie. Sign-in is shared through the token/popup bridge (ADR 0003 pattern, generalised) and each app keeps its own session. Revisit when a domain is bought.
3. **Children per account:** up to 3 children on the guardian's own declaration. From the 4th, a manual request with family book (or equivalent proof; never stored, only a "verified" flag and date). Allowed above 3 but not unlimited: the database already enforces this (migration 0005): default 3, a request that only an administrator approves, hard ceiling 12 so a typo cannot open the door. The earlier idea of 8 was dropped because 12 is already built and tested (UC-GH-400..401). Keeps room for a future paid tier. Legal wording still needs the owner/legal review.
4. **PolyGo shares the attempt log shape:** taken as recommended (yes), not explicitly answered; confirm.
5. Security contact address and review date: owner agreed to the proposal, but no address was given; `SECURITY.md` carries a placeholder to fill in.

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

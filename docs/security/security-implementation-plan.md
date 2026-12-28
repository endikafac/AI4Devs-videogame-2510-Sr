# Security implementation plan for Games Hub (2026-12-19)

The generic standard lives on the machine as the skill `seguridad-app` (`~/.claude/skills/seguridad-app/reference/standard.md`, ids `SEC-*`) and the agent rules in `seguridad-agente-ia`. This file maps it to Games Hub: what already holds, what is missing, and the ordered tasks to close the gaps. Other apps copy this table and fill their own state.

Legend: OK = verified in code or tests today. PARTIAL = something exists, a gap remains. GAP = not done. N/A = does not apply yet (Postgres phase not live).

## Current state by area
| Req | State | Evidence or gap |
| --- | --- | --- |
| SEC-GOV-01 threat models | PARTIAL | `docs/security/threat-models.md` (child login, family and invites, Jakin-mina bridge, learning record) and 50 abuse cases in `docs/use-cases/22-abuse-cases.md` (UC-GH-500..549, 37 with a test, 13 NO TEST YET, see "Tests to add"). Still missing: models for classes and teachers, admin tools, and the Neon and token layer once the login service exists; owner review |
| SEC-GOV-03 data classification | PARTIAL | `docs/legal/data-inventory.md` written (2026-12-20); owner and legal review pending |
| SEC-GOV-04 DPIA-lite | GAP | legal review of minors data and family book is pending (owner) |
| SEC-GOV-07 SECURITY.md, security.txt | PARTIAL | `SECURITY.md` and `security.txt` (served at `/.well-known/security.txt` by rewrite) done; contact is the GitHub private advisory form, owner must enable it and may add an email |
| SEC-AUTH-01 adult passwords | N/A | Firebase Auth today (Google); passwords arrive with Neon Auth (phase 2 of `common-account-rollout.md`) |
| SEC-AUTH-02 MFA for admin and teacher | GAP | needed before classes go live |
| SEC-AUTH-03 child secret on the server | PARTIAL | server side done and tested in Postgres phase (UC-GH-400..408); production still checks the PIN in the client (Firestore) |
| SEC-AUTH-04 brute force limits | PARTIAL | per child lock done (5 failures, 15 min, SQL). Reference logic and tests done (O-09): `scripts/rate-limiter.mjs` sliding window, per IP 20 per 15 min and global 600 per min in both login handlers, 429 `rate_limited` before the database, equal 401 body and a dummy PBKDF2 verification for unknown logins. Pending: deploy with a shared store (Upstash/Redis or table `gameshub.rate_limits`), the in-memory Map only limits per instance |
| SEC-AUTH-05 sessions | N/A | Firebase tokens today; httpOnly cookie sessions come with phase 2 |
| SEC-AUTHZ-02 matrix tests | OK | IDOR matrix in `docs/security/rules-hardening.md`, rules tests 57, back-pg RLS tests 123 |
| SEC-AUTHZ-03 RLS and rules | OK | restrictive policies, key whitelists and size caps (A-02..A-05) |
| SEC-AUTHZ-04 ids from the session | OK for new SQL | `attempts` rejects `owner_id`, `pid`, `user_id`; check legacy Firestore paths in the review |
| SEC-AUTHZ-05 server computed points | GAP | audit O-03, points are client reported (bounded by 1e9 and per-write steps) |
| SEC-INPUT-03 no `innerHTML` with data | PARTIAL | ESLint now errors on new `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`; 23 legacy files are allowlisted (18 plus 5 `*.init.js` moved out of inline scripts) in `tests/eslint.config.mjs` and the list may only shrink. S3 part 1 done 2026-12-21: shared `platform/kit/dom.js` (`esc`, `html`), identity, header, hub, entrar, stats, achievements and admin-stats escape every dynamic value, `pwa.js` builds nodes (no innerHTML), `attempts.js` and `classes-ui.js` removed from the allowlist (only comments mention it), XSS tests in `tests/unit/dom-xss.test.mjs`. Still open: 18 legacy files stay allowlisted (init files are not callable without a DOM, game files render bundled content and need review one by one, `mathMaster-EFC/achievements.js`) |
| SEC-INPUT-07 postMessage | OK | Jakin-mina bridge checks origin and source (UC-JM-06 tests); add the same test on the Games Hub side |
| SEC-WEB-01 HSTS | OK | header present |
| SEC-WEB-02 CSP | PARTIAL | `script-src` has no `unsafe-inline` since 2026-12-21 (ADR 0006, enforced by `tests/unit/csp-inline.test.mjs` and the E2E server that sends the real headers); `style-src` still has it; no report endpoint |
| SEC-WEB-03 headers | OK | HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP and `Cross-Origin-Resource-Policy: same-origin`; asserted by `tests/unit/headers.test.mjs` |
| SEC-WEB-05 CSRF | N/A | no cookie sessions yet; design it in phase 2 |
| SEC-WEB-06 third parties | PARTIAL | Google APIs and gstatic are required for sign-in; no ads or analytics on children; document the list |
| SEC-WEB-07 service worker | PARTIAL | precache is static assets only; add a test that no authenticated response is cached |
| SEC-API-01 rate limits | PARTIAL | class login and attempts have limits in SQL; invites use fixed slots; per IP and global limits of both login services implemented and tested as reference logic (`scripts/rate-limiter.mjs`); pending: shared store in the deployed function and edge rules (Vercel Firewall) |
| SEC-API-03 denial of wallet | GAP | no Firebase budget alert or quota check documented; Firestore reads per screen were reduced (A-08) |
| SEC-DATA-02 secrets | OK | `.gitignore` for env and Neon files; gitleaks in CI; no credentials in argv rule |
| SEC-DATA-03 logs without PII | GAP | no server logs yet; define the log policy before phase 2 |
| SEC-DATA-04 minors | PARTIAL | nickname and avatar only; erasure covers every store (A-06); export screen not built; consent flow under 14 pending legal review |
| SEC-DATA-05 retention | GAP | no retention job; define for attempts, locks and rate limit rows |
| SEC-DATA-07 breach runbook | PARTIAL | `docs/runbooks/incident-response.md` written; nobody has rehearsed it yet |
| SEC-SC-01 lockfile | OK | `tests/package-lock.json`; CI uses `npm ci` (verify) |
| SEC-SC-03 audit and updates | OK | `npm run audit` in CI; Dependabot monthly, grouped, majors ignored |
| SEC-SC-04 secret scan | OK | gitleaks in CI |
| SEC-SC-05 CI hardening | OK | actions pinned to commit SHAs (23 uses, comment `# v4`; Dependabot keeps them fresh); `permissions: contents: read`; no deploy environment with reviewers yet (deploy is manual by the owner) |
| SEC-SC-06 branch protection and 2FA | UNKNOWN | check in GitHub settings (owner) |
| SEC-SC-08 downloaded binaries | OK | gitleaks tarball checked against its pinned SHA-256 before extraction; `npm audit signatures` added to the audit job |
| SEC-OPS-01 environments | GAP | no separate dev or preview Firebase project documented |
| SEC-OPS-03 monitoring | GAP | no alerts defined |
| SEC-OPS-06 immutable migrations | OK | runner test enforces the list; rule in repo docs |
| SEC-AGENT | PARTIAL | agent rules now a skill; project permission deny list lives in user settings; subagent prompt template documented in `docs/runbooks/dev-flow.md` of Fincas |
| SEC-TEST-01..04 | PARTIAL | unit, mutation (Stryker), rules and RLS tests, audit and secret scan exist; no ESLint security plugin, no Semgrep, no header test, no CSP violation check |
| SEC-TEST-05 DAST | GAP | ZAP baseline not run |
| SEC-TEST-06 abuse load tests | PARTIAL | autocannon scripts exist in `tests/load`; add lockout and rate limit scenarios |
| SEC-TEST-08 human review | GAP | before opening to the public (owner) |

## Tests to add (abuse cases marked NO TEST YET, highest risk first)
Source: `docs/use-cases/22-abuse-cases.md`. Each becomes a test named with its UC id.
1. UC-GH-511 and UC-GH-512: PIN hash readable by guardians, 4 digits, client side lock (production today). Rules test that only owner and edit guardians read `pin`; PG E2E that the server lock survives cleared storage. Real fix is the PG login.
2. UC-GH-509: per-call ceilings done (migration 0007, tested). Per-minute budget per child done (migration 0009, tested). Server computed points stays open (S5).
3. UC-GH-504 and UC-GH-503: per IP and global limits on child login, and a stranger locking a known child. Service test once the limits exist.
4. UC-GH-532: loops of bounded point writes to 1e9 (O-03). Test with S5, points only through `record_attempts`.
5. UC-GH-527: hostile nickname through the 18 legacy `innerHTML` files; property test with a stub DOM, or a charset check on `username` in rules and SQL.
6. UC-GH-514: `rate_limits` growth from random logins; cleanup function and test (SEC-DATA-05).
7. UC-GH-513: done (migration 0009: `end_child_sessions` and a new secret ends the session, tested).
8. UC-GH-502: timing oracle between known and unknown logins; dummy derivation test.
9. UC-GH-525: nickname enumeration and uid leak (O-07).
10. UC-GH-549: queue isolation between profiles on a shared device, replay after erasure.
11. UC-GH-541: framing of `/jakinmina-sync.html` with the COOP override; extend `tests/unit/headers.test.mjs`.

## Ordered tasks
Each task ends with the full verification run and a report; the owner deploys.

**S1: quick wins, no behaviour change. Items 1, 2, 3, 5 and 6 DONE 2026-12-20; item 4 (CI pinning, gitleaks checksum, `npm audit signatures`) done 2026-12-21.**
1. `SECURITY.md` and `public/.well-known/security.txt` (contact is a decision for the owner, not invented).
2. `Cross-Origin-Resource-Policy: same-origin` and review COOP against the Jakin-mina popup; header test `tests/unit/headers.test.mjs` that reads `firebase.json` and asserts every SEC-WEB-03 header and that the CSP has no `unsafe-eval`.
3. ESLint rules for new code: `no-eval`, `no-implied-eval`, `no-new-func`, `no-restricted-properties` on `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write` with an allowlist file for the 32 legacy uses (so the count can only go down); `eslint-plugin-security` rules on high-signal checks only.
4. CI: pin actions to commit SHAs (Dependabot keeps them fresh), verify the gitleaks checksum, add `npm audit signatures`, add a `semgrep` or `osv-scanner` job only if it runs without unsigned binaries on a hosted runner.
5. Data classification table and retention proposal in `docs/legal/data-inventory.md`.
6. `docs/runbooks/incident-response.md` (SEC-DATA-07, SEC-OPS-04) with the 72 hour rule, who decides, revoke and rotate steps.

**S2: CSP without `unsafe-inline` for scripts. DONE 2026-12-21 (ADR 0006); styles still open.**
Move the inline scripts of every page to files, then switch to hashes or nonces; start with `Content-Security-Policy-Report-Only` plus a report endpoint for one release; Playwright test asserts zero CSP violations on every page and axe stays green. Styles: move inline styles to classes where feasible, else hash.

**S3: `innerHTML` review (SEC-INPUT-03)**
Per file: classify each use (static markup, escaped data, unescaped data). Replace unescaped data with `textContent` or the shared safe renderer in `platform/kit/dom.js`; add XSS property tests that feed `<img src=x onerror=...>` through every renderer that takes child names, nicknames, avatar ids and imported content.

**S4: server side limits and sessions (belongs to phase 2 of `common-account-rollout.md`)**
Per IP and per range limits, generic errors with equal timing, httpOnly `__Host-` cookie sessions with rotation and revoke, CSRF check (`Sec-Fetch-Site` plus token), MFA for admins and teachers, passkeys. Threat models first (child login, family, invites).

**S5: server computed points (audit O-03)**
Compute points on the server from attempts (spec 06) instead of trusting the client; plausibility bounds per game; App Check or Turnstile on write paths.

**S6: observability and cost guard**
Alerts for auth failures, lockouts, 429 rates, and monthly budget alerts for Firebase, Vercel and Neon at 50 percent and 80 percent. Retention job for locks, rate limit rows and attempts.

**S7: verification gate**
Add to `tests/verify.mjs`: header test, CSP violation test, `npm audit`, secret scan (local gitleaks if present, skipped with a note otherwise), ESLint security rules, the XSS property tests. DAST baseline (ZAP in a container, local only) before each release.

**S8: human review (owner)**
Independent security review of auth, rules and RLS before opening to the public; legal review of minors data, consent under 14 and the family book process.

## What the owner decides
Security contact address; whether to use a custom domain for single origin (affects cookies and CSP); budgets and alert thresholds; who receives incident alerts; the retention periods; the date of the human review.

## Notes
- The agent rules apply to this repo too: no secrets in argv, config files reviewed in diffs, subagent reports verified, deploys by the owner.
- Findings from this plan use the audit numbering (`docs/audit-2026-12.md`); new ones are appended there with severity and due dates (SEC-GOV-06).

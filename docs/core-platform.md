# Common core platform (Games Hub, Jakin-mina, PolyGo)

Status: design proposal, 2026-12-19. Decisions by Endika are marked DECIDED. Nothing here is built yet. See `adr/0005-common-core.md`.

## Goal
One account system, one family model, one learning record and one security baseline for all products. Each product is a thin app with its own content and screens. Free to run, easy on web and mobile.

## DECIDED
- Guardian (adult) registers the minors. Maximum 3 children per guardian by default. A fourth or more: the guardian sends a request and a proof of kinship; an administrator approves by hand.
- A child signs in with username + PIN, or username + short password (guardian chooses). No email for children.
- Adults sign in with email + password or Google ("Gmail").
- Everything at zero cost for now; paid steps only if usage grows.
- The same architecture for every product; products differ only in use.

## Building blocks
| Block | Choice | Why |
| --- | --- | --- |
| Database and rules | Postgres on Neon (free), row level security | PolyGo already runs on it; relational queries for mastery and family links; RLS enforces isolation |
| Auth | Neon Auth (Better Auth): Google + email and password | Free tier covers 60,000 monthly users (PolyGo doc 13, verify before relying) |
| Child login | Custom server endpoint: username + PIN or password | Not email based; see "Child access" |
| Static front per product | Free static hosting; one origin if possible (see "Single origin") | Same login cookie for all products |
| Audio and big files | Object storage with no egress fee (Cloudflare R2 free tier) or GitHub Pages as today | Jakin-mina has ~5.9 GB of mp3 (ADR 0004); verify free limits at the time |
| Mail | Only for adults (verify email, recovery) | Children never need one |

Limits to respect: Neon free is 0.5 GB per project and suspends compute when exceeded (PolyGo doc 13). Rule: only per-user changing data goes in Postgres (accounts, family links, attempt log, mastery). Content, dictionaries, texts and audio stay static, outside the database.

## Data model (core schema)
- `account` (adult): id, auth id, email, role (`guardian`, `teacher`, `admin`), created_at.
- `profile` (the person who plays): id, nickname, avatar, band (age band), kind (`adult`, `child`), owner_account_id (null for self-registered adults), settings jsonb (language, `readingSupport`, theme).
- `guardian_link`: account_id, profile_id, role (`owner`, `co-guardian`). Constraint: at most N children per owner, N from `limits` table (default 3, raised per account by an administrator after a manual request).
- `child_credential`: profile_id, username (unique), secret_hash (argon2id or scrypt), kind (`pin`, `password`), failed_count, locked_until.
- `attempt` (see spec 06): append-only log. `mastery`: derived by a server function.
- Product schemas (`gameshub`, `jakinmina`, `polygo`) hold product specific data; they reference `profile_id` only.
- The "max 3" rule lives in the database (constraint or trigger), never only in the client.

## Child access
- The guardian creates the child inside their own session. The server generates a username (or the guardian picks it), the guardian sets PIN or password.
- Secret: 6-digit PIN or password of 6+ characters (guardian chooses; a password is stronger). Stored only as a PBKDF2 hash record (same as today, scrypt or argon2id on the server is a later step), never in clear.
- Server-side attempt limit (audit finding O-09 applies): 5 failures then a 15 minute lock per child (implemented), plus IP limits in the service (not built), with generic error messages (no username enumeration). A locked child can be unlocked by the guardian.
- Session: short-lived token tied to the profile, httpOnly secure cookie, no access to guardian screens or other profiles. The guardian can end all sessions of a child.
- Avoid the weakness of today: the PIN check must happen on the server, not in the client.

## Fourth child and beyond
The guardian fills a request form. An administrator reviews it by hand and raises the limit. A family book scan is personal data about minors: do not store it in the application database. Preferred: the administrator checks it in a private channel (mail or upload to a private, access-controlled place with a short retention), then deletes it and records only "verified on date by whom". Document this in the privacy notice. Legal review pending.

## Single origin (free SSO)
Cookies are shared only inside one site. Options at zero cost:
1. One host with path routes: `/` hub, `/jakinmina/`, `/polygo/` (Cloudflare Pages or Firebase Hosting with rewrites). Same cookie everywhere. Needs a build step that assembles the products.
2. A custom domain (about 10 EUR per year) with subdomains and a parent-domain cookie. Cleaner, costs money.
3. Separate origins with a token bridge (the popup bridge of ADR 0003). Works today, more fragile.
Recommendation for now: keep option 3 for Jakin-mina until the common login exists; target option 1 for new work; revisit option 2 when there are many users.

## Security baseline (AI era)
AI-written code and AI agents can break security rules silently. Controls:
- Security matrix tests as a contract: every table and endpoint has tests for IDOR between families, guardian vs child vs teacher, anonymous. CI fails if a table has no RLS or no test.
- RLS on every table, deny by default. No service or owner key in any client or in the repo. Secrets in environment only.
- Protected paths with CODEOWNERS and required review: auth, RLS policies, migrations, CSP, CI. A human reviews these even when an agent wrote them.
- Agents and AI tools never touch production, never receive production secrets, never run migrations on production. Migrations are immutable and applied by the owner.
- Dependencies pinned, `npm audit` and secret scanning in CI, Dependabot monthly. Lockfiles reviewed.
- Strict CSP (finding O-04), no inline script, no `eval`. Rate limits on login, signup, invite and any write endpoint.
- Any AI feature in a product: no tools, no database access, no personal data of minors sent to third parties, output treated as untrusted text.
- Logs without personal data; audit trail for administrator actions.
- Minimal data of minors: nickname, avatar, band, progress. No real name, no photo, no email. Erasure removes the whole subtree (account, profiles, attempts).

## Offline and mobile
PWA installable on every product. Attempts are queued locally with a client UUID and synced in batch; the server applies them idempotently (same approach as PolyGo doc 03 section 2.3). Guest mode: Jakin-mina keeps working without an account with local progress; signing in offers to merge it.

## Phased plan
0. Decisions and this document (now). Resolve the three paused pilot worktrees (see handover).
1. DONE in branch claude/wt5-core (not merged): migration 0005, permissions 0004, reference login service and 26 tests, see docs/use-cases/20-child-login.md. It extends the existing gameshub schema (adults, players, guardians, rate limits, class login pattern) instead of creating a parallel one; attempt log and mastery (spec 06) are the next piece. No UI yet.
2. Sign-in and family screens (guardian creates a child, switches profile) in Games Hub, replacing the Firebase client-side PIN check.
3. Attempt log and mastery (spec 06). Backend, pure rules, device queue and history screen DONE in branch claude/wt6-record (not merged): migration 0006, permissions 0005, `platform/kit/{mastery,pool}.js`, `platform/attempts.js`, `historial.html`, see docs/use-cases/21-learning-record.md. Still to do: each Games Hub game writes attempts and reads `?repeat=`; class students as subjects; guardian summary by skill and export.
4. Jakin-mina login, history and guest merge (replaces the popup bridge when the single origin exists).
5. PolyGo moves to the common account; single origin; audio storage decision.
Each phase ends with the full verification run and a report. Deploys are done by the owner.

## Not decided or not verified
Neon free limits at the time of building; whether multiple free Neon projects are allowed for the same account; free tier terms of the static host and object storage; legal review of the family book process and of minors data (GDPR art. 8, parental consent); a real security review by a person before opening to the public.

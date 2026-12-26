# Threat models (SEC-GOV-01)

Date: 2026-12-21. Scope: Games Hub web app, in its two backend phases: Firestore (live today) and Postgres on Neon (built and tested, not deployed, see `docs/core-platform.md`). One page per area. Abuse cases that exercise these models are in `docs/use-cases/22-abuse-cases.md` (UC-GH-500..549).

Reading guide. Evidence is a file path plus a rule, function or exact test name that exists in this repo. GAP means no control exists (or it exists only on paper); nothing is claimed for a GAP. "PG" means the Postgres phase, "FS" the Firestore phase. Ids O-nn are findings of `docs/audit-2026-12.md`; SEC-* come from the skill `seguridad-app`.

Actors used below: child, guardian (owner), edit guardian, view guardian, teacher, stranger (signed-in user with no link), anonymous visitor, malicious site (any origin that can open or message our pages), malicious guardian (an adult who abuses a legitimate role), operator (the owner and AI agents with repo access).

Common trust boundaries: browser (untrusted, any client code can be edited by its user) | edge (Firebase Hosting or static host, headers only) | data (Firestore rules or Postgres RLS plus SQL functions, the only enforcement point) | login service (reference code in `scripts/`, not deployed) | other origins (Jakin-mina on GitHub Pages).

---

## A. Child sign in by username and PIN or phrase

Assets: child session (access to one profile and its progress); the secret record (PBKDF2 hash of the PIN or phrase); the username list (child identities); lock counters.
Actors: child, guardian, stranger or anonymous visitor attacking logins, malicious guardian, operator.
Trust boundaries: browser -> login service -> SQL functions of migration 0005 (role `gameshub_childlogin`) -> token. In FS the boundary does not exist: the PIN is checked in the browser.

Data flow (PG design):
1. Child types username and secret; the browser POSTs `{login, secret}` to the service.
2. `handleLogin` (`scripts/child-login-handler.mjs`) validates shape, lowercases and strips accents (`loginKey`).
3. `gameshub.child_login_begin` counts the attempt first (actor = pid, or `x:` plus md5 of the login when unknown), refuses with `locked` after 5 in 15 minutes, and returns the secret record only to the service.
4. The service verifies PBKDF2 in constant time, then `child_login_ok` binds a Neon Auth identity once and clears the counter.
5. A short token (4 h) is minted; RLS then limits it to the child's own rows (`my_child_pid()`).
FS flow today: `platform/identity.js` and `platform/firestore.js` read the player doc, compare the PIN hash in the browser (`tests/unit/pin.test.mjs`), and keep a 30 second client lock in localStorage.

Threats (STRIDE):
- Spoofing: guessing a PIN (10^6 for 6 digits, 10^4 for the legacy 4 digits); using a guessed username; hijacking a child identity by editing `auth_id`; a stolen token.
- Tampering: a guardian or the child rewriting their own row to bind or move an identity; huge or negative increments through `child_bump`.
- Repudiation: no audit trail of failed logins or unlocks (GAP).
- Information disclosure: username enumeration by response body, by lock state or by timing (known user costs a PBKDF2, unknown user returns at once); the PIN hash readable by guardians in FS (offline brute force of 10^4 values); nickname lookup returns the owner uid (O-07).
- Denial of service: a stranger locks a known child by 5 wrong tries; random logins create one `rate_limits` row each; PBKDF2 cost abuse with oversize input.
- Elevation of privilege: a child session reading siblings or family tables, asking for more children, or editing its profile.

Existing controls and evidence:
- Server side lock, attempts counted before the check, unknown login locked alike: `db/gameshub/migrations/0005_child_login.sql` (`child_login_begin`, `rl_blocked`); test `UC-GH-402 login: begin counts every attempt, the 6th is locked, an unknown login is locked the same way` (`tests/back-pg/child-login.pg.test.mjs`).
- Same 401 for unknown, no secret and wrong secret: `UC-GH-402 login refused: unknown login, no secret and wrong secret give the same 401 and bind nothing` (`tests/unit/child-login.test.mjs`).
- Input shape checked before any DB or hash work, iteration bounds on the record: `UC-GH-402 malformed input never reaches the database`, `UC-GH-402 verifySecretRecord: right secret passes, wrong or malformed never`.
- One time binding and trigger `players_lock_auth`: `UC-GH-403 binding: nobody editing the row can bind, move or clear an identity`.
- Child scope: `UC-GH-405 session: a child sees its own profile and progress, never a sibling or another family`, `UC-GH-405 session: a child cannot edit its profile, read any family table or ask for more children`.
- Service role least privilege: `UC-GH-407 service role: the login service runs two functions and reads no table`, `UC-GH-407 anonymous visitors and the class login role reach none of it`.
- Guardian unlock, new secret unlocks: `UC-GH-404 login: the guardian unlocks with unlock_child, a new secret unlocks too; others cannot`.
- Increments never negative: `UC-GH-406 session: child_bump adds progress to its own profile, never negative, never for a non child`.
- FS only: client lock after 5 tries (`U-PIN-LOCK`, `U-PIN-TRY` in `tests/unit/pin.test.mjs`); PIN hash writable only by owner and edit guardians (`B-PRIV-PIN` in `tests/back/rules.test.mjs`).

Gaps and residual risk:
- GAP: in production (FS) the PIN is 4 digits, verified in the client, its hash is readable by guardians, and the lock lives in localStorage: it protects against a sibling at the keyboard, not against an attacker. Maps to SEC-AUTH-03 (PARTIAL), audit O-09.
- GAP: no per IP or global limit; a stranger can lock any known username; rotating usernames is free. SEC-AUTH-04, SEC-API-01.
- GAP: `child_bump` has no upper bound per call and no rate (`gameshub.child_bump` only rejects negatives). SEC-AUTHZ-05, O-03.
- GAP: timing difference between known and unknown logins; no equalising work. SEC-AUTH-04.
- GAP: no way to end all sessions of a child (the design says it exists, nothing implements it). SEC-AUTH-05.
- GAP: `rate_limits` rows have no retention job. SEC-DATA-05.
- GAP: the real login service and token minting are not deployed or tested end to end.

---

## B. Family accounts, guardians and invitations

Assets: the family tree (owner, children, guardians); children's progress and PIN hashes; invitations (they grant access); the child limit; nicknames.
Actors: owner, edit guardian, view guardian, invitee, stranger, teacher, malicious guardian, anonymous.
Trust boundaries: browser -> Firestore rules (FS) or Data API with RLS (PG); guardians are trusted only within their role; invitees are identified by a verified e-mail claim.

Data flow:
1. The owner creates an invitation in slot `{ownerUid}_{0..9}` with e-mail, role (`edit` or `view`) and expiry (`validInvite` in `firestore.rules`; PG `gameshub.invites`).
2. The invitee signs in with the same verified e-mail; the invitation is readable by owner and invitee only.
3. Acceptance creates `users/{owner}/guardians/{uid}` and a membership in one batch that consumes the invitation (`accept_invite` in PG, locked row, deleted on use).
4. Guardians then read or write the children by role (`canEditKids`, `can_edit_kids`); the owner can revoke, a guardian can leave.
5. Children are created by the owner or an edit guardian; PG caps them at 3 per family (`players_limit`), raised only by an administrator.

Threats (STRIDE):
- Spoofing: accepting an invitation addressed to another e-mail or with an unverified e-mail; forging a guardian or membership doc.
- Tampering: a view guardian writing; an edit guardian deleting players or touching the owner profile; forged `owner_id` or `ownerUid`; a fourth child by racing inserts; overwriting another owner's invitation slot.
- Repudiation: no audit log of who changed a child or a PIN (GAP).
- Information disclosure: IDOR across families; a guardian reading the owner's adult data or another guardian; nickname enumeration (a signed-in user reads `nicknames/{key}` and learns the owner uid, O-07); markup in nicknames reaching a renderer.
- Denial of service: invitation spam; child limit request spam.
- Elevation of privilege: view to edit by editing the role at accept time; replay of a consumed or revoked invitation; a revoked guardian keeping access; a class student or teacher crossing into family data.

Existing controls and evidence (`tests/back/rules.test.mjs` for FS, `tests/back-pg/rules.pg.test.mjs` and `classes.pg.test.mjs` for PG):
- Cross family isolation: `HARD-IDOR: another family reads or writes nothing of family A (players, stats, memberships, guardians, invites, scores)`, `B-FAM-OTHER: a guardian of another family, or a stranger, has no access`, `B-PRIV-STRANGER`.
- Roles: `HARD-GUARDIAN-VIEW: a view guardian writes nothing at all, nor deletes`, `HARD-GUARDIAN-EDIT: an edit guardian cannot delete, cannot reach other families, cannot write junk`, `B-PRIV-OWNER`, `B-PRIV-GUARDIAN`, `B-PRIV-VIEW`.
- Invitations: `B-FAM-ACCEPT: another e-mail, unverified e-mail, or expired invitation cannot accept`, `B-FAM-ACCEPT: role must match the invitation, nobody creates a guardian for someone else or for free`, `B-FAM-REPLAY: accepting without consuming the invitation is refused (no replay after a revocation)` (PG: `an invitation cannot be accepted twice, nor after a revocation, and acceptance is atomic`), `HARD-INVITE: ids are owner slots 0..9 (hard cap of 10), overwrite is allowed for the owner only`, `HARD-INVITE: another user cannot overwrite or hijack a slot of the owner`.
- Forgery: `B-FAM-MEMBER: memberships are private, immutable and cannot be forged`, `B-FAM-OWNER`.
- Revocation: `B-FAM-REVOKE: removing the guardian cuts access at once; the guardian can also leave`.
- Limit of children in the database: `UC-GH-400 limit: a guardian has 3 children, the 4th is refused by the database`, `UC-GH-401 limit: request values are bounded and a family cannot write its own limit` (`tests/back-pg/child-login.pg.test.mjs`).
- Teacher and student boundaries: `C-REQUEST: a teacher cannot read a family child until the guardian accepts; the guardian chooses the children`, `C-STUDENT-NO-FAMILY: a student session cannot become an adult, a child, a guardian or appear in the ranking`.
- Client escaping of nicknames in the shared renderers: `should_not_inject_markup_when_identity_players_list_gets_hostile_children` and `should_not_inject_markup_when_header_renders_hostile_profile_data` (`tests/unit/dom-xss.test.mjs`).

Gaps and residual risk:
- GAP: nicknames and usernames have no character whitelist in rules or SQL (only length 40, `validPlayer`, `0001_schema.sql`); safety depends on escaping at every render. 18 legacy files still use `innerHTML` and are allowlisted (SEC-INPUT-03 PARTIAL).
- Accepted, tested as current behaviour only: `HARD-NICK` keeps nickname `get` open (O-07). The uid leak is not fixed.
- GAP: invitation spam per time and e-mail ownership at creation are not limited (10 slots cap only the stock). SEC-API-01.
- GAP: no audit trail for guardian actions. SEC-GOV and SEC-DATA.
- Residual by design: an edit guardian sets PIN, interests and bounded stats (`docs/security/rules-hardening.md`); a malicious edit guardian can loop bounded point writes to 1e9 (O-03, SEC-AUTHZ-05).
- `MAX_PLAYERS` (6) is client only in FS; the PG cap of 3 is in SQL.

---

## C. Jakin-mina popup bridge

Assets: the child's or adult's Games Hub session (the popup runs signed in); the stored progress copy (`users/{uid}/players/{pid}/jakinmina/{key}`); the local Jakin-mina progress that the opener overwrites with the merge result.
Actors: child or guardian using Jakin-mina, malicious site (another origin opening our popup or messaging it), malicious guardian, view guardian, stranger.
Trust boundaries: Jakin-mina origin `https://endikafac.github.io` | Games Hub popup `jakinmina-sync.html` (same origin as the hub, authenticated) | Firestore rules. Page `/jakinmina-sync.html` must send `Cross-Origin-Opener-Policy: unsafe-none` to keep `window.opener` (`firebase.json`), a deliberate relaxation. `GH_ORIGIN` is unverified (ADR 0003 open point).

Data flow:
1. Jakin-mina opens `<GH_ORIGIN>/jakinmina-sync.html?v=1`; the popup sends `gh-sync:ready` to its opener.
2. The opener answers `jm:state {keys}` from localStorage; the popup accepts it only if `event.source` is `window.opener` and `event.origin` is the Jakin-mina site (localhost origins only when the page itself is on localhost).
3. The popup validates version, key whitelist (15 keys), string values up to 100000 characters, and rejects prototype pollution keys.
4. Nothing is read, merged or written until the signed-in adult picks a target and presses Sync now (the child PIN lock is honoured).
5. The merge (pure, commutative, associative, idempotent) is stored as `{v, updatedAt}` and returned as `gh-sync:merged` to the exact Jakin-mina origin; the opener checks the reply origin.

Threats (STRIDE):
- Spoofing: a page on another origin or another window posting a `jm:state`; a localhost override honoured in production.
- Tampering: a forged state poisoning the cloud copy; polluted object keys; keys outside the whitelist; oversize values; garbage values inside whitelisted keys; writing into a child that the signed-in adult does not control.
- Repudiation: not relevant at this size.
- Information disclosure: sending replies with `targetOrigin '*'`; a malicious site opening the popup and reading the merged result.
- Denial of service: a hostile opener filling storage (bounded by the cap and key count).
- Elevation of privilege: view guardian writing a child copy; framing the popup (COOP is `unsafe-none` on that path, so cross-origin windows keep a handle on it).

Existing controls and evidence:
- Origin and source checks: `UC-GH-153 a state from the wrong origin is ignored: nothing is written and the user keeps waiting`, `UC-GH-153 a message from another window (not the opener) is ignored even from the right origin`, `UC-GH-153 the production page never trusts a localhost override`, `UC-GH-153 unrelated messages are ignored and never produce an error reply` (`tests/e2e/jakinmina-sync.spec.mjs`); unit `U-JM-ORIGIN: the opener is only the Jakin-mina site, plus localhost origins when the page runs on localhost` (`tests/unit/jakinmina-sync.test.mjs`).
- Reply origin: `U-JM-ORIGIN: the popup talks to the Jakin-mina site; a local origin is honoured on localhost only`, `U-JM-MSG: replies are built and validated (opener side helper)`.
- Message validation: `U-JM-MSG: malformed states are refused with a code`, `U-JM-MSG: a prototype pollution attempt in keys is refused`, `U-JM-KEYS: exactly the documented keys are allowed`, `U-JM-IO: a bad key or an oversize value is never written`, `U-JM-RULES: firestore.rules whitelists exactly the keys of the module and the same size cap`.
- Rules: `HARD-JM: keys outside the whitelist are refused for child and adult`, `HARD-JM: shape and size are fixed: only { v, updatedAt }, v a string of at most 100000, server timestamp`, `HARD-JM: IDOR matrix, strangers and other families read and write nothing, anonymous neither`, `HARD-JM: a view guardian reads the child progress but writes or deletes nothing; the adult copy stays private` (`tests/back/rules.test.mjs`).
- Consent: `UC-GH-150 ready is sent on load, nothing is stored before "Sync now", then the merge is stored and returned`; error and cancel paths: `UC-GH-154`, `UC-GH-155`.
- Merge robustness: `U-JM-LAW: the three merges survive garbage in known fields (laws only, no exceptions)`, `U-JM-KEY: a merge result above the size cap is refused`.
- Erasure and export include the copies (A-06 in `docs/audit-2026-12.md`; `HARD-JM: the owner erases the child and adult copies`).

Gaps and residual risk:
- GAP: no test that `/jakinmina-sync.html` cannot be framed by a foreign origin (global `X-Frame-Options: SAMEORIGIN` exists in `firebase.json` and is asserted in `tests/unit/headers.test.mjs`, but not for this path with the `unsafe-none` override). SEC-WEB-03.
- GAP: `GH_ORIGIN` unconfirmed and real popup behaviour on Hosting not verified (`docs/jakinmina-integration.md` section 6).
- Residual by design: the opener, once it is the legitimate Jakin-mina site, controls the values it sends; a compromise of that GitHub Pages site can write junk into a family's copy, bounded by size and key rules. SEC-INPUT-07 stays OK for the Games Hub side; the Jakin-mina side is another repository.
- Values inside whitelisted keys are not schema validated by rules (JSON strings); merge functions tolerate garbage but do not reject it.

---

## D. Learning record (attempts, mastery, offline queue)

Assets: the append-only attempt log of a child; mastery per skill; the integrity of the history shown to guardians; the device queue (localStorage `gh:attempts:v1:<scope>`).
Actors: child, edit guardian, view guardian, stranger, malicious guardian, teacher (class students only), a user with browser dev tools.
Trust boundaries: device queue (fully controlled by its user) -> `record_attempts` -> RLS tables `attempts` and `mastery` (PG only; in FS the feature is off).

Data flow:
1. A game calls `Attempts.record`; the item gets a client key and is queued locally (max 200, oldest dropped and counted).
2. `flush` sends batches of 50 when online; a lost answer means the same keys are sent again.
3. `gameshub.record_attempts` resolves the subject from the session (`attempt_subject`), rejects unknown fields, validates every item, ignores duplicate keys, enforces 500 new attempts per subject per rolling day, clamps `played_at` to the last 30 days and never the future, inserts, and updates mastery in SQL.
4. History is read newest first with keyset pagination, rendered with safe DOM.
5. Erasure of a subject removes its attempts and mastery; deleting the child or account cascades.

Threats (STRIDE):
- Spoofing: naming another owner or pid in the payload; a child recording into a sibling; a stranger or view guardian recording.
- Tampering: forged `played_at`; fake attempts from the console to raise mastery; forged mastery rows; update or delete of the log; invalid or extreme scores and durations; replay of a batch.
- Repudiation: the log is the audit of play; it is append-only, but a guardian cannot tell real play from console play (accepted).
- Information disclosure: reading another child's history; the queue of one profile visible to another profile on a shared device; markup in `item_id` or activity rendered unsafely.
- Denial of service: flooding with distinct keys; oversize batches; storage growth.
- Elevation of privilege: a client writing mastery directly; using the queue after the child was erased.

Existing controls and evidence (`tests/back-pg/learning-record.pg.test.mjs` unless stated):
- Server decides identity and time: `UC-GH-370 a payload can never name a user, a pid, a time or an id: unknown fields are refused`, `UC-GH-370 a child session records into its own row, whatever pid it passes`, `UC-GH-379 nobody records into a child they may not edit: stranger, view guardian, other family, anonymous, class student`.
- Validation of ranges and batch size: `UC-GH-370 invalid attempts are refused as a whole batch` (score 101 and -1, negative or over an hour duration, 51 items, bad ids).
- Replay and offline: `UC-GH-382 the same key twice is stored once, the retry is answered as a duplicate and mastery counts it once`; `UC-GH-370 played_at from an offline device is kept but never in the future nor older than 30 days`; unit `UC-GH-382 a duplicate send is ignored: the same keys go out again after a lost answer and the server counts them as duplicates` (`tests/unit/attempts.test.mjs`).
- Flood: `UC-GH-383 the daily limit is 500 new attempts per subject; the answer says when to retry; duplicates still pass; other subjects are not affected`, `UC-GH-383 a batch that would cross the limit is refused whole, a smaller one still fits`; queue cap `UC-GH-381 the queue is capped: oldest attempts are dropped and counted; corrupt storage starts empty`.
- Integrity: `UC-GH-370 append-only: clients cannot insert, update or delete, even their own rows; the table refuses updates for everybody`, `UC-GH-375 mastery cannot be written by a client; only record_attempts moves it`, `M-GRANTS-LR: the new functions are not open to PUBLIC or anonymous; helpers stay closed`.
- Read isolation: `UC-GH-379 a child sees only its own rows, never a sibling nor another family; nobody else sees anything`, `UC-GH-378 a guardian reads the history of the linked children (edit and view), not the adult rows of the owner`.
- Safe rendering: `UC-GH-371 safe DOM: text with markup is shown as text, never parsed` (`tests/unit/attempts.test.mjs`).
- Erasure: `UC-GH-380 erasure removes every attempt and the mastery of the subject, and only that subject`, `UC-GH-380 deleting a child or the whole account removes the log too (on delete cascade, no orphans)`.

Gaps and residual risk:
- Accepted: a user with dev tools can fabricate attempts for their own subject, bounded by 500 a day; the log is not proof of play. Server computed points remain open (SEC-AUTHZ-05, O-03).
- GAP: no test that the queue of profile A is never flushed under profile B on a shared device (scope key exists in `platform/attempts.js`, isolation not tested). SEC-DATA-04.
- GAP: no test for replay of a queue after the child was erased (expected: refused as `child not available`, no orphan rows).
- GAP: no retention job for attempts and rate limit rows (SEC-DATA-05).
- Not testable today: FS phase has no log; the whole area is PG only and not deployed.

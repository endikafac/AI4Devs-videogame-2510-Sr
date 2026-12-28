# Data inventory and retention proposal (SEC-GOV-03, SEC-DATA-05)

Status: proposal for owner and legal review. Classes: P = personal, M = minor-related (highest risk), T = technical, N = non personal.

| Entity | Fields | Class | Retention proposal |
| --- | --- | --- | --- |
| Guardian account | Google/Neon Auth uid, email, display name | P | until erasure request |
| Child profile | nickname, avatar, age band, reading support flag, PIN hash (Postgres phase) | M | until guardian deletes profile; erased with account |
| Child sign-in locks and rate limit rows | child id, failure count, lock until | T | 30 days after last use |
| Game stats | per game numeric stats, points, streak | M | until profile deleted |
| Attempt log (spec 06) | child id, game, item id, result, time | M | 24 months, then aggregated or deleted |
| Jakin-mina synced keys | whitelisted storage keys (xp, days, reading history, words) | M | until profile deleted |
| Class membership | class id, child id, teacher id | M | until class closed or profile deleted |
| Invitations | email, role, expiry | P | 30 days or until accepted |
| Family book proof (children above 3) | NOT stored; only `verified` flag and date | P | flag lives with the account |
| Server logs | no PII policy: ids only, no names or emails | T | 30 days |

Rules: no free text from children is stored; erasure removes every store (A-06); an export screen is still to be built (SEC-DATA-04).

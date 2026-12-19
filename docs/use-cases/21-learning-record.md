# Learning record, mastery and non-repeating practice (UC-GH-370 .. UC-GH-383)

Spec: `docs/specs/06-learning-record.md`. Postgres phase only, **not active in production** (the live backend is Firestore): migration
`0006_learning_record.sql`, permissions `0005_learning_record.sql`, pure rules `platform/kit/mastery.js` and `platform/kit/pool.js`,
device queue and history screen `platform/attempts.js` + `historial.html` (linked from the progress panel only when the open backend is on).
Tests: `tests/back-pg/learning-record.pg.test.mjs` (PGlite, RLS included), `tests/unit/{mastery,pool,attempts}.test.mjs`,
`tests/e2e/learningRecord.spec.mjs`.

Actors: child (own session), account holder, edit guardian, view guardian, stranger (other family), class student, anonymous visitor.
A subject is the adult account (pid null) or one child (pid); the server resolves it from the session, never from the payload.

| Id | Flow | Main points |
| --- | --- | --- |
| UC-GH-370 | An attempt is recorded | `record_attempts` stores product, activity, item, skill, result, score, duration; owner, pid and `created_at` come from the server; unknown fields (user_id, owner_id, pid, created_at, id) are refused; invalid values refuse the whole batch; clients cannot insert, update or delete (no grant, no policy, update trigger) |
| UC-GH-371 | History by day | `attempt_history` newest first, keyset (created_at, id), filter by activity, limit 1..100; index `attempts_history_idx`, no seq scan on a seeded table; screen groups by day then activity with loading, empty, error (retry) and "show more" |
| UC-GH-372 | Reading history | The reading is a plain query: `item_id` is the text id, with result, score and date (`played_at`, kept from the device but never in the future nor older than 30 days) |
| UC-GH-373 | A finished reading does not come back | `Pool.fixed`: last result `correct` or `completed` leaves the pool until 60 days (configurable); `wrong` returns after 1 day, `partial` after 2, before anything new |
| UC-GH-374 | Repeat on request | Always allowed from the history screen (button per row, keyboard, event `attempts:repeat`, opens the game with `?repeat=<item>`); `Pool.fixed(..., { repeat })` offers it first and changes no rule |
| UC-GH-375 | Generated item follows the level | `Pool.pickGenerated`: never exhausted; level = mastery level of the skill inside the age band range; skills the child misses weigh more, the rest keep coming; seeded RNG for tests; mastery readable by clients, written only by `record_attempts` |
| UC-GH-376 | Level goes up after a streak | 3 `correct`/`completed` in a row raise the level by one, never above the range; SQL (`mastery_apply`) and JS (`Mastery.step`) agree on random sequences |
| UC-GH-377 | Level goes down | 3 `wrong` in a row lower it by one, never below the range; a `partial` breaks the streak but not the error run |
| UC-GH-378 | Guardian views the child | Owner, edit and view guardians read the linked children's attempts and mastery; guardians never read the owner's own adult rows |
| UC-GH-379 | Child cannot see another child | A child reads only its own rows, passing a sibling's pid returns its own record; strangers, other families, class students and anonymous see nothing and cannot write for a child they may not edit |
| UC-GH-380 | Erasure | `erase_attempts(pid)` removes the attempts, the mastery and the daily counter of one subject (owner or edit guardian; not the child, not a view guardian); deleting a child or the account cascades; other families keep their record |
| UC-GH-381 | Offline attempts queued and synced | localStorage queue per person (cap 200, oldest dropped and counted), batches of 50, kept on error or limit, sent again when back online; while Firestore is live nothing is sent and the screen says so |
| UC-GH-382 | Duplicate sync is idempotent | One key per attempt, unique per subject; a retry after a lost answer is answered as `duplicates`, mastery counts it once |
| UC-GH-383 | Rate limit | 500 new attempts per subject per rolling day, counted in `rate_limits` (kind `attempts`); over it the call answers `{ok:false, reason:'limit', retry_after}` and stores nothing; retries of stored attempts still pass; siblings and the adult have their own counter |

## Rules in numbers

- Mastery: level range 1..12, age band ranges in `Mastery.BAND_RANGES` (b56 1..3, b78 2..4, b910 3..6, b1112 5..8, b13 7..10, adult 8..12; a proposal that follows spec 05, to be approved); up after 3 right in a row, down after 3 wrong in a row; next due 1, 2, 4, 8, 16, 32 days by box.
- Pool: repeat after 60 days (readings), wrong after 1 day, partial after 2 days; all three are options.
- Limits: 50 attempts per call, 500 new attempts per subject per day, score 0..100, duration up to 1 h, `item_id` up to 80 characters.

## Not covered here (and why)

- Games Hub games do not write attempts yet and do not read `?repeat=`: wiring each game is the next piece (core platform phase 3). The queue, transport and rules are ready.
- Class students (`class_students`) are not subjects yet: their sessions are refused (28000). They need their own key and a teacher view.
- Guardian summary by skill and "export" of the log from the account screen: the data and the keyset history exist, the screens do not.
- Real Neon Data API, JWT and Neon Auth (PGlite simulates roles and claims, as for the other tables).
- Mutation: `mastery.js` and `pool.js` scored 89.75 % (Stryker on a scratch copy, 2026-12-19; survivors are mostly equivalent mutants in clamps). `attempts.js` is in the Stryker list but its mutation run is pending.
- Whether the history is trimmed after N years is still an open decision of the spec (nothing is trimmed).

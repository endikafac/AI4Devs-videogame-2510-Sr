# Spec 06: Learning record, mastery and non-repeating practice

Status: backend, rules, device queue and history screen implemented (Postgres phase, branch claude/wt6-record, not merged; not active in production while Firestore is the live backend). Games do not write attempts yet, see docs/use-cases/21-learning-record.md for what is left out. Applies to every product that shares the common core (Games Hub, Jakin-mina, PolyGo). Ids reserved: UC-GH-370..399 (400..429 are used by the common core, see docs/use-cases/20-child-login.md).

## Goal
Every user, including a minor, has a history: what they read, played and solved, when, and how it went. Practice adapts to the user: finished-well items do not come back by chance, generated items follow the current level.

## Attempt log (append-only)
One row per attempt: `user_id`, `product`, `activity`, `item_id` (stable id of the text, word, level or generator seed), `skill` (tag), `result` (correct, partial, wrong, completed), `score`, `duration_ms`, `created_at`.
- Append-only, never edited. Corrections are new rows. Erasure removes all rows of the user (GDPR).
- Reading: `item_id` is the text id, so "which readings and when" is a plain query. Reading comprehension answers are stored as result and score only, not as free text.
- Size and rate limits per user per day, enforced server-side (see the common core design).

## Mastery (derived, never typed by the client)
Per `user_id` and `skill`: level, streak, last seen, next due. Computed from the log by one pure function (unit tested, mutation >= 80 %). The client never writes mastery directly, so a tampered client cannot fake it.

## Selection rules
| Content kind | Rule |
| --- | --- |
| Reading texts, dictations, fixed sets | An item done with result `correct` leaves the pool. It returns only on request ("repeat") or after a long spaced interval (repaso). Items with `wrong` return sooner. |
| Generated content (calculation, spatial, programming endless mode) | Never exhausted. Difficulty follows the skill level (up after a streak, down after repeated errors, always inside the age band range). Skills the child misses are over-represented. |
| Repeat on purpose | Always allowed from the history screen. Does not change the pool rules. |

## Screens
- Child: "What I did" list by day and by activity, with a "repeat" button; empty, loading and error states.
- Guardian or teacher: same view per child, summary by skill, no ranking between children.
- Export and delete from the account screen.

## Use cases (main flows)
UC-GH-370 attempt recorded; 371 history by day; 372 reading history with date and title; 373 finished reading does not reappear; 374 repeat on request; 375 generated item follows level; 376 level goes up after streak; 377 level goes down; 378 guardian views child history; 379 child cannot see another child; 380 erasure removes the log; 381 offline attempts queued and synced; 382 duplicate sync is idempotent; 383 rate limit reached.

## Security
Rows carry `user_id` set by the server from the session, never from the payload. RLS: a user reads their own rows, a guardian reads rows of their linked children, nobody else. Tests are part of the security matrix (IDOR attempts between families).

## Tests
Unit: mastery function, pool filters, level transitions. Integration (PGlite, RLS included). E2E per use case. Mutation >= 80 % on the mastery and selection modules.

## Open decisions
Spaced interval for readings: implemented as 60 days, configurable (`repeatDays`), still to be confirmed. Whether the history is kept forever or trimmed after N years. Whether PolyGo exercises share the same log shape (recommended: yes; the shape is product-agnostic, `product` is a column).
Age band to level range (`Mastery.BAND_RANGES`) is a proposal that follows spec 05 and needs approval.

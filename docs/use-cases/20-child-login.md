# Child sign in and limit of children (UC-GH-400 .. UC-GH-408)

Phase 1 of the common core (`docs/core-platform.md`, ADR 0005). Backend only: migration `0005_child_login.sql`, permissions
`0004_child_login.sql`, reference service `scripts/child-login-handler.mjs`. There is no screen yet (phase 2).
Tests: `tests/back-pg/child-login.pg.test.mjs` (PGlite, RLS included) and `tests/unit/child-login.test.mjs`.

Actors: guardian (owner), edit guardian, view guardian, child session, administrator, login service, stranger.

| Id | Flow | Main points |
| --- | --- | --- |
| UC-GH-400 | A guardian has at most 3 children | The 4th insert is refused by the database (error 54000), also for an edit guardian; other families are not affected |
| UC-GH-401 | Request more children | The guardian asks for 4 to 12 with a note; one pending request at a time; only an administrator answers; the family cannot write its own limit; proof of kinship is checked outside the app and never stored |
| UC-GH-402 | Child login checks | The service counts the attempt before checking the secret; 5 failures lock for 15 minutes; an unknown username locks the same way; wrong secret, no secret and unknown login give the same 401; malformed input never reaches the database |
| UC-GH-403 | First login binds the identity | A Neon Auth user without e-mail is created once and bound to the child once; it cannot be moved or cleared by anyone editing the row |
| UC-GH-404 | Unlock | The owner or an edit guardian clears the lock; a new secret clears it too; a view guardian, a stranger and the child itself cannot |
| UC-GH-405 | Child session scope | Reads and writes only its own profile and its own progress; no family table, no sibling, no other family; cannot edit its own profile row |
| UC-GH-406 | Progress increments | `child_bump` adds xp and points to its own profile, never negative, never for a non child |
| UC-GH-407 | Roles | The login service role runs two functions and reads no table; anonymous visitors and the class login role reach nothing |
| UC-GH-408 | Erasure | Deleting the account removes children, limits, requests and locks |

Secret: PIN of 6 digits (a legacy 4 digit PIN still works) or a phrase of 6 to 64 characters, recorded in `players.pin_kind`
(`pin` or `phrase`). The hash is the same PBKDF2 record the browser writes. A stronger server side hash is a later step.

Not covered here: the real login service, the Neon Auth identity and token (needs the Neon console, see
`docs/clases-profesorado.md`), IP rate limiting in the service, and the screens.

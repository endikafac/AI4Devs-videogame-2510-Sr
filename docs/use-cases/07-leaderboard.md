# Leaderboard (UC-GH-60 .. UC-GH-63)

Source: `platform/firestore.js` (`getLeaderboard`, `_updateLeaderboard`, `leaderboard/{game}/scores/{id}`), `firestore.rules` (`match /leaderboard/{game}/scores/{userId}`), `platform/identity.js` (cleanup on delete), `platform/privacy.html`.

Scope today: a friendly per-game ranking by `totalPoints`, top 10, visible to signed-in people. It shows only nickname, emoji avatar, points, XP and level. Class students are never part of it (see `08-classes.md`).

## UC-GH-60 Appear in a ranking

- **Actor:** Signed-in player or child profile. **Main flow:** finishing a game that awards points updates the profile totals and writes the score row for that game (`uid_pid` for children).
- **Alternative flows:** guests never appear (nothing is written); a guardian writes under the owner's uid.
- **Error flows:** the write is best effort (`catch(() => {})`): a failed ranking write never blocks the end screen.
- **Acceptance criteria:** the row never contains email or real name; `photoURL` is always null.
- **Tests:** `tests/back/rules.test.mjs`, `tests/unit`.

## UC-GH-61 Read the top 10

- **Main flow:** `getLeaderboard(gameId, 10)` returns the best scores in descending order.
- **Alternative flows:** no Firebase (`GamesHubDB` missing) returns an empty list.
- **Error flows:** permission denied for guests returns an empty state, not an error dialog.
- **Acceptance criteria:** query is `orderBy totalPoints desc limit 10` (needs the single field index only; no scan of all users).
- **Tests:** `tests/back/rules.test.mjs`.

## UC-GH-62 Remove my entries

- **Main flow:** deleting a child or the account deletes the leaderboard rows of every game (see `10-privacy-erasure.md`).
- **Tests:** `tests/front/family.test.mjs`, `tests/back/rules.test.mjs`.

## Not covered by e2e

Ranking screens need a signed-in session; they are covered with Firebase stubs and rules tests only.

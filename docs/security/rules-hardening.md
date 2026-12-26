# Firestore rules hardening

Scope: `firestore.rules`, tests in `tests/back/rules.test.mjs` (ids `HARD-*`).
Run: `cd tests && npm run test:back` (needs Java 11+ for the emulator).

## What changed and why

| Area | Before | Now |
| --- | --- | --- |
| Stats docs (`users/{uid}/games/{g}`, `players/{pid}/games/{g}`) | any keys, any size, only `daily` capped | Fixed key whitelist, bounded numbers, bounded lists/maps (see below). Only the `games` subcollection is writable; other subcollections are read/delete only. |
| Player doc | any fields | Whitelist: `username, nicknameKey, avatar, photoURL(null), kind('child'), createdAt, xp, totalPoints, level, pin, interests`, with size and range checks. |
| Points on profile and player | only `>= 0` | `0..1e9`, and each write may raise `totalPoints` by at most 100000 and `xp` by at most 20000 (a new doc starts below the same step). Level `0..1000`. |
| Leaderboard score | any `totalPoints >= 0` | Key whitelist, `totalPoints <= 1e9`, and `totalPoints <= totalPoints of its own profile` (adult `users/{uid}`, child `users/{owner}/players/{pid}`). The profile itself grows by bounded steps only. |
| Invites | any id, any number, never updated | Id must be `{ownerUid}_{0..9}`: at most 10 pending invitations per owner (structural cap). The owner may overwrite a slot with a full valid invitation. |
| Guardians | view: read only; edit: free writes under the player | Same roles, but every edit-guardian write goes through the validators above. Delete stays owner only (a guardian may delete their own guardian doc). |
| Nickname get | any signed-in user | Unchanged (see residual risks). |

Stats keys: `totalGames, totalCorrect, totalAttempts, totalTime` (`0..1e9`), `bestStreak` (`0..1e6`), `lastWpm, bestWpm` (`0..400`),
`unlockedAchievements` (list, max 100), `byOperation` (map, max 20 keys), `byLevel` (map, max 100 keys), `daily` (map, max 62 keys).
Game ids: at most 40 chars of `[A-Za-z0-9_.-]`.

The bounds are plausibility limits, not anti-cheat. Scores remain client-reported (friendly ranking).

## IDOR matrix (tested)

A user of another family cannot read, write or delete: the owner profile, players, per-game stats, guardians, memberships (own or foreign),
invitations, other users' leaderboard entries. Leaderboard reads stay open to any signed-in user by design. Analytics events are
immutable, readable only by admins, and admins cannot be self-made.

## Erasure (GDPR)

Rules allow the owner to delete: every doc under `users/{uid}` (players, games, any legacy subcollection), the nicknames they claimed,
their leaderboard entries (`{uid}` and `{uid}_{pid}`), guardians, memberships and invitations. Tested in `HARD-ERASE`.
Client gaps in `platform/identity.js` (`deleteAccount`, `deletePlayer`), not fixable in rules:

- `deleteAccount` removes leaderboard entries only for game ids present in `users/{uid}/games` (and `deletePlayer` for ids present in the
  child's `games`). Entries for games whose stats doc is missing stay behind.
- It does not delete `users/{uid}/guardians/*`, `users/{uid}/memberships/*`, nor invitations sent (`invites` with `ownerUid == uid`).
  A guardian doc of this user in another family (`users/{owner}/guardians/{uid}`) is not removed either.
- Firestore does not cascade: the account doc is deleted last, so any subcollection not listed above is orphaned.
- Deletions of the nickname and leaderboard docs use `.catch(() => {})`: failures are silent, nothing is retried.
- `mathMaster-EFC/storage.js` `deleteUser` only deletes `users/{id}` (subcollections remain).

## Client changes required

1. Invites (`platform/firestore.js`, `createInvite`): replace `collection('invites').add(...)` with `doc('invites', ownerUid + '_' + n).set(...)`,
   `n` in `0..9`: reuse the slot that already holds the same e-mail, else the first free or expired slot, else throw `max`
   (`MAX_GUARDIANS` is 6, so the cap of 10 is never hit by a healthy client). **Deploy the client before the rules**, otherwise invitations fail.
2. Erasure: extend `deleteAccount` as listed above (guardians, memberships, sent invites, leaderboard for every known game id).
3. Anything that writes a new stats key or a new player field must be added to `validStats` / `validPlayer` first.
4. `_mergeStats` can produce `NaN` (a game that omits `correctAnswers`, `totalAttempts` or `elapsedSeconds`); `NaN` fails the numeric bounds, so
   the write is now refused instead of silently stored. Games must send numbers.
5. The leaderboard write must come after the profile increment (already the case in `updateGameStats`); a score above the profile is refused.

Fields the rules had to keep allowing, all from real payloads: `lastWpm/bestWpm` (`_mergeStats`), `daily` (`_addDaily`), `unlockedAchievements`
(also written alone with `arrayUnion` and `merge`), `photoURL: null`, `kind: 'child'`, `nicknameKey` (`createPlayer`), `pin` and `interests`
(edit guardians can still set them: intended, see `docs/cuenta-familiar.md`), leaderboard `avatar`, `xp`, `level`, `updatedAt` (`_updateLeaderboard`).
`byLevel.*.bestTime` is `Infinity` initially; map values are not validated (rules cannot iterate maps).

## Reading comfort flag (`players/{pid}.readingSupport`, 2026-12-18)

A per-child presentation setting from `docs/specs/04-reading-support.md`. Deliberately a neutral boolean so the platform never stores a
diagnosis (health data, GDPR art. 9) about a minor.
- `validPlayer` whitelists the key and requires `d.readingSupport is bool`; strings, numbers, null, lists, maps and look-alike keys (`dyslexia`, `diagnosis`) are refused. Covered by `B-READING` in `tests/back/rules.test.mjs`.
- Write access is the one of the player document: the owner and edit guardians (`canEditKids`); view guardians read, other families and signed-out users neither read nor write.
- It travels with the child document: included in the data export and removed by the erasure of the player.
- Postgres: nullable `reading_support boolean` (migration 0004), same RLS policies as the rest of `players`.
- The device setting (`localStorage`, no server) holds no personal data. A local flag `games_hub_rc_player` caches the active child's value to avoid a flash and is rewritten at every profile load.

## Residual risks

- **Client-reported points**: a malicious owner can still loop bounded writes (100000 per write) up to 1e9 and top the board. Real fix:
  Cloud Function or a server that computes points. Mitigation to consider: App Check, lower step after measuring real games.
- **Map contents**: values inside `byOperation`, `byLevel` and `daily` are not type-checked; key counts are capped, but a value can be a large
  nested map (Firestore's 1 MiB doc limit is the final bound).
- **Player count**: `MAX_PLAYERS` (6) is client only; rules cannot count documents.
- **Nickname enumeration**: `get` on `nicknames/{key}` is open to any signed-in user, because `identity.js` (`claim`, `createPlayer`) reads it
  inside a transaction to detect a taken nickname. A signed-in user can test guessed nicknames one by one and learn the owner uid of a hit
  (the doc stores `uid`). Not listable. Fix when possible: store a hash of the uid or no uid, and claim through a callable function.
- **Users doc**: not key-whitelisted (profile fields vary: settings, consent, lastLogin). Counters are bounded; only the owner can write it.
- **Invite spam by a signed-in user** is limited to 10 docs per owner, each only readable by owner and invitee. The invitee e-mail is not
  verified at creation (nothing is e-mailed automatically). A rate limit per time needs server code.
- **Edit guardian trust**: an edit guardian can set the PIN, interests and bounded stats of the children by design.

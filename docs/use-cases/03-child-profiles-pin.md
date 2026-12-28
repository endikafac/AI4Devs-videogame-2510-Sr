# Child profiles and PIN (UC-GH-20 .. UC-GH-25)

Source: `platform/profiles.js` (picker, keypad), `platform/identity.js` (`createPlayer`, `deletePlayer`, `showPlayers`), `platform/firestore.js` (`tryPin`, `PIN_LOCK_MS`, `hashPin`).

## UC-GH-20 Create a child profile

- **Actor:** Owner or guardian with role `edit`. **Preconditions:** signed in with an adult account.
- **Main flow:** "My children" > add child > unique nickname + avatar > profile saved under `users/{owner}/players/{pid}`. Each child has separate progress, XP and local progress keys (`<game>_<uid>_<pid>`).
- **Alternative flows:** the adult can play as themselves ("me" tile).
- **Error flows:** duplicate or invalid nickname (same rules as UC-GH-12); a `view` guardian cannot create children.
- **Acceptance criteria:** no real name, email or birth date is requested.
- **Tests:** `tests/front/profiles.test.mjs`, `tests/back/rules.test.mjs`.

## UC-GH-21 Choose who plays (profile picker)

- **Main flow:** after sign in, the picker lists the adult and the children (own and from families the adult belongs to). Tapping a tile makes it the active player; the choice is remembered.
- **Alternative flows:** `Escape` closes the picker when no PIN pad is open; locked tiles show "locked".
- **Acceptance criteria:** tiles are labelled for screen readers (name, locked, last used).
- **Tests:** `tests/front/profiles.test.mjs`.

## UC-GH-22 Protect a child with a PIN

- **Main flow:** the owner sets a PIN for a child. Only a salted hash is stored. Choosing that child later opens a big keypad (`.pp-pin`).
- **Alternative flows:** remove or change the PIN; "back" returns to the picker.
- **Acceptance criteria:** the PIN is a convenience, not security against the owner; the digits are never stored or logged.
- **Tests:** `tests/front/profiles.test.mjs`, `tests/unit`.

## UC-GH-23 Enter a wrong PIN

- **Error flow:** the keypad shows "wrong, N tries left"; after 5 wrong tries the keypad is locked for 30 seconds (`PIN_LOCK_MS`, kept on the device) and shows the countdown.
- **Acceptance criteria:** after the lock expires the keypad works again; a right PIN opens the profile.
- **Tests:** `tests/front/profiles.test.mjs`.

## UC-GH-24 Delete a child profile

- **Actor:** Owner only. **Main flow:** delete with confirmation; the child's games, stats and leaderboard rows are removed.
- **Error flows:** guardians cannot delete.
- **Tests:** `tests/front/profiles.test.mjs`, `tests/back/rules.test.mjs`.

## UC-GH-25 Child mode vs adult mode

- **Main flow:** a child profile only sees kids games in the hub; an adult sees all and gets "for you" suggestions (`PlatformProfiles.audienceFor`).
- **Tests:** `tests/front/profiles.test.mjs`, `tests/front/interests.test.mjs`.

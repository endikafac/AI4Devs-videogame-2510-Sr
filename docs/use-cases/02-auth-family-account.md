# Authentication and family account (UC-GH-10 .. UC-GH-14)

Source: `entrar.html`, `platform/auth.js`, `platform/identity.js`, `platform/firestore.js`, `docs/cuenta-familiar.md`.
Backend: Firebase Auth + Firestore in production. An open source stack (Neon Postgres) exists behind `platform/backend-config.js` and is **not active in production**.

## UC-GH-10 Play as a guest

- **Actor:** Player without account. **Preconditions:** none.
- **Main flow:** open the hub or any game; play. Progress is stored in `localStorage` with the guest key (for example `sudoku_prog_guest`, `clock_prog_guest`). The hub says "Playing as guest, progress is saved only on this device" and offers "Enter".
- **Alternative flows:** a game with a login screen (mathMaster) has a "play as guest" button.
- **Error flows:** blocked storage: games still run for the session, nothing persists.
- **Acceptance criteria:** every game starts with no account and no Firebase reachable; no console errors.
- **Tests:** `tests/e2e/play.spec.mjs` (all flows run as guest), `tests/front/*`.

## UC-GH-11 Sign in with Google

- **Actor:** Responsible adult. **Preconditions:** online, Google popup allowed.
- **Main flow:** `entrar.html` > "Continue with Google" > Firebase popup > the page shows the adult profile and a "Play" button.
- **Alternative flows:** popup blocked or closed: message in `#err` (role alert) and the guest option stays available.
- **Error flows:** network error, `auth/unauthorized-domain`: friendly error, no crash.
- **Acceptance criteria:** signed-in state shows nickname, avatar, stats and achievements links.
- **Tests:** `tests/front/family.test.mjs`, `tests/front/profiles.test.mjs` (Firebase stubbed). Not covered by e2e (needs a real Google account).

## UC-GH-12 Create the public identity (nickname + avatar)

- **Main flow:** first sign in shows the setup dialog (`identity.showSetup`): a made-up nickname (3 to 16 letters, numbers, `_`, `-`), an emoji avatar and consent. The nickname is reserved in a transaction so it is unique.
- **Alternative flows:** edit the nickname later (the previous reservation is released).
- **Error flows:** nickname taken ("already taken"), invalid format, real-name warning text.
- **Acceptance criteria:** the public identity is only nickname + avatar; no email in public data.
- **Tests:** `tests/front/profiles.test.mjs`, `tests/unit`.

## UC-GH-13 Sign out

- **Main flow:** "Sign out" in `entrar.html` or settings; the page returns to guest mode and local guest progress remains.
- **Tests:** `tests/front/family.test.mjs`.

## UC-GH-14 Family account (several adults, same children)

- See `04-guardians-invites.md` (roles owner, edit, view) and `03-child-profiles-pin.md`.

## UC-GH-340 Language and theme per profile (2026-12-26)

- Actor: any person with a profile (the adult account or a child profile) and guests.
- Main flow: the person picks a language (es, eu, en, gl, ca, fr) and light or dark in the settings menu. The choice is saved for the active profile on this device (`games_hub_prefs_<uid>[_<pid>]`) and applied every time that profile becomes active.
- Defaults: Spanish (Castilian) and the light theme, for guests (browser language no longer decides) and for any profile without saved choices.
- Alternatives: switching profile in the picker restores that profile's own choices; a guest keeps the device choice (`games_hub_language`, `games_hub_theme`).
- Errors: unknown saved language or theme falls back to Spanish and light; blocked storage keeps the defaults for the session.
- Limits: the choice lives on the device. Syncing it to the account (Firestore) needs a rules change and is not built.
- Tests: `tests/unit/profile-prefs.test.mjs`.

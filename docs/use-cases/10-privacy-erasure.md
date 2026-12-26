# Privacy and erasure (UC-GH-90 .. UC-GH-95)

Source: `platform/privacy.html`, `platform/identity.js` (`exportData`, `deleteAccount`, `deletePlayer`), `platform/analytics.js`, `docs/legal/README.md`.

## UC-GH-90 Read the privacy notice

- **Main flow:** the hub footer link (`#hub-privacy`) opens `platform/privacy.html`: controller, children and responsible adults, data processed, purpose and legal basis, family accounts, other parties, cookies and local storage, retention, rights. Spanish and English versions follow the platform language.
- **Acceptance criteria:** the page has a level 1 heading and at least eight sections, renders without console errors, passes axe.
- **Tests:** `tests/e2e/platform.spec.mjs` (UC-GH-90), `tests/e2e/a11y.spec.mjs`, `tests/front/pages.test.mjs`.

## UC-GH-91 Anonymous analytics respect Do Not Track

- **Main flow:** opening a game sends one anonymous `play` event (game, language, auth flag, timestamp), once per session. With Do Not Track on, nothing is sent.
- **Tests:** `tests/e2e/platform.spec.mjs` (UC-GH-91), `tests/front/pages.test.mjs` (F-EVENT).

## UC-GH-92 Export my data

- **Actor:** Signed-in adult. **Main flow:** privacy page "Your data" > download a JSON with the profile, games and the children's data.
- **Tests:** `tests/front/family.test.mjs`.

## UC-GH-93 Erase my account

- **Main flow:** confirm > every child is deleted (`deletePlayer`), game data and leaderboard rows are removed, the nickname reservation is released, the profile is deleted, local `games_hub_*` keys are cleared, and finally the authentication account is deleted.
- **Alternative flows:** Firebase asks to sign in again (`auth/requires-recent-login`): re-authenticate with the popup and retry.
- **Error flows:** any failure shows a message and leaves the account usable; nothing is half hidden.
- **Acceptance criteria:** no data remains for that uid in `users`, `leaderboard`, `nicknames`.
- **Tests:** `tests/front/family.test.mjs`, `tests/back/rules.test.mjs`.

## UC-GH-94 Erase one child

- See `03-child-profiles-pin.md` UC-GH-24.

## UC-GH-96 Partial erasure in MathMaster

- **Actor:** Signed-in MathMaster user deleting a profile or the whole account (settings).
- **Main flow:** confirm > `MathMasterStorage.deleteUser` erases the data through the platform > the user is logged out.
- **Error flows:** the platform returns failures (`partial-erasure`): the confirm callback catches it, shows a toast listing the items that could not be deleted (`erasureIncomplete`, 6 languages), keeps the session and the account so the user can retry. Any other error is rethrown.
- **Acceptance criteria:** the message names the count and each failed path with its code; no logout happens on failure.
- **Tests:** `tests/unit/mathmaster-erasure.test.mjs` (UC-GH-96).

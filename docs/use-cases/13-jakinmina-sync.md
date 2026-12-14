# Jakin-mina sync bridge (UC-GH-150 .. UC-GH-158)

Source: `jakinmina-sync.html`, `platform/jakinmina-sync.js`, `firestore.rules`, `docs/adr/0003-jakinmina-popup-bridge.md`.
Protocol v1 between the Jakin-mina site (opener) and the Games Hub popup.

## UC-GH-150 Sync the progress of the adult

- **Actor:** signed in adult. **Preconditions:** the popup was opened by Jakin-mina.
- **Main flow:** the popup sends `gh-sync:ready` > Jakin-mina answers `jm:state` > the adult sees the targets and what is shared > "Sync now" > the popup reads the cloud copy (one query), merges, writes only the keys that changed (one batch, `{ v, updatedAt }`) > `gh-sync:merged` > the popup closes.
- **Alternative flows:** the cloud already holds everything: nothing is written but the opener still gets the merged keys; "Sync now" before the state arrives waits for it.
- **Acceptance criteria:** nothing is stored before the click; merged keys are canonical JSON strings; the merge is commutative, associative and idempotent.
- **Tests:** `tests/e2e/jakinmina-sync.spec.mjs`, `tests/unit/jakinmina-sync.test.mjs` (U-JM-LAW, U-JM-PROF, U-JM-ENG, U-JM-READ).

## UC-GH-151 Choose a child and honour the PIN

- **Main flow:** the adult picks a child (own, or from a family where they have the edit role) > data goes to `users/{owner}/players/{pid}/jakinmina/{key}`.
- **Alternative flows:** a child with a PIN stays locked until the PIN is right (same rate limit as the profile picker: 5 wrong tries, then 30 s).
- **Error flows:** wrong PIN shows the tries left; view guardians never see a target they could not write.
- **Tests:** e2e UC-GH-151; rules `HARD-JM` (`tests/back/rules.test.mjs`).

## UC-GH-152 Sign in inside the popup

- **Main flow:** signed out: only "Sign in with Google" is offered, then the targets appear.
- **Error flows:** an account that has not finished its Games Hub profile is asked to finish it first; nothing can be synced.
- **Tests:** e2e UC-GH-152.

## UC-GH-153 Origin and message checks

- **Acceptance criteria:** messages from other origins, from windows that are not the opener, with another shape or version, or with keys outside the whitelist are ignored or answered with an error; the localhost override works only when the page runs on localhost; replies use the exact opener origin as `targetOrigin`.
- **Tests:** e2e UC-GH-153; unit U-JM-ORIGIN, U-JM-MSG, U-JM-KEYS.

## UC-GH-154 Malformed or refused data

- **Error flows:** invalid state: `gh-sync:error` with `bad-state`, `too-large` or `no-data`; a refused write: `denied`; unusable values: `bad-state`; always with a readable message (`role="alert"`) and nothing half written.
- **Tests:** e2e UC-GH-154; unit U-JM-MSG, U-JM-KEY, U-JM-IO.

## UC-GH-155 Cancel

- **Main flow:** "Cancel" sends `gh-sync:error` with `cancelled`, stores nothing and closes the window.
- **Tests:** e2e UC-GH-155.

## UC-GH-156 Opened without an opener

- **Main flow:** opening the page directly explains how to start from Jakin-mina and offers no sync.
- **Tests:** e2e UC-GH-156.

## UC-GH-157 Languages

- **Acceptance criteria:** es, en and eu texts with the same keys, `<html lang>` follows the platform language, no long dashes.
- **Tests:** e2e UC-GH-157; unit U-JM-TEXT.

## UC-GH-158 Accessibility and small screens

- **Acceptance criteria:** axe (WCAG 2.2 AA and best practice) has no findings at 320 px in every state, no horizontal scroll, controls of at least 44 px, the target list is a named group of radios, keyboard only works.
- **Tests:** e2e UC-GH-158.

## Related

- Progress panel card (read-only, one extra query per child, cached by `loadData`): `tests/unit/safety.test.mjs` U-PROG-READS.
- Privacy notice section and erasure: `platform/privacy.html`, UC-GH-90 .. 94, `tests/unit/safety.test.mjs` U-ERASE-ALL.
- Not covered by e2e: the real Google sign in popup and the production Games Hub origin (stubs only).

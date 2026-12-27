# Progress owner race and compact idea card (UC-GH-660 .. UC-GH-662)

Robot, Calculo mental and Gira y encaja keep their progress on the device under a key per owner (`guest`, `uid` or `uid_pid`). The profile id (`pid`) of a
child playing under a family account is known only after `platformProfileReady` (`platform/platform-header.js`), a moment after the first auth state.

## UC-GH-660 Progress of the right profile after the profile arrives
Actor: a child signed in on a family account. Main: the game opens, the auth state arrives with the account only, then `platformProfileReady` brings the child
profile; the game reloads the progress stored for `uid_pid` (and repaints) so the child sees their own stars and lessons.
Alternative: no profile change (adult account or guest), nothing is reloaded. Error / abuse: progress held in memory for another owner (guest or the bare account)
is never written over the profile's stored progress: `saveProg` does nothing while the loaded key differs from the current owner key.
Tests: `tests/e2e/authRace.spec.mjs` (one per game).

## UC-GH-661 Compact idea card on a phone (Robot)
Actor: a child on a 390x844 phone opening Robot. Main: the first idea card takes at most 40 % of the screen height, shows the title and the short rule, and the
"Entendido" button is visible without scrolling. Alternative: the examples are folded in a "Ejemplos" disclosure (44 px, keyboard operable) and still hold
their "Probar este ejemplo" buttons; the "Idea" tool reopens the card. Error: none, nothing is lost, only folded.
Tests: `tests/e2e/robot.spec.mjs` (UC-GH-661).

## UC-GH-662 Nickname format in the rules
Actor: any signed in player choosing a nickname. Main: `firestore.rules` rejects a nickname or ranking name that is empty, longer than 24 characters or that
contains characters other than letters, digits, spaces and `._-'` on creation and update. Alternative: existing documents are not rewritten, so old names stay.
Tests: `tests/back/rules.test.mjs` and the parity tests.

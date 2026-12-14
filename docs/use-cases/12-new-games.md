# New games: Ortografia and Dictado (UC-GH-140 .. UC-GH-152)

Two games built on content owned by Jakin-mina (single source). The content is exported, never edited here:
`node scripts/export-jakinmina.mjs [path to ikasgidak]` reads `assets/orto-data.js` (words, gap sentences, dictations) and the rule
templates of `assets/orto.js`, and writes the generated `ortografia-EFC/data.js` and `dictado-EFC/data.js` (header
`GENERATED, do not edit; source: Jakin-mina`, about 20 KB and 11 KB). A unit test regenerates them and fails when the committed files are out of date.

Common rules (both games, in line with `11-games.md`):

- Learn first: the rule (Ortografia) or how a dictation works (Dictado) is shown before the first question of a topic, once per profile and device; a button inside the game reopens it.
- Random, varied and endless: seeded engine (`?seed=N` reproduces a session), three question types mixed, shuffled options, the chosen level is the focus. Nothing repeats inside a session (items asked and lesson examples leave the pool). When the pool of a topic is used up the game says so and offers to start again, it never repeats.
- Interface languages es, en, eu (gl, ca and fr fall back to Spanish). Content languages: Spanish and Basque.
- Basque content (the exercises, and the Basque interface text) is flagged in the game ("pending review by a native speaker") and needs a fluent reader before it is used in class.
- 44 px touch targets (56 px for answer options and the Listen button), mobile first from 320 px, no horizontal scroll, keyboard usable, nothing relies on color alone (every state has a symbol and text), no inline handlers, axe clean (wcag2a, wcag2aa, wcag22aa) on start, lesson, play and feedback screens.
- Progress and stats: per profile in `localStorage` (guest, adult or child). When signed in, `updateGameStats` gets numeric fields only (`correctAnswers`, `totalQuestions`, `totalAttempts`, `bestStreak`, `elapsedSeconds`, `level`) plus the topic or kind as `operation`; achievements `or_*` and `dc_*`.

## UC-GH-140 Ortografia: learn the rule first (`ortografia-EFC`)
- **Actor:** a child or teenager (guest or profile), on a phone.
- **Main:** home shows the content language, the level (1 ESO to 2 Bach), the mode (round of 10 or endless) and the topics (tildes, diacritic tilde, words that sound the same, b/v, g/j, h, ll/y, c/z/qu, other rules; one topic in Basque). Choosing a topic for the first time shows its rule with three examples (right and wrong spelling, with the why), then the practice starts.
- **Alt:** a second time the lesson is skipped; the Rule button reopens it; "Mix" has no lesson; lesson examples never come back as questions.
- **Err:** data that fails to load shows a message instead of an empty screen.
- **Acceptance:** lesson visible before any question; examples are 3; the first question is not one of them; the lesson is skipped on the second visit.
- **Test:** `tests/e2e/ortografia.spec.mjs`.

## UC-GH-141 Ortografia: answer, get explained, finish with stars
- **Main:** each question is one of three types: choose the right spelling, fill the gap (a sentence or a word with a hole), correct the wrong word by typing. A wrong answer says "Incorrecto" with a cross, names the right spelling and shows the rule; a right one shows a tick. Hints in two steps (the topic tip, then remove a wrong option or reveal the first letters); a hint makes the point worth half. A round of 10 ends with 1 to 3 stars (90 %, 70 %) and the mistakes listed to review.
- **Alt:** streak shown from 2 in a row; "another round" starts a fresh session.
- **Err:** an empty typed answer is not accepted; a missing accent is flagged "almost".
- **Acceptance:** types mixed, no repeated item, points 1 / 0.5 / 0, stars thresholds.
- **Test:** `tests/e2e/ortografia.spec.mjs`, `tests/unit/ortografia.test.mjs` (engine: generation, no repeats, determinism, scoring).

## UC-GH-142 Ortografia: correct a wrong word
- **Main:** a misspelled word is shown struck through with a cross; the child types it right. Case and surrounding spaces are ignored, accents are not.
- **Err:** a word that only lacks the accent is "almost" and still wrong.
- **Test:** `tests/e2e/ortografia.spec.mjs`.

## UC-GH-143 Ortografia: keyboard and endless mode
- **Main:** number keys pick an option, Enter submits a typed answer and moves on (focus goes to Next), Escape leaves. Endless mode has a Finish button and a running counter.
- **Test:** `tests/e2e/ortografia.spec.mjs`.

## UC-GH-144 Ortografia: Basque, interface languages, exhausted pool
- **Main:** Basque shows the review note and one topic. The platform language switch (es, en, eu) repaints the screens.
- **Err:** when every item of the pool has been used the game says so ("you have seen this whole topic") and never repeats an item.
- **Test:** `tests/e2e/ortografia.spec.mjs`.

## UC-GH-145 Ortografia: accessibility and touch
- **Acceptance:** axe clean on start, lesson, play and feedback at 320 px; no horizontal scroll; buttons and inputs at least 44 px.
- **Test:** `tests/e2e/ortografia.spec.mjs`.

## UC-GH-146 Dictado: how it works first (`dictado-EFC`)
- **Actor:** a child or teenager, on a phone.
- **Main:** home: content language, level, what to dictate (words, sentences, mix), mode (round of 8 or endless). The first time, a screen explains the steps (listen, type, check), the marks (✓ ≈ ✗ + −) and the tolerance of the chosen level, then the first dictation starts.
- **Alt:** the "How it works" button reopens it; shown once per profile and device.
- **Test:** `tests/e2e/dictado.spec.mjs`.

## UC-GH-147 Dictado: listen, replay, slower, reveal
- **Main:** the dictation is spoken with `speechSynthesis` (the voice of the device: no audio files, no external requests). Listen repeats it, Slower speaks it phrase by phrase at 0.6 speed with pauses at commas. The text stays hidden; Show the text reveals it and halves the points of that dictation. Each hint (two at most) takes 10 %.
- **Test:** `tests/e2e/dictado.spec.mjs` (fake speech API), `tests/unit/dictado.test.mjs`.

## UC-GH-148 Dictado: no voice, copy mode
- **Err:** when the device has no voice for the language (typical for Basque) the Listen buttons are disabled, a message explains it and the text is shown so the child can still practise (copy mode, worth half).
- **Test:** `tests/e2e/dictado.spec.mjs`.

## UC-GH-149 Dictado: word by word correction
- **Main:** after Check, every dictated word is aligned with what was typed: `✓` right, `≈` almost (tilde or capital), `✗` another word (typed letters with the extra ones struck and the missing ones in brackets, plus "it should be ..."), `+` missing, `−` extra. Marks are text and border styles, never color alone. A legend and the right text are shown; the dictation can be replayed after the correction.
- **Test:** `tests/e2e/dictado.spec.mjs`, `tests/unit/dictado.test.mjs` (diff edge cases).

## UC-GH-150 Dictado: tolerance by level
- **Main:** levels 1-2 forgive accents and capitals (marked, no penalty), 3-4 give half for a missing tilde, 5-6 give nothing for a tilde and half for a capital. Punctuation never counts. Words extra to the dictation take half a word off.
- **Test:** `tests/e2e/dictado.spec.mjs`, `tests/unit/dictado.test.mjs`.

## UC-GH-151 Dictado: rounds, endless mode, Basque, language
- **Main:** a round of 8 never repeats a text and ends with stars from the mean mark and the dictations to review; endless mode ends with Finish. Basque shows the review note. The interface language follows the platform.
- **Err:** an empty text is corrected as "you did not write anything" and listed to review.
- **Test:** `tests/e2e/dictado.spec.mjs`.

## UC-GH-152 Dictado: accessibility and touch
- **Acceptance:** axe clean on start, how-it-works, play and correction at 320 px; no horizontal scroll; targets at least 44 px.
- **Test:** `tests/e2e/dictado.spec.mjs`.

## Not done, with the reason

- English sets of Jakin-mina are not exported: they are image and audio based sets with a different shape (not "word|category|level" text), so reusing them needs a separate export design.
- Basque content is limited by the source (17 spelling words and 2 gap sentences, 17 dictation words and 14 sentences): Basque sessions are short and say so when the pool is used up. Growing it means adding content to Jakin-mina and running the exporter.
- Basque has no speech voice on most devices: the dictation falls back to showing the text.
- gl, ca and fr interface texts fall back to Spanish.
- Hub card, service worker precache and the `progress-panel` names for the new game ids (`ortografia`, `dictado`; the Firestore rules already accept any id of the form [A-Za-z0-9_.-]) are wired at integration (other owners).

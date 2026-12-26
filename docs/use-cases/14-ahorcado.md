# Ahorcado / Hitzak asmatu (UC-GH-170 .. UC-GH-176)

Hangman for ages 6+ in Spanish, English and Basque (`ahorcado-EFC`, proposal 1 of `docs/new-games.md`). The words are not invented:
`node scripts/export-ahorcado.mjs` builds `ahorcado-EFC/data.js` (header `GENERATED, do not edit`) from the vocabulary already in the repo:
the 10 packs of `vocabMaster-EFC/vocab` (240 entries, each gives a Spanish and an English word with an emoji; words with a space or hyphen are left out and a repeated word is kept once)
and the 6 vocabulary topics of `euskera-EFC/data.js` (54 Basque words, no emoji). A unit test regenerates the file and fails when the committed copy is out of date.

Common rules (in line with `11-games.md` and `12-new-games.md`):

- Learn first: how to play, tips and three example words before the first word, once per profile, device and content language; the "How to play" button reopens it.
- Random, varied and endless: seeded engine (`?seed=N` reproduces a session), three word types mixed (classic, vowels given, blind), the chosen level (word length: short, medium, long) is the focus. Nothing repeats inside a session (asked words and lesson examples leave the pool); when the pool is used up the game says so, it never repeats.
- Lives shrink with the level (8, 7, 6). The drawing grows in 8 parts and the lives are also written as text, so nothing relies on the picture or on color.
- Interface languages es, en, eu (gl, ca and fr fall back to Spanish). Content languages: Spanish, English, Basque.
- Basque content is thin (54 words, 6 topics, no pictures) and, like the Basque interface text, is flagged in the game as pending review by a native speaker.
- Mobile first from 320 px, no horizontal scroll, letter keys and buttons of 44 px or more, keyboard usable, `prefers-reduced-motion` respected, `lang` set on the page and on the word.
- Stats: `updateGameStats` with numeric fields only (`correctAnswers`, `totalQuestions`, `totalAttempts`, `bestStreak`, `elapsedSeconds`, `level`) and the topic as `operation`; achievements `ah_*`. Points and the leaderboard come from the platform as for every game.

## UC-GH-170 Ahorcado: learn how to play first
- **Actor:** a child (6+), a teenager or an adult, guest or profile, on a phone.
- **Main:** the home shows the content language, the level, the mode (round of 8 or endless) and the topics. Choosing a topic for the first time shows the rules, five tips (vowels first, common letters, use the topic and picture, hints, accents do not count in Spanish) and three example words with meaning and topic; then the first word starts.
- **Alt:** the second time the lesson is skipped; "How to play" reopens it and "Back to the game" returns to the same word; example words never come back as words to guess; the accent tip is shown for Spanish only.
- **Err:** if the data fails to load the home shows a message instead of an empty screen.
- **Test:** `tests/e2e/ahorcado.spec.mjs`, `tests/unit/ahorcado.test.mjs` (examples leave the pool).

## UC-GH-171 Ahorcado: words, languages and topics
- **Main:** the child picks Spanish, English or Basque and a level; each language lists its topics (10 for es and en, 6 for eu) plus a mix card when there is more than one. Level 1 uses words up to 5 letters, level 2 up to 7, level 3 any length; the chosen level weighs more than the easier ones.
- **Alt:** Basque shows the review note and has fewer words (19 at level 1); the best stars per topic are shown on its card.
- **Err:** a topic with no word at the chosen level is not offered.
- **Test:** `tests/e2e/ahorcado.spec.mjs`, `tests/unit/ahorcado.test.mjs` (data, exporter, pools by level and language).

## UC-GH-172 Ahorcado: guess letters, win or lose a word
- **Main:** the word is a row of blanks. The child taps a letter (or types it): a right letter fills every place it has and is marked with a tick, a wrong one costs a life, is marked with a cross and adds a part to the drawing. The lives are written ("Lives: 5 of 7") and announced politely. Completing the word wins it; zero lives loses it and the word is shown.
- **Alt:** in Spanish an accent does not matter (a matches a and á), n with tilde is its own letter; a letter already tried says so and costs nothing; after the word ends the keys stop answering and Next gets the focus.
- **Err:** characters that are not letters of the alphabet are ignored.
- **Test:** `tests/e2e/ahorcado.spec.mjs`, `tests/unit/ahorcado.test.mjs` (engine: guess, mask, status, accents, repeated and invalid letters).

## UC-GH-173 Ahorcado: variety, hints, points and stars
- **Main:** three word types alternate: classic (topic and picture), vowels given (guess the consonants), blind (topic only, from level 2). Two hints per word: the first gives the meaning (and the picture of a blind word), the second reveals the most frequent hidden letter for free. A word is worth 1 point clean, 0.75 with up to two misses, 0.5 with more misses or after a hint, 0 when lost. A round of 8 ends with 1 to 3 stars (60 % and 85 %) and the lost words are listed with their meaning.
- **Alt:** endless mode has a Finish button and a running counter; "Another round" starts a fresh session; a hint that completes the word wins it.
- **Err:** the third hint says there are no more; when every word of the pool has been used the game says so and offers to start again.
- **Test:** `tests/e2e/ahorcado.spec.mjs`, `tests/unit/ahorcado.test.mjs` (hints, points, stars, types, no repeats, determinism).

## UC-GH-174 Ahorcado: keyboard and touch
- **Main:** letter keys on a physical keyboard play the letter; Escape leaves the word; Enter on Next continues. On a phone the 27 letter buttons wrap to the width (44 px or more), tapping works the same.
- **Alt:** typing with Ctrl, Alt or Meta pressed does nothing; arrows and Tab move through the letters, Enter or Space plays the focused one.
- **Test:** `tests/e2e/ahorcado.spec.mjs`.

## UC-GH-175 Ahorcado: interface languages, progress and offline
- **Main:** the platform language switch (es, en, eu) repaints home and play; the page `lang` follows. Progress (best stars per topic, lesson seen) is stored per player on the device; when signed in, the stats and achievements go to the platform (progress panel and leaderboard show "Ahorcado"). The hub has a card in the language area; the game files are precached by the service worker.
- **Err:** no Firebase (offline or blocked) does not break play; storage errors are swallowed without losing the round.
- **Test:** `tests/e2e/ahorcado.spec.mjs`, `tests/e2e/hub.spec.mjs`, `tests/e2e/games.spec.mjs`.

## UC-GH-176 Ahorcado: accessibility and responsive
- **Acceptance:** axe clean (wcag2a, wcag2aa, wcag22aa) on home, lesson, play and the result of a word at 320, 768 and 1280 px; no horizontal scroll; letter keys, buttons and chips at least 44 px; the word has an accessible name that lists the letters found and the hidden ones; the drawing has a text alternative with the mistakes; emojis are decoration only (the topic is always written); right and wrong never rely on color alone (tick, cross, strike-through, dashed border and hidden text).
- **Test:** `tests/e2e/ahorcado.spec.mjs`, `tests/e2e/a11y.spec.mjs`.

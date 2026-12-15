# New game: Ordena la frase / Ordenatu esaldia (UC-GH-190 .. UC-GH-197)

Word order practice in Spanish, English and Basque, for ages 7 and up (`ordenaFrase-EFC`). A sentence is cut into word tiles
in a shuffled order and the child puts them in order. The common rules of `12-new-games.md` apply (learn first, random, varied
and endless, no repeats inside a session, per-profile progress, 44 px targets, axe clean).

Content: a modest curated set, written for this game (not generated): 27 sentences per language, 9 per topic, levels 1 to 6
(more words as the level grows). Topics: subject, verb and the rest (es, en), the verb at the end (eu), adjectives, questions.
Sentences follow the Jakin-mina quality rules: correct, simple everyday words, easy to memorise, one meaning, no long dash.
Where a language allows it a sentence lists the other valid orders (a time or place phrase moves to the start or the end), and the
engine accepts all of them. **The Basque sentences and the Basque interface texts were written without a native reviewer and need
a fluent reader before classroom use** (the game says so on screen, `basqueNeedsNativeReview` in `data.js`).

## UC-GH-190 Learn the idea first
- **Actor:** a child or teenager (guest or profile), on a phone.
- **Main:** home shows the content language (es, en, eu), the level (1 to 6), the mode (round of 10 or endless) and the topics. Choosing a topic for the first time shows its idea (who does what, the verb at the end, adjectives, questions) with three example sentences already in order, then the practice starts.
- **Alt:** the second time the lesson is skipped; the "See the idea" button reopens it; "Mix" has no lesson; lesson examples never come back as questions.
- **Err:** data that fails to load shows a message instead of an empty screen.
- **Acceptance:** lesson visible before any question; examples are 3; the first question is not one of them; skipped on the second visit.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs`.

## UC-GH-191 Put the words in order, check, hints, points and stars
- **Main:** the words are in a bank; tapping one puts it at the end of the line, tapping one of the line sends it back. Check is enabled when every word is on the line. A right answer shows a tick, a wrong one shows a cross, the right sentence and a mark (symbol and text, not only color) on each word. Hints in two steps (the topic tip, then the next word and its place); a hint makes the point worth half. A round of 10 ends with 1 to 3 stars (90 %, 70 %) and the mistakes listed to review.
- **Alt:** "Start again" empties the line; a streak shows from 2 in a row; "another round" starts a fresh session.
- **Err:** Check stays disabled while words are missing; with a wrong word in the way the hint says which place it is for.
- **Acceptance:** points 1 / 0.5 / 0, star thresholds, no repeated sentence, the shown order is never already right.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs`, `tests/unit/ordenafrase.test.mjs` (engine: generation, checking, hints, no repeats, determinism, scoring).

## UC-GH-192 Keyboard play and endless mode
- **Main:** every word is a button: Enter or Space puts a bank word on the line or takes a line word back; with a word of the line focused the left and right arrows move it one place; Escape leaves. Focus stays on a useful word after each move and every move is announced in a live region. Endless mode has a Finish button and a running counter.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs`.

## UC-GH-193 Drag and drop (mouse, touch, pen)
- **Main:** a word can be dragged into any place of the line (the place follows the pointer) and a line word dropped outside the line goes back to the bank. A tap that does not move still toggles the word. Dragging is an extra: everything can be done without it (UC-GH-192).
- **Err:** a drag that ends outside both areas from the bank changes nothing; a cancelled pointer changes nothing; no click fires after a drag.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs`.

## UC-GH-194 More than one right order
- **Main:** when the language allows it (a place or time phrase at the start or the end, "Why does the baby cry?" with the subject before the verb) every listed order is accepted, with case and commas ignored; repeated words are interchangeable. If the order differs from the one in the data the feedback says that another order is valid and shows the original.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs`, `tests/unit/ordenafrase.test.mjs`.

## UC-GH-195 Languages, interface and exhausted pool
- **Main:** the content language is Spanish, English or Basque; Basque shows the review note. The platform language switch (es, en, eu) repaints the screens (title "Ordena la frase", "Sentence order", "Ordenatu esaldia"); `lang` of the sentence areas is the content language.
- **Err:** when every sentence of the pool has been used the game says so ("you have seen this whole topic") and never repeats one.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs`.

## UC-GH-196 Accessibility, touch and responsive
- **Acceptance:** axe clean (wcag2a, wcag2aa, wcag22aa) on start, lesson, play, feedback and end at 320, 768 and 1280 px; no horizontal scroll; buttons at least 44 px (word tiles 56 px); text markers on right and wrong words; `prefers-reduced-motion` removes transitions; `aria-live` announcements; focus visible.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs` (also covered by `a11y.spec.mjs`, `games.spec.mjs`).

## UC-GH-197 Progress, points and leaderboard
- **Main:** per profile on the device: stars per language and topic, lessons seen, sentences answered. When somebody is signed in, `updateGameStats` gets numeric fields only (`correctAnswers`, `totalQuestions`, `totalAttempts`, `bestStreak`, `elapsedSeconds`, `level`) plus the topic as `operation`, so the points and the leaderboard of the platform work like in the other games; achievements `of_first`, `of_perfect`, `of_streak10`, `of_100`, `of_explorer`. The game has a name and icon in the progress panel (es, en, eu, gl, ca, fr) and a card in the hub.
- **Err:** a failure saving stats or achievements is logged and never interrupts the child.
- **Test:** `tests/e2e/ordenaFrase.spec.mjs` (stats call with a stubbed platform).

## Not covered, with reason
- Basque content and interface texts: no native reviewer yet.
- gl, ca and fr interface strings fall back to Spanish (same as the other new games); the practice content is Spanish, English or Basque.
- SRS hook into `repaso-EFC` (word order has no single item to repeat); a possible follow-up is to feed the missed sentences.

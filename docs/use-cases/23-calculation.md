# Mental calculation: Cálculo mental / Buruko kalkulua (UC-GH-250 .. UC-GH-263)

Pilot of `docs/specs/02-mental-calculation.md` (`calculoMental-EFC`). The child learns calculation strategies and number sense: first a short
lesson with solved examples, then endless random practice. The common rules of `12-new-games.md` apply (learn first, random, varied and endless,
no repeats inside a session, per-profile progress, 44 px targets (56 px for the options and the answer box), axe clean in light and dark). The
interface is in Spanish, English and Basque (it follows the platform language; gl, ca and fr show Spanish). **The Basque texts were written
without a native reviewer and need a fluent reader before classroom use** (the game says so on screen when the language is Basque).

Content (eight tricks, `calculoMental-EFC/data.js`): friends of 10, 20, 100 and 1000 (ten frames up to 20), doubles, near doubles and halves,
compensation (27 + 19 is 27 + 20 - 1), splitting numbers apart (and 14 x 6 as 10 x 6 + 4 x 6), times 10, 100, 5, 9, 11, 25 and 4 (and the
divisions by 10 and 100), easy percentages (10 %, 50 %, 25 %, 20 %, 5 %, 75 %...), rounding and estimation (also on a number line), number sense
(more or less than, place value, greatest or smallest, between, next in a sequence). All content is original: no material of any school
programme is used or copied, and no commercial name appears in the game.

Content generation: from rules and a seed (`?seed=` reproduces a session), no assets. The engine (`calculoMental-EFC/engine.js`) builds each
question with a strategy tag, the working that leads to the answer (`chain`, text made only of numbers and signs, shared by every language) and
the typical mistakes (`slips`) for that strategy. The checker does not read the stored answer: `solve` recomputes it from the question spec, and the
unit tests compare it with a second evaluator written inside the test. Integer arithmetic only.

Levels: age band from `AgeLevel` (b56, b78, b910, b1112, b13, adult), three sub levels inside the band per trick. Adaptive: three right answers in a
row go up one sub level, two wrong in a row go down one, always inside the band. Tricks the child missed come back more often.

| Band | Tricks |
| --- | --- |
| b56 | friends of 10 and 20, doubles and halves up to 20, number sense up to 100 |
| b78 | + compensation, splitting, rounding to tens, number line 0 to 100 |
| b910 | + times 10, 100, 5, 9, estimation with hundreds, number line 0 to 1000 |
| b1112 | + times 11, 25, 4, percentages 10, 50, 25, 20, 5, 75, thousands |
| b13, adult | harder numbers, more percentages, estimation of products, numbers up to a million |

Accessibility: no timer; hints never subtract (a right answer after a hint scores half a point); the question text carries every number as digits so a
screen reader says them as numbers; the number line has step buttons and works with the arrow keys; ten frames are decoration (the numbers say it all);
options carry a letter and a tick as well as colour; keys: type and Enter answer, arrows choose an option or move the mark, H gives a hint, Esc leaves.
Lessons are help, never a gate.

## UC-GH-250 Pick a trick and learn the idea first
- **Actor:** a child, teenager or adult (guest or profile), on a phone.
- **Main:** home shows the age band, the mode (round of 10, endless, two players) and the trick (all, or one). Pressing Play for the first time with a trick shows its idea and three solved examples (question, answer and the working), then the practice starts.
- **Alt:** with "All" the lessons of the tricks of the band come one at a time, one per Play; the second time a lesson is skipped; the "See the idea" button reopens the lesson of the current question (with two fresh examples) and returns to the same exercise; lesson examples never come back as questions. A child can leave the lesson with "Quit" and go straight to the home.
- **Err:** data failing to load shows a message instead of an empty screen.
- **Acceptance:** lesson visible before any question; three examples, each with its answer and its working; skipped on the second visit.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-251 Solve with the strategy
- **Main:** the question is a sentence (and a big expression such as `27 + 19 = ?`). The child types the answer and presses Check or Enter; for estimation and number sense questions picks one of four options; a right answer shows a tick, a green border and "Correct".
- **Alt:** ten frames for friends of 10 and 20; the option can be changed before checking; typing something that is not a number asks for digits and does not count.
- **Acceptance:** exactly one answer is right (checked by the engine, independent of the generator); points 1 on the first try.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental.test.mjs`.

## UC-GH-252 Wrong answer explained by the strategy
- **Main:** a wrong answer says the right one and the working of the strategy ("27 + 20 = 47; 47 - 1 = 46"). When the wrong value is a typical mistake of that strategy, the game names it ("you stopped halfway: give back what you rounded").
- **Alt:** wrong choices mark the right option with a tick and the chosen one with a cross (not only colour); the missed exercises are listed at the end of the round with their working.
- **Acceptance:** the explanation names the strategy and the steps; typical mistakes are recognised by value.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental.test.mjs`.

## UC-GH-253 Estimation on the number line
- **Main:** "Place 340 on the line from 0 to 1000". The child moves a mark with the slider or the step buttons (minus and plus 10 steps, minus and plus 1 step) and checks. The result is graded by relative error against the span of the line: close enough is right, a bit further is "close" (half a point), the rest is wrong. The real position is drawn after answering.
- **Alt:** no drag is needed (keys and buttons); the tolerance shrinks with the sub level (10 %, 6 %, 4 % of the span or similar).
- **Acceptance:** never an exact match required; bands are tested in the unit tests.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental.test.mjs`.

## UC-GH-254 Cooperative round (two players, one device)
- **Main:** the mode "Two players" shows whose turn it is ("Turn of Player 1"), alternating after each answer, and a shared count of right answers; the end says "Together you got 7 of 10 right". Nobody is eliminated.
- **Acceptance:** the turn alternates; the score is shared.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-255 Content follows the age band
- **Main:** the age band decides the tricks, the numbers and the sub levels; the numbers grow with the sub level.
- **Acceptance:** b56 only offers friends of 10 and 20, doubles and number sense; b1112 adds percentages; every band offers its own tricks.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental.test.mjs` (difficulty grows by level).

## UC-GH-256 Missed tricks come back (repaso hook)
- **Main:** a wrong answer raises a counter of the trick for that player; a right answer lowers it; in a mix session a trick with misses appears twice as often. The counters are stored on this device with the progress.
- **Not covered:** feeding the platform's daily review (`repaso-EFC`) needs decks of cards for the maths tricks; it is left for the integration with spec 06 (learning record).
- **Test:** `tests/unit/calculoMental.test.mjs`.

## UC-GH-257 Keyboard only
- **Main:** Tab reaches every control; type the answer and Enter; on options the arrow keys choose (skipping crossed out options) and Enter checks; on the number line the arrows move the mark; H gives a hint; Esc leaves.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-258 Guest play, no account
- **Main:** the game works without signing in: the progress (age band level, lessons seen, trick counters) is stored per player on this device.
- **Test:** `tests/e2e/calculoMental.spec.mjs` (Firebase blocked).

## UC-GH-259 Stats saved
- **Main:** at the end of a round, a signed in player gets numeric stats through `updateGameStats` (right answers, questions, best streak, seconds, level). No text is stored.
- **Test:** `tests/e2e/calculoMental.spec.mjs` (stub of the platform call).

## UC-GH-260 Accessibility, themes and responsive
- **Main:** axe (WCAG 2.2 AA) is clean on every screen at 320, 768 and 1280 px, in the light theme (default) and in the dark theme; no horizontal scroll; targets of 44 px or more (56 px for options and the answer box); `prefers-reduced-motion` removes the transitions.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-261 Three languages
- **Main:** every string exists in es, en and eu with the same placeholders; the numbers in the questions are digits; no long dashes. Basque is flagged for native review (a note on the home screen when the language is Basque).
- **Test:** `tests/unit/calculoMental.test.mjs`.

## UC-GH-262 Endless, random and reproducible
- **Main:** no question repeats inside a session (asked ones and lesson examples leave the pool); the same `?seed=` reproduces the same session; when a pool is empty the game says so and offers a new session.
- **Test:** `tests/unit/calculoMental.test.mjs`, `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-263 Hints
- **Main:** hint 1 names the idea of the trick without the answer; hint 2 shows the first step of the working (for options it crosses out one wrong option; for the number line it says which half holds the number); a third request says there are no more hints.
- **Acceptance:** a right answer after a hint scores half a point; the hint never crosses out the right option.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental.test.mjs`.

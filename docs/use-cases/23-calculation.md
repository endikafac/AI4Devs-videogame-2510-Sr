# Mental calculation: Cálculo mental / Buruko kalkulua (UC-GH-250 .. UC-GH-275)

`docs/specs/02-mental-calculation.md` (`calculoMental-EFC`), version 2 (research: `docs/specs/02-calculation-research.md`). The child learns calculation
strategies and number sense. **The page opens on a question at once** (it resumes the child's course); a compact bar changes course, trick and mode, and a
new trick only shows a banner, never a wall. A wrong answer shows the idea as a picture. Practice is endless, random and adaptive per trick. The common rules of `12-new-games.md` apply (learn first, random, varied and endless,
no repeats inside a session, per-profile progress, 44 px targets (56 px for the options and the answer box), axe clean in light and dark). The
interface is in Spanish, English and Basque (it follows the platform language; gl, ca and fr show Spanish). **The Basque texts were written
without a native reviewer and need a fluent reader before classroom use** (the game says so on screen when the language is Basque).

Content (thirteen tricks, `calculoMental-EFC/data.js`; the five added in v2 are described in UC-GH-269 .. UC-GH-273; the first eight are: friends of 10, 20, 100 and 1000 (ten frames up to 20), doubles, near doubles and halves,
compensation (27 + 19 is 27 + 20 - 1), splitting numbers apart (and 14 x 6 as 10 x 6 + 4 x 6), times 10, 100, 5, 9, 11, 25 and 4 (and the
divisions by 10 and 100), easy percentages (10 %, 50 %, 25 %, 20 %, 5 %, 75 %...), rounding and estimation (also on a number line), number sense
(more or less than, place value, greatest or smallest, between, next in a sequence). All content is original: no material of any school
programme is used or copied, and no commercial name appears in the game.

Content generation: from rules and a seed (`?seed=` reproduces a session), no assets. The engine (`calculoMental-EFC/engine.js`) builds each
question with a strategy tag, the working that leads to the answer (`chain`, text made only of numbers and signs, shared by every language) and
the typical mistakes (`slips`) for that strategy. The checker does not read the stored answer: `solve` recomputes it from the question spec, and the
unit tests compare it with a second evaluator written inside the test. Integer arithmetic only.

Levels: the child picks a **course** (1 to 6 primary, 1 and 2 ESO, adults; table D1 of `docs/specs/05-course-age-table.md`); the course sets the start band (and tells `AgeLevel`), the first level and the tricks it works on. Three sub levels inside the band **per trick**. Adaptive: three right answers in a row go up one level of that trick, two wrong in a row go down one, always inside the band. Tricks the child missed come back more often, and missed questions return on later days (spaced review).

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

## UC-GH-250 A new trick shows a banner, never a wall; learn the idea when you want
- **Actor:** a child, teenager or adult (guest or profile), on a phone.
- **Main:** the question is on screen when the page opens. When the trick of the question has not been seen, a banner says "Truco nuevo: Compensación" with its one line tip and two buttons: "Ver la idea" (opens the lesson: the idea and three solved examples, each with its answer, its working and its picture) and "Ya lo sé" (hides the banner for good). The lesson closes with "Volver al ejercicio" or Esc and the same exercise is still there. Answering also counts as seen.
- **Alt:** the "Ver la idea" button of the game bar opens the lesson of the current trick at any time; lesson examples never come back as questions.
- **Err:** data failing to load shows a message instead of an empty screen.
- **Acceptance:** no start screen; banner only for unseen tricks; three examples with answer and working; the exercise survives the lesson.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-251 Solve with the strategy
- **Main:** the question is a sentence (and a big expression such as `27 + 19 = ?`). The child types the answer (number pad on a phone, keyboard on a wide screen, UC-GH-266) and presses Check or Enter; for estimation and number sense questions picks one of four options; a right answer shows a tick, a green border and "Correct".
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
- **Main:** the course decides the band, the tricks, the numbers and the first level; the numbers grow with the level of each trick.
- **Acceptance:** 1 primary offers friends of 10 and 20, doubles, number sense and the v2 tricks, no percentages; 1 ESO adds percentages; every course offers only the tricks its band teaches (see UC-GH-265).
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental.test.mjs` (difficulty grows by level).

## UC-GH-256 Missed tricks come back (repaso hook)
- **Main:** a wrong answer raises a counter of the trick for that player; a right answer lowers it; in a mix session a trick with misses appears twice as often. The counters are stored on this device with the progress.
- **Not covered:** feeding `repaso-EFC`: that game reads fixed decks and has no public API to receive items, and spec 06 (learning record) is not built. The game keeps its own spaced review (UC-GH-274) on the device.
- **Test:** `tests/unit/calculoMental.test.mjs`.

## UC-GH-257 Keyboard only
- **Main:** Tab reaches every control; type the digits and Enter; Enter again goes to the next question; on options the arrow keys, 1 to 4 or A to D choose (skipping crossed out options) and Enter checks; on the number line the arrows move the mark; H gives a hint; Esc closes the lesson.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-258 Guest play, no account
- **Main:** the game works without signing in: the progress (course, level of each trick, lessons seen, trick counters, review list, daily challenge) is stored per player on this device.
- **Test:** `tests/e2e/calculoMental.spec.mjs` (Firebase blocked).

## UC-GH-259 Stats saved
- **Main:** at the end of a round, a signed in player gets numeric stats through `updateGameStats` (right answers, questions, best streak, seconds, level). No text is stored.
- **Test:** `tests/e2e/calculoMental.spec.mjs` (stub of the platform call).

## UC-GH-260 Accessibility, themes and responsive
- **Main:** axe (WCAG 2.2 AA) is clean on every screen (banner, lesson, each kind of question, feedback with its picture, end) at 320, 768 and 1280 px, in the light theme (default) and in the dark theme; no horizontal scroll; targets of 44 px or more (56 px for options and the answer box); `prefers-reduced-motion` removes the transitions.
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

## UC-GH-264 The page opens on a question, with one compact bar
- **Actor:** any player, on a phone or a wide screen.
- **Main:** opening `calculoMental-EFC` shows a question at once, in the course the player used last (or the one that matches the age band). Above it one compact bar holds the course, the trick (all or one) and the mode (round of 10, endless, daily challenge, two players). Changing any of them restarts the round with a new question; progress already earned is kept.
- **Alt:** "Terminar" in endless mode ends the round; the end screen has "Otra ronda".
- **Acceptance:** no "Jugar" button; the bar is shorter than the question block on a phone; counters go back to zero after a change.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-265 Choose the course: tricks of the school year
- **Main:** the course list is 1 to 6 primary, 1 and 2 ESO and adults. Each course starts in the band of table D1 (b56, b78, b78, b910, b910, b1112, b1112, b13, adult) at its own first level, and works on a list of tricks: the tricks in the table of `data.js` (`COURSES`) that its band teaches. The choice is stored on the device and tells `AgeLevel` the band, so the other games agree.
- **Acceptance:** the trick menu of each course is exactly the tricks of the course in its band; the choice survives a reload.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-266 Number pad on a phone, keyboard on a wide screen
- **Main:** on narrow screens and touch devices the system keyboard stays closed and a pad of 56 px keys (1 to 9, delete, 0, check) sits at the bottom of the card, inside the first screen. After checking, the pad gives way to a big "Siguiente" button. On wide screens with a mouse the pad shows only the check button, digits go in with the physical keyboard, and the question and the explanation are in two columns.
- **Acceptance:** keys of 56 px or more; the pad is in the lower half and on the first screen at 390 x 844; typing, Backspace and Enter work on desktop.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

## UC-GH-267 After a miss, see the idea
- **Main:** every question is tagged with its trick (and an engine strategy). A wrong answer shows the right one, names a typical slip if it matches, and draws the working: jumps on an empty number line (make a ten, compensation, splitting, sequences), ten frames, counters (doubles, halves), the area of a two digit multiplication, the place value chart (times 10 and 100), a bar cut in equal parts (percentages), a number between two round numbers (rounding), the cards in order (digit cards). The working is also text and the picture has a text alternative.
- **Acceptance:** the picture type fits the strategy; its steps are the working of the question (unit tested).
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-269 Hidden number and hidden step
- **Main:** "? + 27 = 63", "50 - ? = 18", "6 × ? = 42", "? ÷ 4 = 7" and, in the upper courses, "3 × ? + 4 = 25" (a hidden step). The idea is the opposite operation, undone backwards. Typical slips: using the same operation, forgetting the last step.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs` (oracle: it searches the number that makes the written equation true).

## UC-GH-270 Digit cards
- **Main:** "With the cards 3, 0, 8 make the smallest number" (also the greatest and the closest to a target, with 2 to 5 cards). Zero never goes first. Typical slips: reversed order, cards as given, zero first.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs` (oracle: every permutation).

## UC-GH-271 Signs and the order of operations
- **Main:** choose the signs (+, -, ×) that make `6 ? 7 ? 5 = 18` true (exactly one option works), and, from the upper primary courses, calculate with the order of operations and brackets. The working goes step by step. The typical slip "left to right" is named.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-272 Compare expressions, true or false
- **Main:** "48 + 29 ? 50 + 25" with the options >, = and < (spoken as words), and "27 + 19 = 47: true or false". Calculate each side and compare.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-273 Word problems in two steps and "about how much"
- **Main:** small stories (a box, bags of pieces, piles) with two steps: add then take away, groups plus loose, share then add. The working shows both steps, the typical slip is stopping after the first. "About how much is 398 + 205?" has options and the answer is the option nearest to the exact value (no rounding rule is told).
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-274 Levels per trick and spaced review
- **Main:** each trick has its own level (up after three right in a row, down after two wrong, "no hurry" message), stored per band. A missed question is saved with its seed and comes back on the next day, then after 2, 4, 8 and 16 days if answered right (one box up each time), or the next day again if wrong; it is tagged "Repaso" and appears as every third question when something is due. At most 30 are kept.
- **Not covered:** feeding `repaso-EFC` (see UC-GH-256).
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-275 Daily challenge
- **Main:** the mode "Reto del día" gives ten questions that depend only on the day and the course (everybody in the same course gets the same set, at the course's first level, no reviews mixed in). Finishing it marks the mode with a tick for the rest of the day and says to come back tomorrow; it can be played again.
- **Test:** `tests/e2e/calculoMental.spec.mjs`, `tests/unit/calculoMental2.test.mjs`.

## UC-GH-276 Open in a course from a link
- **Actor:** a child or teacher following a link, for example from Jakin-mina ("Cálculo mental de 3.º").
- **Main:** `calculoMental-EFC/index.html?course=p3` opens the game in that course (keys `p1`..`p6`, `s1`, `s2`, `adult`) and remembers it for the profile.
- **Errors:** an unknown key (including `__proto__`) is ignored and the remembered or age based course is used.
- **Test:** `tests/e2e/calculoMental.spec.mjs`.

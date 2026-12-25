# Spatial vision: Gira y encaja / Biratu eta doitu (UC-GH-210 .. UC-GH-239)

Pilot of `docs/specs/01-spatial-vision.md`, version 2 (research in `docs/specs/01-spatial-research.md`). `giraEncaja-EFC` trains spatial skills for
ages 5 and up with ten skills in a learning path (Sorby order): hands-on turning, mental rotation in 2D and in 3D, mirror versus rotation, views
of a cube stack, counting cubes with hidden ones, paper folding and punching, cuts of a stack, nets of a cube and fitting a piece into a hole.
The game opens on a ready exercise (no menu); a bar of skill tiles switches skill; tapping a figure chooses it (a second tap answers) or turns it.
The common rules of `12-new-games.md` apply (learn first, random, varied and endless, no repeats inside a session, per-profile progress,
44 px targets (56 px for the options), axe clean). The interface is in Spanish, English and Basque (it follows the platform language; gl, ca
and fr show Spanish).

Content: generated from rules and a seed (`?seed=` reproduces a session), no assets. The engine (`engine.js`: geometry, turning skills, mastery,
session; `skills.js`: the other skills) builds the figures and the options; a checker that does not read the stored answer recomputes the answer
from the cells (congruence, projection, counting, layer by layer folding, rolling a cube over a net) and the unit tests compare it with
independent oracles over many seeds. The drawing code is `draw.js` plus the shared `platform/kit/iso.js`. **The Basque texts were written without
a native reviewer and need a fluent reader before classroom use** (list in `docs/review-pending-spatial.md`; the game says so on screen in Basque).

Skills and where each is offered (first age band; the parameters per band and level are in `giraEncaja-EFC/data.js`):

| Skill | Task | From |
| --- | --- | --- |
| hands | tap your figure to turn it until it looks like the model; aid fades (turn counter, model only, predict the number of turns first) | b56 |
| rot2 | which option is the figure on top, only turned (flat) | b56 |
| rot3 | the same with figures of cubes | b78 |
| mirror | which option is the mirror image; the turned copy is the trap | b56 |
| views | pick the front, top or right view of a stack; pick the stack that has three given views | b910 |
| count | how many cubes in a stack, hidden ones included (the count of visible cubes is the trap) | b56 |
| fold | a folded and punched sheet: which sheet shows the holes when opened | b56 |
| section | a stack is cut and the top removed: which shape is the cut face seen from above | b910 |
| nets | which drawing folds into a cube (the 11 nets are found by rolling a cube over the drawing) | b910 |
| fit | which piece fits the hole (turn it, never flip it; the mirror piece is a trap from b910) | b56 |

Adaptive: inside each skill and band three right answers in a row go up one level (1 to 3), two wrong go down one. A skill counts as mastered at
level 3 with 7 of the last 8 right; a mastered skill comes back for review after 1, 3, 7, 14 and then 30 days.

Accessibility: shapes are told apart by a mark (none, slash, dot, plus) and a letter as well as by colour; every picture has a written description
in the label of its option; no timer; keys: arrows choose, R, T and Y turn the figure (T and Y tip cubes), Enter confirms, H gives a hint.
Spatial tasks are inherently visual: the game says so and keeps the written descriptions.

## UC-GH-210 Learn the idea first
- **Actor:** a child or teenager (guest or profile), on a phone.
- **Main:** the first time a skill is used, a short note above the exercise names the skill and says why it helps; "See worked examples" opens the idea in two or three sentences and three solved examples (figure, options with the right one marked, the turns or steps that lead to it) and returns to the same exercise. The exercise is playable at once.
- **Alt:** "Got it" closes the note for good; the "See the idea" button reopens the lesson at any time; lesson examples never come back as questions.
- **Err:** data or the shared renderer failing to load shows a message instead of an empty screen.
- **Acceptance:** lesson visible before any question; three examples, each with its answer and its turns; skipped on the second visit.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-211 Answer correctly
- **Main:** the figure to find is shown on top, the options (A, B, C, D) below. The child taps an option to choose it and taps it again (or presses Confirm) to answer. A right answer shows a tick, a green border and "Correct".
- **Alt:** the number of options follows the band (2, 3 or 4); the choice can be changed before confirming.
- **Acceptance:** exactly one option is right (checked by the engine from the cells); points 1 on the first try.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja.test.mjs` (property tests).

## UC-GH-212 Wrong answer with explanation
- **Main:** a wrong choice says why (another figure, or "that is the mirror image, turning never makes a mirror image"), marks the right option and shows the turns that lead to it, one step at a time as a small animation of the figure on top.
- **Alt:** with reduced motion the animation is replaced by the final picture and the written turns; the "see the turn again" button only exists with motion.
- **Acceptance:** the explanation names the right option and the turns (quarter turns on the page, or the axis for cubes); the missed exercises are listed at the end of the round.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-213 Hint
- **Main:** hint 1 outlines in red the longest straight row of the figure on top (it keeps the outline when the figure is turned) and says how long it is. Hint 2 crosses out one wrong option. A third request says there are no more hints.
- **Acceptance:** a right answer after a hint scores half a point; the hint never crosses out the right option.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-214 Keyboard only and accessibility
- **Main:** the options are a radio group: arrows choose (skipping crossed out options), R turns the figure on top (T and Y tip cubes), Enter confirms, H gives a hint, Esc closes the path; Tab reaches every button. The figure on top and every option carry a text description; changes are announced in a live region.
- **Alt:** targets are at least 56 px for the options and 44 px for other buttons; no horizontal scroll at 320 px.
- **Acceptance:** a whole round can be played without a pointer; axe has no violations at 320, 768 and 1280 px on every screen.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-215 Level by age
- **Main:** the age list is preselected from `AgeLevel` (same key as the other games) and changing it stores the band and starts a new exercise. The band decides which skills are offered, flat or cube figures, the number of options and whether a mirror image appears. Inside the band the sub level moves with the answers and a short note says so.
- **Acceptance:** b56 has 2 options and no mirror in rot2, b910 has a mirror option, rot3 draws cubes; three right in a row raise the level, two wrong lower it.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja.test.mjs`.

## UC-GH-216 Endless session without repeats
- **Main:** in endless mode (the default) questions keep coming; none repeats inside a session; a seed reproduces the same session. A round of 10 (the mode button) ends with stars (90 % three, 70 % two).
- **Alt:** when a level has nothing new left the session moves up a level instead of repeating.
- **Err:** when nothing new is left at all the game says so instead of repeating.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja.test.mjs`.

## UC-GH-217 Offline play
- **Main:** after the first visit the service worker has the game files (engine, renderer, texts); with no connection the game opens and plays.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-218 Stats saved for a signed in child
- **Main:** at the end of a round `updateGameStats` receives numeric fields (right answers, questions, attempts, best streak, seconds, level) and the band; achievements unlock (first round, perfect round, streak of 10, 100 exercises, a round with cubes). A failing save never stops the game.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-219 Guest play without an account
- **Main:** with nobody signed in the game works fully; progress (notes seen, level, mastery and review dates per skill and band) is kept in this browser only; nothing is sent.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-220 Open the game and play at once
- **Actor:** a child on a phone (390 px) or an adult on a desktop (1280 px).
- **Main:** the page opens on an exercise of the recommended skill (the first one for a new player); there is no start menu. Header: title, age list, mode button, path button and the bar of skill tiles. The figure on top and the options are visible without scrolling on 390 px (options below, in reach of the thumb); on 900 px and wider the figure on top is beside the options.
- **Alt:** a returning player gets the last skill played while it is not mastered.
- **Err:** data or the renderer failing to load shows a message instead of an empty page.
- **Acceptance:** a card with a question and a way to answer exists right after load; no horizontal scroll at 320, 390, 768 and 1280 px.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-221 Choose a skill and see my path
- **Main:** the tiles (icon, short name, progress bar) switch skill with one tap and show a new exercise at once; the recommended skill carries a star, a skill due for review a review mark. "My path" opens the list of skills in learning order with stage (not started, starting, practising, mastered), exercises done, level, the reason it helps and a Practise button.
- **Alt:** skills not offered to the age band are disabled and say from which age.
- **Acceptance:** tiles are at least 44 px, selected tile is marked by more than colour (pressed state and border); the map closes with Esc.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-222 Hands-on turning, then predict
- **Main:** the model and the child's figure are shown; tapping the child's figure (or R, or the buttons) turns it a quarter turn (cubes: also tip about two more axes). The turn counter is shown; when the pose equals the model the exercise ends with the number of turns against the minimum.
- **Alt:** level 1 shows how many turns are needed; level 2 hides it; at level 3 of flat figures the child first chooses how many quarter turns (1, 2 or 3) are needed. "Show me" gives up and shows the turns; the hint says the number of turns.
- **Acceptance:** the minimum number of turns equals the level (1 to 3); 1 point at the minimum, half up to two extra turns; a figure with turning symmetry is never used for flat figures.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-223 Mirror or turned
- **Main:** "which option is the figure on top seen in a mirror": exactly one option is the mirror image; the turned copy is offered as the trap. A wrong turned copy says it is only turned; the explanation flips the figure, then turns it.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-224 Views of a stack
- **Main:** given a stack, choose its front (left face of the drawing), top or right view; or, given three views, choose the stack that has all three. Wrong options include the other views and the view with left and right swapped.
- **Acceptance:** exactly one option matches the projection recomputed by the checker; the explanation shows the three views.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-225 Count cubes, hidden ones too
- **Main:** a stack is drawn; the child picks the total. From level 2 some cubes are hidden behind others (checked against the drawing: removing them leaves the picture unchanged); the count of the visible cubes is always an option when there are hidden ones. The hint gives the bottom layer; the explanation counts layer by layer and shows the hidden cubes.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-226 Fold, punch, unfold
- **Main:** the sheet is shown folded step by step (crease dashed with an arrow) and punched; the child picks the opened sheet. Checked against a layer by layer simulation. The explanation opens the folds one at a time.
- **Alt:** b56 one fold; b1112 and up use an 8 by 8 sheet and up to three folds.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-227 Cut a stack
- **Main:** the stack is cut at a layer and the part above removed; the red cubes are the cut face. The child picks its shape seen from above (the other layers and the silhouette of the whole stack are traps).
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-228 Which net folds into a cube
- **Main:** among drawings of six squares exactly one is a net of a cube (the 11 nets, found by rolling a cube over the drawing). Easy levels offer clearly wrong drawings (a 2 by 2 block, long rows), hard levels near misses. The explanation numbers the faces (opposite faces add to 7): a good net shows 1 to 6, a bad one repeats a number.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-229 Fit the piece
- **Main:** a board with a dashed hole; the child picks the piece that fits when turned (not flipped). From b910 the mirror piece is a trap. The explanation turns the piece into the hole.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-230 Mastery, adaptation and spaced review
- **Main:** every answer updates the skill (level 1 to 3, last ten answers, review date); a skill is mastered at level 3 with 7 of the last 8 right and comes back for review after 1, 3, 7, 14 and 30 days; the recommendation is the last skill while not mastered, then a due review, then the first skill not mastered.
- **Acceptance:** progress survives a reload; guests and each profile keep their own.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja-skills.test.mjs`.

## UC-GH-231 Tap a figure to choose it or to turn it
- **Main:** the options are big buttons; the figure on top (rot2, rot3, mirror) and the child's figure (hands) turn a quarter turn when tapped; a second tap on the chosen option answers.
- **Acceptance:** tap targets of the figures at least 56 px; the figure on top announces that it can be tapped.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-232 Feedback that explains
- **Main:** a wrong answer says why (a code per skill: only turned, other side, swapped, visible only, silhouette, unfolded, block, overlap, mirror piece) and shows the explanation as pictures: the turns that solve a rotation are animated; folds, layers, views and nets are shown as a row of pictures.
- **Alt:** with reduced motion the animation is the final picture.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-233 Axe and themes
- **Main:** the page is axe clean in light and dark at 390 and 1280 px, on the exercise, the path and the lesson.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## Built state
Gira y encaja v2 is built: ten skills with levels by age band (UC-GH-210 to 233), the learning path and mastery. The separate Cubos game of the original spec is not needed: counting, views and cuts live here as skills.

## Not built (open)
- Isometric sketching by the child (a drawing canvas) and the triangle tangram: the natural next steps (see `docs/specs/01-spatial-research.md`).
- Real manipulation of physical blocks; an optional timer from `b1112` (spec: off by default).
- A text only alternative to the visual tasks beyond the written descriptions of every picture.
- Visual regression snapshot of one screen.

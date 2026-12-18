# Spatial vision: Gira y encaja / Biratu eta doitu (UC-GH-210 .. UC-GH-219)

Pilot of `docs/specs/01-spatial-vision.md`. Mental rotation practice for ages 5 and up (`giraEncaja-EFC`): the child sees a figure and
picks which option is the same figure, only turned. Flat figures made of squares for `b56`, `b78` and `b910`; figures made of cubes, drawn
as isometric SVG, for `b1112`, `b13` and `adult`. The common rules of `12-new-games.md` apply (learn first, random, varied and endless, no
repeats inside a session, per-profile progress, 44 px targets (56 px for the options), axe clean). The interface is in Spanish, English and
Basque (it follows the platform language; gl, ca and fr show Spanish).

Content: generated from rules and a seed (`?seed=` reproduces a session), no assets. The engine (`giraEncaja-EFC/engine.js`) builds a
random connected figure, one turned copy as the right answer and wrong options that are provably not turned copies. A checker that does not
read the stored answer recomputes congruence from the cells, and the unit tests compare it with an independent oracle over many seeds.
Mirror images are wrong options only from `b910` (before that, flipping is the lesson, not a trap). The shared drawing code is
`platform/kit/iso.js` (also meant for Cubos). **The Basque texts were written without a native reviewer and need a fluent reader before
classroom use** (the game says so on screen when the language is Basque).

Levels (band from `AgeLevel`, three sub levels inside the band that change the number of cells):

| Band | Figures | Options | Turns | Wrong options |
| --- | --- | --- | --- | --- |
| b56 | flat, 4-5 squares | 2 | half turn | another figure (one square moved) |
| b78 | flat, 4-6 squares | 3 | 1 to 3 quarter turns | another figure |
| b910 | flat, 5-6 squares | 3 | 1 to 3 quarter turns | one mirror image, the rest another figure |
| b1112 | cubes, 5-6 | 3 | any of the 24 turns of a cube | one mirror image, the rest another figure |
| b13 | cubes, 6-7 | 4 | any of the 24 turns | as above |
| adult | cubes, 7-8 | 4 | any of the 24 turns | as above |

Adaptive: three right answers in a row go up one sub level, two wrong in a row go down one, always inside the band.

Accessibility: shapes are told apart by a mark (none, slash, dot, plus) and a letter as well as by colour; every figure has a written
description (rows and columns, or layers for cubes) in the label of its option; no timer; keys: arrows choose, R turns the figure on top,
T tips it (cubes), Enter confirms, H gives a hint, Esc leaves. Rotation tasks are inherently visual: the game says so on its home screen.

## UC-GH-210 Learn the idea first
- **Actor:** a child or teenager (guest or profile), on a phone.
- **Main:** home shows the age band and the mode (round of 10 or endless). Pressing Play for the first time shows the idea of turning (flat or cube figures, by band) with three solved examples (figure, options with the right one marked, the turns that lead to it), then the practice starts.
- **Alt:** the second time the lesson is skipped; the "See the idea" button reopens it and returns to the same exercise; lesson examples never come back as questions.
- **Err:** data or the shared renderer failing to load shows a message instead of an empty screen.
- **Acceptance:** lesson visible before any question; three examples, each with its answer and its turns; skipped on the second visit.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-211 Answer correctly
- **Main:** the figure to find is shown on top, the options (A, B, C, D) below. The child picks one and presses Confirm. A right answer shows a tick, a green border and "Correct".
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
- **Main:** the options are a radio group: arrows choose (skipping crossed out options), R turns the figure on top (T tips cubes), Enter confirms, H gives a hint, Esc leaves; Tab reaches every button. The figure on top and every option carry a text description; changes are announced in a live region.
- **Alt:** targets are at least 56 px for the options and 44 px for other buttons; no horizontal scroll at 320 px.
- **Acceptance:** a whole round can be played without a pointer; axe has no violations at 320, 768 and 1280 px on every screen.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-215 Level by age
- **Main:** the age band chip is preselected from `AgeLevel` (same key as the other games) and changing it stores the band. The band decides flat or cube figures, the number of options and whether a mirror image appears. Inside the band the sub level moves with the answers and a short note says so.
- **Acceptance:** b56 has 2 options and no mirror, b910 has a mirror option, b1112 draws cubes; three right in a row raise the level, two wrong lower it.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja.test.mjs`.

## UC-GH-216 Endless session without repeats
- **Main:** in endless mode questions keep coming; none repeats inside a session; a seed reproduces the same session. A round of 10 ends with stars (90 % three, 70 % two).
- **Err:** when a level has nothing new left the game says so instead of repeating.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`, `tests/unit/giraEncaja.test.mjs`.

## UC-GH-217 Offline play
- **Main:** after the first visit the service worker has the game files (engine, renderer, texts); with no connection the game opens and plays.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-218 Stats saved for a signed in child
- **Main:** at the end of a round `updateGameStats` receives numeric fields (right answers, questions, attempts, best streak, seconds, level) and the band; achievements unlock (first round, perfect round, streak of 10, 100 exercises, a round with cubes). A failing save never stops the game.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## UC-GH-219 Guest play without an account
- **Main:** with nobody signed in the game works fully; progress (lessons seen, stars and level per band) is kept in this browser only; nothing is sent.
- **Test:** `tests/e2e/giraEncaja.spec.mjs`.

## Built state
Gira y encaja is built and verified for all six bands (UC-GH-210 to 219). Cubos (`cubos-EFC`, UC-GH-220 and later) is **not built**: it is an open item for a later release, and nothing in the hub, the service worker or the README mentions it. The home screen note says the game is visual and has written descriptions; it does not point to Cubos yet.

## Not built (open)
- Hidden cubes as a separate difficulty for `b13` and `adult` (the cube figures already hide cubes behind others in the isometric view; no separate counting task).
- Optional timer from `b1112` (spec: off by default, optional later).
- Cubos (counting cubes, picking top, front and side views, UC-GH-220 and later) and so a text based alternative to the rotation task: not started, out of the pilot time. The shared renderer `platform/kit/iso.js` is ready for it.
- Visual regression snapshot of one screen.

# New game: Programa al robot / Programatu robota (UC-GH-290 .. UC-GH-304)

Programming and computational thinking for ages 5 to 10 (`robot-EFC`), pilot of `docs/specs/03-programming.md`. The child builds a program with blocks
to guide a robot on a grid to the goal. Three age bands: `b56` (forward, turn, collect stars, up to 6 blocks), `b78` (repeat N times, walls, coloured
cues, up to 8 blocks) and `b910` (nested loops, if/else on the colour of the tile, simple functions, up to 12 blocks). 41 hand designed levels
(14, 14, 13) plus endless seeded levels from templates. The common rules of `12-new-games.md` apply (learn first, endless, no repeats inside a
session, per-profile progress, 44 px targets and 56 px blocks for `b56`, axe clean). The interface is in Spanish, English and Basque (gl, ca and fr show Spanish).
**The Basque texts were written without a native reviewer and need a fluent reader before classroom use** (the game says so on screen when the language is Basque).

Engine: `robot-EFC/engine.js` (UMD, no DOM). The program is a plain AST interpreted by our own code: no `eval`, no `Function`, nothing from storage is
ever run. Hard limits: 10,000 executed blocks, 12 nested calls, 400 blocks and 12 levels of nesting in the source. A breadth-first solver over program
behaviours gives the minimum number of blocks of every level; the stars come from it (3 stars at the minimum or one above, 2 within 1.5 times, 1 otherwise).
Every shipped level and every generated level is proven solvable by the solver in the unit tests.

Built and tested: UC-GH-290 to 297, 299 to 304. **Left open (listed, not built in this pilot):** UC-GH-298 debugging mode ("Arregla el programa") and the
prediction half of UC-GH-299 ("Que hace este programa"); the home screen says the debugging mode is coming later. Also open: bands `b1112`, `b13` and
`adult` (variables, while, parameters, pseudocode), optional voice prompts for `b56`, a native review of the Basque texts, and the Jakin-mina age routing table (decision D1).

## UC-GH-290 First visit: the idea first, then a guided level
- **Actor:** a child (guest or profile), on a phone.
- **Main:** home shows the age band, the mode and the level ladder. Choosing a level of a concept never seen shows the idea of that concept (sequence, collecting, repeat, colour tests, nested loops, functions) with two worked examples written as block lists, then the level starts. Level 1 opens with its first hint already visible and the suggested block flashing.
- **Alt:** the second time the lesson is skipped; the "The idea" button reopens it and returns to the same level with the program intact.
- **Err:** levels that fail to load show a message instead of an empty screen.
- **Acceptance:** lesson visible before the first level of every concept; skipped on the second visit.
- **Test:** `tests/e2e/robot.spec.mjs`.

## UC-GH-291 Build a program by tapping
- **Main:** tapping a palette block appends it to the program (or to the list chosen with "Add here"). Every block shows an icon AND its text. A counter shows "Bloques 2 de 4" and no block beyond the budget is accepted (message). Repeat and colour-test blocks open their own lists and the next blocks go inside until "Add here" of the program is tapped; repeat counts go from 2 to the level maximum with plus and minus buttons. Function levels have a second list for the function and a call block.
- **Alt:** with a block selected the next palette block is inserted after it.
- **Err:** more than the budget, fewer than 2 or more than the maximum repeats show a message and change nothing.
- **Acceptance:** blocks are at least 56 px in `b56` and 44 px elsewhere; nothing depends on colour alone.
- **Test:** `tests/e2e/robot.spec.mjs`, `tests/unit/robot.test.mjs` (validate).

## UC-GH-292 Run and succeed
- **Main:** Run executes the program: the executing block is highlighted, the robot moves on the map, and a program that ends on the goal with every star taken wins. The end screen shows 1 to 3 stars from the minimum found by the solver, the best result per level is stored on the device and the ladder shows the stars. "Next level" continues.
- **Alt:** speeds slow, normal and fast; Reset stops a run; with `prefers-reduced-motion` the run is shown at once and no timer is used. More blocks than needed gives fewer stars and a "Improve" button.
- **Acceptance:** stars computed by `RobotEngine.stars(used, min)`; the best stars are never lowered.
- **Test:** `tests/e2e/robot.spec.mjs`, `tests/unit/robot.test.mjs` (interpreter, stars).

## UC-GH-293 Run and fail: the failing step is shown
- **Main:** a program that walks into a wall or off the map stops there: the message names the step, the failing block is outlined (dashed, not colour only), the robot is marked and the log ends with the reason. A program that ends elsewhere says where the robot is; one that reaches the goal without all the stars says how many it has.
- **Alt:** editing the program clears the run.
- **Test:** `tests/e2e/robot.spec.mjs`, `tests/unit/robot.test.mjs`.

## UC-GH-294 A program that never ends is stopped
- **Main:** a program with too many steps (for example five nested loops of 9) stops after 10,000 executed blocks with a friendly message ("El programa no termina..."); only the first 400 steps are written in the log and the page keeps answering.
- **Alt:** recursion in a function stops with a depth message (the interface does not offer a call inside the function, the interpreter still survives it).
- **Test:** `tests/unit/robot.test.mjs` (adversarial programs: huge repeat counts, nested repeats, empty loops, deep recursion, hostile shapes), `tests/e2e/robot.spec.mjs`.

## UC-GH-295 Hint: the next block
- **Main:** the hint compares the program with a minimal program of the level and says what to do next: add a block (the palette button flashes, the message says where) remove the first block that is not on the way, or change the repetitions of a repeat block (the block or its plus button flashes). When the program matches it says to run it.
- **Test:** `tests/unit/robot.test.mjs` (hint), `tests/e2e/robot.spec.mjs`.

## UC-GH-296 Keyboard-only editing
- **Main:** every block is a button. Space or Enter selects it; Alt+Arrow Up or Down moves it inside its list (focus follows); Delete or Backspace removes it; plain Arrow Up and Down move the focus between blocks; the palette inserts after the selected block. The toolbar (up, down, delete) gives the same actions to touch and switch users. Nothing needs dragging.
- **Acceptance:** a whole level can be played with the keyboard; focus is never lost after an edit.
- **Test:** `tests/e2e/robot.spec.mjs`.

## UC-GH-297 Level ladder by age
- **Main:** the age band comes from the profile (`AgeLevel`; 11 and older start in `b910`) and can be changed with the chips. Each band lists its levels with the stars won. Levels grow from a straight line to nested loops and functions.
- **Test:** `tests/e2e/robot.spec.mjs`, `tests/unit/robot-content.test.mjs` (every level solved and within the size of its band).

## UC-GH-298 Debugging mode (open, not built)
- **Main (planned):** "Arregla el programa": a broken program is given and the child fixes one block; the solver can check that one change is enough.
- **Pilot:** only the note on the home screen ("llegará más adelante") is built and tested.
- **Test:** `tests/e2e/robot.spec.mjs` (note only).

## UC-GH-299 Step by step and text trace
- **Main:** Step runs one block at a time. The robot moves, the block being executed is highlighted and marked with `aria-current="step"`, and every step is written as text in a list inside a container with `role="log"` and `aria-live="polite"` ("Paso 3: avanzar, ahora en la columna 2, fila 4."), including stars, loops and the answer of colour tests. The map has a text description (size, start and direction, goal, stars, walls, coloured tiles).
- **Open:** the prediction mode ("what does this program do") is not built.
- **Test:** `tests/e2e/robot.spec.mjs`, `tests/unit/robot-i18n.test.mjs`.

## UC-GH-300 Offline
- **Main:** the six game files and the age module are in the service worker precache; after the first visit levels, running and progress work without a connection.
- **Test:** `tests/e2e/robot.spec.mjs`.

## UC-GH-301 Guest play
- **Main:** no account needed; the progress (stars per level, lessons seen, counters) is stored under `robot_prog_guest` on the device. Programs and free text are never stored.
- **Test:** `tests/e2e/robot.spec.mjs`.

## UC-GH-302 Stats and achievements
- **Main:** a signed in player gets `updateGameStats` after every level with numeric fields only (`correctAnswers`, `totalQuestions`, `totalAttempts`, `bestStreak`, `elapsedSeconds`, `level`) and `operation` (the concept); leaving a level after a failed run counts a level not solved. Achievements: first level, three stars, loop master, colour detective, function maker, five endless challenges.
- **Err:** a failing save is logged and the game goes on.
- **Test:** `tests/e2e/robot.spec.mjs`.

## UC-GH-303 Endless levels
- **Main:** "Sin fin" builds levels from templates (sequences, loops, nested loops, colour tests, functions) with a seeded generator; a program is drawn first, the walk decides the path, walls fill the cells never visited, and the solver proves the minimum, which must fit the size of the band. `?seed=` reproduces a session; no level repeats inside a session; when generation gives up a shipped level of the band is used.
- **Test:** `tests/unit/robot-content.test.mjs` (every generated level solved), `tests/unit/robot.test.mjs` (determinism, no repeats), `tests/e2e/robot.spec.mjs`.

## UC-GH-304 Languages and accessibility
- **Main:** interface in es, en and eu; axe clean on every screen at 320, 768 and 1280 px; no horizontal scroll; targets of at least 44 px (56 px blocks in `b56`); focus visible; `prefers-reduced-motion` respected; no timers except the optional animation of a run (off with reduced motion).
- **Test:** `tests/e2e/robot.spec.mjs`, `tests/e2e/a11y.spec.mjs`, `tests/e2e/games.spec.mjs`.

# New game: Programa al robot / Programatu robota (UC-GH-290 .. UC-GH-318)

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

## UC-GH-298 Debugging mode: fix the program
- **Main:** built in v2, see UC-GH-308.

## UC-GH-299 Step by step and text trace
- **Main:** Step runs one block at a time. The robot moves, the block being executed is highlighted and marked with `aria-current="step"`, and every step is written as text in a list inside a container with `role="log"` and `aria-live="polite"` ("Paso 3: avanzar, ahora en la columna 2, fila 4."), including stars, loops and the answer of colour tests. The map has a text description (size, start and direction, goal, stars, walls, coloured tiles).
- **Prediction:** built in v2, see UC-GH-307.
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

# Version 2 (UC-GH-305 .. UC-GH-318)

Research and decisions: `docs/specs/03-programming-research.md`. v2 removes the home screen (the game opens on a playable level), adds the PRIMM and
Use-Modify-Create modes, a fourth band (`b1112`, ages 11 and 12: wall sensor and while), a read-only code view, a hint ladder, undo and a maze editor.
Variables, parameters and typed pseudocode stay open (reason in the research note).

## UC-GH-305 Open and play at once
- **Actor:** a child on a phone or a computer.
- **Main:** opening the game shows a playable level immediately: the level where the child left off, or the first level of the age band without stars. No "Play" button and no menu wall. A compact bar shows "Level 3 of 14" with previous and next arrows and a "Levels" button that opens a drawer with age, mode and the level ladder (stars). Choosing a level closes the drawer.
- **Alt:** first visit: the idea card of the concept is shown above the map (the map stays visible), dismissed with "Got it". A link `?lvl=CODE` opens a shared maze (UC-GH-310).
- **Err:** levels that fail to load show a message.
- **Acceptance:** `#ro-play` visible without any click; the drawer is closed by default and closes with Escape.
- **Test:** `tests/e2e/robot.spec.mjs` UC-GH-305.

## UC-GH-306 Tap the robot, one-handed layout
- **Main:** the robot on the map is a button: tap = run (or replay after a run). A sticky bar at the bottom of the screen keeps Run, Step and Reset at 56 px within thumb reach on a 390 px phone. At 1280 px the map and the program sit side by side.
- **Acceptance:** the robot button has an accessible name; targets of at least 44 px (56 px in blocks and the run bar); no horizontal scroll at 320, 390, 768, 1280.
- **Test:** `tests/e2e/robot.spec.mjs` UC-GH-306.

## UC-GH-307 Predict mode (PRIMM)
- **Main:** a program is shown (read only) with its code view; the child taps the map tile where the robot will stop. Then "Check" runs it: the step trace explains what happened. Correct on the first try counts as a win; a wrong guess shows where the robot really stops and why. "Next" gives another seeded task of the band, never repeating inside a session.
- **Err:** programs that hit the step limit are never offered.
- **Test:** `tests/unit/robot.test.mjs` (predictTask), `tests/e2e/robot.spec.mjs` UC-GH-307.

## UC-GH-308 Fix the program (debugging)
- **Main:** a program with one bug (changed repeat count, swapped turn, a block missing or an extra block) is loaded in the editor. The child runs it, sees the failing step, edits it and runs again until it wins. The engine guarantees that the broken program does not win and that the minimal solution does.
- **Test:** `tests/unit/robot.test.mjs` (bugTask), `tests/e2e/robot.spec.mjs` UC-GH-308.

## UC-GH-309 Complete the program
- **Main:** a working program with one to three blocks removed is loaded; the child adds the missing blocks (worked example fading). Win rule as in a normal level.
- **Test:** `tests/unit/robot.test.mjs` (completeTask), `tests/e2e/robot.spec.mjs` UC-GH-309.

## UC-GH-310 Create your maze, play it, share it
- **Main:** "Create" opens a map editor (tools: robot, goal, wall, floor, star, red, blue, yellow) with a size by band. "Try my maze" proves with the solver that it can be solved with the blocks of the band and shows the fewest blocks; then the child programs it as any level. "Share" shows a short code and a link; "Load code" opens a maze from a code.
- **Err:** missing robot or goal, unsolvable maze, malformed or hostile code: a message, nothing is loaded; codes are validated by a strict pattern and a length limit.
- **Test:** `tests/unit/robot.test.mjs` (encode, decode, hostile codes), `tests/e2e/robot.spec.mjs` UC-GH-310.

## UC-GH-311 Use first: try the example
- **Main:** the idea card has "Try this example" under each worked example: it loads the example into the editor so the child runs it (use), then changes it (modify). Hidden when the level does not allow its blocks.
- **Test:** `tests/e2e/robot.spec.mjs` UC-GH-311.

## UC-GH-312 Code view
- **Main:** "See as code" shows the program as read-only Python-like text (`repeat 4 times:`, `if on red:`, `def f():`), updated live, with the line of the running block highlighted. Open by default in `b1112`. Never executed.
- **Test:** `tests/unit/robot.test.mjs` (toCode), `tests/e2e/robot.spec.mjs` UC-GH-312.

## UC-GH-313 Hint ladder and undo
- **Main:** the first hint asks a question about the map, the second names the structure (for example "a pattern repeats: use Repeat"), the third names the block (as UC-GH-295). Undo restores the program before the last edit (up to 50 steps).
- **Test:** `tests/unit/robot.test.mjs` (idea), `tests/e2e/robot.spec.mjs` UC-GH-313.

## UC-GH-314 Band 11 to 12: sensor and while
- **Main:** new blocks "If there is a wall ahead" (inside an if) and "While the way ahead is clear" / "Until the goal"; 10 designed levels plus endless levels whose minimal program is proven by the solver to use a while block.
- **Test:** `tests/unit/robot.test.mjs`, `tests/unit/robot-content.test.mjs`, `tests/e2e/robot.spec.mjs` UC-GH-314.

## UC-GH-315 Seeded variety
- **Main:** endless levels, predict, fix and complete tasks come from rules and a seed (`?seed=`); each session never repeats a map; more templates (stairs, nested, colour tests, functions, corridors with while).
- **Test:** `tests/unit/robot.test.mjs`, `tests/unit/robot-content.test.mjs`.

## UC-GH-316 Progress per profile and modes
- **Main:** the device stores where the child left off, stars per level, lessons seen, counters per mode (predictions right, bugs fixed, completed, mazes created); numeric only, plus the maze codes created (a short pattern of tiles, never free text).
- **Test:** `tests/e2e/robot.spec.mjs` UC-GH-316.

## UC-GH-317 Languages
- **Main:** every new string in es, en and eu; the Basque ones are listed in `docs/review-pending-robot.md` for a native reader.
- **Test:** `tests/unit/robot-i18n.test.mjs`.

## UC-GH-318 Accessibility and visual check
- **Main:** axe clean in light and dark on the play screen, the drawer, the idea card and each mode; screenshots at 390 and 1280 px.
- **Test:** `tests/e2e/robot.spec.mjs` UC-GH-318.

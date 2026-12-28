# Spec 03: Programming and computational thinking

Status: draft. Ids UC-GH-290..329.

## Goal
Teach sequencing, loops, conditionals, functions, variables and debugging with puzzles, from pre-readers (arrows and icons) to text-like pseudocode for teens. No external code is ever executed.

## Games
| Game | Skill | Interaction |
| --- | --- | --- |
| Programa al robot (`robot-EFC`) | sequence, loop, conditional, function | build a program with blocks to guide a robot on a grid to the goal |
| Arregla el programa (mode of the same game) | debugging | a broken program is given, fix one block |
| Que hace este programa (mode) | tracing | predict the final position or the printed value |
| Bebras-style puzzles (later) | computational thinking without a robot | sorting, patterns, graphs, logic |

Pilot: Programa al robot with the first three bands.

## Levels by age band
| Band | Concepts | Program size |
| --- | --- | --- |
| b56 | forward, turn left and right, collect; icons only, no reading | up to 6 blocks |
| b78 | repeat N times, walls, colored tiles | up to 8 blocks, one loop |
| b910 | nested loops, if/else on tile color, simple functions | up to 12 blocks |
| b1112 | variables and counters, while, parameters, debugging levels | up to 16 blocks |
| b13 and adult | text-like pseudocode (indented, typed or block-assisted), recursion basics | up to 20 lines |

## Engine rules
- The program is a small AST interpreted by our own engine: no `eval`, no `Function`, no user code from storage. Hard step limit (for example 10,000 steps) and call-depth limit, so infinite loops end with a friendly message.
- Levels are data (grid, start, goal, items, allowed blocks, block budget). A breadth-first solver computes the minimum number of blocks; stars come from the budget: 3 stars at the minimum or one above, 2 stars within 1.5 times, 1 star otherwise.
- Every level must pass the solver in unit tests (solvable within budget). Generated levels are filtered the same way.
- Endless mode: seeded procedural levels from templates (paths, loops that fit the shape), validated by the solver; no repeats inside a session.
- Run controls: step, run, speed, reset; the executing block is highlighted; trace is available to screen readers as text ("step 3: forward, now at column 2, row 4").

## Use cases (main flows)
UC-GH-290 first visit with lesson and a guided level; 291 build a program by tapping; 292 run and succeed; 293 run and fail with the failing step shown; 294 infinite loop stopped; 295 hint (next block suggested); 296 keyboard-only block editing (move, delete, insert); 297 level ladder by age; 298 debugging mode; 299 tracing mode; 300 offline play; 301 guest play; 302 stats saved.

## Accessibility
Blocks are buttons with text and icon (never color-only); reordering by drag or by keyboard (select, move up/down); 56 px blocks for `b56`; the grid has a text description; no timer; reading load minimal in `b56` (voice prompts optional via speech synthesis).

## Security
Interpreter is pure and sandboxed by construction; level data is static JSON in the repo; progress stores only numeric stats and a level number. Unit tests include adversarial programs (deep recursion, huge repeat counts).

## Tests
Unit: interpreter semantics, limits, solver, star thresholds, generators; mutation >= 80 %; E2E per use case; axe at three widths; snapshots of one level per band.

## Effort
Interpreter, solver and first 40 levels: L. Debug and trace modes: M. Pseudocode band: M. Bebras-style set: L.

## Open decisions
Whether `b13` uses typed pseudocode or stays with blocks; whether to add a Basque and Spanish keyword set (recommended: only icons and short verbs in the three languages, no English keywords below `b13`).

## Decision 2026-12-19 (Endika): progressive path for kids
One path, no tool change: arrows and icons (b56), blocks with loops (b78 to b910), blocks with a live text view side by side (b1112, the bridge), then typed text (b13 and adult, a small Python-like subset). Our own minimal language with two views (blocks and text) over the same AST, so the child sees the code behind the blocks and moves to text when ready. Blockly is an option for the block editor only if it saves effort; the interpreter stays ours (no eval). Each level is optional and playable at the child's own pace; a child who likes it can jump ahead within the safe step and depth limits.

## Update 2026-12-25: robot v2 (UC-GH-305 to 318)
Research and decisions in `docs/specs/03-programming-research.md`. Built: no home screen (the game opens on a playable level and remembers where the child left off), a levels drawer, the robot as a button, modes Predict, Fix, Complete (PRIMM), Create (maze editor with solver proof and shareable code) and Endless, Use-Modify-Create through "Try this example", read-only Python-like code view with the running line highlighted, a hint ladder (question, structure, block), undo, a fourth band `b1112` with a wall sensor (`if wall ahead`) and `while` blocks (12 designed levels plus seeded corridor levels whose minimal program is proven to use `while`). Still open: variables and counters, parameters, typed pseudocode (`b13`), voice prompts, Bebras-style puzzles, native review of the Basque texts (`docs/review-pending-robot.md`).

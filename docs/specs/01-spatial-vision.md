# Spec 01: Spatial vision

Status: draft. Ids UC-GH-210..249.

## Goal
Train spatial reasoning: mental rotation, symmetry and reflection, counting and viewing cubes, folding and nets, and fitting pieces. Spatial skill predicts later success in maths and science and can be trained; short, frequent practice works better than long sessions.

## Games (one folder each, same engine pattern)
| Game | Skill | Core interaction |
| --- | --- | --- |
| Gira y encaja (`giraEncaja-EFC`) | mental rotation 2D then 3D | pick which shape is the rotated copy; rotate with buttons or arrow keys |
| Cubos (`cubos-EFC`) | isometric stacks | count cubes, pick the top/front/side view, build a stack from views |
| Simetria y espejos (`simetria-EFC`) | reflection, axes | complete the mirror image on a grid; spot the axis |
| Desplegables (`desplegables-EFC`) | nets and folding | which net folds into this cube; which face is opposite |
| Tangram | assembly, area | already proposed (#4 in `docs/new-games.md`), build after the first two |

Pilot: Gira y encaja and Cubos (they share the rendering and the generator).

## Levels by age band
| Band | Gira y encaja | Cubos | Simetria | Desplegables |
| --- | --- | --- | --- | --- |
| b56 | match same shape, flip or not (2 options) | count 2-4 cubes in a row | complete half of a simple figure, vertical axis | none |
| b78 | rotate 90 and 180 degrees, 3 options | count stacks up to 3x3 | vertical and horizontal axis, grid up to 6x6 | none |
| b910 | any 90 degree rotation, distractors are mirror images | pick top/front/side views | diagonal axis, two axes | pick the net of a cube (3 options) |
| b1112 | 3D block figures, two rotation axes | build from three views | symmetry of letters and polygons, count axes | opposite faces, folding with marks |
| b13 and adult | 3D with hidden cubes, 4 options | cross-sections, minimum and maximum cubes | rotational symmetry, tessellation | nets of prisms and pyramids |

## Engine rules
- Everything generated from a seed (SVG, no assets). Difficulty parameters: size, number of options, rotation steps, distractor type, time (off by default).
- Distractors must be provably wrong: unit tests check that exactly one option matches under all allowed transformations and that no distractor is congruent to the answer (property tests with many seeds).
- Mirror distractors only from `b910` (before that, the flip is the lesson).
- Adaptive: three right in a row raises the level inside the band, two wrong lowers it; band comes from `AgeLevel`.
- Points: 1 first try, 0.5 after a hint, 0 otherwise; stars at 90 % and 70 %.

## Use cases (main flows)
UC-GH-210 first visit with lesson; 211 answer correctly; 212 wrong answer with explanation (animation showing the rotation, off with reduced motion); 213 hint (highlight the matching part); 214 keyboard only play; 215 level change by age; 216 endless session with no repeats; 217 offline play; 218 stats saved for a signed-in child; 219 guest play without account.

## Accessibility and limits
- Shapes are distinguished by pattern as well as color; high contrast; large targets.
- Keyboard: arrows move the selection, `R` rotates the preview, `Enter` confirms.
- Every figure has a text description for screen readers where it is possible (cube counts, symmetric yes/no); rotation tasks are inherently visual, state this in the game info and offer the counting and symmetry tasks as alternatives.
- No time pressure by default (spatial anxiety), optional timer from `b1112`.

## Tests
Unit: generator invariants, uniqueness, solver, scoring; mutation >= 80 %; E2E per use case; axe; visual snapshot of one screen per game; performance: generation under 20 ms per item.

## Effort
Pilot of two games: L (shared renderer is most of the work). Each extra game: M.

## Open decisions
Which pilot pair; 3D drawing in SVG isometric only, or canvas with real 3D; include the tangram in the same release.

## Version 2 (built in Gira y encaja)
The pilot grew into one game with ten skills in a learning path, based on `01-spatial-research.md`: hands-on turning, mental rotation 2D and 3D,
mirror versus rotation, views, counting cubes with hidden ones, paper folding and punching, cuts of a stack, nets of a cube and fitting a piece.
Cubos (counting, views, cuts) became skills of the same game instead of a second game; Simetria (axes) and Tangram with triangles are not built.
Use cases UC-GH-210 to 233 in `docs/use-cases/19-spatial.md`. Mastery per skill with spaced review is in `giraEncaja-EFC/engine.js`
(`record`, `mastery`, `recommend`). Basque texts pending review: `docs/review-pending-spatial.md`.

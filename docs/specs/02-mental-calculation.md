# Spec 02: Mental calculation and number sense

Status: v2 built (`calculoMental-EFC`, use cases UC-GH-250..275 in `docs/use-cases/23-calculation.md`, evidence in `02-calculation-research.md`): opens on a question, courses 1 to 6 primary and 1 and 2 ESO (table D1), thirteen tricks (hidden number and hidden step, digit cards, signs and order of operations, compare and true or false, two step word problems, "about how much"), the idea drawn after a miss, level per trick, spaced review of missed questions, daily challenge, number pad on phones. Still open: the hook that feeds `repaso-EFC` (it has fixed decks and no public API, and spec 06 is not built; the game keeps its own review on the device), the exact list of topics per course from the teacher (the table in `data.js` `COURSES` is a proposal), area model and lattice lessons, native review of the Basque texts (`docs/review-pending-calculo.md`). Ids UC-GH-250..289.

## Goal
Teach calculation strategies and number sense, not only drill facts. Existing games practise operations (mathMaster), tables, paths, fractions, clock and money. The gap to confirm in step 0 is explicit strategy teaching ("27 + 19 = 27 + 20 - 1"), estimation, number line, place value and order of operations.

## Step 0: coverage matrix (before any code)
Read the levels of mathMaster, tableMaster, calcPath, fractions, clock and monedas and produce `docs/specs/02-coverage-matrix.md`: rows = skills by band, columns = existing games, cells = covered, partial, missing. Only the missing cells become new content. This avoids duplicating what exists. Do not assume the gaps listed below until the matrix confirms them.

## Candidate new content
| Skill | Bands | Interaction |
| --- | --- | --- |
| Make ten / twenty, number bonds | b56, b78 | tap pairs, build with ten-frames |
| Doubles, near doubles, halves | b78 | choose the strategy then answer |
| Compensation and decomposition (27+19, 98-46) | b78, b910 | worked example, then same pattern with new numbers |
| Number line placement and estimation | b78 to b1112 | drag a marker, graded by relative error |
| Place value and rounding | b910 | build numbers from digit cards |
| Multiply and divide by 10, 100, 1000; by 5, 9, 11 | b910, b1112 | strategy card then drill |
| Fractions, decimals and percentages in the head (10 %, 25 %, 50 %) | b1112, b13 | convert and compare |
| Order of operations, powers, roots, proportions | b13, adult | step by step expression builder |
| Word problems with one hidden step | all, graded | read, choose operation, answer; reading load kept low for b56 |

Cooperative mode (proposal #8): two players, one device, a shared target and a shared bar; each turn alternates; no one is eliminated.

## Engine rules
- Generation from seed with explicit strategy tags per item, so feedback names the strategy used ("add 20 and subtract 1").
- Learn-first lesson per strategy (3 solved examples that then leave the pool).
- Items are validated by an independent evaluator in unit tests (the engine never trusts its own generator).
- Estimation scoring: relative error bands, never exact match.
- SRS hook: strategies the child misses feed `repaso-EFC`.
- Integer arithmetic only where possible (cents-style) to avoid float errors; decimals as scaled integers.

## Use cases (main flows)
UC-GH-250 pick a strategy lesson; 251 solve with the strategy; 252 wrong answer explained by strategy; 253 estimation on the number line; 254 cooperative round; 255 band-based content; 256 repaso hook; 257 keyboard-only; 258 guest play; 259 stats saved.

## Accessibility
Numbers read by screen readers as numbers; no drag-only interaction (number line has keyboard step buttons); no timers by default; dyscalculia-friendly options: bigger digits, ten-frames and number line always available, no penalty for hints. This links to spec 04 support settings.

## Tests
Unit: generator vs evaluator over many seeds, strategy tags, scoring; mutation >= 80 %; E2E per use case; axe at three widths.

## Effort
Matrix: S. First two strategy games: M each. Cooperative mode: M.

## Open decisions
Whether strategy teaching becomes new games or a new mode inside mathMaster; which course levels count as "covered" by the matrix.

## Decision 2026-12-19 (Endika): teaching methods
Teach first, then practise. Each method is a short visual lesson ("help") that stays available during practice; the practice itself is pure mental calculation, endless and generated, with paper allowed. Adopted:
1. Friends of 10 and 100 with ten-frames (number bonds). Base of mental addition and subtraction.
2. Mental strategies: compensation, doubles and halves, decomposition. Strategy tags in feedback.
3. Area model for multiplication and the lattice (celosia) method: visual and fun, as an optional lesson.
4. Cuisenaire rods and abacus (soroban) as virtual manipulatives: "see it" tools shown as help, never required.
Rejected for now: Singapore bar model method.
Pending: confirm which method the Salesianos school uses (possibly ABN, open algorithms based on numbers). If it is ABN, add it as a lesson aligned with the school, so home practice matches class. Ask the school or the teacher before building.
Rule: lessons are help, not a gate. A child can skip straight to practice.

## Update 2026-12-19: the school method is Innovamat
The Salesianos school uses Innovamat (commercial maths programme). Consequences:
- Do not copy or adapt its materials, activities, texts or images: they are licensed content. All our content is original.
- We can align with what any school programme teaches in each course (topic order, strategies, manipulatives) so home practice supports class. The list of topics per course is requested from the teacher or taken from the family's own copy of the course plan, never scraped.
- Do not use the name "Innovamat" in the product or in the app store text (trademark). Say "compatible con lo que se trabaja en clase" at most, after checking with the owner.
- Practical order: ask the teacher which strategies and manipulatives the course uses this term, then adjust the lesson list (friends of 10, doubles, compensation, area model, rods) and the age-band mapping in `05-course-age-table.md`.

### Methodology to imitate (public descriptions of the Innovamat approach, ideas only, no content)
Sources: Innovamat public pages and ebook "Operaciones basicas" (blog.innovamat.com), course summaries 2 and 3 EGB (about.innovamat.com), middle school page (innovamat.com/en/middle-school/). Not verified against the full white paper (Innovamat 2024, not read).
- Four phases per concept: manipulate, represent, abstract, systematise (concrete, representation, abstract).
- Mastering a basic operation means understanding its meaning and knowing strategies, not only applying the algorithm.
- Strategies seen in course material: jumps on the number line, decomposition that leads to the standard algorithm, estimation next to exact calculation, deriving unknown facts from known ones.
- How we apply it: each skill has a lesson in three steps (see it with virtual objects, draw or build it on a number line or ten-frame, then do it with numbers), then endless mental practice with the hint always available. Strategy tags in feedback follow the same names.
- Independent evaluation of the programme is inconclusive on causal effect (Rev. Investigacion Educativa, Murcia), and some academics criticise pure discovery learning: so lessons are guided with worked examples, not only free discovery.

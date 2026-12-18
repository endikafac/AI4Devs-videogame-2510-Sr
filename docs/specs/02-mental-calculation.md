# Spec 02: Mental calculation and number sense

Status: draft. Ids UC-GH-250..289.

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

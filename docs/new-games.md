# New game proposals

Rules for every game: random, varied and endless; learn-first lesson; no repeats inside a session; mobile-first with 44 px targets (56 px for young children); WCAG 2.2 AA; es/en/eu at minimum; engine as a pure UMD module with seeded RNG so it can be unit tested and mutation tested; progress per child profile through `updateGameStats` with numeric fields only; SRS hook into `repaso-EFC`; use case file and e2e test with axe.

Effort: S = about 1 day, M = 2 to 3 days, L = 4+ days (including tests and use cases).

## Already built (pilots)

| Game | Source | State |
| --- | --- | --- |
| Ortografia (`ortografia-EFC`) | Jakin-mina `orto-data.js` and rules | built, 81.5 % mutation on the engine |
| Dictado (`dictado-EFC`) | Jakin-mina orthography data, Web Speech API | built, 89.8 % mutation on the engine |
| Ordena la frase (`ordenaFrase-EFC`, proposal 2) | curated sentences, es/en/eu, several valid orders | built (use cases UC-GH-190 to 197); mutation score in the audit notes; Basque sentences need native review |
| Ahorcado / Hitzak asmatu (`ahorcado-EFC`) | proposal 1; vocabMaster packs (es, en) and euskera-EFC vocabulary (eu), exported by `scripts/export-ahorcado.mjs` | built, use cases UC-GH-170 .. UC-GH-176 in `docs/use-cases/14-ahorcado.md`; Basque set is small (54 words, 6 topics) and unreviewed |
| Gira y encaja / Biratu eta doitu (`giraEncaja-EFC`, spec 01 pilot) | figures generated from rules (no data of figures), isometric SVG from `platform/kit/iso.js`, es/en/eu, six age bands | built (use cases UC-GH-210 to 219 in `docs/use-cases/19-spatial.md`); engine unit, property and mutation tested; Basque texts need native review |
| Cálculo mental / Buruko kalkulua (`calculoMental-EFC`, spec 02 pilot) | questions generated from rules and a seed with strategy tags, independent evaluator in the tests, es/en/eu, six age bands, nine courses, thirteen tricks | built, v2 (use cases UC-GH-250 to 275 in `docs/use-cases/23-calculation.md`; opens on a question, courses 1 primary to 2 ESO, thirteen tricks, pictures of the idea, spaced review, daily challenge); engine unit tested (57 tests, coverage 99.6 % lines, 96.1 % branches; mutation score 97.5 % on the v2 review, picture and session code, the v2 trick builders were not mutation tested); Basque texts need native review; feeding `repaso-EFC` is not done |
| Snake (`snake-EHS`, rebuilt) | seeded pure engine (`engine.js`), three modes (classic with rocks, levels, lives and power-ups; calculation by age band with an independent solver; words in es, en and eu), endless and 60 s variants, swipe, keys and a big pad, es/en/eu | built (use cases UC-GH-600 to 620 in `docs/use-cases/24-snake.md`); engine unit and property tested; Basque texts and words need native review (`docs/review-pending-snake.md`) |
| Monedas y compras (`monedas-EFC`, proposal 3) | rules generated in cents (no data file), es/en/eu, six levels from whole euros to decimals | built (use cases UC-GH-200 to 208); engine unit tested and mutation tested; Basque texts need native review |
| Programa al robot (`robot-EFC`, spec 03 pilot) | own AST interpreter and breadth-first solver, 41 hand designed levels plus seeded endless levels, es/en/eu, bands b56, b78, b910 | built (use cases UC-GH-290 to 304 in `docs/use-cases/18-programming.md`); debugging and prediction modes and bands b1112 and up are open; Basque texts need native review |
| Arkanoid (`arkanoid-CSM`, v2) | brick breaker with four modes (classic with 15 designed levels then endless, multiples and tables, sums, 60 seconds), seeded engine, power-ups, es/en/eu, bands b56 to adult | built (use cases UC-GH-630 to 650 in `docs/use-cases/25-arkanoid.md`); engine unit and property tested (coverage over 99 % lines), real touch and keyboard e2e; Basque texts need native review (`docs/review-pending-arkanoid.md`) |

Basque content in both is thin (17 words per game) and needs native review and more data.

## Proposals

| # | Game | Age | Skill and curriculum link | Reuses | Effort |
| --- | --- | --- | --- | --- | --- |
| 1 | Ahorcado / Hitzak asmatu (built) | 6+ | vocabulary and spelling in es/en/eu | vocabMaster data, Jakin-mina English sets (needs a content export) | S |
| 2 | Ordena la frase (built, see above) | 7+ | syntax: word order in es/en/eu; links to Nor-Nori-Nork | euskera-EFC rules, Jakin-mina sentence-order data | M |
| 3 | Monedas y compras (built, see above) | 7+ | money, change, decimals | calcPath engine (arithmetic), clock-style lesson flow | M |
| 4 | Geometria con piezas | 7-12 | tangram, area, perimeter, symmetry | nonogram grid renderer | M |
| 5 | Linea del tiempo | 9+ | ordering history and science events; drag and drop with keyboard alternative | repaso SRS | M |
| 6 | Programa al robot | 6-12 | sequences, loops, conditionals (pre-coding) | sudokuKids level ladder pattern | L |
| 7 | Ciencia: clasifica | 7-12 | classify animals, states of matter, body systems | tablaPeriodica content and tone | M |
| 8 | Calculo cooperativo | 6+ | two players on one device, shared goal, mental arithmetic | mathMaster question engine | M |
| 9 | Lectura en voz alta | 6-9 | fluency with speech recognition (optional, local only) | readingCoach texts | L (privacy review first: no audio leaves the device) |
| 10 | Mapas del tesoro | 8-12 | map reading, coordinates, cardinal points | mapas-EFC data | M |

Recommended next three: 1 (cheap, high reuse, completes the Jakin-mina port), 2 (Basque and English syntax gap), 3 (daily-life maths).

## Data and quality

- Content stays owned by its source (Jakin-mina for ported material). `scripts/export-jakinmina.mjs` generates data files with a `GENERATED` header; never edit them by hand.
- Basque text written by an AI needs a native review before it is shown as fact.
- Each game ships with: `docs/use-cases` entry, unit tests of the engine, mutation score of at least 80 % on the engine, e2e by use case, axe at 320 px.

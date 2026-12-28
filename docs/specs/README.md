# Game specifications (draft for review)

Status: draft, 2026-12-18. Nothing here is built. Each spec ends with the open decisions the owner has to take.

| Spec | Area | Why it is new |
| --- | --- | --- |
| [01-spatial-vision.md](01-spatial-vision.md) | rotation, symmetry, cubes, nets, tangram | no game covers it today |
| [02-mental-calculation.md](02-mental-calculation.md) | strategies, number sense, estimation, cooperative mode | mathMaster, tableMaster, calcPath, fractions, clock and monedas drill operations; none teaches strategies |
| [03-programming.md](03-programming.md) | sequences, loops, conditionals, debugging | no game covers it today |
| [04-reading-support.md](04-reading-support.md) | phonological practice and reading presentation support (dyslexia) | ReadingCoach, Ortografia and Dictado exist, but no structured sound and syllable practice and no presentation options |
| [05-course-age-table.md](05-course-age-table.md) | course to age-band table (decision D1) | routing between Jakin-mina courses and Games Hub bands |
| [06-learning-record.md](06-learning-record.md) | per-user history, mastery and non-repeating practice (all products) | no history of what each user did; random content ignores what was done well |

## Where things live (answer to "do the games move to Jakin-mina?")

No. Federation stays as decided in `docs/adr/0001-federate-jakinmina.md`:

| Concern | Lives in | Notes |
| --- | --- | --- |
| Accounts, family, child profiles, PIN, classes, erasure | Games Hub | Jakin-mina keeps no accounts by design; it can link to them through the popup bridge (ADR 0003) |
| Existing games (26 folders, one is only a redirect) | Games Hub | nothing is removed or moved |
| Game engines (rules, levels, scoring), tested and mutation-tested | Games Hub repo, UMD files | single source of truth |
| Course-organised study content and audio | Jakin-mina | 16,600 mp3 files already there |
| Age/course routing ("what appears for this child") | one JSON table, read by both sites | see decision D1 |
| Native ports of small engines inside Jakin-mina | Jakin-mina, copied by an export script | engine only, UI uses Jakin-mina `kit.js`, no platform dependencies |

Moving the games and the accounts into Jakin-mina would mean rebuilding auth, Firestore rules, the family model, consent, erasure and the games' tests there, and giving up Jakin-mina's "no accounts" promise. Not recommended.

## Common rules for every new game (from the pilots)

- UMD `engine.js` with seeded `platform/kit/random.js`, no DOM; unit tests with coverage gate 83/85 and Stryker >= 80 %.
- Endless, random and varied; learn-first lesson; no repeats inside a session; `?seed=` reproduces a session.
- Age bands as in `platform/agelevel.js`: `b56, b78, b910, b1112, b13, adult`.
- Interface es/en/eu (other languages fall back to Spanish); Basque flagged for native review.
- Keyboard and touch, 44 px targets (56 px under 8 years), `prefers-reduced-motion`, no color-only feedback, timers off by default, WCAG 2.2 AA with axe at 320/768/1280.
- No personal data beyond numeric stats through `updateGameStats`; no free text stored.
- Use cases in `docs/use-cases/` before code. Ids reserved: UC-GH-210..249 spatial, 250..289 calculation, 290..329 programming, 330..369 reading support.
- E2E per use case, Lighthouse budget, content checks (solvability, uniqueness) as unit tests.

## Suggested order

1. Reading support presentation options (cheap, platform-wide, benefits every game) and the Jakin-mina age routing table.
2. Programming "Programa al robot" pilot (largest gap, solver gives provable stars).
3. Spatial "Gira y encaja" and "Cubos".
4. Mental calculation after the coverage matrix of the six existing maths games (step 0 of spec 02).
5. Phonological practice game (needs audio decision, see spec 04).

## Decisions for the owner

- D1: course to age-band table (Jakin-mina courses 1-6, ESO, Bachillerato to `b56..b13`). It decides what each child sees.
- D2: which of the four areas to build first and which levels to include in the first release.
- D3: reading support is a per-player setting that a guardian or teacher switches on (recommended), not a diagnosis flag. See spec 04.
- D4: audio for phonological practice: recorded (Jakin-mina mp3), browser speech synthesis, or both.
- D5: native review of Basque for all new texts.

# Games (UC-GH-100 .. UC-GH-130)

One section per game folder. Every game is played anonymously, on a phone first (320 px up to desktop), inside the common platform header (language, settings, sound), with progress kept locally for guests and in the cloud for signed-in profiles.

Common rules for all games (cross-cutting cases at the end):

- **Language switch (es, en, eu):** the platform language (`games_hub_language`) is applied on load and when changed; games with their own i18n file (`i18n.js`, `dyn.js`, `learn.js`) re-render. `gl`, `ca` and `fr` fall back where a game has no translation. Snake, Arkanoid and the periodic table do not translate game text through the platform (see issues).
- **Wrong answer:** feedback is gentle and explains why ("the why" box, hint text, correct word named); never a harsh sound or a score penalty beyond the lesson rules.
- **Level unlock:** levels or units unlock in order after finishing the previous one with at least one star; locked dots are not clickable.
- **Empty and error states:** no progress shows only the first level open; a failed data file load shows a message and a way back; no uncaught exceptions.

Columns used below: **Main** (main flow), **Alt** (alternative flows), **Err** (error and empty states), **Test**.

## UC-GH-101 Camino del Cálculo (`calcPath-EFC`)
- **Main:** home shows 14 lessons on a path (`.cp-dot`); only the first is open. Choose a lesson, answer 10 exercises (type, missing number, choice, visual, compare, true/false, build) with 3 hearts; finish with up to 3 stars; the next lesson unlocks.
- **Alt:** grade question and practice setup (`cp-setup`); place test (`cp-m-place`); mistakes come back at the end of the lesson; help button.
- **Err:** losing all hearts ends the lesson ("out of hearts", try again); no progress opens only lesson 1.
- **Test:** `tests/front/pages.test.mjs` (F-CALC), `tests/front/calcpractice.test.mjs`, e2e load UC-GH-100.

## UC-GH-102 Aprende la Hora (`clock-EFC`)
- **Main:** units on a path (`.ck-dot[data-unit]`: hours, set hours, half, quarter, five minutes, words, plus, duration). A short lesson with a draggable clock first, then 8 questions (read, say, hear, pick, type, set the hands, match).
- **Alt:** skip the lesson; help button reopens it; speed round.
- **Err:** a wrong answer shows the boxed "why"; streak resets.
- **Test:** `tests/e2e/play.spec.mjs` (UC-GH-102), `tests/front/dynamic-b.test.mjs`, `tests/front/learnfirst.test.mjs`.

## UC-GH-103 Lectura Guiada (`readingCoach-EFC`)
- **Main:** first visit asks the age (`rd-age`) and optional interests; then choose a book or text, read aloud with karaoke highlight, measure speed, breathing at commas and full stops.
- **Alt:** shelf of books vs list of texts; settings; interests panel.
- **Err:** age field validation (`rd-age-err`); texts that fail to load show a fallback list (`rd-fallback`).
- **Test:** `tests/front/reading.test.mjs`, e2e load.

## UC-GH-104 Fracciones con Pizza (`fractions-EFC`)
- **Main:** units on a path (equivalents, add, mixed, number line, quantities, mixed numbers, decimals); a live pizza widget lesson, then questions.
- **Alt:** mini game (`fr-mini`); skip lesson; help.
- **Err:** wrong answer shows an explanation with the pizza; locked units are disabled.
- **Test:** `tests/front/learnfirst.test.mjs`, e2e load.

## UC-GH-105 Memoria de Parejas (`memory-EFC`)
- **Main:** home (path of levels, timed switch) > start > short lesson (can be skipped) > flip two cards at a time; match all pairs for 3 stars.
- **Alt:** timed mode (countdown); combo flash after two pairs in a row; help sheet (Escape closes it).
- **Err:** a mismatch shows an explanation of why the cards differ (`#mm-why`) and flips back after a moment.
- **Test:** `tests/e2e/play.spec.mjs` (UC-GH-105), `tests/front/dynamic-b.test.mjs`, `tests/front/learnfirst2.test.mjs`.

## UC-GH-106 MathMaster (`mathMaster-EFC`)
- **Main:** login screen (profiles or "play as guest") > choose operation (add, subtract, multiply, divide, tables, holes) > level (10) > number of questions > answer by keypad, balloons or drag into a hole; results screen with stars, XP and achievements.
- **Alt:** pause, quit, stats and achievements buttons; speak the question; hint text after a miss; three misses reveal the answer.
- **Err:** wrong answer shows an incorrect message and a hint; Google sign in unavailable keeps the guest button.
- **Test:** `tests/e2e/play.spec.mjs` (UC-GH-106), `tests/front/dynamic-a.test.mjs`.

## UC-GH-107 TableMaster (`tableMaster-EFC`)
- **Main:** home with learn (multiply, divide), practice (multiply, divide) and the full table > drill a chosen table (chips 1 to 10) > 10 questions by keypad, grid of tiles or speed round > result with 3 stars.
- **Alt:** learn slides with previous and next, an example button and a division checker; review box of failed facts.
- **Err:** a wrong answer shows the worked solution (`.tm-fb-worked`); the first visit shows the guest notice.
- **Test:** `tests/e2e/play.spec.mjs` (UC-GH-107), `tests/front/tables-learn.test.mjs`, `tests/front/dynamic-a.test.mjs`.

## UC-GH-108 WordSearch (`wordSearch-EFC`)
- **Main:** choose a category and one of 30 levels (grid grows from 8 to 18) > find the listed words by dragging or with the keyboard > results with stars.
- **Alt:** hint button, stats, achievements, keyboard help, screen reader announcements (`ws-sr-announce`).
- **Err:** loading state while the words load; quit returns to home.
- **Test:** e2e load; `tests/front/dynamic-*.test.mjs` (labels).

## UC-GH-109 Crucigrama (`crossword-EFC`)
- **Main:** choose a category and level > generated crossword > select a clue, type letters > check word or all > score and time.
- **Alt:** hint, reveal, tabs across and down, keyboard help.
- **Err:** a wrong letter is marked only when checking; reveal costs points.
- **Test:** e2e load.

## UC-GH-110 TypeMaster (`typingMaster-EFC`)
- **Main:** pick age and level > type the displayed text, live WPM and accuracy > results.
- **Alt:** lessons, rain mini game, mistakes mini game, home keyboard hint; typing language follows the platform language.
- **Err:** wrong keys are marked and counted in accuracy.
- **Test:** e2e load, `tests/front/dynamic-a.test.mjs`.

## UC-GH-111 Nor-Nori-Nork (`euskera-EFC`)
- **Main:** grammar mode (level grid, case buttons, collapsible theory) or vocabulary mode (topics with word panel) > questions with feedback and next button > results.
- **Alt:** language switch es/eu changes the explanations; case round.
- **Err:** a wrong answer explains the case; no topic chosen shows the topic list.
- **Test:** e2e load, `tests/front/dynamic-c.test.mjs`.

## UC-GH-112 VocabMaster (`vocabMaster-EFC`)
- **Main:** choose language and mode, pick a pack (`.vm-pack`) > study cards that flip (word, meaning, example) > guided check of 3 questions > quiz > end with stars and a list of words to review.
- **Alt:** skip the study; listen button; UI also in French.
- **Err:** a wrong answer names the right word and shows the example, then asks to try again.
- **Test:** `tests/e2e/play.spec.mjs` (UC-GH-112), `tests/front/learnfirst2.test.mjs`, `tests/front/dynamic-c.test.mjs`.

## UC-GH-113 Irregular Verbs (`englishVerbs-EFC`)
- **Main:** tabs table, groups and levels > search verbs, open a lesson, then play by group or level with streak and progress bar.
- **Alt:** mode group vs grid; help and sound.
- **Err:** wrong form shows the correct three forms; empty search shows no rows.
- **Test:** e2e load, `tests/front/dynamic-a.test.mjs`.

## UC-GH-114 Mapas y Geografía (`mapas-EFC`)
- **Main:** choose a map (Spain, world) > difficulty and mode > find regions on an SVG map with zoom and search > end screen with mistakes.
- **Alt:** learn mode, timer mode, sound, hint, legend.
- **Err:** map data loads lazily (`mp-loading`); a wrong tap shows a toast and the right name.
- **Test:** `tests/front/mapas.test.mjs`, e2e load.

## UC-GH-115 Snake (`snake-EHS`)
- **Main:** start overlay > swipe or arrow keys (touch pad on phones) > eat to grow > game over overlay with score and "again" or "hub".
- **Alt:** pause overlay, background selector, best score kept locally.
- **Err:** game over on wall or self collision; the page has no visible `h1` text (hidden heading only).
- **Test:** e2e load.

## UC-GH-116 Tabla periódica (`tablaPeriodica-EFC`)
- **Main:** hub lab tile > choose es or eu > table with 118 elements, quiz, secrets and learn pages.
- **Alt:** the platform language switch navigates between `/es/` and `/eu/` folders.
- **Err:** unknown language falls back to Spanish.
- **Test:** `tests/front/pages.test.mjs` (F-PT-LANG), e2e load of the landing page.

## UC-GH-117 Sudoku Infantil (`sudokuKids-EFC`)
- **Main:** 20 levels; first visit shows a lesson (4x4 with animals), then play with a symbol palette; stars at the end; level 2 unlocks.
- **Alt:** hint, undo, erase, notes, keyboard digits, mistakes toggle; age band decides the open levels (b56 only level 1).
- **Err:** a wrong symbol is flagged gently ("almost"); no progress opens only level 1.
- **Test:** `tests/e2e/play.spec.mjs` (UC-GH-117), `tests/front/sudoku.test.mjs`. **Not linked from the hub** (see issues).

## UC-GH-118 Pixel Detective (`nonogram-EFC`)
- **Main:** 24 levels (5x5, 8x8, 10x10), lesson, fill or mark cells guided by number clues, album of revealed pictures.
- **Alt:** age selection, hints, why box, fill and mark modes.
- **Err:** too many mistakes shows a counter and the explanation.
- **Test:** `tests/front/nonogram.test.mjs`. **Not linked from the hub** (see issues).

## UC-GH-119 GeoQuiz (`geoQuiz-EFC`)
- **Main:** the page announces that GeoQuiz is now Mapas and redirects.
- **Test:** e2e load. **Not linked from the hub.**

## UC-GH-120 Arkanoid (`arkanoid-CSM`)
- **Main:** stand-alone canvas page, no platform header, score only.
- **Err:** no language support, no progress. **Not linked from the hub.**
- **Test:** e2e load.

## UC-GH-130 Cross-cutting game cases

- **Language switch es/en/eu inside a game:** the platform language persists into every game (`tests/e2e/platform.spec.mjs` UC-GH-108).
- **No console errors, no page scroll at 320x640, 768x1024, 1280x800:** `tests/e2e/games.spec.mjs` (UC-GH-100), 3 viewports for every folder.
- **Analytics:** one anonymous event per session, none with Do Not Track (UC-GH-91).

## Known issues found by the e2e suite

See the tables below, refreshed from `tests/e2e/axe-report.json` (axe wcag2a, wcag2aa, wcag22aa at 390 px).

### Open defects (tests marked `test.fail()`, they turn red when fixed)

| Id | Defect | Where | Test |
|---|---|---|---|
| K-01 | The periodic table lab tile is 352 px wide at a 320 px viewport and scrolls the hub page horizontally by 32 px | `index.html` `.tile.lab` | UC-GH-01 hub at 320x640 |
| K-02 | Chips (34 to 40 px high), `.hub-btn` (40 px) and the settings button (40x40) are under the 44 px touch target | hub at 320 px | UC-GH-05 |
| K-03 | `<html lang>` stays `es` after a reload or on another page while `PlatformI18n.currentLanguage` is `en-US` or `eu-ES` (WCAG 3.1.1 Language of Page); it is only set right after the click | `platform/i18n-platform.js` or `platform-header.js` | UC-GH-04 `<html lang>` after reload |
| K-04 | Games not linked from the hub: `sudokuKids-EFC`, `nonogram-EFC`, `geoQuiz-EFC` (redirect page), `arkanoid-CSM`. Kept in an allow-list in `hub.spec.mjs`; a new folder without a card fails the test | `index.html` `GAMES` | UC-GH-01 |

### Known accessibility issues (axe wcag2a, wcag2aa, wcag22aa, 390 px, serious or critical)

Listed in `tests/e2e/axe-known.json`; the test fails on any new serious or critical rule. Full data (with every selector) is in `tests/e2e/axe-report.json`.

| Rule | Impact | Pages and selectors |
|---|---|---|
| `color-contrast` | serious | `index.html` (`a[href$="entrar.html"]`, `.chip[data-v="all"][data-g="cat"]`); `crossword-EFC` (`#cw-start-btn`); `englishVerbs-EFC` (`#ev-tabBtn-tabla`); `mathMaster-EFC` (`#platform-game-name`, `button[data-operation="potencias"] > .op-symbol`, `#level-description`); `tablaPeriodica-EFC` (`section:nth-child(1) > h2` and links); `tableMaster-EFC` (`#guest-notice`); `typingMaster-EFC` (`#ty-lang-info`, `.selected`, `#ty-age-hint`); `vocabMaster-EFC` (`#vm-langs > .vm-chip`); `wordSearch-EFC` (`strong`, `#ws-start-btn`) |
| `aria-progressbar-name` | serious | `repaso-EFC` (`.rp-deck > .rp-prog[role="progressbar"]`, one per deck) |
| `label` | critical | `crossword-EFC` (`#cw-hidden-input`) |
| `aria-required-children` | critical | `typingMaster-EFC` (`#ty-level-grid`) |

Touch targets under 44 px in every game at 320 px are written to `tests/e2e/.out/touch-targets.json` on each run (report only).

# Hub and navigation (UC-GH-01 .. UC-GH-06)

Source: `index.html` (catalogue `GAMES`, filters, daily challenge), `platform/platform-header.js`, `platform/nav.js`, `platform/i18n-platform.js`.
Actor for all cases: **Player** (guest, child or adult), unless stated.

## UC-GH-01 Browse the hub and open a game

- **Preconditions:** none. Anonymous play needs no account.
- **Main flow:** 1. The hub shows the greeting, the daily challenge, filters and one card per game (`.tile[data-id]`). 2. The player taps a card. 3. A splash with the app icon appears at once (`platform/nav.js`) and the game page opens. 4. The hub remembers the game (`games_hub_last`) and shows "continue" next time.
- **Alternative flows:** a) The periodic table card is a "lab" tile with four links (table, quiz, secrets, learn) in `es` or `eu`. b) Profile mode: a child profile only sees kids games, an adult profile also gets a "for you" row. c) Tapping a card three times quickly navigates once.
- **Error flows:** a) A game folder with no card is unreachable from the hub (see known issue in `11-games.md`). b) A link that returns 404 is a defect.
- **Acceptance criteria:** every card has a title, description and accessible name; every card href returns 200; no console errors; no horizontal page scroll at 320, 768 and 1280 px.
- **Tests:** `tests/e2e/hub.spec.mjs` (UC-GH-01), `tests/front/nav.test.mjs`, `tests/front/pages.test.mjs`.

## UC-GH-02 Search, filter and favourites

- **Main flow:** type in the search box (`#hub-q`), or tap an audience chip (kids, teens, adults) or a topic chip (math, language, science, geography, reflexes, favourites). The grid is filtered in the browser. A star on a card toggles a favourite stored in `games_hub_favs`.
- **Alternative flows:** filters persist (`games_hub_f_aud`, `games_hub_f_cat`); clearing the search restores all cards; the favourites chip with no favourites explains how to add one.
- **Error flows:** a search with no match shows `#hub-none` ("no games with that filter"); blocked storage degrades to no persistence without errors.
- **Acceptance criteria:** filtering reduces the card count; empty result message is visible; a favourite survives a reload; the star keeps focus after toggling.
- **Tests:** `tests/e2e/hub.spec.mjs` (UC-GH-02), `tests/front/pages.test.mjs` (F-HUB).

## UC-GH-03 Daily challenge and streak

- **Main flow:** the hub picks one game per day (`dailyGame()`, rotating through the games that fit the profile mode). The player taps "Accept the challenge", plays, and the card becomes "done". Playing on consecutive days raises the streak counter.
- **Alternative flows:** the lab tile is never the challenge; the streak resets after a missed day.
- **Error flows:** none visible to the player (state is local, `games_hub_streak`, `games_hub_daily_done`).
- **Acceptance criteria:** the card links to an existing page; "done" text shows after playing it.
- **Tests:** `tests/e2e/hub.spec.mjs` (UC-GH-03), `tests/front/pages.test.mjs`.

## UC-GH-04 Switch language (es, en, eu, gl, ca, fr)

- **Main flow:** open the settings (`#platform-settings-btn`), tap a language pill (`.lang-pill[data-lang]`). The page text changes at once, `<html lang>` is updated and `games_hub_language` is stored. Every game reads the same language.
- **Alternative flows:** the periodic table navigates to `/es/` or `/eu/` folders by language; `gl`, `ca` and `fr` fall back to Spanish content in games that have no translation yet.
- **Error flows:** unknown stored language falls back to Spanish.
- **Acceptance criteria:** choice survives reload and navigation to a game; heading text changes; no console errors.
- **Tests:** `tests/e2e/platform.spec.mjs` (UC-GH-04, UC-GH-108), `tests/front/pages.test.mjs` (F-LANG).

## UC-GH-05 Header, settings and touch targets

- **Main flow:** every page except the stand-alone Arkanoid has the common top bar (`#platform-header`) with the game name, language pills, settings, sound and the install row.
- **Acceptance criteria:** the settings button is not covered by other elements; primary controls are at least 44 px at 320 px.
- **Known issue K-02:** at 320 px the settings button (40x40), chips (34 to 40 px high) and `.hub-btn` (40 px) are under 44 px. The e2e test is marked `test.fail()` until fixed.
- **Tests:** `tests/e2e/hub.spec.mjs` (UC-GH-05), `tests/e2e/a11y.spec.mjs` (touch target report for all games, `.out/touch-targets.json`).

## UC-GH-06 Accessibility baseline (WCAG 2.2 AA)

- **Main flow:** axe-core runs with tags `wcag2a`, `wcag2aa`, `wcag22aa` on the hub, the privacy page and the start screen of every game at 390 px.
- **Acceptance criteria:** zero serious or critical violations; moderate and minor ones are tracked in `tests/e2e/axe-report.json` and listed under "Known accessibility issues" in `11-games.md`.
- **Tests:** `tests/e2e/a11y.spec.mjs`.

## Known layout issue K-01

At 320 px the periodic table lab tile (`.tile.lab`) is 352 px wide and scrolls the whole hub page horizontally by 32 px. The e2e test for the hub at 320x640 is marked `test.fail()` until fixed.

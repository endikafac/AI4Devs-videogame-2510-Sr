# Daily review, spaced repetition (UC-GH-50 .. UC-GH-54)

Source: `repaso-EFC/index.html`, `repaso-EFC/*.js`, `platform/srs.js` (Leitner boxes).

Rules: box 0 is new or failed (due now); boxes 1 to 5 are due after 1, 3, 7, 16 and 35 days (`INTERVALS`). A right answer moves up one box (max 5); a wrong one goes back to box 0 and is asked again in the same session.

## UC-GH-50 Start the daily review

- **Actor:** Player. **Main flow:** home shows the plan (`#rp-plan`), the decks (`#rp-decks`) and the daily goal ring > "Start" > cards due today are asked one by one with a progress bar.
- **Alternative flows:** add a new deck (tables, verbs, capitals, elements); study mode (`#rp-study`) shows cards with previous and next.
- **Error flows:** nothing due: friendly "all done for today" state; no deck selected: start is disabled with an explanation.
- **Acceptance criteria:** cards due are never asked twice in a row unless failed.
- **Tests:** `tests/unit` (srs), `tests/front/dynamic-b.test.mjs` (DYN-REPASO).

## UC-GH-51 Answer a flash card

- **Main flow:** flip the card, swipe right (I knew it) or left (not yet), or use the buttons. A right answer shows an effect and raises the streak; a left swipe shows the answer large.
- **Acceptance criteria:** the daily goal counts the card; keyboard users can answer without swiping.
- **Tests:** `tests/front/dynamic-b.test.mjs`.

## UC-GH-52 Finish the session

- **Main flow:** the end screen shows stars, stats, daily goal and the mistakes list (`#rp-mistakes`); "More" continues, "Back" returns home.
- **Tests:** `tests/front/dynamic-b.test.mjs`.

## UC-GH-53 Progress per profile

- **Main flow:** SRS state is stored per user and child (`repaso_meta_<id>`), so each child has their own boxes.
- **Tests:** `tests/unit`.

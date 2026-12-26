# Progress panel (UC-GH-40 .. UC-GH-43)

Source: `progreso.html`, `platform/progress-panel.js`, `docs/cuenta-familiar.md` (Panel de progreso).

## UC-GH-40 See what the children are learning

- **Actor:** Adult (owner or guardian). **Preconditions:** signed in, at least one child.
- **Main flow:** open `progreso.html` > per child: days played, games played, minutes, per game progress in plain words, what goes well, what to reinforce, and a weekly sentence with a suggestion.
- **Alternative flows:** a child with no activity shows an encouraging empty state; progress that only exists on another device says so.
- **Error flows:** not signed in: asks to sign in; cloud read error: message and retry, no stack trace.
- **Acceptance criteria:** only children are read, never other adults; no grades or rankings; stored text is rendered with `textContent`.
- **Tests:** `tests/front/progress.test.mjs`, `tests/front/puzzles-progress.test.mjs`, `tests/unit`.

## UC-GH-41 Guardian with role view

- **Main flow:** a `view` guardian opens the same panel read-only.
- **Tests:** `tests/front/progress.test.mjs`.

## UC-GH-42 Offline panel

- **Main flow:** `progreso.html` is pre-cached by the service worker; local progress still shows offline.
- **Tests:** manual (not covered by e2e).

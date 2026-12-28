# New game: Monedas y compras / Dirua eta erosketak (UC-GH-200 .. UC-GH-208)

Money practice in euros for ages 7 and up (`monedas-EFC`): recognise coins and notes, count them, pay an exact price, add the prices
of a shopping list and give change. The common rules of `12-new-games.md` apply (learn first, random, varied and endless, no repeats
inside a session, per-profile progress, 44 px targets, axe clean). The interface is in Spanish, English and Basque (it follows the
platform language; gl, ca and fr show Spanish).

Content: generated from rules, not from a fixed list. Every amount is an integer number of cents inside the engine, so there is never
a floating point error (0,10 + 0,20 is exactly 0,30). Six levels: 1 whole euros up to 20, 2 whole euros up to 100 (notes of 50),
3 cents in tens, 4 cents in fives, 5 any cents (decimals), 6 bigger amounts (notes of 100). Four topics: count, pay exactly, add prices,
give change; "Mix" draws from all four. Coins and notes are SVG pictures with their value written on them and a spoken name (never
color only). **The Basque texts were written without a native reviewer and need a fluent reader before classroom use** (the game says
so on screen when the language is Basque).

## UC-GH-200 Learn the idea first
- **Actor:** a child or teenager (guest or profile), on a phone.
- **Main:** home shows the level (1 to 6), the mode (round of 10 or endless) and the topics. Choosing a topic for the first time shows its idea (count from biggest to smallest, pay without going over, line up the decimal comma, count up from the price to give change) with three solved examples with pictures of the coins, then the practice starts.
- **Alt:** the second time the lesson is skipped; the "See the idea" button reopens it and returns to the same exercise; "Mix" has no lesson; lesson examples never come back as questions.
- **Err:** data that fails to load shows a message instead of an empty screen.
- **Acceptance:** lesson visible before any question; three examples, each with its result and its working out; skipped on the second visit.
- **Test:** `tests/e2e/monedas.spec.mjs`.

## UC-GH-201 Count the money
- **Main:** a group of coins and notes is shown (biggest first). The child types the total in euros (comma or dot, one or two decimals, euro sign optional) and presses Check or Enter. A right answer shows a tick; a wrong one shows a cross, the right amount and the sum written out ("2 × moneda de 50 céntimos, ... = 3,50 €").
- **Alt:** "3,5", "3.50" and "3,50 €" are the same amount.
- **Err:** text that is not an amount ("tres", "3,555") shows a message and is not counted as a wrong answer; Check stays disabled while the box is empty.
- **Acceptance:** the engine compares cents; 35 euros is not 3,50 euros; every piece has its value as text and a spoken name.
- **Test:** `tests/e2e/monedas.spec.mjs`, `tests/unit/monedas.test.mjs` (parse, format, generation, check).

## UC-GH-202 Pay the exact price
- **Main:** a price is shown with every coin and note of the level as a button. Each tap puts that piece on the table and the running total ("Llevas 2,50 € de 3,50 €") updates; tapping a piece of the table takes it off; "Empty" clears the table. Check is enabled when the table is not empty. Any combination that adds up to the price is right.
- **Alt:** the hint shows the biggest piece that still fits, or says the total is exact, or says by how much it is over.
- **Err:** a short or a too big payment is wrong and the feedback says how much is missing or how much is over, plus one way to pay.
- **Acceptance:** keyboard: every piece is a button (Enter or Space); each move is announced in a live region; pieces are at least 56 px.
- **Test:** `tests/e2e/monedas.spec.mjs`, `tests/unit/monedas.test.mjs`.

## UC-GH-203 Add the prices of a shopping list
- **Main:** two to four products with an icon, a name and a price (distinct products, total under the cap of the level). The child types the total.
- **Alt:** the hint gives the subtotal of the first half of the list.
- **Err:** a wrong total shows the right one and the sum written out ("1,20 € + 0,80 € = 2,00 €").
- **Test:** `tests/e2e/monedas.spec.mjs`, `tests/unit/monedas.test.mjs`.

## UC-GH-204 Give change
- **Main:** the price and the piece paid with are shown; the child types how much change comes back. The paid piece is one of the two smallest euro coins or notes that cover the price, so the change is always positive.
- **Alt:** the hint counts up from the price to the next whole euro (or the next 5 euros from a whole price) and says how much that step is.
- **Err:** a wrong answer shows "paid - price = change".
- **Test:** `tests/e2e/monedas.spec.mjs`, `tests/unit/monedas.test.mjs`.

## UC-GH-205 Levels: whole euros, then cents, then decimals
- **Main:** levels 1 and 2 use whole euros only; level 3 adds cents in tens (10, 20, 50 c); level 4 cents in fives; level 5 any cents with decimals (1 c and 2 c coins); level 6 bigger amounts. A level never mixes finer amounts than it promises (level 1 change is always whole euros).
- **Acceptance:** generation per level is covered by property style unit tests (step, range, pieces, caps, change always positive); from level 3 amounts show two decimals.
- **Test:** `tests/unit/monedas.test.mjs`, `tests/e2e/monedas.spec.mjs`.

## UC-GH-206 Hints, points, stars, rounds and no repeats
- **Main:** two hints (the tip of the topic, then a first part of the work); a hint makes the point worth half. Points 1 / 0.5 / 0. A round of 10 ends with 1 to 3 stars (90 %, 70 %) and the mistakes listed to review; endless mode has a Finish button and a running counter. A streak shows from 2 in a row.
- **Alt:** "another round" starts a fresh session; Escape leaves the exercise.
- **Err:** when a topic has nothing new left in the session (small pools at level 1) the game says so instead of repeating.
- **Acceptance:** same seed, same exercises; no exercise repeats inside a session.
- **Test:** `tests/e2e/monedas.spec.mjs`, `tests/unit/monedas.test.mjs`.

## UC-GH-207 Languages and accessibility
- **Main:** interface in es, en and eu, euro written the local way (3,50 € in es and eu, €3.50 in en); axe clean on every screen at 320, 768 and 1280 px; no horizontal scroll; buttons at least 44 px; the transition of the progress bar is off with `prefers-reduced-motion`; `lang` set on the page; coins and notes carry text, never color only; focus is visible and moves to something useful after each step.
- **Test:** `tests/e2e/monedas.spec.mjs`, `tests/e2e/a11y.spec.mjs`, `tests/e2e/games.spec.mjs`.

## UC-GH-208 Progress and stats
- **Main:** stars per topic and the lessons already seen are stored on this device per player. A signed in player gets `updateGameStats` with numeric fields only (`correctAnswers`, `totalQuestions`, `totalAttempts`, `bestStreak`, `elapsedSeconds`, `level`) and achievements (first round, perfect round, streak of 10, 100 exercises, explorer). The game appears in the progress panel with its name and icon.
- **Err:** a failing save is logged and the game goes on.
- **Test:** `tests/e2e/monedas.spec.mjs`.

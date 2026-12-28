# Arkanoid / Arkanoid (UC-GH-630 .. UC-GH-650)

`arkanoid-CSM`: a brick breaker that also practises arithmetic. The page opens playable at once in the last mode used (the first time: Clasico). A compact bar
changes the mode; the ball waits on the paddle until a tap, a click or a key launches it. The common rules of `new-games.md` apply: random and different every
run (`?seed=` makes a run reproducible), progress per profile on this device, 44 px targets (56 px for the on-screen buttons), WCAG 2.2 AA, axe clean in light and
dark, es/en/eu. The page background is light by default; the board is a dark panel with enough contrast. Shapes and patterns, never colour alone, tell the bricks apart.

Modes: **Clasico** (15 hand designed levels, then endless generated levels, power-ups, 3 lives), **Multiplos** (a target such as "rompe los multiplos de 3" is shown;
bricks carry numbers), **Cuenta** (a sum is shown and the brick with the result must be hit) and **Reto de 60 segundos**. The engine is `arkanoid-CSM/engine.js`
(UMD, pure, seeded): fixed timestep, sub-stepped movement so a fast ball never crosses a brick, every generated level checked for clearability, number rules and
sums answered by an independent checker in the tests (it parses the label or the expression, never the stored answer).

Actors: a child or an adult (guest or signed in profile). Out of scope: online scores, two players, level editor.

## UC-GH-630 Open and play at once
Main: the page opens with a board, a ball resting on the paddle and the last mode selected; no start screen. A tap, a click, Space or Enter launches the ball.
Alternative: first visit, Clasico. `?mode=` and `?seed=` open a given mode and reproducible run. Error: storage blocked, the game still plays (nothing is saved).

## UC-GH-631 Move the paddle
Main: dragging anywhere on the board moves the paddle by the same amount (relative drag, the thumb never covers the paddle). Mouse, touch, arrows or A and D move it too;
two on-screen buttons (left, right, 56 px) can be switched on. Alternative: keyboard hold. Error: dragging never scrolls the page (`touch-action: none` on the canvas only).

## UC-GH-632 Ball and bricks
Main: the ball bounces off walls, bricks and the paddle; the exit angle depends on where it hits the paddle; the ball keeps a minimum vertical speed. Speed rises with the level
and with the rally. Property: at any speed the ball never crosses a brick or the paddle row; the same seed and the same inputs give the same game.

## UC-GH-633 Lose a life
Main: when every ball falls, a life is lost and a new ball waits on the paddle; lives show as hearts and in text. Alternative: last life, game over with score, best
and a "Jugar otra vez" button. Error: none (no dead end: the ball can always be served).

## UC-GH-634 Clear a level
Main: breaking every breakable brick clears the level with a bonus (100 plus 50 per life), a banner, then the next level. Levels 1 to 15 are hand designed with growing
complexity (multi-hit and indestructible bricks); from 16 they are generated and always clearable (no brick reachable only through indestructible ones). Choosing a level
in the bar is allowed up to the highest reached.

## UC-GH-635 Power-ups
Main: some bricks drop a capsule; catching it with the paddle applies it: W wide paddle, M multi-ball, S slow ball, C catch (ball sticks until released), L laser (Space or tap fires),
+ extra life. Timed effects show a countdown chip. Alternative: a missed capsule is lost. Error: effects end when a life is lost.

## UC-GH-636 Brick kinds and score
Main: one-hit, two-hit and three-hit bricks (stripes and dots show the hits left) and indestructible bricks (rivets). 10 points per hit point; consecutive hits without touching the paddle
build a combo (x2, x3, x4); a live region announces score and lives.

## UC-GH-637 Pause
Main: P, Esc or the Pausa button pauses and resumes; the page also pauses by itself when the tab or the window loses visibility, and never resumes by itself.
Alternative: while paused the board is dimmed and a "Continuar" button shows. Focus returns to the board.

## UC-GH-638 Choose a mode
Main: the bar shows the four modes as toggle chips (selected state with a check mark); choosing one starts that mode at once and is remembered for the profile. Alternative: a level
picker for Clasico and an age picker for the number modes.

## UC-GH-639 Multiplos
Main: a target is shown (even, odd, multiples or a table, a value in fractions, percentages or decimals, squares, powers, primes, depending on the age band). Hitting a right brick scores
and clears it; a wrong brick bounces the ball, costs 10 points and counts a mistake (three mistakes cost a life from 9 years; younger children only lose points). Clearing every right
brick starts a new round with a new target. Ages: b56 count, even and odd; b78 multiples of 2, 3, 5, 10; b910 tables and multiples; b1112 fractions, decimals and percentages; b13 and adult
percentages, squares, powers and primes.

## UC-GH-640 Cuenta
Main: a sum such as "7 + 5" is shown; the bricks carry candidate results and exactly one is right; hitting it scores and shows a new sum; a wrong brick costs points and a mistake. Operations
by band: add and subtract to 20, to 100 and times tables, tables and division, fractions and percentages of a number, powers and order of operations. After a miss the right answer is shown.

## UC-GH-641 Reto de 60 segundos
Main: the clock starts at the first launch; clear as many bricks as possible in 60 seconds with endless generated levels; losing a ball costs 3 seconds and serves another. At zero the run
ends with score and best.

## UC-GH-642 Age band
Main: the number modes use the age band of the profile (`AgeLevel`), changeable in the bar; it also scales the ball speed (calmer for small children). Alternative: no band known, 7 to 8 years.

## UC-GH-643 Best scores and level reached
Main: the best score per mode and the highest Clasico level reached are stored per profile (guest, adult or child) on this device and shown in the bar. Alternative: new profile, nothing stored, no error.

## UC-GH-644 Report progress
Main: when somebody is signed in, finishing a run sends numeric fields to the platform (`updateGameStats`: correct answers, total questions, best streak, seconds, level), like the other games.
Alternative: guest, nothing is sent. Error: the call fails, a warning in the console and play goes on.

## UC-GH-645 Accessibility
Main: playable with the keyboard alone; a live region announces target, score, lives, level and results; bricks are told apart by number, pattern and shape; reduced motion switches off
shake and particles; contrast meets WCAG 2.2 AA; axe finds nothing in light and dark at 320, 390, 768 and 1280 px.

## UC-GH-646 Languages
Main: Spanish (default), English and Basque follow the platform language; gl, ca and fr show Spanish. The Basque texts need a native review (`docs/review-pending-arkanoid.md`).

## UC-GH-647 Responsive and crisp
Main: the board scales to the width and to the height of the window with the same proportions, with no horizontal scroll from 320 px, and is drawn at the device pixel ratio. Alternative: window resize or
rotation keeps the run.

## UC-GH-648 Reproducible runs
Main: `?seed=N` gives the same levels, targets and capsules for the same inputs; without it every run differs.

## UC-GH-649 Sound
Main: the platform sound toggle (off by default if the profile muted it) turns the short effects on and off; the game is fully playable in silence.

## UC-GH-650 How to play
Main: a "Como se juega" panel under the board lists the controls and the rules of the selected mode in one screen; the header help button opens the platform help.

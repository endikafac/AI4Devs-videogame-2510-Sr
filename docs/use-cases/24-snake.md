# Snake (UC-GH-600 .. UC-GH-620)

`snake-EHS` rebuilt as a complete, educational game. The page **opens playable at once**, in the last mode the person used (there is no "Jugar" wall: a tap on the
board, a swipe or an arrow key makes the first move). A compact bar picks the mode (Clasico, Calculo, Palabras) and the type of game (Niveles, Sin fin, 60 segundos). The common rules of
`docs/new-games.md` apply (random and endless, per-profile progress, 44 px targets and a pad of 56 px or more, axe clean in light and dark, es/en/eu, light theme by default).
Number range 600 to 620 (the 500 range is taken by security).

Engine: `snake-EHS/engine.js` (UMD, pure, no clock: time is the sum of tick lengths, everything random goes through one seeded rng). `?seed=N` reproduces a game; the next games count up from it.
`?manual=1` stops the clock so a test advances the game with `SnakeGame._step(n)`. Words: `snake-EHS/data.js` (49 words in es, en and eu, hand written). Texts: `snake-EHS/i18n.js`.

Modes. **Clasico**: apples (+10), power-ups (slow, double points, shrink, shield), three lives, levels with rocks (3 more per level, never touching each other, never on the start zone), eight levels to finish.
**Calculo**: a sum is shown, four numbered apples are on the board, one is right; the right apple grows the snake and speeds it up; a wrong one costs a life and shrinks the snake by two.
The sums follow the age band (b56 sums up to 10, b78 up to 20 and the 2, 5 and 10 tables, b910 sums to 100 and tables, b1112 bigger products, divisions and percentages, b13 and adult harder). Every answer is recomputed by an independent solver.
**Palabras**: a clue in another language is shown and the letters of the word (es, en or eu) are eaten in order, with decoy letters; a wrong letter costs a life and shrinks by one.
**Sin fin** keeps the speed ramp without rocks or finish line; **60 segundos** ends after 60 seconds of game time.

## UC-GH-600 The game opens playable, in the last mode
- **Actor:** any person (guest or profile), on a phone or a desktop.
- **Main:** the page shows the board at once with the hint "Toca el tablero, desliza o pulsa una flecha para empezar" and the bar with the mode and type already chosen. There is no start button. The first tap, swipe or arrow starts the first move.
- **Alt:** a person who played Calculo in 60 s the last time finds that mode and type selected.
- **Err:** a failed script load shows the error text instead of an empty page.

## UC-GH-601 Keyboard control without lost turns
- **Actor:** a player with a keyboard.
- **Main:** arrows and WASD turn the snake; a turn that would reverse it on the spot is ignored; two quick turns inside one tick are both kept (a queue of three); the first key of a ready game starts it.
- **Alt:** keys typed inside a select are not taken by the game.
- **Err:** a key into the body of a ready snake is ignored (it would be a crash on the first tick).

## UC-GH-602 Swipe on the board
- **Actor:** a player on a touch screen.
- **Main:** a swipe on the board turns the snake in the main direction of the swipe; chained swipes in one touch work; a tap on a ready board starts the move.
- **Alt:** a tiny movement under 22 px is a tap, not a turn.

## UC-GH-603 The on-screen pad
- **Actor:** a player with one thumb on a 390 px phone.
- **Main:** four direction buttons of at least 56 px plus a pause button below the board; they react on touch down.
- **Alt:** keyboard activation of a pad button (Enter, Space) turns too.
- **Err:** the page never scrolls sideways.

## UC-GH-604 Eating apples: score, growth, speed, food placement
- **Actor:** a player in Clasico.
- **Main:** an apple gives 10 points, the snake grows by one cell on the next tick, a new apple appears, the ticks get shorter with every apple down to a floor.
- **Alt:** with the bonus power-up the points are doubled. A full board is a win, not a crash.
- **Err:** food never appears on the snake, a rock or another item (property test over all modes and many seeds).

## UC-GH-605 Crashes, lives, walls on and off
- **Actor:** a player.
- **Main:** hitting a wall, a rock or the own body costs a life; the snake restarts shorter (half, at least 3) in the middle, ready to move on the next input; the tail cell is free when the snake is not growing.
- **Alt:** with walls off the snake wraps around the board (a dashed frame shows it).
- **Err:** the last life ends the game; the end screen appears.

## UC-GH-606 Levels and rocks
- **Actor:** a player in Clasico or Calculo or Palabras with the type Niveles.
- **Main:** every five apples (two words in Palabras) the level goes up: new rocks (3 more per level in Clasico, 2 in the others), the snake restarts, the level is announced. Reaching level 8 and finishing it wins the game.
- **Alt:** the best level reached per mode is saved.
- **Err:** rocks never touch each other (not even by a corner) and never sit on the start zone, so a rock can not close a pocket.

## UC-GH-607 Power-ups
- **Actor:** a player in Clasico.
- **Main:** after an apple a power-up may appear for a while: slow (longer ticks), double points, shrink (three cells of tail) and shield (passes one crash: wall wraps, rock is smashed, a bite cuts the tail). Each has its own shape, not just a colour, and a legend in "Como se juega".
- **Alt:** a power-up that is not eaten disappears (it flashes with a dashed outline first); active effects show as chips.

## UC-GH-608 Game over, restart, best score
- **Actor:** a player.
- **Main:** the end screen shows the title, score (or "Nuevo record"), what was done (apples, length, level, streak) and two buttons: play again and Games Hub. Enter or the button starts a new game with a new seed.
- **Alt:** the best score is kept per mode and type and shown in the stats row.

## UC-GH-609 Calculo: eat the right apple
- **Actor:** a player in Calculo.
- **Main:** the sum is shown as "7 + 5 = ?"; four numbered apples are on the board; the right one gives 10 points plus a streak bonus, grows the snake, asks a new sum and puts four new apples.
- **Alt:** a wrong apple costs a life, shrinks by two (never under three), disappears and keeps the question; the live region says the right answer.
- **Err:** the answers are verified by a solver that recomputes them from the spec of the question, never read from the generator.

## UC-GH-610 Calculo follows the age band
- **Actor:** a child, teenager or adult.
- **Main:** the band comes from the profile age (or b78 as a guest) and can be changed in Ajustes; b56 only has sums and subtractions up to 10; the adult band has big products, divisions, percentages and mixed operations; the difficulty rises inside a band in three steps.

## UC-GH-611 Palabras: eat the letters in order
- **Actor:** a player in Palabras.
- **Main:** a clue (the translation, in the interface language, or in another language if it is the same) and the word to spell as empty boxes; the letters of the word appear on the board with decoys; eating the next letter fills a box; a finished word scores and a new word starts; words do not repeat until the list is used up.
- **Alt:** the language of the word is chosen in Ajustes (es, en, eu). A wrong letter costs a life and shrinks by one.

## UC-GH-612 Sin fin and 60 segundos
- **Actor:** a player.
- **Main:** Sin fin keeps the speed ramp with no rocks and no finish line; 60 segundos shows the time left and ends the game when 60 s of game time have passed.

## UC-GH-613 Pause
- **Actor:** a player.
- **Main:** P, Escape or the pause button pauses with a clear overlay and a Resume button; the game also pauses when the tab is hidden; nothing moves while paused.

## UC-GH-614 Seeded and reproducible
- **Actor:** a tester.
- **Main:** the same seed and the same inputs give the same game; another seed gives another board. Without `?seed=` every game is different.

## UC-GH-615 Progress per profile
- **Actor:** a person with a profile.
- **Main:** mode, type, walls, band, word language, best scores per mode and type, levels reached and the number of games are stored on the device under the key of the active profile (`snake_prog_<uid>_<profile>`, `snake_prog_guest` for a guest). Another profile has its own.

## UC-GH-616 Platform report and achievements
- **Actor:** a person with a profile.
- **Main:** at the end of a game with at least one right item the result (numeric fields only: right, attempts, best streak, seconds, level, score, snake length) goes to `PlatformFirestore.updateGameStats(uid, 'snake', ...)`; the points and XP are shown. Achievements (first game, 20 apples, 10 sums, 3 words, level 5, a shield save) are unlocked with `unlockAchievement` and announced.
- **Err:** a failure of the backend never breaks the game (the warning goes to the console).

## UC-GH-617 Spanish, English and Basque
- **Actor:** any person.
- **Main:** every text follows the platform language (gl, ca and fr show Spanish); the three tables have the same keys and placeholders, no long dash; the Basque texts are pending a native review (`docs/review-pending-snake.md`).

## UC-GH-618 Accessibility
- **Actor:** a player with assistive technology or a keyboard only.
- **Main:** the whole game is playable from the keyboard; a live region announces the question, the score events, lives, level, pause and the end; the board has a text label with score and lives; the board never relies on colour alone (apples are round with a leaf, numbers are circles with digits, letters are rounded squares, rocks have a cross, power-ups have four shapes, the head has a nose pointing ahead); axe is clean in light and dark at 320, 390, 768 and 1280 px.

## UC-GH-619 Responsive and sharp
- **Actor:** a person on any screen.
- **Main:** the board scales to the width, 320 px up to desktop, with no sideways scroll; on desktop the board and the side column sit side by side; the canvas is drawn at the device pixel ratio so it is crisp on high DPI.

## UC-GH-620 Themes and reduced motion
- **Actor:** a person with the dark theme or reduced motion.
- **Main:** the board uses a light palette by default and a dark one with `data-theme="dark"` (high contrast too); nothing animates beyond the movement itself and the platform juice respects `prefers-reduced-motion`.

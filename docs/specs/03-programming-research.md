# Spec 03 research: how to teach programming to ages 5 to 12

Short conclusions that drive the v2 of `robot-EFC`. Sources are named, not quoted; no figures are claimed.

## What the literature says, and what we do with it

| Idea (source) | Meaning | Decision in the game |
| --- | --- | --- |
| Computational thinking: concepts, practices, perspectives (Brennan and Resnick, MIT, 2012) | Not only blocks (sequences, loops, conditionals) but also practices: being incremental and iterative, testing and debugging, reusing, abstracting. | Every level can be run, stepped and fixed; "Improve" invites iteration; functions teach abstraction; reuse through the function box. |
| Use, Modify, Create (Lee et al., 2011) | Learners start by using a working program, then change it, then build their own, which avoids the blank page. | The idea card has "Try this example" (use); modes "Fix the program" and "Complete the program" (modify); "Create your maze" and endless levels (create). |
| PRIMM: Predict, Run, Investigate, Modify, Make (Sentance, Waite and Kallia, 2019) | Reading and predicting code before writing it builds a mental model of the machine. | Mode "Predict": see a program, tap the tile where the robot will stop, then run to check; the step log is the "investigate" part. |
| Unplugged then plugged (CS Unplugged, Bell and Witten) | Embodied activities first, screens later. | Level 1 is a straight line the child can act out; the idea card uses two worked examples written as plain lists, and the map is described in words so it can be walked on the floor or in a classroom. |
| Block languages (Scratch, ScratchJr, Blockly) | Blocks remove syntax errors; ScratchJr removes reading for ages 5 to 7. | Blocks with icon and text; icons only needed in `b56`; no typing below `b1112`. |
| Bridge from blocks to text (Weintrop and Wilensky on block versus text; Blockly code view) | Showing the text beside the blocks helps the move to text. | "See as code" view: read-only Python-like text of the same program, with the running line highlighted; open by default in `b1112`. |
| Lightbot, Bee-Bot, Code.org Hour of Code (Angry Birds, Maze) | Short puzzles on a grid, few concepts per level, immediate visible result, loops introduced as a way to save blocks. | Grid puzzles, a block budget and stars for fewer blocks, loops before conditionals before functions before sensors and while. |
| Debugging as a first-class skill (Brennan and Resnick; Code.org debugging lessons) | Finding and fixing a bug is a different skill from writing; failure must be safe. | A mode of broken programs (one change away from solving); a failing run names the step and marks the block; hints ask questions first. |
| Worked examples then fading (Sweller; Renkl) | Novices learn more from studied solutions that are gradually removed. | Idea card with examples, then "Complete" (a few blocks missing), then empty program. The hint ladder fades the same way: question, structure, exact block. |
| Productive struggle and feedback that explains (Sentance and Csizmadia; hint research in tutoring systems) | Giving the answer too soon removes learning. | Hint 1 asks what to look at, hint 2 names the structure to use (for example "there is a pattern that repeats"), only hint 3 says the block. |

## Pedagogy rules we adopted
1. One new idea per level; concepts in this order: sequence, collect, repeat, nested repeat, colour tests, function, sensors and while.
2. Always show a working example before an empty editor, and let the child run it.
3. Predict before run in at least one mode; run, step and read the log to investigate.
4. Bugs are normal: fix mode, plain error messages, no penalty and no timer.
5. Efficiency (fewer blocks) is a bonus (stars), never a requirement to continue.
6. Create to finish: children can draw their own maze, prove it is solvable and share it with a short code.
7. Text appears gradually: icons, then icons with words, then the code view.

## Not done yet (open, with reason)
- Variables and counters, parameters: need a value model in the interpreter and a different palette; planned for a later band.
- Typed pseudocode input (`b13`): decision on blocks versus typing is still open (see spec 03).
- Voice prompts for pre-readers: needs a privacy and quality review of speech synthesis in Basque.

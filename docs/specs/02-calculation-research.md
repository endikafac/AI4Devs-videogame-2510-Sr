# Spec 02 research: what teaching mental calculation well looks like

Status: 2026-12-25. One page of design evidence for `calculoMental-EFC` v2. Names and ideas only: no figures are quoted, because the sources
were recalled from the literature and not re-opened for this page. Before any number or claim goes to parents or a school, check it at the source.

## What the research agrees on, and what the game does with it

| Idea (authors or bodies) | What it means for a child | Where it is in the game |
| --- | --- | --- |
| Number sense and place value as the base (Gersten and Chard; Jordan; Dehaene) | Facts rest on understanding quantity, order and the base ten system, not on memorised symbols alone | Trick "Sentido del número" (more, less, between, next in a sequence, place value), digit cards, the number line |
| Concrete, pictorial, abstract (Bruner; the Singapore mathematics curriculum; Fuson on make-a-ten methods) | See it with objects, then draw it, then use numbers | Ten frames and counters for bonds, the picture of the idea after every miss (jumps on an empty number line, area model, place value chart, bars), then plain numbers |
| Named mental strategies (Fuson; Carpenter and Fennema, Cognitively Guided Instruction; Threlfall on flexibility; Verschaffel on adaptive expertise) | A child who has several strategies and picks one by the numbers calculates better than one who has a single procedure | Every question carries its strategy tag (make ten, doubles, near doubles, compensation, splitting by place value, times 10, 5, 9, 11, 25, halving and doubling) and feedback names it |
| Worked examples, then fading (Sweller; Renkl; Rittle-Johnson on comparing methods) | Studying solved examples helps novices more than solving alone; the support fades with skill | Three solved examples per trick in the lesson, a one line idea as hint 1, the first step as hint 2, then nothing |
| Error analysis (Booth; Siegler on self-explanation) | Looking at why a wrong answer is wrong teaches more than the right answer alone | A wrong answer that matches a typical slip is named ("you stopped halfway: give back what you rounded") and the working is drawn |
| Retrieval practice (Roediger and Karpicke) and spaced practice (Cepeda; Pashler et al., IES practice guide on organising instruction and study) | Recalling an answer, and coming back to it after a gap, builds lasting fluency | Per trick levels, endless fresh questions, missed questions return on later days in growing steps (1, 2, 4, 8, 16 days) |
| Interleaving (Rohrer; Taylor) | Mixing tricks makes children choose the method, which is the real skill | "Todos" rotates the tricks of the course; the tricks the child missed come twice as often |
| Number talks (Parrish; Humphreys and Parker) | Explaining how you got an answer, and hearing other ways, builds flexible methods | Not a game feature: the "ver la idea" panel shows one way and the working in words so an adult can ask "and how else?"; listed as a classroom use in the help text |
| Number line and estimation (Siegler and Booth) | Placing numbers on a line improves magnitude sense and later arithmetic | Number line placement graded by relative error, "about how much" questions with options, rounding between two round numbers |
| Math anxiety and time pressure (Ramirez and Beilock; Ashcraft; Boaler) | Timed drills raise anxiety in many children and hide understanding | No timer anywhere, hints never subtract more than half a point, "no hurry" when the level goes down, no public ranking, cooperative mode with no one out |
| Equations, inverse operations and structure (Knuth; Kieran; Carpenter on relational thinking) | Understanding "=" as a balance and using the inverse operation prepares algebra | Hidden number and hidden step, true or false equations, comparing expressions without always calculating |
| Order of operations (a well known source of errors in school mathematics; curriculum documents of several countries) | Left to right is the typical error with mixed signs | Signs puzzles, evaluation with brackets, the typical slip "left to right" is named |
| Word problems (Verschaffel on realistic modelling; Polya, how to solve it) | Reading, choosing the operations and checking the answer is a separate skill | Two step problems with the working shown step by step; reading load kept low at 5 to 6 years |
| Practice guides for struggling learners (Gersten et al., IES) | Explicit instruction, visual representations, fluency work and a short daily dose help most | Short rounds of 10, lessons as help not a gate, visuals always available, a daily challenge of ten questions |

## Decisions that follow

1. The page opens on a question. Lessons never block (the earlier "Jugar" and lesson wall was removed).
2. Level is kept per trick (up after three right in a row, down after two wrong), so a child can be strong in doubles and new in percentages.
3. Fluency comes from spaced return of the missed questions, not from speed.
4. The picture of the strategy appears at the moment of the miss, when attention is highest, and the same picture is in the lessons.
5. Interleaving is the default ("Todos"); one trick at a time is a menu choice.
6. Adults can use "ver la idea" as a number talk prompt: the screen gives one method and invites others.

## Not done, and why

- Singapore bar model as a full lesson: the owner rejected it in the first decision of spec 02; only a simple bar for percentages is drawn.
- Area model and lattice (celosia) as stand alone lessons, rods and abacus manipulatives: possible later, listed in spec 02.
- A research check of the exact claims against the sources: not done in this pass (no figures are published).
- Link with `repaso-EFC`: that game has fixed decks (`repaso-EFC/decks/*.js`) and no public API to receive items; spec 06 (learning record) is not built, so the spaced review of missed questions lives inside the game (`prog.review`, local to the device) until a shared record exists.

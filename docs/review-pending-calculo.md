# Cálculo mental: Basque texts waiting for a native reader

The Basque (eu) texts of `calculoMental-EFC/i18n.js` were written without a native reviewer. The game says so on the help panel when the language is Basque.
Everything below is flagged; nothing was copied from a school programme. Please check grammar (case endings after numbers), register (informal "zu" to children)
and the school terms before classroom use.

## Unsure terms and constructions (v2)

| Key or area | Text | Doubt |
| --- | --- | --- |
| `c_p1` .. `c_p6`, `c_e1`, `c_e2`, `c_adult` | LH 1 .. LH 6, DBH 1, DBH 2, Helduak | Course names as used in Basque schools: confirm LH and DBH, and whether "1. maila" is preferred in the menu |
| `courseLabel` | Maila | "Maila" is used for both level and course; is "Kurtsoa" clearer here? |
| `modeDaily`, `dailyTitle`, `dailyNote` | Eguneko erronka, Eguneko erronka osatuta, Bihar etorri erronka berri baterako | Natural wording of "daily challenge" |
| `newTrick` | Trikimailu berria: {name} | Case ending when the name changes |
| `q_nearNum` | {cards} kartekin, osatu {t}ra hurbilen dagoen zenbakia | Case ending after a number placeholder ({t}ra); sounds fine for round numbers, check "-ra/-era" for all endings |
| `q_wGain`, `q_wGroups`, `q_wGroupsLess`, `q_wShare` | word problems with "pieza", "poltsa", "multzo" | Word choice for "pieces", "bags", "piles"; the number placeholders sit before the nouns without declension |
| `q_apxAdd`, `q_apxSub` | Gutxi gorabehera, zenbat da {a} gehi {b}? | Fine, but check "ken" for subtraction in this sentence |
| `how_missTwo`, `how_cardsNear`, `how_order`, `how_build` | explanations of the working | Long sentences; check they read well to an 8 year old |
| `slip_*` (new) | wrongInverse, forgotLast, reversedOrder, asGiven, leadingZero, leftToRight, forgotStep, wrongOp | Tone: they must not sound like a reprimand |
| Topic bodies `missing`, `puzzle`, `order`, `compare`, `word` | lesson texts | "zeinuak" (signs) vs "eragileak" (operators) for + - ×; "parentesiak" vs "parentesiak/kortxeteak" |
| `optTrue`, `optFalse`, `cmpGt`, `cmpEq`, `cmpLt` | Egia, Gezurra, Ezkerrekoa handiagoa da... | Spoken labels of the compare options |
| `keysNote`, `noteHelp`, `sub`, `moreHelp` | help texts | "Sartu" as the Enter key name; "Ikusi ideia" button name |

## Earlier texts (v1) still pending review

All other `eu` strings of the file: the lessons of the eight first tricks, hints, slips and explanations (see the header of `i18n.js`).

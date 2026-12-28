# Basque review pending: Programa al robot v2 (`robot-EFC/i18n.js`, language `eu`)

All Basque texts of the game were written without a native reviewer (the game says so on screen in Basque). The v2 strings below are new and
need a fluent reader before classroom use. Spanish and English are the reference; placeholders `{n}`, `{c}`, `{r}`, `{m}`, `{cond}`, `{what}` must stay.

## Where I am least sure (please check first)
| Key | Text | Doubt |
| --- | --- | --- |
| `levelOf` | `{n}. maila, {m}tik` | Ordinal plus the inessive of the total ("3. maila, 14tik"); a more natural form may exist. |
| `b_while_f`, `b_while_n` | `Bidea libre dagoen bitartean`, `Helburura iritsi arte` | Choice of "bitartean" (while) and "arte" (until) for a block title. |
| `b_ifw` | `Horma bat badago aurrean` | Word order of the condition. |
| `tr_while_yes`, `tr_while_no`, `cw_f`, `cw_n` | `{n}. urratsa: {cond} Bai, ...` | The question is built by joining two keys; check that the sentences read well. |
| `code_*` | `biratu_ezkerrera()`, `baldin horma_aurrean:`, `bitartean bide_librea:` | Keywords of the code view in Basque with underscores; the code view stays read only. |
| `p_wrong`, `p_crash` | `Ez zen hori...`, `Aurretik horma jotzen du.` | Register and agreement. |
| `idea_*`, `hint_look`, `hint_fix` | hints that ask a question first | Tone for children 5 to 12 (formal or informal address). |
| `e_unsolvable`, `e_hard`, `mazeOk` | maze editor messages | Naturalness. |
| Lessons `while` and `sense` | titles, bodies and examples | Explanations for children; check terms "begizta", "bitartean", "horma". |
| `modePredict`, `modeFix`, `modeComplete`, `modeCreate` | `Asmatu`, `Konpondu`, `Osatu`, `Sortu` | Short verbs used as mode names. |

## Every new Basque key (v2)
`levelsBtn`, `levelOf`, `prevLevel`, `nextLevel`, `drawerTitle`, `drawerClose`, `modePredict`, `modeFix`, `modeComplete`, `modeCreate`,
`task_predict`, `task_fix`, `task_complete`, `task_create`, `task_mine`, `check`, `pickCell`, `pickedCell`, `cellLabel`, `p_right`, `p_wrong`, `p_crash`,
`nextTask`, `preparing`, `noTask`, `robotBtn`, `robotBtnReplay`, `undo`, `codeView`, `codeLabel`, `hint_look`, `hint_fix`,
`idea_look`, `idea_repeat`, `idea_if`, `idea_fn`, `idea_stars`, `idea_wall`, `idea_turn`,
`b_ifw`, `b_while_f`, `b_while_n`, `where_while`, `hw_while`, `tr_while_yes`, `tr_while_no`, `cw_f`, `cw_n`, `tr_if_w_yes`, `tr_if_w_no`,
`code_fwd`, `code_left`, `code_right`, `code_call`, `code_def`, `code_repeat`, `code_else`, `code_pass`, `code_if_r`, `code_if_b`, `code_if_y`, `code_if_w`, `code_while_f`, `code_while_n`,
`toolLabel`, `tool_start`, `tool_goal`, `tool_wall`, `tool_floor`, `tool_star`, `tool_r`, `tool_b`, `tool_y`,
`tile_floor`, `tile_wall`, `tile_goal`, `tile_star`, `tile_start`, `tile_r`, `tile_b`, `tile_y`, `editCell`,
`sizeLabel`, `sizeOpt`, `tryMaze`, `share`, `loadCode`, `clearAll`, `codeFieldLabel`, `copyLink`, `copied`, `editMaze`, `shareHelp`,
`e_start`, `e_goal`, `e_unsolvable`, `e_hard`, `e_code`, `e_size`, `e_shape`, `mazeOk`, `loaded`,
`tryExample`, `exampleLoaded`, `hideIdea`, `endTitleFix`, `endTitleDone`, `endTitleRight`, `endTitleMine`, `endFixText`,
and the lessons `while` and `sense` (`title`, `body`, `ex1`, `ex2`).

The 2026 pilot strings (UC-GH-290 to 304) are still unreviewed as well.

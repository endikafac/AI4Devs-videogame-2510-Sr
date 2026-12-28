# Gira y encaja: Basque (eu) texts pending a native review

All Basque strings of `giraEncaja-EFC/i18n.js` (`UI.eu`) were written without a native reviewer. The game shows a note in Basque saying so
(`basqueNote`). Nothing here has been checked by a fluent reader; this page lists what to look at first, from least to most sure.

## Least sure (please check first)

| Key | Current text | Doubt |
| --- | --- | --- |
| `from` | `{a}tik aurrera` | Suffix after a number with the age text ("5-6 urte" + tik); the form changes with the last sound. |
| `fromBand` | `5-6 urte,...,13 urte,18 urte` | Used inside `from`; check agreement. |
| `mapLine` | `{n} ariketa · {l}. maila 3tik` | Counting form after a number. |
| `endScore` | `{a} puntu {b} tik, {m} ariketatan` | Spacing and declension of `{b} tik`; inherited from the first version. |
| `streak` | `{n}ko bolada` | Same: suffix after a number. |
| `descBoard`, `descBoardPlain`, `descHoles`, `descFold` | "{w} x {h} taula", "{n} x {n} orria" | Wording for screen readers. |
| `cellPos` | `{r}. errenkada {c}. zutabea` | Ordinal form. |
| `name_*` (tile names) | Eskuak, Biratu 2D, Biratu 3D, Ispilua, Ikuspegiak, Zenbatu, Tolestu, Ebakiak, Sareak, Doitu | Short names must fit in a 64 px tile; `Doitu` (fit) and `Sareak` (nets) are the least sure. |
| `L_nets_b`, `explainNets` | "Sare" for the net of a cube | Is there a more usual school term? |
| `hintViewsView`, `hintViewsFigure`, `hintSection`, `hintFold`, `hintNets`, `hintFit` | hints | Register and clarity for children. |
| `koOtherSide`, `koSwapped`, `koDiffers`, `koVisible`, `koSilhouette`, `koUnfolded`, `koBlock`, `koOverlap`, `koFitMirror` | reasons shown after a wrong answer | Tone: they must explain, not blame. |
| `t3_x`, `t3_y`, `t3_z` | turns of a cube about three axes | Spatial wording ("eskuinera jaisten den ardatza"). |
| `role_*` | Eredua, Zure irudia, Goitik, Aurrea, Eskuina | Names of the views (front, top, right) should match the school vocabulary. |

## Everything else

The lessons (`L_<skill>_t`, `L_<skill>_b`), the "why it helps" tips (`tip_<skill>`), the questions (`q_*`), the feedback (`ko*`, `explain*`) and the
interface (buttons, notes) are also unreviewed. Keep the meaning, check grammar, and keep sentences short (no long dash).

## How to apply a review

Edit `UI.eu` in `giraEncaja-EFC/i18n.js`. `tests/unit/giraEncaja.test.mjs` (U-GE-I18N) checks that every key exists in es, en and eu with the same
placeholders, and that no text has a long dash. When the review is done, remove `basqueNote` from the page (`#ge-basque`) and update this file.

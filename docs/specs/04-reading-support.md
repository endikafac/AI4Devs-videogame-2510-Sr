# Spec 04: Reading support and phonological practice (dyslexia)

Status: part A built (2026-12-18), part B draft. Ids UC-GH-330..369. Part B needs a privacy review and the audio decision before build.

## Built vs left (part A)
Built, see `docs/use-cases/17-reading-comfort.md`:
- Device setting in the header settings panel (guests included, `localStorage`): spacing (3 levels), font (standard or clear system sans), background tint (none, cream, light gray), syllable marks; shared script `platform/reading-comfort.js`, shared CSS at the end of `platform/platform.css`, classes `.rc-text` and `.rc-syllables`.
- Per-child boolean `readingSupport` on `players/{pid}`: switch in the Familia screen for the owner and edit guardians, whitelisted as a boolean in `firestore.rules`, covered by `tests/back/rules.test.mjs`, exported and erased with the child document; Postgres mirror (`db/gameshub/migrations/0004_reading_support.sql`, `reading_support`). The active child turns the comfort on by itself.
- `platform/kit/syllables.js`: rule-based Spanish and Basque syllabifier (pure UMD, word-list tests, Stryker >= 80 %), read-aloud helper `speakText` on-device.
Left:
- No dyslexia-oriented font: none with a permissive licence is bundled and the app loads nothing from the network, so only "standard" and "clear sans" (system stack) are offered.
- Games are not retrofitted: no game uses `.rc-text` / `.rc-syllables` or a read-aloud button yet (spec says the shared classes and helper only). Rows "no timers, no penalty for hints, one instruction at a time, bigger targets" are per-game work.
- The one-time Firestore to Postgres migration script (`scripts/migrate-firestore-to-pg.mjs`) does not copy `readingSupport` yet.
- Teacher setting per class student (UC-GH-344) and part B.
- Basque rules reviewed by a native speaker (D5).

## Short answer to the product question
Build it for everyone, recommend it to families who ask for it, and let a guardian or teacher switch the presentation support on per child. Do not store a diagnosis, do not run a diagnostic test, and do not let the platform owner flag individual children as dyslexic.

Why:
- A game cannot diagnose or cure dyslexia. Diagnosis needs a qualified professional (educational psychologist or specialist). What the app can honestly offer is structured practice and a more readable presentation.
- The same supports help children who struggle with reading without a diagnosis, and cost nothing to the rest (universal design).
- A dyslexia flag on a child is health data (GDPR art. 9, special category) about a minor. Storing it needs explicit consent, a legal basis, a higher level of protection and an erasure path. A neutral "reading support" setting avoids the label and the risk, and avoids stigma in a class.
- If the owner activates it by hand for chosen users, the owner is inferring and recording health data. A setting that the guardian switches on themselves keeps the decision with the family.

## Two parts

### A. Reading presentation support (platform-wide setting, per player)
Setting `support.reading` = off | on, chosen by the guardian (or teacher for a class) in the child profile; a visible, label-free "Reading comfort" toggle that any user can also set for themselves as a guest. When on:
- wider letter, word and line spacing; left-aligned text, no justified text, line length up to about 60 characters;
- sans-serif font choice with a choice of three fonts (default, a high-legibility font, and a dyslexia-oriented font); the app does not claim any font helps, evidence for special fonts is weak, while extra letter spacing has some evidence;
- soft background options (off-white, cream, light gray) and contrast control;
- syllable marking for words (for example `pa-ta-ta`) in Spanish and Basque, where syllabification is rule based; English is not syllabified automatically;
- read-aloud button using on-device speech synthesis (nothing leaves the device);
- no timers, no penalty for hints, one instruction at a time, bigger answer targets.
Implementation: CSS custom properties on `<html>` set from the setting by one platform script; each game opts in by using the shared classes. Axe and screenshot tests run with the setting on.

### B. Phonological and decoding practice (new game: `silabas-EFC`, working title "Sonidos y silabas")
Structured literacy skills, short sessions of 5 to 8 minutes, errorless learning (the correct answer is shown after a miss, then retried), immediate feedback, spaced repetition into `repaso-EFC`.
| Module | Skill | Bands |
| --- | --- | --- |
| Sonidos | identify first, last and middle sound; count sounds | b56, b78 |
| Silabas | count and clap syllables, build words from syllables, blend | b56, b78, b910 |
| Rimas | find rhymes, odd one out | b56, b78 |
| Letras que se confunden | b/d, p/q, m/n, was/saw, with audio and a pattern cue | b56, b78 |
| Palabras y pseudopalabras | read-and-choose, decoding of invented words (standard in reading assessment) | b78 to b1112 |
| Orden de letras | rebuild a word from shuffled letters with the sound played | b78, b910 |
Languages: Spanish and Basque (transparent spelling, grapheme to sound rules are regular) in the first release; English as a separate track later because its spelling is opaque.
Audio: recorded audio from Jakin-mina (already 16,600 mp3) is preferred for quality, especially Basque; on-device speech synthesis is the fallback. Decision D4 in `README.md`.

## What the guardian sees
Per-skill accuracy and trend in the progress panel, framed as practice progress. A fixed note: this practice complements, never replaces, the work of a professional; if reading difficulties persist, consult the school counsellor or a specialist. No score is ever shown as a risk estimate.

## Data and privacy
- Stored: `support.reading` boolean per player and numeric game stats. No diagnosis, no free text, no risk score.
- Rules: the setting is writable only by the player owner or a guardian with edit rights (same model as `players/{pid}`), whitelisted key and type in `firestore.rules`, covered by rules tests (IDOR: another family cannot read or write it).
- The setting is included in data export and in the complete erasure.
- No screening test inside the app. If wanted later, only an adult-facing "signs to discuss with a professional" checklist with a disclaimer, reviewed by a specialist; not part of the first release.
- Copy review: no medical claims, no "cure", no "therapy".

## Use cases (main flows)
UC-GH-330 guardian switches reading comfort on for a child; 331 child plays with the setting on (spacing, font, syllables); 332 read-aloud a word; 333 guest toggles the comfort setting; 334 first lesson of a module; 335 sound module round; 336 syllable module round; 337 confusable letters round; 338 pseudoword decoding round; 339 errorless retry after a miss; 340 repaso receives missed items; 341 guardian sees skill progress; 342 setting erased with the account; 343 another family cannot read or set it; 344 teacher sets it for a class student (later, needs classes).

## Accessibility
The game is itself a model of accessible design: all of section A is on by default inside it; keyboard and touch; reduced motion; no color-only feedback; audio always has a visible text equivalent; captions for sound-only cues.

## Tests
Unit: syllabification rules (Spanish, Basque) against a word list with expected splits; grapheme and sound mappings; item generation (no ambiguous items, confusable pairs balanced); mutation >= 80 %. E2E per use case; axe and screenshots with the setting on and off; rules tests for the setting.

## Effort
Part A: M (one platform script, CSS, per-game opt-in, tests across all games). Part B pilot with three modules: L, plus the audio decision.

## Open decisions
D3 (setting in the child profile switched by guardian or teacher, recommended); D4 audio source; whether a specialist reviews the content and the copy before launch (recommended); whether Basque syllable and sound rules are reviewed by a native speaker.

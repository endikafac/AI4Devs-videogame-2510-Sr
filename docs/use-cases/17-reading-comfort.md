# Reading comfort / Comodidad de lectura / Irakurtzeko erosotasuna (UC-GH-330 .. UC-GH-344)

Platform-wide presentation support from `docs/specs/04-reading-support.md`, part A. It is a display setting for everybody (universal design),
never a diagnosis: no medical wording, no risk score, no free text, one boolean per child. The labels are "Reading comfort",
"Comodidad de lectura" and "Irakurtzeko erosotasuna" (also gl, ca, fr in `platform/i18n-platform.js`).

Built: the device setting (header settings panel, guests included), the per-child switch, the shared CSS and classes, the syllable kit
(es and eu), the read-aloud helper, rules, export and erasure. Part B (the phonological game, UC-GH-334..341) and classes (UC-GH-344) are
not built yet and are listed below as such.

Options: spacing (normal, wide, extra wide), font (standard or "clear sans", a system stack of Verdana, Segoe UI, Tahoma), background tint
(none, cream, light gray; a warm or neutral dark in the dark theme) and syllable marks (Spanish and Basque only). **No dyslexia-oriented
font is bundled**: none with a permissive licence is in the repository and nothing is fetched from the network. The spec itself notes that
evidence for special fonts is weak while extra spacing has some evidence.

Games opt in with two classes: `.rc-text` (left aligned, about 60 characters per line) and `.rc-syllables` (the words become `.rc-syl`
spans when syllable marks are on). `PlatformReadingComfort.speakText(text, lang)` reads a text aloud with the on-device voice
(`speechSynthesis`, nothing leaves the device). Games are not retrofitted in this delivery.

## UC-GH-330 A guardian switches reading comfort on for a child
- **Actor:** the account owner, or a guardian with edit rights, in the Familia screen.
- **Main:** the section "Reading comfort" lists every child with its state (On/Off) and a switch button; pressing it saves `players/{pid}.readingSupport` (true, or the field is removed when switched off) and shows "Saved".
- **Alt:** a guardian with view rights sees the state but has no button. Guardians see the children of the families they joined.
- **Err:** a rules or network error shows the usual family error message and the button is enabled again.
- **Acceptance:** only a boolean is stored; the rule refuses strings, numbers, null, lists and unknown keys.
- **Test:** `tests/back/rules.test.mjs` (B-READING), `tests/unit/reading-comfort.test.mjs`; the Familia screen needs a signed in session, not covered by e2e.

## UC-GH-331 A child plays with the setting on
- **Actor:** a child (profile with the flag) or anybody with the device switch on.
- **Main:** wider letter, word and line spacing, left aligned text with a limited line length, the chosen font and background tint apply on every page that has the platform header; if syllable marks are on and the language is Spanish or Basque, `.rc-syllables` text shows `pa·ta·ta`.
- **Alt:** with the setting off nothing changes. English, French, Galician and Catalan text is never syllabified.
- **Err:** a game that has no `.rc-*` classes still gets the spacing, font and tint.
- **Acceptance:** axe clean in both themes on the hub and three games with the setting on; no horizontal scroll at 320 px with extra wide spacing.
- **Notes:** the page text wraps with `overflow-wrap: anywhere` while the setting is on, so grid buttons (for example the MathMaster operations) never push the page wider at 320 px.
- **Test:** `tests/e2e/readingComfort.spec.mjs` (axe light and dark on the hub, mathMaster, ortografia and ahorcado; no horizontal scroll at 320 px on the same four; screenshots off and on), `tests/unit/syllables.test.mjs` (word lists es and eu), `tests/unit/reading-comfort.test.mjs`. Stryker: syllables.js 84.7 %, reading-comfort.js 80.1 %.

## UC-GH-332 Read a word aloud
- **Main:** a game calls `PlatformReadingComfort.speakText(word, lang)`; the on-device voice reads it slowly (rate 0.85).
- **Err:** a browser without speech synthesis, or an empty text, returns false and the game shows its normal text (the text is always visible).
- **Acceptance:** no network call is made by the helper.
- **Test:** `tests/unit/reading-comfort.test.mjs`.

## UC-GH-333 A guest switches the comfort setting for the device
- **Main:** header, settings panel, "Reading comfort" button; the options (spacing, font, background, syllables) appear and the page changes at once. The choice survives a reload (`localStorage`, key `games_hub_reading_comfort`).
- **Alt:** the options can be changed one by one; switching the button off hides them and restores the page.
- **Acceptance:** keyboard operable, labelled controls, 44 px targets, `aria-pressed` reflects the state.
- **Test:** `tests/e2e/readingComfort.spec.mjs`.

## UC-GH-334 .. 341 Phonological practice game (part B)
Not built. Reserved for `silabas-EFC` (first lesson, sounds, syllables, confusable letters, pseudowords, errorless retry, repaso, guardian progress). See the spec.

## UC-GH-342 The setting is erased with the account and exported
- **Main:** `exportData` writes the whole child document, including `readingSupport`; `eraseAccountData` deletes the child document, so the flag goes with it.
- **Test:** by construction (both read and delete whole child documents, `platform/identity.js`); the rules test covers owner-only deletion.

## UC-GH-343 Another family cannot read or set it
- **Main:** a user who is not the owner or a guardian of the family cannot read or write the child document; a view guardian can read but not write.
- **Test:** `tests/back/rules.test.mjs` (B-READING).

## UC-GH-344 A teacher sets it for a class student
Not built (needs classes with per-student settings and a consent review).

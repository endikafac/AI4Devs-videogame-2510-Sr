# Games Hub

A free, ad-free collection of educational games for children (and the adults who help them), played in the
browser and installable as a PWA. Spanish, Basque, Galician, Catalan, English and French are supported.

Live site: Firebase Hosting (project `anthropic-training-hub`, see [DEPLOY.md](DEPLOY.md)).

## Games

| Area | Games |
| --- | --- |
| Maths | MathMaster, TableMaster (times tables), CalcPath, Fractions, Clock, Monedas y compras, Programa al robot, Gira y encaja (mental rotation), Sudoku Kids, Nonogram |
| Language | ReadingCoach, VocabMaster, English Verbs, Euskera, Crossword, Word Search, Typing Master, Ahorcado (hangman in es, en, eu), Ordena la frase, Repaso (spaced repetition) |
| Knowledge | Mapas (maps), GeoQuiz, Tabla Periodica |
| Arcade | Memory, Snake, Arkanoid |

Each game lives in its own folder (`<name>-EFC`, `snake-EHS`, `arkanoid-CSM`) with plain HTML, CSS and
JavaScript, no build step.

## Accounts and profiles

- Guests can play with progress kept on the device.
- A Google account holds the family. The adult creates child profiles (nickname and avatar, optional PIN) and
  can invite other adults as guardians with `edit` or `view` role.
- Progress, points and leaderboards are stored per child in Firestore. The progress panel (`progreso.html`)
  shows each child's activity to the adults.
- Classes and teachers (`profesorado.html`, `clase.html`) use an optional PostgreSQL backend (`platform/backend-pg.js`, `db/`).
- Privacy: data export and full erasure are available from `platform/privacy.html`. Rules are hardened, see
  [docs/security/rules-hardening.md](docs/security/rules-hardening.md).

## Repository layout

| Path | Content |
| --- | --- |
| `platform/` | Shared layer: auth, Firestore access, identity, header, i18n, progress panel, PWA |
| `*-EFC`, `snake-EHS`, `arkanoid-CSM` | The games |
| `firestore.rules`, `firebase.json` | Security rules and hosting config |
| `sw.js`, `manifest.json`, `offline.html` | Offline support |
| `tests/` | Unit, rules, back-end, front, e2e, performance and load tests |
| `docs/` | Use cases, ADRs, security notes and runbooks |

## Run the tests

Requirements: Node.js 20 or newer and, for the rules tests, Java (Firestore emulator).

```bash
cd tests
npm install
npm run verify      # lint, unit tests with coverage gate, PGlite back-end, Firestore rules
```

Individual steps: `npm run lint`, `npm run test:unit`, `npm run test:back` (rules, needs Java; the Firestore emulator uses the dedicated port 8473 set in `firebase.json`),
`npm run test:backpg`, `npm run test:e2e` (Playwright).

To try the site locally, serve the repository root with any static server (for example `npx serve .`).

## Deploy

Order matters, client first and rules second, so that clients never write data the new rules would refuse:

1. `npx firebase deploy --only hosting`
2. `npx firebase deploy --only firestore:rules`

Full steps, Firebase setup and rollback: [DEPLOY.md](DEPLOY.md) and [docs/runbooks/](docs/runbooks/).

## Documentation

- [Use cases](docs/use-cases/README.md)
- [Architecture decisions](docs/adr/): [0001 Jakin-mina federation](docs/adr/0001-federate-jakinmina.md), [0002 asset caching](docs/adr/0002-asset-caching.md)
- [Rules hardening](docs/security/rules-hardening.md)
- [Family accounts](docs/cuenta-familiar.md) and [classes](docs/clases-profesorado.md)
- [Back-end options](docs/backend-opensource.md)
- [Development flow](docs/runbooks/dev-flow.md)

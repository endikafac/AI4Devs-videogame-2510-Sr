// Mutation testing for the pure-logic modules that the unit suites require directly.
// Run from the repo root:  npm --prefix tests run mutation
// One file with only its own tests (fast):
//   MUTATION_TESTS=tests/unit/agelevel.test.mjs npm --prefix tests run mutation -- --mutate platform/agelevel.js
// Thresholds are deliberately modest at first (break 60); raise them as survivors get killed.
const tests = process.env.MUTATION_TESTS || 'tests/unit/*.test.mjs';

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'command',
  commandRunner: { command: `node --test "${tests}"` },
  // The unit tests read many repo files, so mutate in place (restored afterwards by Stryker).
  inPlace: true,
  mutate: [
    'platform/{agelevel,analytics,classes,i18n-classes,interests,jakinmina-sync,juice,srs}.js',
    'platform/kit/random.js',
    'platform/kit/syllables.js',
    'platform/reading-comfort.js',
    'calcPath-EFC/engine.js',
    'nonogram-EFC/engine.js',
    'tableMaster-EFC/tables.js',
    'sudokuKids-EFC/game.js',
    'ortografia-EFC/engine.js',
    'dictado-EFC/engine.js',
    'ordenaFrase-EFC/engine.js',
    'ahorcado-EFC/engine.js',
    'monedas-EFC/engine.js',
    'robot-EFC/engine.js',
    'giraEncaja-EFC/{engine,skills}.js',
    'calculoMental-EFC/engine.js',
    'snake-EHS/engine.js',
    'arkanoid-CSM/engine.js',
    'platform/kit/iso.js',
    'platform/kit/{mastery,pool}.js',
    'platform/kit/{dom,actions}.js',
    'platform/attempts.js',
  ],
  incremental: true,
  incrementalFile: 'tests/reports/stryker-incremental.json',
  coverageAnalysis: 'off',
  concurrency: 4,
  timeoutMS: 60000,
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'tests/reports/mutation/index.html' },
  jsonReporter: { fileName: 'tests/reports/mutation/mutation.json' },
  thresholds: { high: 90, low: 80, break: 60 },
  tempDirName: 'tests/.stryker-tmp',
  cleanTempDir: true,
};

// Flat ESLint config for Games Hub (plain browser scripts + node test tooling).
// Run from the repo root: eslint -c tests/eslint.config.mjs .
import js from '@eslint/js';
import globals from 'globals';

const shared = {
  'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
  'no-empty': ['error', { allowEmptyCatch: true }],
  // Noise: assignments kept for readability in game loops; reported as warning only.
  'no-useless-assignment': 'warn',
  // Pre-existing findings in files owned elsewhere (each listed in docs/runbooks/dev-flow.md);
  // kept as warnings until fixed, then promote to error:
  'no-dupe-keys': 'warn', // mathMaster-EFC/i18n.js (6)
  'no-useless-escape': 'warn', // platform/platform-header.js (1)
  'preserve-caught-error': 'warn', // scripts/gameshub-db-migrate.mjs (1)
  'no-constant-condition': 'warn', // tableMaster-EFC/tables-ui.js (1)
  'no-regex-spaces': 'warn', // 1
};

export default [
  {
    ignores: [
      '**/node_modules/**', 'fonts/**', 'icons/**', '.firebase/**', '**/.stryker-tmp/**',
      '**/reports/**', '.next-*/**', '**/*.min.js', '**/*.ts',
    ],
  },
  js.configs.recommended,
  {
    // Browser scripts: platform and every game. Classic scripts, some also loaded by node
    // tests through require (UMD style), so `module` and `require` are declared.
    files: ['**/*.js'],
    ignores: ['scripts/**', 'db/**', 'tests/**'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, ...globals.serviceworker, module: 'writable', require: 'readonly', firebase: 'readonly' },
    },
    // no-undef is off here: classic scripts share globals across <script> tags (Dyn,
    // PlatformI18n, ...), so a per-file check cannot know them. The unit and E2E suites
    // catch undefined names at runtime.
    rules: { ...shared, 'no-undef': 'off' },
  },
  {
    files: ['tests/**/*.mjs', 'scripts/**/*.mjs'],
    // Browser globals too: Playwright page.evaluate callbacks run in the page.
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: shared,
  },
  {
    // page.evaluate callbacks reference page globals (CalcPath, Mapas, ...) that exist only in the browser.
    files: ['tests/front/**/*.mjs', 'tests/e2e/**/*.{mjs,js,ts}'],
    rules: { 'no-undef': 'off' },
  },
  {
    files: ['scripts/**/*.js', 'db/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node } },
    rules: shared,
  },
];

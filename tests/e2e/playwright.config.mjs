import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 4391);
// CHANNEL=chrome uses the installed Chrome; by default the bundled Chromium is tried first.
const channel = process.env.E2E_CHANNEL || undefined;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  outputDir: './.out/results',
  fullyParallel: false,
  workers: 1,
  retries: 1, // a retry that passes is reported as flaky (see flaky-reporter.mjs), never silently
  timeout: 60_000,
  // 5 %: the baselines were taken on Windows and CI renders text with Linux fonts (2 to 4.3 % of the pixels differ, all of it text antialiasing, see
  // the artifact of the e2e job). Layout changes move far more pixels than that.
  expect: { timeout: 8_000, toHaveScreenshot: { maxDiffPixelRatio: 0.05 } },
  globalTeardown: './axe-aggregate.mjs',
  reporter: [['list'], ['./flaky-reporter.mjs'], ['json', { outputFile: './.out/results.json' }]],
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel,
    locale: 'es-ES',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node static-server.mjs',
    cwd: import.meta.dirname,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: false,
    env: { E2E_PORT: String(PORT) },
  },
});

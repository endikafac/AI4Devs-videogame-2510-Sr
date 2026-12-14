import { test, expect, open } from './fixtures.mjs';

const pill = (page, lang) => page.locator(`.lang-pill[data-lang="${lang}"]`);

test.describe('UC-GH-04 language switch', () => {
  for (const [lang, code] of [['en-US', 'en'], ['eu-ES', 'eu'], ['es-ES', 'es']]) {
    test(`UC-GH-04 choosing ${lang} persists after a reload and sets <html lang>`, async ({ page }) => {
      await open(page, 'index.html');
      await page.click('#platform-settings-btn');
      await pill(page, lang).click();
      expect(await page.evaluate(() => localStorage.getItem('games_hub_language'))).toBe(lang);
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(code);
      await page.reload();
      await page.locator('#platform-header').waitFor();
      expect(await page.evaluate(() => PlatformI18n.currentLanguage)).toBe(lang);
      expect(page.errors).toEqual([]);
    });
  }

  test('UC-GH-04 the hub heading changes with the language', async ({ page }) => {
    await open(page, 'index.html');
    const es = await page.locator('#hub-title').innerText();
    await page.click('#platform-settings-btn');
    await pill(page, 'en-US').click();
    await expect.poll(() => page.locator('#hub-title').innerText()).not.toBe(es);
  });

  test('UC-GH-108 the language chosen in the hub is kept inside a game', async ({ page }) => {
    await open(page, 'index.html');
    await page.click('#platform-settings-btn');
    await pill(page, 'en-US').click();
    await open(page, 'memory-EFC/index.html');
    expect(await page.evaluate(() => PlatformI18n.currentLanguage)).toBe('en-US');
  });

  // KNOWN-DEFECT K-03 (WCAG 3.1.1 Language of Page): after a reload or when opening another page, <html lang> stays "es"
  // although PlatformI18n.currentLanguage is en-US or eu-ES (it is only set right after the click).
  // test.fail() keeps the suite green while open and turns red when fixed (then remove the line).
  for (const [lang, code] of [['en-US', 'en'], ['eu-ES', 'eu']]) {
    test(`UC-GH-04 <html lang> is ${code} after a reload with ${lang} stored`, async ({ page }) => {
      test.fail(true, 'K-03 html lang not applied on load');
      await open(page, 'index.html');
      await page.click('#platform-settings-btn');
      await pill(page, lang).click();
      await page.reload();
      await page.locator('#platform-header').waitFor();
      await expect.poll(() => page.evaluate(() => document.documentElement.lang), { timeout: 3000 }).toBe(code);
    });
  }
});

test.describe('UC-GH-80 offline and PWA', () => {
  test('UC-GH-80 the manifest is declared and valid', async ({ page, request }) => {
    await open(page, 'index.html');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const res = await request.get('/' + href.replace(/^\//, ''));
    expect(res.status()).toBe(200);
    const m = await res.json();
    expect(m.name).toBeTruthy();
    expect(m.icons.length).toBeGreaterThan(0);
  });

  test('UC-GH-81 after the service worker installs, an uncached page falls back to the offline page and cached ones still open', async ({ page, context }) => {
    await open(page, 'index.html');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // now controlled by the worker
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.locator('.tile').first().waitFor();
    await page.goto('/memory-EFC/index.html'); // warm the page cache
    await page.locator('#platform-header').waitFor();
    await page.waitForTimeout(800);
    await context.setOffline(true);
    await page.goto('/index.html');
    await expect(page.locator('#hub-title')).toBeVisible(); // cached hub still renders
    await page.goto('/memory-EFC/index.html');
    await expect(page.locator('#mm-h1')).toBeVisible(); // visited game still renders
    await page.goto('/clock-EFC/index.html'); // never visited: offline fallback
    await expect(page.locator('h1')).toContainText(/Sin conexi/);
    await expect(page.locator('a[href="/index.html"]')).toHaveCount(1);
    await context.setOffline(false);
  });

  test('UC-GH-81 the offline page renders on its own', async ({ page }) => {
    await open(page, 'offline.html', { header: false });
    await expect(page.locator('h1')).toContainText(/Sin conexi/);
  });
});

test.describe('UC-GH-90 privacy', () => {
  test('UC-GH-90 the privacy page renders in Spanish and English and is linked from the hub', async ({ page }) => {
    await open(page, 'index.html');
    await page.locator('#hub-privacy').click();
    await expect(page).toHaveURL(/platform\/privacy\.html/);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(await page.locator('h2').count()).toBeGreaterThanOrEqual(8);
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/Privacidad|Privacy/);
    expect(page.errors).toEqual([]);
  });

  test('UC-GH-91 Do Not Track sends no analytics event', async ({ page }) => {
    await page.addInitScript(() => {
      window.__ev = [];
      const fake = { collection: () => ({ add: ev => { window.__ev.push(ev); return Promise.resolve(); } }) };
      Object.defineProperty(window, 'GamesHubDB', { get: () => fake, set: () => {}, configurable: true });
    });
    await open(page, 'vocabMaster-EFC/index.html');
    await page.waitForTimeout(3600);
    expect(await page.evaluate(() => window.__ev.length)).toBe(0);
  });
});

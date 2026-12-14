import { test, expect, open, gameDirs, hScroll, VIEWPORTS } from './fixtures.mjs';

// Game folders the hub deliberately does not list as a card (see docs/use-cases/11-games.md).
const NOT_IN_HUB = ['arkanoid-CSM', 'geoQuiz-EFC', 'nonogram-EFC', 'sudokuKids-EFC'];

test.describe('UC-GH-01 browse the hub and open a game', () => {
  test('UC-GH-01 hub lists every game card and each link resolves without a 404', async ({ page, request }) => {
    await open(page, 'index.html');
    await page.locator('.tile').first().waitFor();
    const hrefs = await page.$$eval('.tile[href], .tile a[href], .today-card[href]', as => [...new Set(as.map(a => a.getAttribute('href')))]);
    expect(hrefs.length).toBeGreaterThanOrEqual(17);

    // every game folder is either a card in the hub or on the documented allow-list
    const linked = new Set(hrefs.map(h => h.split('/')[0]));
    const orphan = gameDirs().filter(d => !linked.has(d) && !NOT_IN_HUB.includes(d));
    expect(orphan, 'game folders with no hub card').toEqual([]);

    for (const href of hrefs) {
      const res = await request.get('/' + href);
      expect(res.status(), `${href} must resolve`).toBe(200);
    }
    expect(page.errors).toEqual([]);
  });

  test('UC-GH-01 every card has a visible title, description and an accessible link name', async ({ page }) => {
    await open(page, 'index.html');
    const cards = page.locator('a.tile[data-id]');
    await cards.first().waitFor();
    const n = await cards.count();
    expect(n).toBeGreaterThanOrEqual(16);
    for (let i = 0; i < n; i++) {
      const c = cards.nth(i);
      expect((await c.getAttribute('aria-label')) || '').toMatch(/\S/);
      expect((await c.locator('.tile-title').innerText()).trim().length).toBeGreaterThan(1);
      expect((await c.locator('.tile-desc').innerText()).trim().length).toBeGreaterThan(5);
    }
  });

  test('UC-GH-02 search narrows the grid and an empty result shows the no-games message', async ({ page }) => {
    await open(page, 'index.html');
    await page.locator('.tile-wrap').first().waitFor();
    const all = await page.locator('.tile-wrap').count();
    await page.fill('#hub-q', 'reloj');
    await expect.poll(() => page.locator('.tile-wrap').count()).toBeLessThan(all);
    await page.fill('#hub-q', 'zzzzqq');
    await expect(page.locator('#hub-none')).toBeVisible();
    await page.fill('#hub-q', '');
    await expect.poll(() => page.locator('.tile-wrap').count()).toBe(all);
  });

  test('UC-GH-02 a favourite persists across reloads', async ({ page }) => {
    await open(page, 'index.html');
    await page.locator('.fav').first().click();
    await expect(page.locator('.fav[aria-pressed="true"]')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('.fav[aria-pressed="true"]')).toHaveCount(1);
  });

  test('UC-GH-03 the daily challenge card points to a game that exists', async ({ page, request }) => {
    await open(page, 'index.html');
    const href = await page.locator('.today-card').getAttribute('href');
    expect(href).toBeTruthy();
    expect((await request.get('/' + href)).status()).toBe(200);
  });
});

test.describe('UC-GH-01 hub is responsive', () => {
  for (const vp of VIEWPORTS) {
    test(`UC-GH-01 hub at ${vp.width}x${vp.height} has no horizontal scroll and no console errors`, async ({ page }) => {
      // KNOWN-DEFECT K-01: at 320px the periodic table "lab" tile (.tile.lab) is 352px wide and scrolls the page by 32px.
      // test.fail() keeps the suite green while the defect is open and turns red as soon as it is fixed (then remove this line).
      test.fail(vp.width === 320, 'K-01 lab tile overflows at 320px');
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await open(page, 'index.html');
      await page.locator('.tile').first().waitFor();
      expect(await hScroll(page)).toBeLessThanOrEqual(1);
      expect(page.errors).toEqual([]);
    });

    test(`UC-GH-01 visual snapshot of the hub at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript(() => localStorage.setItem('games_hub_f_cat', 'math'));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, 'index.html');
      await page.locator('.tile').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      // The daily challenge, streak and "continue" rows depend on the date, so they are masked.
      await expect(page).toHaveScreenshot(`hub-${vp.name}.png`, {
        fullPage: false,
        mask: [page.locator('#hub-today'), page.locator('#hub-me'), page.locator('#hub-continue')],
      });
    });
  }

  test('UC-GH-05 primary hub buttons are at least 44px tall at 320px', async ({ page }) => {
    // KNOWN-DEFECT K-02: chips (34-40px), hub buttons (40px) and the settings button (40px) are under 44px at 320px.
    test.fail(true, 'K-02 hub controls under 44px');
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, 'index.html');
    await page.locator('.tile').first().waitFor();
    const small = await page.evaluate(() => [...document.querySelectorAll('.hub-btn, .chip, .tile, .fav, #platform-settings-btn, .today-card')]
      .filter(e => e.offsetParent)
      .map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(x => x.h < 44 || x.w < 44));
    expect(small, 'hub controls under 44px: ' + JSON.stringify(small)).toEqual([]);
  });
});

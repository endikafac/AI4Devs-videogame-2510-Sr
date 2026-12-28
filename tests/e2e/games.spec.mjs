import { test, expect, open, gameDirs, hScroll, VIEWPORTS } from './fixtures.mjs';

// UC-GH-100 .. UC-GH-120: every game page loads cleanly on phone, tablet and desktop.
const DIRS = gameDirs();

test('UC-GH-100 the game catalogue on disk is not empty', () => {
  expect(DIRS.length).toBeGreaterThanOrEqual(19);
});

for (const dir of DIRS) {
  for (const vp of VIEWPORTS) {
    test(`UC-GH-100 ${dir} loads at ${vp.width}x${vp.height} with no console errors and no horizontal page scroll`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      // Arkanoid is a stand-alone canvas page without the platform header.
      await open(page, `${dir}/index.html`, { header: dir !== 'arkanoid-CSM' && dir !== 'geoQuiz-EFC' });
      await page.waitForTimeout(800);
      expect(await page.title()).toMatch(/\S/);
      expect(await hScroll(page), `horizontal scroll of ${await hScroll(page)}px`).toBeLessThanOrEqual(1);
      expect(page.errors).toEqual([]);
    });
  }
}

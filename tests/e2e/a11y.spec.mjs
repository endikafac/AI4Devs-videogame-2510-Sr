import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, gameDirs } from './fixtures.mjs';

const KNOWN = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'axe-known.json'), 'utf8')).pages;

// UC-GH-06 accessibility: axe (wcag2a, wcag2aa, wcag22aa) on the hub and every game start screen.
// Serious and critical findings that are NOT in axe-known.json fail the test (regressions); known ones and all minor/moderate
// ones are only reported in axe-report.json and in docs/use-cases/11-games.md.
const OUT = path.join(import.meta.dirname, '.out', 'axe');
const PAGES = ['index.html', 'platform/privacy.html', ...gameDirs().map(d => `${d}/index.html`)];

for (const url of PAGES) {
  test(`UC-GH-06 axe wcag2a/2aa/22aa on ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, url, { header: !/arkanoid|geoQuiz/.test(url) });
    await page.waitForTimeout(1200);
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    const violations = res.violations.map(v => ({
      id: v.id, impact: v.impact, help: v.help,
      nodes: v.nodes.map(n => ({ target: n.target, html: n.html.slice(0, 160) })),
    }));
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, url.replace(/[\\/]/g, '__') + '.json'), JSON.stringify({ page: url, violations }, null, 2));
    const blocking = violations.filter(v => (v.impact === 'serious' || v.impact === 'critical') && !(KNOWN[url] || []).includes(v.id));
    expect(blocking.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`), 'new serious/critical axe violations (known ones are listed in axe-known.json)').toEqual([]);
  });
}

// UC-GH-05 touch targets: reported for every game, enforced only for the hub (see hub.spec.mjs).
test('UC-GH-05 report primary button sizes in every game at 320px', async ({ page }, info) => {
  test.setTimeout(300_000); // it visits every game, so it grows with the catalogue
  await page.setViewportSize({ width: 320, height: 640 });
  const report = {};
  for (const dir of gameDirs()) {
    await open(page, `${dir}/index.html`, { header: !/arkanoid|geoQuiz/.test(dir) });
    await page.waitForTimeout(600);
    report[dir] = await page.evaluate(() => [...document.querySelectorAll('button, a.hub-btn, [role="button"], a[class*="btn"]')]
      .filter(e => e.offsetParent && !e.closest('#platform-header'))
      .map(e => { const r = e.getBoundingClientRect(); return { sel: e.id ? '#' + e.id : (e.className || e.tagName).toString().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(x => x.h < 44 || x.w < 44));
  }
  fs.mkdirSync(path.join(import.meta.dirname, '.out'), { recursive: true });
  fs.writeFileSync(path.join(import.meta.dirname, '.out', 'touch-targets.json'), JSON.stringify(report, null, 2));
  info.annotations.push({ type: 'touch-targets-under-44px', description: Object.entries(report).map(([k, v]) => `${k}:${v.length}`).join(' ') });
  expect(Object.keys(report).length).toBeGreaterThan(0);
});

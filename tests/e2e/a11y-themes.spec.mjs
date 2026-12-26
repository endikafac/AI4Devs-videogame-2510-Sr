import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, open } from './fixtures.mjs';

// UC-GH-06 accessibility in both themes: axe with every tag (including best-practice) on the hub and three games, light and dark.
// All impacts are written to .out/axe-themes/; serious and critical findings fail the test, moderate and minor ones are triaged in docs/audit-2026-12.md (O-10).
const OUT = path.join(import.meta.dirname, '.out', 'axe-themes');
const PAGES = ['index.html', 'mathMaster-EFC/index.html', 'sudokuKids-EFC/index.html', 'tableMaster-EFC/index.html'];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

for (const url of PAGES) {
  for (const theme of ['light', 'dark']) {
    test(`UC-GH-06 axe all tags in ${theme} theme on ${url}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: theme });
      await page.addInitScript(t => { try { localStorage.setItem('games_hub_theme', t); localStorage.setItem('mathmaster_theme', t); } catch { /* storage blocked */ } }, theme);
      await open(page, url);
      await page.waitForTimeout(1200);
      const res = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const violations = res.violations.map(v => ({
        id: v.id, impact: v.impact, help: v.help,
        nodes: v.nodes.map(n => ({ target: n.target, html: n.html.slice(0, 160) })),
      }));
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, `${theme}__${url.replace(/[\\/]/g, '__')}.json`), JSON.stringify({ page: url, theme, violations }, null, 2));
      const blocking = violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
      expect(blocking.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
    });
  }
}

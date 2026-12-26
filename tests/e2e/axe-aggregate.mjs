// Global teardown: merges the per-page axe results into tests/e2e/axe-report.json.
import fs from 'node:fs';
import path from 'node:path';

export default function aggregate() {
  const dir = path.join(import.meta.dirname, '.out', 'axe');
  if (!fs.existsSync(dir)) return;
  const pages = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const byRule = {};
  for (const p of pages) for (const v of p.violations) {
    const r = (byRule[v.id] ||= { id: v.id, impact: v.impact, help: v.help, count: 0, pages: {} });
    r.count += v.nodes.length;
    (r.pages[p.page] ||= []).push(...v.nodes.map(n => n.target.join(' ')));
  }
  const rules = Object.values(byRule).sort((a, b) => b.count - a.count);
  const out = { generatedAt: new Date().toISOString(), tags: ['wcag2a', 'wcag2aa', 'wcag22aa'], pagesScanned: pages.map(p => p.page), blocking: rules.filter(r => ['serious', 'critical'].includes(r.impact)).map(r => r.id), rules };
  fs.writeFileSync(path.join(import.meta.dirname, 'axe-report.json'), JSON.stringify(out, null, 2) + '\n');
}

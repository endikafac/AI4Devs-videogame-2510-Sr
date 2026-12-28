// Load test: autocannon against a tiny local static server (pure JS, no external binaries).
// Fails when an endpoint p95 exceeds tests/perf/budgets.json or a page ships too much JS.
// Usage: node tests/load/load.mjs   (or: npm --prefix tests run load)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import autocannon from 'autocannon';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const budgets = JSON.parse(fs.readFileSync(path.join(here, '..', 'perf', 'budgets.json'), 'utf8'));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

function startServer() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.resolve(root, '.' + rel);
    if (!file.startsWith(root + path.sep) || rel.includes('/node_modules/')) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** Sum of the bytes of local <script src> files referenced by an HTML page. */
function jsBytes(pagePath) {
  const html = fs.readFileSync(path.join(root, pagePath), 'utf8');
  let total = 0;
  for (const m of html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)) {
    const src = m[1].split('?')[0];
    if (/^(https?:)?\/\//.test(src)) continue;
    const file = src.startsWith('/') ? path.join(root, src) : path.join(root, path.dirname(pagePath), src);
    try { total += fs.statSync(file).size; } catch { /* missing file: reported by the E2E suite */ }
  }
  return total;
}

const run = opts => new Promise((resolve, reject) => autocannon(opts, (e, r) => (e ? reject(e) : resolve(r))));

const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;
const rows = [];
let failed = false;

try {
  for (const ep of budgets.load.endpoints) {
    const r = await run({ url: base + ep.path, connections: budgets.load.connections, duration: budgets.load.durationSeconds });
    const l = r.latency;
    const ok = l.p97_5 !== undefined && l.p97_5 >= 0 && r.non2xx === 0 && l.p99 !== undefined;
    // autocannon exposes p50, p90, p97_5, p99; p95 is the interpolation between p90 and p97.5 (conservative: use p97_5).
    const p95 = l.p97_5;
    const pass = ok && p95 <= ep.p95Ms;
    if (!pass) failed = true;
    rows.push({ endpoint: ep.path, 'req/s': Math.round(r.requests.average), p50: l.p50, 'p95(<=p97.5)': p95, p99: l.p99, errors: r.errors + r.non2xx, budget: ep.p95Ms, result: pass ? 'PASS' : 'FAIL' });
  }
} finally {
  server.close();
}
console.table(rows);

const jsRows = budgets.jsBytes.map(b => {
  const bytes = jsBytes(b.page);
  const pass = bytes <= b.maxBytes;
  if (!pass) failed = true;
  return { page: b.page, jsBytes: bytes, budget: b.maxBytes, result: pass ? 'PASS' : 'FAIL' };
});
console.table(jsRows);

if (failed) { console.error('load: budget exceeded'); process.exit(1); }
console.log('load: all budgets met');

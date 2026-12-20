// Minimal static server for the e2e suite (Firebase Hosting serves the repo root as-is).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.mp3': 'audio/mpeg', '.ico': 'image/x-icon',
};

// Production headers (CSP, COOP, CORP, ...) from firebase.json, so every e2e run is under the real CSP and
// a violation shows up as a console error in the fixtures (SEC-WEB-02).
const HOSTING = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8')).hosting;
function hostingHeaders(p) {
  const out = {};
  for (const block of HOSTING.headers || []) {
    if (block.source === '**' || block.source === p) for (const h of block.headers) out[h.key.toLowerCase()] = h.value;
  }
  return out;
}

export function createServer() {
  return http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    const headers = { ...hostingHeaders(p), 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' };
    if (p === '/sw.js') headers['cache-control'] = 'no-cache, no-store, must-revalidate';
    res.writeHead(200, headers);
    fs.createReadStream(f).pipe(res);
  });
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('static-server.mjs')) {
  const port = Number(process.env.E2E_PORT || 4391);
  createServer().listen(port, '127.0.0.1', () => console.log('e2e static server on http://127.0.0.1:' + port));
}

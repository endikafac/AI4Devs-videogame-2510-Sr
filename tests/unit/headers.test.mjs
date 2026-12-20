// SEC-WEB-01..03: security headers declared in firebase.json (no network, no emulator).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const config = JSON.parse(readFileSync(path.join(root, 'firebase.json'), 'utf8'));
const blocks = config.hosting.headers;
const global = Object.fromEntries(blocks.find((b) => b.source === '**').headers.map((h) => [h.key, h.value]));

test('should_declare_every_required_security_header_when_serving_any_path', () => {
  for (const key of [
    'X-Content-Type-Options', 'X-Frame-Options', 'Strict-Transport-Security', 'Referrer-Policy',
    'Permissions-Policy', 'Cross-Origin-Opener-Policy', 'Cross-Origin-Resource-Policy', 'Content-Security-Policy',
  ]) assert.ok(global[key], `missing ${key}`);
  assert.equal(global['X-Content-Type-Options'], 'nosniff');
  assert.equal(global['Cross-Origin-Resource-Policy'], 'same-origin');
  assert.match(global['Strict-Transport-Security'], /max-age=(\d{8,})/);
});

test('should_forbid_eval_and_dangerous_sources_when_reading_the_csp', () => {
  const csp = global['Content-Security-Policy'];
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(csp, /(^|[ ;])\*([ ;]|$)/, 'bare wildcard source');
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.match(csp, /default-src 'self'/);
});

test('should_keep_popup_bridge_working_when_checking_coop', () => {
  assert.equal(global['Cross-Origin-Opener-Policy'], 'same-origin-allow-popups');
  const sync = blocks.find((b) => b.source === '/jakinmina-sync.html');
  assert.equal(sync.headers.find((h) => h.key === 'Cross-Origin-Opener-Policy').value, 'unsafe-none');
});

test('should_publish_security_txt_when_deployed', () => {
  assert.ok(existsSync(path.join(root, 'security.txt')));
  const txt = readFileSync(path.join(root, 'security.txt'), 'utf8');
  assert.match(txt, /^Contact: \S+/m);
  const expires = /^Expires: (\S+)/m.exec(txt);
  assert.ok(expires && Date.parse(expires[1]) > Date.now(), 'security.txt expired');
  assert.ok(config.hosting.rewrites.some((r) => r.source === '/.well-known/security.txt'));
});

test('should_not_serve_sources_or_tests_when_hosting', () => {
  for (const pat of ['tests/**', 'docs/**', 'db/**', 'scripts/**', '*.md']) assert.ok(config.hosting.ignore.includes(pat), pat);
});

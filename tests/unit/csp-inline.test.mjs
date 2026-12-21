// SEC-WEB-02: the CSP drops 'unsafe-inline' for scripts, so no page may rely on inline code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
const Actions = require('../../platform/kit/actions.js');
const SKIP = new Set(['node_modules', 'tests', '.git', '.stryker-tmp', 'docs', 'db', 'scripts', '.firebase', 'fonts', 'icons']);

function walk(dir, ext, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (name.endsWith(ext)) out.push(p);
  }
  return out;
}
const rel = (p) => path.relative(root, p).replaceAll('\\', '/');

test('should_have_no_inline_script_or_event_attribute_when_reading_any_html_page', () => {
  const bad = [];
  for (const f of walk(root, '.html')) {
    const html = readFileSync(f, 'utf8');
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (!/\bsrc\s*=/.test(m[1]) && m[2].trim()) bad.push(`${rel(f)}: inline <script>`);
    }
    if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) bad.push(`${rel(f)}: inline event handler`);
    if (/href\s*=\s*["']\s*javascript:/i.test(html)) bad.push(`${rel(f)}: javascript: url`);
  }
  assert.deepEqual(bad, []);
});

test('should_generate_no_inline_handlers_when_scanning_game_scripts', () => {
  // geoQuiz-EFC/game.js is dead code: its page only redirects to mapas-EFC.
  const ALLOWED = new Set(['geoQuiz-EFC/game.js']);
  const bad = [];
  for (const f of walk(root, '.js')) {
    if (ALLOWED.has(rel(f))) continue;
    if (/\bon(click|change|input|submit|keydown|keyup|load|error)=\\?["']/.test(readFileSync(f, 'utf8'))) bad.push(rel(f));
  }
  assert.deepEqual(bad, []);
});

test('should_forbid_unsafe_inline_for_scripts_when_reading_the_csp', () => {
  const cfg = JSON.parse(readFileSync(path.join(root, 'firebase.json'), 'utf8'));
  const csp = cfg.hosting.headers.find((b) => b.source === '**').headers.find((h) => h.key === 'Content-Security-Policy').value;
  const script = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src'));
  assert.ok(script && !script.includes("'unsafe-inline'") && !script.includes("'unsafe-eval'"), script);
});

const el = (data, extra = {}) => ({ dataset: data, disabled: false, getAttribute: () => null, ...extra });

test('should_call_own_function_with_text_or_number_when_resolving_an_action', () => {
  const api = { go() {}, num() {}, none() {} };
  assert.deepEqual(Actions.resolve(api, el({ act: 'go', arg: 'a b' })), { name: 'go', args: ['a b'] });
  assert.deepEqual(Actions.resolve(api, el({ act: 'num', arg: '7', num: '' })), { name: 'num', args: [7] });
  assert.deepEqual(Actions.resolve(api, el({ act: 'none' })), { name: 'none', args: [] });
});

test('should_refuse_inherited_missing_disabled_or_non_function_actions_when_resolving', () => {
  const api = { go() {}, value: 3 };
  for (const e of [el({ act: 'toString' }), el({ act: '__proto__' }), el({ act: 'nope' }), el({ act: 'value' }),
    el({ act: 'go' }, { disabled: true }), el({ act: 'go' }, { getAttribute: () => 'true' }), el({})]) {
    assert.equal(Actions.resolve(api, e), null);
  }
  assert.equal(Actions.resolve(null, el({ act: 'go' })), null);
  assert.equal(Actions.resolve(api, null), null);
});

test('should_only_honour_aria_disabled_true_and_ignore_a_missing_act_when_resolving', () => {
  const api = { go() {}, undefined() {} };
  const ariaOnly = (v) => el({ act: 'go' }, { getAttribute: (n) => (n === 'aria-disabled' ? v : 'true') });
  assert.equal(Actions.resolve(api, ariaOnly('true')), null);
  assert.deepEqual(Actions.resolve(api, ariaOnly('false')), { name: 'go', args: [] });
  assert.equal(Actions.resolve(api, el({})), null); // no data-act must not match an api method named "undefined"
});

test('should_listen_to_click_and_look_up_data_act_and_not_call_when_nothing_resolves', () => {
  const seen = {};
  let called = 0;
  const api = { boom() { called++; } };
  const target = { addEventListener: (t, h) => { seen.type = t; seen.h = h; }, contains: () => true };
  Actions.bind(target, api);
  assert.equal(seen.type, 'click');
  let selector;
  seen.h({ target: { closest: (sel) => { selector = sel; return { dataset: { act: 'nope' }, disabled: false, getAttribute: () => null }; } } });
  assert.equal(selector, '[data-act]');
  seen.h({ target: { closest: () => ({ dataset: { act: 'boom' }, disabled: true, getAttribute: () => null }) } });
  assert.equal(called, 0);
  seen.h({ target: { closest: () => ({ dataset: { act: 'boom' }, disabled: false, getAttribute: () => null }) } });
  assert.equal(called, 1);
});

test('should_dispatch_only_inside_the_target_when_binding_a_click', () => {
  const calls = [];
  const api = { go(a) { calls.push(a); } };
  let handler;
  const target = { addEventListener: (_t, h) => { handler = h; }, contains: (n) => n.inside };
  Actions.bind(target, api);
  const mk = (inside) => ({ target: { closest: () => ({ dataset: { act: 'go', arg: 'x' }, disabled: false, getAttribute: () => null, inside }) } });
  handler(mk(true));
  handler(mk(false));
  handler({ target: { closest: () => null } });
  handler({ target: null });
  assert.deepEqual(calls, ['x']);
});

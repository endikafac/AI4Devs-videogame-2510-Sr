// SEC-INPUT-03 (S3): user controlled data must never reach innerHTML as markup.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const Dom = createRequire(import.meta.url)(path.join(root, 'platform/kit/dom.js'));

const PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '"><script>alert(1)</script>',
  "' onmouseover='alert(1)",
  '`onfocus=alert(1)`',
];

// Nothing from a payload may survive as markup: no raw tag opener and no raw quote from the data.
function assertInert(html, label) {
  assert.ok(!/<img[\s>]/i.test(html), label + ': raw <img');
  assert.ok(!/<script/i.test(html), label + ': raw <script');
  assert.ok(!/"><script/i.test(html), label + ': attribute break out');
  assert.ok(!/onmouseover='alert/.test(html) && !/' onmouseover=/.test(html), label + ': quote break out');
  for (const p of PAYLOADS) assert.ok(!html.includes(p), label + ': raw payload present: ' + p);
}

// ---- (a) Dom.esc --------------------------------------------------------------------------------------------

test('should_escape_every_dangerous_character_when_esc_gets_payloads', () => {
  assert.equal(Dom.esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(Dom.esc('"><script>'), '&quot;&gt;&lt;script&gt;');
  assert.equal(Dom.esc("' onmouseover="), '&#39; onmouseover=');
  assert.equal(Dom.esc('`x`'), '&#96;x&#96;');
  for (const p of PAYLOADS) assert.ok(!/[<>"'`]/.test(Dom.esc(p)));
});

test('should_return_empty_string_when_esc_gets_null_or_undefined', () => {
  assert.equal(Dom.esc(null), '');
  assert.equal(Dom.esc(undefined), '');
});

test('should_stringify_when_esc_gets_numbers_and_falsy_values', () => {
  assert.equal(Dom.esc(42), '42');
  assert.equal(Dom.esc(0), '0');
  assert.equal(Dom.esc(false), 'false');
});

test('should_escape_again_when_esc_gets_already_escaped_text', () => {
  assert.equal(Dom.esc('&lt;b&gt;'), '&amp;lt;b&amp;gt;');
  assert.equal(Dom.esc(Dom.esc('<')), '&amp;lt;');
});

test('should_escape_values_but_not_literals_when_html_tag_is_used', () => {
  const nick = '<img src=x onerror=alert(1)>';
  const out = Dom.html`<b title="${nick}">${nick}</b>`;
  assert.equal(out, '<b title="&lt;img src=x onerror=alert(1)&gt;">&lt;img src=x onerror=alert(1)&gt;</b>');
  assert.equal(Dom.html`<i>${Dom.raw('<u>ok</u>')}</i>`, '<i><u>ok</u></i>');
  assert.equal(Dom.html`a${null}b${7}`, 'ab7');
});

test('should_expose_a_browser_global_when_module_is_undefined', () => {
  const self = {};
  const api = new Function('self', 'module', read('platform/kit/dom.js') + '\nreturn self.Dom;')(self, undefined);
  assert.equal(api.esc('<'), '&lt;');
});

// ---- fake DOM -----------------------------------------------------------------------------------------------

function fakeEl() {
  const el = { innerHTML: '', textContent: '', className: '', style: {}, dataset: {}, children: [] };
  return new Proxy(el, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'querySelectorAll') return () => [];
      if (k === 'classList') return { add() {}, remove() {}, toggle() {}, contains: () => false };
      if (typeof k === 'string' && !k.startsWith('on') && k !== 'then') return () => fakeEl();
      return undefined;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

function makeDocument() {
  const byId = {};
  const doc = {
    byId,
    createElement: () => fakeEl(),
    getElementById: id => (byId[id] ||= fakeEl()),
    addEventListener() {},
    body: fakeEl(),
    documentElement: { lang: 'es' },
    querySelectorAll: () => [],
    querySelector: () => null,
  };
  return doc;
}

function loadScript(file, ctx, tail = '') {
  vm.createContext(ctx);
  vm.runInContext(read('platform/kit/dom.js') + ';this.Dom = self.Dom;', ctx);
  return vm.runInContext(read(file) + tail, ctx);
}

function baseCtx(extra = {}) {
  const document = makeDocument();
  const ctx = {
    console, document, self: {}, querySelectorAll: () => [], location: { pathname: '/index.html', search: '' },
    PlatformI18n: { t: k => k, getLevelName: () => 'Lv', currentLanguage: 'es-ES' },
    PlatformFirestore: { levelFromXP: () => 1, xpToNextLevel: () => 5 },
    localStorage: { getItem: () => null, setItem() {} },
    ...extra,
  };
  ctx.window = ctx;
  return ctx;
}

// ---- (b) platform-header ------------------------------------------------------------------------------------

test('should_not_inject_markup_when_header_renders_hostile_profile_data', () => {
  for (const p of PAYLOADS) {
    const ctx = baseCtx();
    loadScript('platform/platform-header.js', ctx, ';this.PH = PlatformHeader;');
    const PH = ctx.PH;
    PH._opts = { gameName: p, gameIcon: p, rootPath: '../' };
    PH._userProfile = { username: p, avatar: p, email: p, photoURL: 'javascript:' + p, xp: p, totalPoints: p };
    PH._renderUserArea();
    assertInert(ctx.document.byId['platform-user-area'].innerHTML, 'user area');
    assertInert(ctx.document.byId['platform-dropdown'].innerHTML, 'dropdown');
  }
});

test('should_not_inject_markup_when_header_renders_hostile_game_name', () => {
  const ctx = baseCtx();
  loadScript('platform/platform-header.js', ctx, ';this.PH = PlatformHeader;');
  const made = [];
  ctx.document.createElement = () => { const e = fakeEl(); made.push(e); return e; };
  ctx.PH._opts = { gameName: PAYLOADS[0], gameIcon: PAYLOADS[1], rootPath: '../' };
  ctx.PH._inject();
  const header = made[0];
  assertInert(header.innerHTML, 'header');
  assert.match(header.innerHTML, /&lt;img src=x/);
});

// ---- identity -----------------------------------------------------------------------------------------------

test('should_not_inject_markup_when_identity_setup_gets_hostile_nickname', () => {
  for (const p of PAYLOADS) {
    const ctx = baseCtx();
    loadScript('platform/identity.js', ctx, ';this.PI = PlatformIdentity;');
    const wrap = fakeEl();
    ctx.document.createElement = () => wrap;
    ctx.PI.showSetup({ nicknameKey: 'k', username: p, avatar: p }, p);
    assertInert(wrap.innerHTML, 'showSetup');
  }
});

test('should_not_inject_markup_when_identity_players_list_gets_hostile_children', async () => {
  const p = PAYLOADS[0];
  const ctx = baseCtx({});
  ctx.PlatformFirestore = {
    _pid: () => '', _owner: u => u,
    listPlayers: async () => [{ pid: p, username: p, avatar: p, totalPoints: p }],
    listMemberships: async () => [], listMyInvites: async () => [],
  };
  loadScript('platform/identity.js', ctx, ';this.PI = PlatformIdentity;');
  const wrap = fakeEl();
  ctx.document.createElement = () => wrap;
  await ctx.PI.showPlayers('u1', { username: p, avatar: p });
  await new Promise(r => setTimeout(r, 30));
  assertInert(wrap.innerHTML, 'showPlayers');
  assert.match(wrap.innerHTML, /&lt;img src=x/);
});

// ---- pwa: no innerHTML left ---------------------------------------------------------------------------------

test('should_not_use_innerhtml_when_pwa_builds_the_install_row', () => {
  assert.ok(!/\.innerHTML\s*=/.test(read('platform/pwa.js')));
});

// ---- every page that loads identity or the header loads dom.js first ----------------------------------------

test('should_load_dom_js_before_identity_and_header_when_a_page_uses_them', () => {
  const pages = fs.readdirSync(root, { recursive: true, withFileTypes: false })
    .map(String).filter(f => f.endsWith('.html') && !f.includes('node_modules') && !f.startsWith('tests'));
  let checked = 0;
  for (const f of pages) {
    const s = read(f);
    const dep = s.search(/<script src="[^"]*(identity|platform-header)\.js"/);
    if (dep < 0) continue;
    const dom = s.search(/<script src="[^"]*kit\/dom\.js"/);
    assert.ok(dom >= 0 && dom < dep, f + ': dom.js missing or after identity/header');
    checked++;
  }
  assert.ok(checked >= 30);
});

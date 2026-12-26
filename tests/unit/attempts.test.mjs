import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const FILE = path.join(root, 'platform/attempts.js');
const A = createRequire(import.meta.url)(FILE);
const CODE = fs.readFileSync(FILE, 'utf8');

/** The module as a browser would load it, with a fake window (and optionally a fake DOM). */
const req = createRequire(import.meta.url);
function inBrowser(win) {
  // loaded through require (so coverage sees it) with a fake global window, like a browser would have
  globalThis.window = win;
  delete req.cache[FILE];
  try { return req(FILE); } finally { delete globalThis.window; delete req.cache[FILE]; }
}

function memStore(init = {}) {
  const m = { ...init };
  return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m };
}
const base = (o = {}) => ({ product: 'gameshub', activity: 'lectura', itemId: 'text-01', skill: 'comprension', result: 'correct', ...o });
let n = 0;
const clock = () => 1_800_000_000_000 + (++n) * 1000;

// ---------------------------------------------------------------------------------------- pure
test('U-ATT: loads as a browser global and exposes the API', () => {
  const win = {};
  const api = new Function('window', 'module', CODE + '\nreturn window.PlatformAttempts;')(win, undefined);
  assert.equal(api, win.PlatformAttempts);
  assert.deepEqual(Object.keys(api).sort(), ['KEY_RE', 'LANGS', 'ROWS', 'create', 'dayKey', 'dict', 'fmt', 'groupHistory', 'mountPage', 'normalize', 'pgSource', 'pgTransport', 'render', 'watch']);
});

test('U-ATT-I18N: every text exists in es, en, eu, gl, ca, fr, has no em dash and keeps its placeholders', () => {
  for (const [k, row] of Object.entries(A.ROWS)) {
    assert.equal(row.length, 6, k);
    row.forEach(s => { assert.ok(s && !/[\u2014\u2013]/.test(s), k + ': ' + s); });
    const ph = s => (s.match(/\{[a-z]+\}/g) || []).sort().join();
    row.forEach(s => assert.equal(ph(s), ph(row[0]), k));
  }
  assert.equal(A.dict('en').title, 'What I did');
  assert.equal(A.dict('eu').repeat, 'Errepikatu');
  assert.equal(A.dict('xx').title, 'Qué hice', 'unknown language: Spanish');
  assert.equal(A.fmt('{n} a {n} {x}', { n: 3 }), '3 a 3 {x}');
});

test('UC-GH-370 normalize keeps only valid attempts, clamps numbers and refuses anything else', () => {
  assert.deepEqual(A.normalize(base({ score: 71.456, durationMs: 1234.6, lvlMin: 2, lvlMax: 4 })), { product: 'gameshub', activity: 'lectura', item_id: 'text-01', skill: 'comprension', result: 'correct', score: 71.46, duration_ms: 1235, lvl_min: 2, lvl_max: 4 });
  assert.deepEqual(A.normalize(base({ score: 500, durationMs: -4, lvlMin: 9, lvlMax: 3 })), { product: 'gameshub', activity: 'lectura', item_id: 'text-01', skill: 'comprension', result: 'correct', score: 100, duration_ms: 0, lvl_min: 3, lvl_max: 9 });
  assert.deepEqual(A.normalize(base({ score: 'x', durationMs: 'y', lvlMin: 'z', lvlMax: null })), { product: 'gameshub', activity: 'lectura', item_id: 'text-01', skill: 'comprension', result: 'correct' });
  assert.equal(A.normalize(base({ itemId: 'x'.repeat(200) })).item_id.length, 80);
  assert.equal(A.normalize(base({ itemId: 12 })).item_id, '12');
  for (const bad of [null, 'x', 5, base({ product: 'Bad' }), base({ product: '' }), base({ activity: 'a b' }), base({ itemId: '' }), base({ itemId: null }), base({ skill: '' }), base({ skill: 'a b' }), base({ result: 'great' }), base({ result: undefined })]) {
    assert.equal(A.normalize(bad), null, JSON.stringify(bad));
  }
  const extra = A.normalize({ ...base(), user_id: 'abc', owner_id: 'x', created_at: 1 });
  assert.ok(!('user_id' in extra) && !('owner_id' in extra) && !('created_at' in extra), 'nothing that names a user ever leaves the device');
});

test('UC-GH-371 groupHistory: by local day, newest first, then by activity; today and yesterday get names', () => {
  const now = new Date(2026, 11, 19, 12, 0, 0).getTime();
  const at = (d, h) => new Date(2026, 11, d, h, 0, 0).toISOString();
  const rows = [
    { id: 5, activity: 'lectura', item_id: 'a', played_at: at(19, 11) }, { id: 4, activity: 'calculo', item_id: 'b', played_at: at(19, 10) },
    { id: 3, activity: 'lectura', item_id: 'c', played_at: at(19, 9) }, { id: 2, activity: 'lectura', item_id: 'd', created_at: at(18, 20) },
    { id: 1, activity: 'robot', item_id: 'e', played_at: at(10, 8) },
  ];
  const g = A.groupHistory(rows, 'es', now);
  assert.deepEqual(g.map(d => [d.day, d.label]), [['2026-12-19', 'Hoy'], ['2026-12-18', 'Ayer'], ['2026-12-10', '2026-12-10']]);
  assert.deepEqual(g[0].groups.map(x => [x.activity, x.rows.map(r => r.item_id)]), [['lectura', ['a', 'c']], ['calculo', ['b']]]);
  assert.equal(A.groupHistory(rows, 'en', now)[0].label, 'Today');
  assert.deepEqual(A.groupHistory([], 'es'), []);
  assert.deepEqual(A.groupHistory(null, 'es'), []);
  assert.equal(A.groupHistory([{ id: 1, activity: 'x', item_id: 'y', played_at: new Date().toISOString() }], 'es')[0].label, 'Hoy', 'default clock');
  assert.equal(A.dayKey(new Date(2026, 0, 5).getTime()), '2026-01-05');
});

// ---------------------------------------------------------------------------------------- queue
test('UC-GH-381 offline attempts are queued on the device, survive a reload and carry their own key', () => {
  const store = memStore();
  const q = A.create({ scope: 'u1/kid123abc', storage: store, now: clock });
  const k1 = q.record(base()), k2 = q.record(base({ itemId: 'text-02', result: 'wrong' }));
  assert.match(k1, A.KEY_RE); assert.notEqual(k1, k2);
  assert.equal(q.record({ nonsense: true }), null, 'an invalid attempt is not queued');
  assert.equal(q.pending(), 2);
  const again = A.create({ scope: 'u1/kid123abc', storage: store });
  assert.deepEqual(again.items().map(x => x.item_id), ['text-01', 'text-02']);
  assert.ok(again.items().every(x => /^\d{4}-\d\d-\d\dT/.test(x.played_at)));
  assert.ok('gh:attempts:v1:u1/kid123abc' in store.m, 'namespaced per person');
  assert.equal(A.create({ scope: 'u1/other1234', storage: store }).pending(), 0, 'another child has its own queue');
  q.clear();
  assert.equal(q.pending(), 0); assert.equal(q.dropped(), 0);
});

test('UC-GH-381 the queue is capped: oldest attempts are dropped and counted; corrupt storage starts empty', () => {
  const store = memStore();
  const q = A.create({ scope: 's', storage: store, now: clock, maxQueue: 3 });
  for (let i = 1; i <= 5; i++) q.record(base({ itemId: 'i' + i }));
  assert.deepEqual(q.items().map(x => x.item_id), ['i3', 'i4', 'i5']);
  assert.equal(q.dropped(), 2);
  assert.equal(A.create({ scope: 's', storage: store, maxQueue: 99999 }).items().length, 3, 'never above the hard cap of 200');
  const big = A.create({ scope: 'b', storage: memStore(), now: clock });
  for (let i = 0; i < 230; i++) big.record(base({ itemId: 'i' + i }));
  assert.equal(big.pending(), 200);
  const junk = memStore({ 'gh:attempts:v1:j': '{not json', 'gh:attempts:v1:k': JSON.stringify({ items: [{ key: 'ok-key-001', item_id: 'a' }, { key: 'x' }, null], dropped: 'z' }) });
  assert.equal(A.create({ scope: 'j', storage: junk }).pending(), 0);
  const k = A.create({ scope: 'k', storage: junk });
  assert.equal(k.pending(), 1, 'entries without a valid key are discarded'); assert.equal(k.dropped(), 0);
  assert.equal(A.create({ scope: '../..<>', storage: memStore() }).record(base()) != null, true, 'scope is sanitised');
});

test('UC-GH-381 without storage (blocked or full) the queue still works in memory', () => {
  const q = A.create({ scope: 'm', storage: null, now: clock });
  q.record(base()); assert.equal(q.pending(), 1);
  const full = { getItem: () => null, setItem() { throw new Error('quota'); } };
  const f = A.create({ scope: 'f', storage: full, now: clock });
  assert.ok(f.record(base()));
  const blocked = A.create({ scope: 'x' });                 // no localStorage in node: undefined store -> catch -> null
  assert.ok(blocked.record(base()));
  const win = { localStorage: memStore() };
  const viaWin = inBrowser(win).create({ scope: 'w' });
  viaWin.record(base()); assert.equal(win.localStorage.m['gh:attempts:v1:w'] != null, true, 'default is window.localStorage');
  const thrower = { get localStorage() { throw new Error('blocked'); } };
  assert.ok(inBrowser(thrower).create({ scope: 'w' }).record(base()));
  assert.equal(A.create({}).record(base()) != null, true, 'default scope');
});

test('UC-GH-381 flush sends batches of 50 in order and empties the queue; the server answer decides', async () => {
  const q = A.create({ scope: 'f', storage: memStore(), now: clock });
  for (let i = 0; i < 120; i++) q.record(base({ itemId: 'i' + i }));
  const calls = [];
  const res = await q.flush(async items => { calls.push(items.map(x => x.item_id)); return { ok: true, stored: items.length, duplicates: 0 }; });
  assert.deepEqual(calls.map(c => c.length), [50, 50, 20]);
  assert.equal(calls[0][0], 'i0'); assert.equal(calls[2][19], 'i119');
  assert.deepEqual(res, { ok: true, sent: 120, duplicates: 0, left: 0 });
  assert.equal(q.pending(), 0);
  assert.deepEqual(await q.flush(async () => { throw new Error('never called'); }), { ok: true, sent: 0, duplicates: 0, left: 0 }, 'nothing to send');
});

test('UC-GH-382 a duplicate send is ignored: the same keys go out again after a lost answer and the server counts them as duplicates', async () => {
  const q = A.create({ scope: 'd', storage: memStore(), now: clock });
  q.record(base()); q.record(base({ itemId: 't2' }));
  const keys = q.items().map(x => x.key);
  const server = new Set();
  const transport = async items => {
    let stored = 0;
    items.forEach(i => { if (!server.has(i.key)) { server.add(i.key); stored++; } });
    return { ok: true, stored, duplicates: items.length - stored };
  };
  // first send reaches the server but the answer is lost
  await assert.doesNotReject(q.flush(async items => { await transport(items); throw new Error('network'); }));
  assert.equal(q.pending(), 2, 'not removed without an answer');
  assert.deepEqual(q.items().map(x => x.key), keys, 'same keys on the retry');
  const res = await q.flush(transport);
  assert.deepEqual(res, { ok: true, sent: 0, duplicates: 2, left: 0 });
  assert.equal(server.size, 2, 'stored once');
});

test('UC-GH-383 a daily limit, an error or no server keep the queue and say why', async () => {
  const q = A.create({ scope: 'l', storage: memStore(), now: clock });
  q.record(base());
  assert.deepEqual(await q.flush(async () => ({ ok: false, reason: 'limit', retry_after: 3600 })), { ok: false, reason: 'limit', retryAfter: 3600, sent: 0, duplicates: 0, left: 1 });
  assert.equal((await q.flush(async () => { throw new Error('offline'); })).reason, 'error');
  assert.equal((await q.flush(async () => null)).reason, 'error');
  assert.equal((await q.flush(async () => ({ ok: false }))).reason, 'error');
  assert.equal((await q.flush()).reason, 'inactive', 'no transport (Firestore phase)');
  assert.equal(q.pending(), 1);
  const withDefault = A.create({ scope: 'l2', storage: memStore(), now: clock, transport: async i => ({ ok: true, stored: i.length }) });
  withDefault.record(base());
  assert.equal((await withDefault.flush()).sent, 1, 'transport from the options; missing counts default to 0');
});

test('UC-GH-381 attempts recorded while a send is in flight are kept, and two flushes at once do not double send', async () => {
  const q = A.create({ scope: 'c', storage: memStore(), now: clock });
  q.record(base({ itemId: 'first' }));
  let release;
  const slow = new Promise(r => { release = r; });
  let calls = 0;
  const p1 = q.flush(async items => { calls++; await slow; return { ok: true, stored: items.length, duplicates: 0 }; });
  q.record(base({ itemId: 'second' }));
  assert.equal((await q.flush(async () => ({ ok: true, stored: 0 }))).reason, 'busy');
  release();
  const r1 = await p1;
  assert.equal(calls, 2, 'the second attempt went out in the next batch of the same flush');
  assert.equal(r1.sent, 2);
  assert.equal(q.pending(), 0);
});

test('UC-GH-381 watch flushes when the device is back online and can be stopped', async () => {
  const q = A.create({ scope: 'w', storage: memStore(), now: clock });
  const ls = {};
  const win = { addEventListener: (e, f) => { ls[e] = f; }, removeEventListener: (e, f) => { if (ls[e] === f) delete ls[e]; } };
  let sent = 0;
  const stop = A.watch(q, () => async items => { sent += items.length; return { ok: true, stored: items.length, duplicates: 0 }; }, win);
  ls.online();                                        // nothing queued: no call
  q.record(base()); ls.online();
  await new Promise(r => setTimeout(r, 5));
  assert.equal(sent, 1);
  stop(); assert.equal(ls.online, undefined);
  const stop2 = A.watch(q, () => null, win);
  q.record(base()); ls.online(); assert.equal(q.pending(), 1, 'no transport yet (Firestore phase): kept'); stop2();
  assert.equal(typeof A.watch(q, null, {}), 'function', 'no event support: a no-op stop');
  assert.equal(typeof A.watch(q, null, null), 'function');
});

// ------------------------------------------------------------------------------------ postgres
test('UC-GH-381 the Postgres transport and source exist only while the open backend is active', async () => {
  assert.equal(A.pgTransport('kid123abc'), null);
  assert.equal(A.pgSource('kid123abc'), null);
  const calls = [];
  const win = { PlatformBackendPg: { isActive: () => true, client: () => ({ rpc: async (fn, args) => { calls.push([fn, args]); return fn === 'record_attempts' ? { ok: true, stored: 1, duplicates: 0 } : [{ id: 1 }]; } }) } };
  const api = inBrowser(win);
  assert.deepEqual(await api.pgTransport('kid123abc')([{ key: 'k' }]), { ok: true, stored: 1, duplicates: 0 });
  await api.pgTransport(null)([{ key: 'k' }]);
  assert.deepEqual(calls[0], ['record_attempts', { p_items: [{ key: 'k' }], p_pid: 'kid123abc' }]);
  assert.equal(calls[1][1].p_pid, null);
  await api.pgSource('kid123abc', 20).fetch({ ts: '2026-12-01T00:00:00.123456+00:00', id: 9 });
  assert.deepEqual(calls[2], ['attempt_history', { p_pid: 'kid123abc', p_before_ts: '2026-12-01T00:00:00.123456+00:00', p_before_id: 9, p_limit: 20, p_activity: null }]);
  await api.pgSource().fetch(null);
  assert.deepEqual(calls[3][1], { p_pid: null, p_before_ts: null, p_before_id: null, p_limit: 50, p_activity: null });
  const off = inBrowser({ PlatformBackendPg: { isActive: () => false } });
  assert.equal(off.pgSource('kid123abc'), null);
});

// ------------------------------------------------------------------------------------ screen (fake DOM)
class Node_ {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.ls = {}; this.className = ''; this.textContent = ''; this.disabled = false; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  appendChild(c) { this.children.push(c); return c; }
  replaceChildren(...c) { this.children = c; }
  addEventListener(e, f) { (this.ls[e] = this.ls[e] || []).push(f); }
  dispatchEvent(ev) { this.dispatched = (this.dispatched || []).concat(ev); }
  click() { (this.ls.click || []).forEach(f => f()); }
  focus() { this.focused = true; }
  all() { return [this, ...this.children.flatMap(c => c.all())]; }
  find(pred) { return this.all().filter(pred); }
}
function fakeWin(extra = {}) {
  const head = new Node_('head'); const byId = {};
  const doc = { createElement: t => new Node_(t), createElementNS: (ns, t) => new Node_(t), getElementById: id => byId[id] || null, head: { appendChild: c => { byId[c.attrs.id || c.id] = c; head.appendChild(c); } }, title: '' };
  doc.head.appendChild = c => { byId['at-style'] = c; head.appendChild(c); };
  class CE { constructor(type, init) { this.type = type; this.detail = init.detail; } }
  return { document: doc, CustomEvent: CE, URLSearchParams, location: { search: '' }, ...extra, _head: head };
}
const ROWS_ = (from, count) => Array.from({ length: count }, (_, i) => ({ id: from - i, created_at: `2026-12-18T10:00:${String(59 - i).padStart(2, '0')}.000001+00:00`, played_at: new Date(2026, 11, 18, 10, 0, 59 - i).toISOString(), activity: i % 2 ? 'calculo' : 'lectura', item_id: 'item-' + (from - i), result: i % 3 ? 'correct' : 'wrong', score: i % 2 ? 80.4 : null }));
const text = n => n.all().map(x => x.textContent).filter(Boolean);

test('UC-GH-371 the screen shows loading, then the list by day and activity with a Repeat button per row', async () => {
  const win = fakeWin(); const api = inBrowser(win); const box = new Node_('div');
  let resolve; const gate = new Promise(r => { resolve = r; });
  const seen = [];
  const p = api.render(box, { lang: 'en', pageSize: 50, source: { fetch: async c => { seen.push(c); await gate; return ROWS_(10, 3); } }, now: new Date(2026, 11, 19, 9).getTime(), onRepeat: r => seen.push('repeat ' + r.item_id) });
  assert.deepEqual(text(box), ['Loading...'], 'loading state first');
  assert.equal(box.children[0].attrs.role, 'status');
  resolve();
  assert.deepEqual(await p, { state: 'list' });
  const t = text(box);
  assert.ok(t.includes('Yesterday')); assert.ok(t.includes('lectura')); assert.ok(t.includes('calculo'));
  assert.ok(t.includes('item-10')); assert.ok(t.includes('Right · 80 points'));
  const btns = box.find(n => n.tag === 'button');
  assert.equal(btns.length, 3);
  assert.equal(btns[0].attrs['aria-label'], 'Repeat item-10');
  assert.equal(btns[0].attrs.type, 'button');
  btns[0].click();
  assert.equal(seen.at(-1), 'repeat item-10');
  assert.equal(btns[0].dispatched[0].type, 'attempts:repeat'); assert.equal(btns[0].dispatched[0].detail.item_id, 'item-10');
  assert.equal(win._head.children.length, 1, 'style added once');
  await api.render(new Node_('div'), { source: { fetch: async () => [] }, lang: 'es' });
  assert.equal(win._head.children.length, 1);
});

test('UC-GH-371 safe DOM: text with markup is shown as text, never parsed', async () => {
  const win = fakeWin(); const api = inBrowser(win); const box = new Node_('div');
  const evil = '<img src=x onerror=alert(1)>';
  await api.render(box, { lang: 'es', source: { fetch: async () => [{ id: 1, created_at: 'x', played_at: new Date().toISOString(), activity: 'lectura', item_id: evil, result: 'correct' }] } });
  assert.ok(text(box).includes(evil));
  assert.ok(!box.all().some(n => n.tag === 'img' || n.innerHTML !== undefined), 'no element created from data, innerHTML never set');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(CODE.replace(/\/\*[\s\S]*?\*\//g, '')), 'the module never uses HTML strings');
});

test('UC-GH-371 empty state, and pending attempts of this device are mentioned', async () => {
  const win = fakeWin(); const api = inBrowser(win); const box = new Node_('div');
  assert.deepEqual(await api.render(box, { lang: 'en', source: { fetch: async () => [] }, pending: 3 }), { state: 'empty' });
  assert.deepEqual(text(box), ['3 waiting to be sent', 'Nothing here yet. Play or read something and it will show up.']);
  assert.equal(box.find(n => n.attrs.role === 'status').length, 1);
});

test('UC-GH-371 error state with a Retry that loads again; a bad page counts as an error', async () => {
  const win = fakeWin(); const api = inBrowser(win); const box = new Node_('div');
  let fail = true, calls = 0;
  const r = await api.render(box, { lang: 'es', source: { fetch: async () => { calls++; if (fail) throw new Error('500'); return ROWS_(5, 2); } } });
  assert.deepEqual(r, { state: 'error' });
  assert.equal(box.find(n => n.attrs.role === 'alert').length, 1);
  assert.ok(text(box).includes('No se pudo cargar. Inténtalo de nuevo.'));
  fail = false;
  const retry = box.find(n => n.tag === 'button')[0];
  assert.equal(retry.focused, true, 'focus moves to Retry');
  retry.click();
  await new Promise(r2 => setTimeout(r2, 5));
  assert.equal(calls, 2);
  assert.equal(box.find(n => n.tag === 'li').length, 2);
  assert.deepEqual(await api.render(new Node_('div'), { source: { fetch: async () => ({}) } }), { state: 'error' });
});

test('UC-GH-371 "Show more" keyset loads the next page from the last row; a failing page keeps the list and offers retry', async () => {
  const win = fakeWin(); const api = inBrowser(win); const box = new Node_('div');
  const cursors = []; let boom = false;
  const source = { fetch: async c => { cursors.push(c); if (boom) throw new Error('x'); return c ? ROWS_(7, 2) : ROWS_(10, 3); } };
  await api.render(box, { lang: 'es', pageSize: 3, source });
  const more = box.find(n => n.attrs.type === 'button' && n.className.includes('at-more'))[0];
  assert.ok(more);
  boom = true; more.click(); await new Promise(r => setTimeout(r, 5));
  assert.equal(box.find(n => n.attrs.role === 'alert').length, 1);
  boom = false;
  box.find(n => n.tag === 'button')[0].click(); await new Promise(r => setTimeout(r, 5));   // retry restarts from the top
  assert.equal(cursors.at(-1), null);
  const more2 = box.find(n => n.className.includes('at-more'))[0];
  more2.click(); await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(cursors.at(-1), { ts: '2026-12-18T10:00:57.000001+00:00', id: 8 }, 'cursor keeps the microseconds of the last row');
  assert.equal(box.find(n => n.tag === 'li').length, 5);
  assert.equal(box.find(n => n.className.includes('at-more')).length, 0, 'a short page ends the list');
  assert.equal(more2.disabled, true);
});

test('UC-GH-381 without a source (Firestore phase) the screen says the feature is not on yet and shows the device queue', async () => {
  const api = inBrowser(fakeWin()); const box = new Node_('div');
  assert.deepEqual(await api.render(box, { lang: 'en', pending: 2 }), { state: 'inactive' });
  assert.deepEqual(text(box), ['This feature turns on with the open Games Hub server. What you do from now on is kept on this device.', '2 waiting to be sent']);
  const box2 = new Node_('div');
  await api.render(box2, { lang: 'fr' });
  assert.equal(text(box2).length, 1);
  assert.equal((await api.render(new Node_('div'), {})).state, 'inactive', 'no options at all');
});

test('UC-GH-371 mountPage: title, back link, language and child from the address, repeat goes to the game', async () => {
  const win = fakeWin({ PlatformI18n: { currentLanguage: 'eu' }, PlatformProgress: { GAMES: { reading: { dir: 'readingCoach-EFC' } } }, localStorage: memStore() });
  win.location.search = '?pid=kid123abc';
  const api = inBrowser(win); const rootEl = new Node_('main');
  win.GamesHubAttemptsSource = { fetch: async () => [{ id: 1, created_at: 'x', played_at: new Date().toISOString(), activity: 'reading', item_id: 'text 1&x', result: 'completed' }] };
  const r = await api.mountPage(rootEl, { rootPath: '../' });
  assert.equal(r.state, 'list');
  assert.equal(win.document.title, 'Zer egin dut · Games Hub');
  assert.equal(rootEl.find(n => n.tag === 'h1')[0].textContent, 'Zer egin dut');
  assert.equal(rootEl.find(n => n.tag === 'a')[0].attrs.href, '../progreso.html');
  rootEl.find(n => n.tag === 'button')[0].click();
  assert.equal(win.location.href, '../readingCoach-EFC/index.html?repeat=text%201%26x');
  // unknown activity: stays on the page; bad pid in the address is ignored; custom handler wins; no PlatformProgress at all
  const win2 = fakeWin(); win2.location.search = '?pid=<script>';
  const api2 = inBrowser(win2); const el2 = new Node_('main'); const got = [];
  win2.GamesHubAttemptsSource = { fetch: async () => [{ id: 1, created_at: 'x', played_at: new Date().toISOString(), activity: 'lectura', item_id: 'a', result: 'correct' }] };
  await api2.mountPage(el2, { onRepeat: r2 => got.push(r2.item_id) });
  el2.find(n => n.tag === 'button')[0].click();
  assert.deepEqual(got, ['a']);
  const win3 = fakeWin(); const api3 = inBrowser(win3); const el3 = new Node_('main');
  win3.GamesHubAttemptsSource = { fetch: async () => [{ id: 1, created_at: 'x', activity: 'lectura', item_id: 'a', result: 'correct' }] };
  await api3.mountPage(el3, {});
  el3.find(n => n.tag === 'button')[0].click();
  assert.equal(win3.location.href, undefined, 'nothing to open without a game map');
  const win4 = fakeWin({ PlatformProgress: { GAMES: {} } }); const api4 = inBrowser(win4); const el4 = new Node_('main');
  win4.GamesHubAttemptsSource = { fetch: async () => [{ id: 1, created_at: '2026-12-01T00:00:00Z', activity: 'lectura', item_id: 'a', result: 'correct' }] };
  await api4.mountPage(el4, {});
  el4.find(n => n.tag === 'button')[0].click();
  assert.equal(win4.location.href, undefined);
  const win5 = fakeWin(); const api5 = inBrowser(win5); const el5 = new Node_('main');
  const r5 = await api5.mountPage(el5, { source: { fetch: async () => [] } });
  assert.equal(r5.state, 'empty');
});

test('UC-GH-371 an event-less environment still renders (no CustomEvent) and the language falls back to Spanish', async () => {
  const win = fakeWin({ PlatformI18n: { currentLanguage: 'zz' } }); delete win.CustomEvent;
  const api = inBrowser(win); const box = new Node_('div'); let hit = 0;
  await api.render(box, { source: { fetch: async () => ROWS_(2, 1) }, onRepeat: () => hit++ });
  box.find(n => n.tag === 'button')[0].click();
  assert.equal(hit, 1);
  assert.ok(text(box).includes('Repetir'));
  const noHandler = new Node_('div');
  await api.render(noHandler, { source: { fetch: async () => ROWS_(2, 1) } });
  noHandler.find(n => n.tag === 'button')[0].click();
});

test('UC-GH-371 the progress panel links to the history only in the Postgres phase, and never for a teacher view', () => {
  const PP = path.join(root, 'platform/progress-panel.js');
  const P = req(PP);
  const win = fakeWin();
  globalThis.window = win; globalThis.document = win.document;
  try {
    const m = P.build({ name: 'Pipo', lang: 'es', now: Date.now(), stats: null, local: P.readLocal(null, [], '') });
    const kid = { pid: 'kid123abc', name: 'Pipo', avatar: 'x', owner: 'o', key: 'k' };
    const links = view => P.renderKid(kid, m, 'es', P.dict('es'), '', view).all().filter(n => n.tag === 'a' && n.className === 'pg-link');
    assert.equal(links({ history: false }).length, 0);
    assert.equal(links(undefined).length, 0);
    assert.equal(links({ history: true, teacher: true }).length, 0);
    const l = links({ history: true });
    assert.equal(l.length, 1);
    assert.equal(l[0].attrs.href, 'historial.html?pid=kid123abc');
    assert.equal(l[0].textContent, 'Qué hizo');
    for (const lang of P.LANGS) assert.ok(P.dict(lang).whatIDid, lang);
  } finally { delete globalThis.window; delete globalThis.document; delete req.cache[PP]; }
});

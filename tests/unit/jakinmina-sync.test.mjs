import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const J = require(path.resolve(import.meta.dirname, '../../platform/jakinmina-sync.js'));

const KEYS = ['jm-prof', 'ing-v1', 'irak-v1', 'irak1-v1', 'irak2-v1', 'irak3-v1', 'irak4-v1', 'irak5-v1', 'irak6-v1',
  'irake1-v1', 'irake2-v1', 'irake3-v1', 'irake4-v1', 'irakb1-v1', 'irakb2-v1'];

// ---- seeded random states ------------------------------------------------------------------------------
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const pickOf = (r, a) => a[Math.floor(r() * a.length)];
const int = (r, n) => Math.floor(r() * n);
const DAYS = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
const WORDS = ['cat', 'dog', 'house', 'tree', 'milk', 'sun'];

function genProf(r) {
  const p = { xp: int(r, 500), days: {}, streak: { last: pickOf(r, DAYS), n: int(r, 9) } };
  for (const d of DAYS) if (r() < 0.5) p.days[d] = { min: int(r, 60) + (r() < 0.3 ? 0.5 : 0), xp: int(r, 40) };
  if (r() < 0.3) p.extra = pickOf(r, ['a', 'b', 7, null, true]);
  return p;
}
function genEng(r) {
  const d = { known: {}, weak: {}, dict: { best: int(r, 100), runs: int(r, 9) }, sel: r() < 0.5 ? null : ['s1'], box: {}, mis: {} };
  for (const w of WORDS) {
    if (r() < 0.6) {
      const b = int(r, 5);
      d.box[w] = { b, due: pickOf(r, DAYS) };
      if (b === 0) d.weak[w] = 1;
      if (b > 0 && r() < 0.5) d.known[w] = 1;
    }
    if (r() < 0.15) d.known[w] = 1; // known without a box entry (old data)
    if (r() < 0.1) d.weak[w] = 1;   // inconsistent weak flag: the laws must still hold
  }
  if (r() < 0.5) d.mis[pickOf(r, DAYS)] = { newc: int(r, 5), rev: 1 };
  return d;
}
function genRead(r) {
  const d = { seen: { eu: {}, es: {} }, res: [], lang: pickOf(r, ['eu', 'es']) };
  for (const l of ['eu', 'es']) for (const id of ['t1', 't2', 't3']) if (r() < 0.5) d.seen[l][id] = 1;
  const n = int(r, 6);
  for (let i = 0; i < n; i++) d.res.push({ id: pickOf(r, ['t1', 't2', 't3']), l: pickOf(r, ['eu', 'es']), s: int(r, 6), n: 5, h: int(r, 3), d: 1000 + int(r, 4) });
  if (r() < 0.3) d.len = pickOf(r, ['all', 'long']);
  return d;
}
const GEN = { 'jm-prof': genProf, 'ing-v1': genEng, 'irak-v1': genRead, irake3: genRead };
const keyOf = k => (k === 'irake3' ? 'irake3-v1' : k);
const M = (k, a, b) => J.mergeState(keyOf(k), a, b);

for (const k of Object.keys(GEN)) {
  test(`U-JM-LAW: ${k} merge is commutative, associative and idempotent (property test, 400 random states)`, () => {
    const r = rng(k.length * 7919);
    for (let i = 0; i < 400; i++) {
      const a = GEN[k](r), b = GEN[k](r), c = GEN[k](r);
      assert.deepEqual(M(k, a, b), M(k, b, a), 'commutative');
      assert.deepEqual(M(k, M(k, a, b), c), M(k, a, M(k, b, c)), 'associative');
      const m = M(k, a, b);
      assert.deepEqual(M(k, m, m), m, 'idempotent on a merge result');
      const n = M(k, a, a);
      assert.deepEqual(M(k, n, n), n, 'idempotent on a normalised state');
      assert.deepEqual(M(k, m, a), m, 'absorbs its inputs');
      assert.deepEqual(M(k, m, b), m, 'absorbs its inputs');
    }
  });
}

test('U-JM-LAW: idempotence merge(a, a) = a holds for states shaped as the apps write them', () => {
  const r = rng(99);
  for (let i = 0; i < 200; i++) {
    const p = genProf(r); assert.deepEqual(J.mergeProfile(p, p), p);
    const e = genEng(r); const c = J.mergeEnglish(e, e); assert.deepEqual(J.mergeEnglish(c, c), c);
    const d = genRead(r); const n = J.mergeReading(d, d); assert.deepEqual(J.mergeReading(n, n), n);
  }
});

function genAny(r, depth = 0) {
  const t = int(r, depth > 2 ? 4 : 7);
  if (t === 0) return int(r, 10);
  if (t === 1) return pickOf(r, ['x', 'y', '']);
  if (t === 2) return pickOf(r, [true, false, null]);
  if (t === 3) return r() * 5;
  if (t === 4) return [genAny(r, depth + 1), genAny(r, depth + 1)].slice(0, int(r, 3));
  const o = {};
  for (const k of ['a', 'b', 'c']) if (r() < 0.6) o[k] = genAny(r, depth + 1);
  return o;
}
test('U-JM-LAW: the generic deep merge is a semilattice for arbitrary JSON values', () => {
  const r = rng(2026);
  for (let i = 0; i < 1500; i++) {
    const a = genAny(r), b = genAny(r), c = genAny(r);
    assert.deepEqual(J.mergeValue(a, b), J.mergeValue(b, a));
    assert.deepEqual(J.mergeValue(J.mergeValue(a, b), c), J.mergeValue(a, J.mergeValue(b, c)));
    assert.deepEqual(J.mergeValue(a, a), a);
  }
});

test('U-JM-LAW: the three merges survive garbage in known fields (laws only, no exceptions)', () => {
  const r = rng(5);
  for (let i = 0; i < 400; i++) {
    for (const k of ['jm-prof', 'ing-v1', 'irak-v1']) {
      const mk = () => ({ xp: genAny(r), days: genAny(r), streak: genAny(r), known: genAny(r), weak: genAny(r), box: genAny(r), res: genAny(r), seen: genAny(r), z: genAny(r) });
      const a = mk(), b = mk(), c = mk();
      assert.deepEqual(J.mergeState(k, a, b), J.mergeState(k, b, a), k);
      assert.deepEqual(J.mergeState(k, J.mergeState(k, a, b), c), J.mergeState(k, a, J.mergeState(k, b, c)), k);
    }
  }
});

// ---- jm-prof unit tests with the real shape (assets/kit.js) --------------------------------------------
test('U-JM-PROF: xp is the max, days are a union keeping the max minutes, the latest streak wins', () => {
  const a = { xp: 120, days: { '2026-12-01': { min: 10.5, xp: 20 }, '2026-12-02': { min: 3, xp: 5 } }, streak: { last: '2026-12-02', n: 2 } };
  const b = { xp: 90, days: { '2026-12-02': { min: 12, xp: 4 }, '2026-12-03': { min: 1, xp: 1 } }, streak: { last: '2026-12-03', n: 1 } };
  const m = J.mergeProfile(a, b);
  assert.equal(m.xp, 120);
  assert.deepEqual(m.days, { '2026-12-01': { min: 10.5, xp: 20 }, '2026-12-02': { min: 12, xp: 5 }, '2026-12-03': { min: 1, xp: 1 } });
  assert.deepEqual(m.streak, { last: '2026-12-03', n: 1 }, 'latest day wins even if the number is smaller (streak was broken)');
});

test('U-JM-PROF: same last day keeps the highest streak number; unknown fields are kept', () => {
  const m = J.mergeProfile({ xp: 1, streak: { last: '2026-12-02', n: 4 }, newer: 'v2' }, { xp: 1, streak: { last: '2026-12-02', n: 6 } });
  assert.equal(m.streak.n, 6);
  assert.equal(m.newer, 'v2');
});

test('U-JM-PROF: a streak missing on one side is taken from the other', () => {
  assert.deepEqual(J.mergeProfile({ xp: 1 }, { xp: 2, streak: { last: 'x', n: 1 } }).streak, { last: 'x', n: 1 });
});

// ---- ing-v1 --------------------------------------------------------------------------------------------
test('U-JM-ENG: per word the entry with the latest due wins and known words are a union', () => {
  const a = { known: { cat: 1 }, weak: {}, dict: { best: 80, runs: 2 }, sel: null, box: { cat: { b: 3, due: '2026-12-10' }, dog: { b: 1, due: '2026-12-02' } }, mis: { '2026-12-01': { newc: 4 } } };
  const b = { known: { dog: 1 }, weak: {}, dict: { best: 60, runs: 5 }, sel: null, box: { dog: { b: 2, due: '2026-12-05' }, sun: { b: 0, due: '2026-12-04' } }, mis: { '2026-12-01': { newc: 2, rev: 1 } } };
  const m = J.mergeEnglish(a, b);
  assert.deepEqual(m.box.cat, { b: 3, due: '2026-12-10' });
  assert.deepEqual(m.box.dog, { b: 2, due: '2026-12-05' });
  assert.deepEqual(m.box.sun, { b: 0, due: '2026-12-04' });
  assert.deepEqual(m.known, { cat: 1, dog: 1 });
  assert.deepEqual(m.dict, { best: 80, runs: 5 });
  assert.deepEqual(m.mis, { '2026-12-01': { newc: 4, rev: 1 } });
});

test('U-JM-ENG: a word failed on one device and answered right later on the other is no longer weak', () => {
  const failed = { known: {}, weak: { milk: 1 }, box: { milk: { b: 0, due: '2026-12-03' } } };
  const later = { known: {}, weak: {}, box: { milk: { b: 2, due: '2026-12-06' } } };
  assert.deepEqual(J.mergeEnglish(failed, later).weak, {});
  assert.deepEqual(J.mergeEnglish(later, failed).weak, {});
  const newer = { known: {}, weak: { milk: 1 }, box: { milk: { b: 0, due: '2026-12-09' } } };
  assert.deepEqual(J.mergeEnglish(later, newer).weak, { milk: 1 });
});

test('U-JM-ENG: a weak word without a box entry (old data) stays weak', () => {
  assert.deepEqual(J.mergeEnglish({ weak: { sun: 1 }, box: {} }, { weak: {}, box: {} }).weak, { sun: 1 });
});

test('U-JM-ENG: equal due keeps the higher box', () => {
  const m = J.mergeEnglish({ box: { a: { b: 1, due: 'd' } } }, { box: { a: { b: 3, due: 'd' } } });
  assert.equal(m.box.a.b, 3);
});

// ---- irak* ---------------------------------------------------------------------------------------------
test('U-JM-READ: results are a union by text, language and date keeping the best one, sorted by date', () => {
  const a = { seen: { eu: { t1: 1 } }, res: [{ id: 't1', l: 'eu', s: 3, n: 5, h: 1, d: 100 }, { id: 't2', l: 'eu', s: 5, n: 5, h: 0, d: 300 }], lang: 'eu' };
  const b = { seen: { eu: { t3: 1 }, es: { t1: 1 } }, res: [{ id: 't1', l: 'eu', s: 4, n: 5, h: 0, d: 100 }, { id: 't1', l: 'eu', s: 1, n: 5, h: 0, d: 200 }], lang: 'eu' };
  const m = J.mergeReading(a, b);
  assert.deepEqual(m.res.map(x => [x.id, x.d, x.s]), [['t1', 100, 4], ['t1', 200, 1], ['t2', 300, 5]]);
  assert.deepEqual(m.seen, { eu: { t1: 1, t3: 1 }, es: { t1: 1 } });
});

test('U-JM-READ: ties on score prefer fewer helps; invalid entries are dropped; only the newest 300 are kept', () => {
  const m = J.mergeReading({ res: [{ id: 'a', l: 'eu', s: 4, n: 5, h: 2, d: 1 }, null, { id: 'b' }, 7] }, { res: [{ id: 'a', l: 'eu', s: 4, n: 5, h: 0, d: 1 }] });
  assert.deepEqual(m.res, [{ id: 'a', l: 'eu', s: 4, n: 5, h: 0, d: 1 }]);
  const many = n0 => Array.from({ length: 200 }, (_, i) => ({ id: 't', l: 'eu', s: 1, n: 5, h: 0, d: n0 + i }));
  const big = J.mergeReading({ res: many(0) }, { res: many(150) });
  assert.equal(big.res.length, J.MAX_RESULTS);
  assert.equal(big.res[0].d, 50);
  assert.equal(big.res[299].d, 349);
});

test('U-JM-READ: a result with n = 0 does not break the ratio', () => {
  const m = J.mergeReading({ res: [{ id: 'a', l: 'eu', s: 0, n: 0, h: 0, d: 1 }] }, { res: [{ id: 'a', l: 'eu', s: 1, n: 5, h: 0, d: 1 }] });
  assert.equal(m.res[0].s, 1);
});

// ---- mergeKey / mergeAll -------------------------------------------------------------------------------
test('U-JM-KEY: strings in, canonical string out; a missing, invalid or non object side is ignored', () => {
  const a = JSON.stringify({ xp: 5, days: {} });
  assert.equal(J.mergeKey('jm-prof', a, undefined), J.canonical({ xp: 5, days: {} }));
  assert.equal(J.mergeKey('jm-prof', undefined, a), J.canonical({ xp: 5, days: {} }));
  assert.equal(J.mergeKey('jm-prof', a, 'not json'), J.canonical({ xp: 5, days: {} }));
  assert.equal(J.mergeKey('jm-prof', a, '[1,2]'), J.canonical({ xp: 5, days: {} }));
  assert.equal(J.mergeKey('jm-prof', 'nope', undefined), null);
  assert.equal(J.mergeKey('jm-prof', '"str"', '5'), null);
  assert.equal(J.mergeKey('evil', a, a), null, 'not whitelisted');
  assert.equal(J.mergeKey('jm-prof', 'x'.repeat(J.MAX_VALUE + 1), a), J.canonical({ xp: 5, days: {} }), 'oversize side ignored');
});

test('U-JM-KEY: a merge result above the size cap is refused', () => {
  const big = n => JSON.stringify({ seen: Object.fromEntries(Array.from({ length: n }, (_, i) => ['k' + i, 1])), res: [] });
  const a = big(6000), b = JSON.stringify({ seen: Object.fromEntries(Array.from({ length: 6000 }, (_, i) => ['z' + i, 1])), res: [] });
  assert.ok(a.length < J.MAX_VALUE && b.length < J.MAX_VALUE);
  assert.equal(J.mergeKey('irak-v1', a, b), null);
});

test('U-JM-ALL: mergeAll reports merged keys, the ones to write to the cloud and the skipped ones', () => {
  const local = { 'jm-prof': JSON.stringify({ xp: 10 }), 'irak-v1': JSON.stringify({ res: [] }), 'ing-v1': 'garbage' };
  const cloud = { 'jm-prof': JSON.stringify({ xp: 10 }), 'irak-v1': JSON.stringify({ res: [{ id: 'a', l: 'eu', s: 1, n: 2, h: 0, d: 1 }] }) };
  const r = J.mergeAll(local, cloud);
  assert.deepEqual(Object.keys(r.keys).sort(), ['irak-v1', 'jm-prof']);
  assert.deepEqual(r.skipped, ['ing-v1']);
  assert.deepEqual(r.changed, [], 'the cloud already holds everything: nothing to write');
  assert.equal(JSON.parse(r.keys['irak-v1']).res.length, 1, 'the cloud result comes back to the device');
  const ahead = J.mergeAll({ 'irak-v1': JSON.stringify({ res: [{ id: 'a', l: 'eu', s: 1, n: 2, h: 0, d: 1 }] }) }, { 'irak-v1': JSON.stringify({ res: [] }) });
  assert.deepEqual(ahead.changed, ['irak-v1']);
});

test('U-JM-ALL: a key that is new in the cloud is written; an unreadable cloud value is replaced', () => {
  const r = J.mergeAll({ 'jm-prof': JSON.stringify({ xp: 3 }) }, { 'jm-prof': 'broken' });
  assert.deepEqual(r.changed, ['jm-prof']);
  assert.deepEqual(J.mergeAll({ 'jm-prof': JSON.stringify({ xp: 3 }) }, null).changed, ['jm-prof']);
  assert.deepEqual(J.mergeAll({ 'jm-prof': JSON.stringify({ xp: 3 }) }, { 'jm-prof': JSON.stringify({ xp: 3 }) }).changed, []);
});

// ---- whitelist -----------------------------------------------------------------------------------------
test('U-JM-KEYS: exactly the documented keys are allowed', () => {
  for (const k of KEYS) assert.equal(J.isAllowedKey(k), true, k);
  for (const k of ['', 'jm-prof2', 'xjm-prof', 'irak0-v1', 'irak7-v1', 'irake5-v1', 'irakb3-v1', 'irakb1-v2', 'irak-v2', 'ing-v2', '__proto__', 'constructor', 'JM-PROF', 'jm-prof\n', 'a/b', 'irak1-v1/x', 'irake0-v1', 'irake10-v1'])
    assert.equal(J.isAllowedKey(k), false, JSON.stringify(k));
  for (const k of [null, undefined, 5, {}, [], ['jm-prof']]) assert.equal(J.isAllowedKey(k), false);
});

// ---- origins -------------------------------------------------------------------------------------------
test('U-JM-ORIGIN: the opener is only the Jakin-mina site, plus localhost origins when the page runs on localhost', () => {
  const GH = 'https://endikafac.github.io';
  assert.equal(J.isAllowedOpenerOrigin(GH, 'gameshub-efc.web.app'), true);
  for (const o of ['https://endikafac.github.io.evil.com', 'https://evil.com', 'http://endikafac.github.io', 'https://endikafac.github.io:8443', 'https://xendikafac.github.io', 'null', '', 'https://endikafac.github.io/', null, undefined, 5])
    assert.equal(J.isAllowedOpenerOrigin(o, 'gameshub-efc.web.app'), false, String(o));
  for (const o of ['http://localhost:4391', 'http://127.0.0.1:5173', 'http://localhost']) {
    assert.equal(J.isAllowedOpenerOrigin(o, 'gameshub-efc.web.app'), false, 'production never accepts ' + o);
    assert.equal(J.isAllowedOpenerOrigin(o, 'localhost'), true, o);
    assert.equal(J.isAllowedOpenerOrigin(o, '127.0.0.1'), true, o);
  }
  for (const o of ['https://localhost:4391', 'http://localhost.evil.com', 'http://localhost:abc', 'http://localhost:4391/x', 'http://evil.com:4391', 'http://localhost:123456', 'http://xlocalhost:1'])
    assert.equal(J.isAllowedOpenerOrigin(o, 'localhost'), false, o);
  assert.equal(J.isAllowedOpenerOrigin('http://localhost:1', 'localhost.evil.com'), false);
  assert.equal(J.isAllowedOpenerOrigin('http://localhost:1', undefined), false);
});

test('U-JM-ORIGIN: the Games Hub origin is a constant and only overridable on localhost', () => {
  assert.equal(J.GH_ORIGIN, 'https://gameshub-efc.web.app');
  assert.equal(J.resolveGhOrigin('gameshub-efc.web.app', 'http://localhost:1'), J.GH_ORIGIN);
  assert.equal(J.resolveGhOrigin('localhost', 'http://localhost:4391'), 'http://localhost:4391');
  assert.equal(J.resolveGhOrigin('localhost', 'https://evil.com'), J.GH_ORIGIN, 'override must be a local origin');
  assert.equal(J.resolveGhOrigin('localhost', undefined), J.GH_ORIGIN);
  assert.equal(J.resolveGhOrigin('127.0.0.1', 'http://127.0.0.1:4391'), 'http://127.0.0.1:4391');
  assert.equal(J.isGhOrigin(J.GH_ORIGIN, J.GH_ORIGIN), true);
  assert.equal(J.isGhOrigin('https://evil.com', J.GH_ORIGIN), false);
  assert.equal(J.isGhOrigin(undefined, undefined), false);
});

test('U-JM-ORIGIN: the popup talks to the Jakin-mina site; a local origin is honoured on localhost only', () => {
  assert.equal(J.resolveOpenerOrigin('gameshub-efc.web.app', 'http://localhost:4391'), J.OPENER_ORIGIN);
  assert.equal(J.resolveOpenerOrigin('localhost', 'http://localhost:4391'), 'http://localhost:4391');
  assert.equal(J.resolveOpenerOrigin('127.0.0.1', 'http://127.0.0.1:4391'), 'http://127.0.0.1:4391');
  assert.equal(J.resolveOpenerOrigin('localhost', 'https://evil.com'), J.OPENER_ORIGIN);
  assert.equal(J.resolveOpenerOrigin('localhost', null), J.OPENER_ORIGIN);
  assert.equal(J.resolveOpenerOrigin('localhost', '*'), J.OPENER_ORIGIN);
});

// ---- message validation --------------------------------------------------------------------------------
const state = (keys, extra = {}) => ({ type: 'jm:state', v: 1, keys, ...extra });

test('U-JM-MSG: a valid state is accepted and only whitelisted string keys pass', () => {
  const r = J.validateState(state({ 'jm-prof': '{"xp":1}', 'irak-v1': '{}' }));
  assert.equal(r.ok, true);
  assert.deepEqual(r.keys, { 'jm-prof': '{"xp":1}', 'irak-v1': '{}' });
  assert.deepEqual(J.validateState(state({ 'jm-prof': 'x'.repeat(J.MAX_VALUE) })).ok, true, 'exactly the cap is fine');
});

test('U-JM-MSG: malformed states are refused with a code', () => {
  const bad = [null, undefined, 5, 'jm:state', [], {}, state(null), state([]), state('x'), state({}, { v: 2 }), state({}, { v: '1' }), { ...state({ 'jm-prof': '{}' }), type: 'other' },
    { type: 'jm:state', keys: { 'jm-prof': '{}' } }, { v: 1, keys: { 'jm-prof': '{}' } }];
  for (const m of bad) assert.deepEqual(J.validateState(m).ok, false, JSON.stringify(m));
  assert.equal(J.validateState(state({})).code, 'no-data');
  assert.equal(J.validateState(state({ evil: '{}' })).code, 'bad-state');
  assert.equal(J.validateState(state({ 'jm-prof': '{}', '__proto__x': '{}' })).code, 'bad-state');
  assert.equal(J.validateState(state({ 'jm-prof': { xp: 1 } })).code, 'bad-state', 'values are strings, not objects');
  assert.equal(J.validateState(state({ 'jm-prof': 5 })).code, 'bad-state');
  assert.equal(J.validateState(state({ 'jm-prof': null })).code, 'bad-state');
  assert.equal(J.validateState(state({ 'jm-prof': 'x'.repeat(J.MAX_VALUE + 1) })).code, 'too-large');
  assert.equal(J.validateState(state({ 'jm-prof': '{}', 'ing-v1': 'x'.repeat(J.MAX_VALUE + 1) })).code, 'too-large');
});

test('U-JM-MSG: a prototype pollution attempt in keys is refused', () => {
  const evil = JSON.parse('{"type":"jm:state","v":1,"keys":{"__proto__":"{}","jm-prof":"{}"}}');
  assert.equal(J.validateState(evil).ok, false);
  assert.equal({}.polluted, undefined);
});

test('U-JM-MSG: replies are built and validated (opener side helper)', () => {
  assert.deepEqual(J.readyMessage(), { type: 'gh-sync:ready', v: 1 });
  assert.deepEqual(J.mergedMessage({ 'jm-prof': '{}' }, 5), { type: 'gh-sync:merged', v: 1, keys: { 'jm-prof': '{}' }, at: 5 });
  assert.deepEqual(J.errorMessage('denied'), { type: 'gh-sync:error', v: 1, code: 'denied' });
  assert.equal(J.errorMessage('made-up').code, 'unknown');
  assert.deepEqual(J.validateReply(J.readyMessage()), { ok: true, kind: 'ready' });
  assert.deepEqual(J.validateReply(J.errorMessage('timeout')), { ok: true, kind: 'error', code: 'timeout' });
  assert.deepEqual(J.validateReply(J.mergedMessage({ 'ing-v1': '{}' }, 7)), { ok: true, kind: 'merged', keys: { 'ing-v1': '{}' }, at: 7 });
  const bad = [null, 4, [], {}, { type: 'gh-sync:ready' }, { type: 'gh-sync:ready', v: 2 }, { type: 'gh-sync:error', v: 1 }, { type: 'gh-sync:error', v: 1, code: 'X Y' },
    { type: 'gh-sync:error', v: 1, code: 'a'.repeat(25) }, { type: 'gh-sync:error', v: 1, code: '' }, { type: 'gh-sync:merged', v: 1, keys: { 'jm-prof': '{}' } }, { type: 'gh-sync:merged', v: 1, keys: { 'jm-prof': '{}' }, at: 'x' },
    { type: 'gh-sync:merged', v: 1, keys: { 'jm-prof': '{}' }, at: Infinity }, { type: 'gh-sync:merged', v: 1, keys: { evil: '{}' }, at: 1 }, { type: 'gh-sync:merged', v: 1, keys: { 'jm-prof': 5 }, at: 1 },
    { type: 'gh-sync:merged', v: 1, keys: { 'jm-prof': 'x'.repeat(J.MAX_VALUE + 1) }, at: 1 }, { type: 'gh-sync:merged', v: 1, keys: null, at: 1 }, { type: 'other', v: 1 }];
  for (const m of bad) assert.equal(J.validateReply(m).ok, false, JSON.stringify(m));
  assert.equal(J.validateReply({ type: 'gh-sync:error', v: 1, code: 'a'.repeat(24) }).ok, true);
});

// ---- paths and Firestore IO ----------------------------------------------------------------------------
function fakeDb(seed = {}) {
  const data = new Map(Object.entries(seed));
  const log = { gets: [], sets: [], commits: 0 };
  const col = p => ({
    get: async () => {
      log.gets.push(p);
      const docs = [...data.keys()].filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/')).map(k => ({ id: k.slice(p.length + 1), data: () => data.get(k) }));
      return { docs };
    },
    doc: id => ({ path: p + '/' + id, collection: n => col(p + '/' + id + '/' + n) })
  });
  const db = { collection: n => col(n), batch: () => { const ops = []; return { set: (ref, v) => ops.push([ref.path, v]), commit: async () => { log.commits++; ops.forEach(([k, v]) => { log.sets.push([k, v]); data.set(k, v); }); } }; } };
  return { db, data, log };
}

test('U-JM-IO: target paths for the adult and for a child, bad ids are refused', () => {
  assert.equal(J.targetPath('uid123abc'), 'users/uid123abc/jakinmina');
  assert.equal(J.targetPath('uid123abc', 'kid123abc'), 'users/uid123abc/players/kid123abc/jakinmina');
  for (const [o, p] of [['', ''], [undefined, ''], ['a/b', ''], ['short', ''], ['uid123abc', 'KID123'], ['uid123abc', 'a/b/c/d/e'], ['uid123abc', 'abc'], ['uid123abc', 'x'.repeat(21)], ['x'.repeat(129), '']])
    assert.throws(() => J.targetPath(o, p), /invalid/, o + '/' + p);
  assert.doesNotThrow(() => J.targetPath('A'.repeat(128), 'a'.repeat(20)));
});

test('U-JM-IO: one query reads the cloud copy and ignores foreign or malformed docs', async () => {
  const { db, log } = fakeDb({
    'users/uid123abc/players/kid123abc/jakinmina/jm-prof': { v: '{"xp":1}' },
    'users/uid123abc/players/kid123abc/jakinmina/ing-v1': { v: 7 },
    'users/uid123abc/players/kid123abc/jakinmina/evil': { v: '{}' },
    'users/uid123abc/jakinmina/jm-prof': { v: '{"xp":9}' },
    'users/uid123abc/players/kid123abc/jakinmina/irak-v1': null
  });
  const kid = await J.readCloud(db, 'uid123abc', 'kid123abc');
  assert.deepEqual(kid, { 'jm-prof': '{"xp":1}' });
  assert.deepEqual(await J.readCloud(db, 'uid123abc', ''), { 'jm-prof': '{"xp":9}' });
  assert.deepEqual(log.gets, ['users/uid123abc/players/kid123abc/jakinmina', 'users/uid123abc/jakinmina']);
});

test('U-JM-IO: writes go in one batch as exactly { v, updatedAt }; nothing to write costs nothing', async () => {
  const { db, data, log } = fakeDb();
  const stamp = { server: true };
  assert.equal(await J.writeCloud(db, 'uid123abc', 'kid123abc', {}, stamp), 0);
  assert.equal(log.commits, 0);
  assert.equal(await J.writeCloud(db, 'uid123abc', 'kid123abc', { 'jm-prof': '{"xp":1}', 'irak-v1': '{}' }, stamp), 2);
  assert.equal(log.commits, 1);
  assert.deepEqual(data.get('users/uid123abc/players/kid123abc/jakinmina/jm-prof'), { v: '{"xp":1}', updatedAt: stamp });
  assert.deepEqual(Object.keys(data.get('users/uid123abc/players/kid123abc/jakinmina/irak-v1')).sort(), ['updatedAt', 'v']);
  await J.writeCloud(db, 'uid123abc', '', { 'ing-v1': '{}' }, stamp);
  assert.ok(data.has('users/uid123abc/jakinmina/ing-v1'));
});

test('U-JM-IO: a bad key or an oversize value is never written', async () => {
  const { db, log } = fakeDb();
  await assert.rejects(J.writeCloud(db, 'uid123abc', '', { evil: '{}' }, 1), /invalid/);
  await assert.rejects(J.writeCloud(db, 'uid123abc', '', { 'jm-prof': 'x'.repeat(J.MAX_VALUE + 1) }, 1), /invalid/);
  await assert.rejects(J.writeCloud(db, 'uid123abc', '../x', { 'jm-prof': '{}' }, 1), /invalid/);
  assert.equal(log.commits, 0);
  await J.writeCloud(db, 'uid123abc', '', { 'jm-prof': 'x'.repeat(J.MAX_VALUE) }, 1);
  assert.equal(log.commits, 1);
});

// ---- summary, texts, errors ----------------------------------------------------------------------------
test('U-JM-SUMMARY: xp, streak, days, minutes and English words known; empty copies give null', () => {
  const cloud = {
    'jm-prof': JSON.stringify({ xp: 250, days: { a: { min: 10.4 }, b: { min: 20.4 }, c: 5 }, streak: { last: 'x', n: 4 } }),
    'ing-v1': JSON.stringify({ known: { cat: 1, dog: 1 }, box: {} })
  };
  assert.deepEqual(J.summarize(cloud), { xp: 250, streak: 4, days: 3, minutes: 31, words: 2 });
  assert.deepEqual(J.summarize({ 'ing-v1': JSON.stringify({ known: { a: 1 } }) }), { xp: 0, streak: 0, days: 0, minutes: 0, words: 1 });
  assert.deepEqual(J.summarize({ 'jm-prof': JSON.stringify({ xp: -5, streak: { n: -2 } }) }), { xp: 0, streak: 0, days: 0, minutes: 0, words: 0 });
  assert.equal(J.summarize({}), null);
  assert.equal(J.summarize(null), null);
  assert.equal(J.summarize({ 'irak-v1': '{}' }), null, 'reading alone is not summarised');
  assert.equal(J.summarize({ 'jm-prof': 'junk' }), null);
});

test('U-JM-TEXT: es, en and eu have the same keys, no empty text and no long dashes', () => {
  const ref = Object.keys(J.TEXT.es).sort();
  for (const l of ['en', 'eu']) assert.deepEqual(Object.keys(J.TEXT[l]).sort(), ref, l);
  for (const l of ['es', 'en', 'eu']) {
    for (const [k, v] of Object.entries(J.TEXT[l])) {
      const items = Array.isArray(v) ? v : [v];
      assert.ok(items.length && items.every(s => typeof s === 'string' && s.length > 2), l + '.' + k);
      assert.ok(items.every(s => !/[—–]/.test(s)), l + '.' + k + ' has a dash');
    }
  }
  assert.equal(J.TEXT.es.shareList.length, J.TEXT.en.shareList.length);
  assert.equal(J.TEXT.eu.shareList.length, J.TEXT.en.shareList.length);
  for (const code of J.ERRORS) assert.ok(J.TEXT.es[J.ERROR_TEXT[code]], code);
  assert.deepEqual(Object.keys(J.ERROR_TEXT).sort(), [...J.ERRORS].sort());
});

test('U-JM-TEXT: language code and error mapping', () => {
  assert.equal(J.langOf('en-US'), 'en');
  assert.equal(J.langOf('eu-ES'), 'eu');
  assert.equal(J.langOf('es-ES'), 'es');
  assert.equal(J.langOf('fr-FR'), 'es');
  assert.equal(J.langOf(undefined), 'es');
  assert.equal(J.errorCode({ code: 'permission-denied' }), 'denied');
  assert.equal(J.errorCode({ code: 'unavailable' }), 'offline');
  assert.equal(J.errorCode({ code: 'deadline-exceeded' }), 'offline');
  assert.equal(J.errorCode(new Error('invalid')), 'bad-state');
  assert.equal(J.errorCode({ code: 'weird' }), 'unknown');
  assert.equal(J.errorCode(null), 'unknown');
});

test('U-JM-CANON: canonical text ignores key order, keeps array order', () => {
  assert.equal(J.canonical({ b: 1, a: { d: 1, c: [2, 1] } }), '{"a":{"c":[2,1],"d":1},"b":1}');
  assert.equal(J.canonical(null), 'null');
  assert.equal(J.rank(null), 0); assert.equal(J.rank(false), 1); assert.equal(J.rank(1), 2); assert.equal(J.rank('a'), 3); assert.equal(J.rank([]), 4); assert.equal(J.rank({}), 5);
});

// ---- the rules and the module must agree --------------------------------------------------------------
test('U-JM-RULES: firestore.rules whitelists exactly the keys of the module and the same size cap', () => {
  const rules = fs.readFileSync(path.resolve(import.meta.dirname, '../../firestore.rules'), 'utf8');
  const m = rules.match(/function validJmKey\(k\) \{\s*return k\.matches\('\(([^']+)\)'\);/);
  assert.ok(m, 'validJmKey found');
  const re = new RegExp('^(' + m[1] + ')$');
  for (const k of KEYS) assert.ok(re.test(k), k);
  for (const k of ['evil', 'irak0-v1', 'irak7-v1', 'irake5-v1', 'irakb3-v1', 'jm-prof2']) assert.ok(!re.test(k), k);
  assert.equal(re.source, J.KEY_RE.source, 'same expression');
  assert.ok(rules.includes('d.v.size() <= ' + J.MAX_VALUE));
});

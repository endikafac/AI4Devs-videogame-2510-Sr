import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const FILE = path.join(root, 'platform/kit/pool.js');
const req = createRequire(import.meta.url);
const P = req(FILE);
const M = req(path.join(root, 'platform/kit/mastery.js'));
const Rnd = req(path.join(root, 'platform/kit/random.js'));
const DAY = 86400000;
const NOW = 100 * DAY;
const at = (id, result, daysAgo) => ({ itemId: id, result, at: NOW - daysAgo * DAY });
const ids = list => list.map(e => e.id);

test('U-POOL: loads as a browser global with Mastery loaded first', () => {
  const code = fs.readFileSync(FILE, 'utf8');
  const self = { Mastery: M };
  const api = new Function('self', 'module', code + '\nreturn self.Pool;')(self, undefined);
  assert.deepEqual(Object.keys(api).sort(), ['DEFAULTS', 'fixed', 'hashSeed', 'pickFixed', 'pickGenerated']);
  assert.equal(api.DEFAULTS.repeatDays, 60);
});

test('UC-GH-373 a reading finished with correct leaves the pool, new ones stay, the spaced interval is 60 days', () => {
  const att = [at('t1', 'correct', 3), at('t2', 'completed', 59), at('t3', 'completed', 60), at('t4', 'correct', 400)];
  const out = P.fixed(['t1', 't2', 't3', 't4', 't5'], att, { now: NOW });
  assert.deepEqual(out, [{ id: 't5', why: 'new' }, { id: 't4', why: 'review' }, { id: 't3', why: 'review' }]);
  assert.ok(!ids(out).includes('t1') && !ids(out).includes('t2'));
  assert.deepEqual(ids(P.fixed(['t1'], att, { now: NOW, repeatDays: 2 })), ['t1'], 'interval is configurable');
  assert.deepEqual(ids(P.fixed(['t2'], att, { now: NOW, repeatDays: 59 })), ['t2']);
});

test('UC-GH-373 wrong returns sooner (1 day), partial after 2 days, both before anything new', () => {
  const att = [at('w1', 'wrong', 0.5), at('w2', 'wrong', 1), at('w3', 'wrong', 5), at('p1', 'partial', 1), at('p2', 'partial', 2)];
  const out = P.fixed(['n1', 'w1', 'w2', 'w3', 'p1', 'p2'], att, { now: NOW });
  assert.deepEqual(out, [{ id: 'w3', why: 'retry' }, { id: 'p2', why: 'retry' }, { id: 'w2', why: 'retry' }, { id: 'n1', why: 'new' }]);
  assert.deepEqual(ids(P.fixed(['w1'], att, { now: NOW, wrongDays: 0.5 })), ['w1']);
  assert.deepEqual(ids(P.fixed(['p1'], att, { now: NOW, partialDays: 1 })), ['p1']);
});

test('UC-GH-373 the LAST result decides: wrong then correct is done, correct then wrong comes back', () => {
  const att = [at('a', 'wrong', 10), at('a', 'correct', 5), at('b', 'correct', 10), at('b', 'wrong', 5), { itemId: 'c', result: 'correct', at: NOW - DAY }, { itemId: 'c', result: 'wrong', at: NOW - DAY }];
  assert.deepEqual(ids(P.fixed(['a', 'b'], att, { now: NOW })), ['b']);
  assert.deepEqual(ids(P.fixed(['c'], att, { now: NOW })), ['c'], 'same instant: the later entry wins');
});

test('UC-GH-374 repeat on request comes first, even a finished item, and does not change the other rules', () => {
  const att = [at('t1', 'correct', 1), at('t2', 'wrong', 3)];
  const out = P.fixed(['t0', 't1', 't2'], att, { now: NOW, repeat: ['t1'] });
  assert.deepEqual(out, [{ id: 't1', why: 'repeat' }, { id: 't2', why: 'retry' }, { id: 't0', why: 'new' }]);
  assert.deepEqual(ids(P.fixed(['t0', 't1', 't2'], att, { now: NOW })), ['t2', 't0'], 'without the request t1 stays out');
  assert.deepEqual(P.fixed(['t1'], att, { now: NOW, repeat: ['zzz'] }), [], 'asking for something not in the pool adds nothing');
});

test('U-POOL-FIXED: empty and junk inputs', () => {
  assert.deepEqual(P.fixed(null, null), []);
  assert.deepEqual(P.fixed([], [at('a', 'wrong', 1)], { now: NOW }), []);
  assert.deepEqual(ids(P.fixed(['a'], [null, { result: 'correct', at: 1 }], { now: NOW })), ['a'], 'attempts without itemId are ignored');
  assert.deepEqual(ids(P.fixed(['a'], [at('a', 'correct', 1)], { now: NOW, repeatDays: 'x' })), [], 'bad option falls back to 60');
  assert.deepEqual(ids(P.fixed(['a'], [at('a', 'wrong', 0)], { now: NOW, wrongDays: -1 })), [], 'negative falls back to 1 day');
  assert.equal(P.fixed(['a'], [], {})[0].why, 'new', 'no options at all');
});

test('UC-GH-373 pickFixed: retry and review keep the oldest first, new ones are random but seeded, null when empty', () => {
  const att = [at('w1', 'wrong', 9), at('w2', 'wrong', 3)];
  assert.equal(P.pickFixed(['w2', 'w1', 'n'], att, { now: NOW }, () => 0.99).id, 'w1');
  assert.equal(P.pickFixed(['w1'], [], { now: NOW }, null).why, 'new');
  const items = ['a', 'b', 'c', 'd', 'e'];
  const a = P.pickFixed(items, [], { now: NOW }, () => 0);
  const z = P.pickFixed(items, [], { now: NOW }, () => 0.999);
  assert.equal(a.id, 'a'); assert.equal(z.id, 'e');
  const seen = new Set(Array.from({ length: 40 }, (_, i) => P.pickFixed(items, [], { now: NOW }, Rnd.seeded(i)).id));
  assert.ok(seen.size >= 4, 'different seeds reach different items');
  assert.deepEqual(P.pickFixed(items, [], { now: NOW }, Rnd.seeded(7)), P.pickFixed(items, [], { now: NOW }, Rnd.seeded(7)), 'deterministic');
  assert.equal(P.pickFixed(['x'], [at('x', 'correct', 1)], { now: NOW }), null);
  const m = Math.random; Math.random = () => 0; try { assert.equal(P.pickFixed(['p', 'q'], [], { now: NOW }).id, 'p'); } finally { Math.random = m; }
});

test('UC-GH-375 generated content is never exhausted and always inside the range', () => {
  const skills = ['sum', 'sub', 'mul'];
  const rng = Rnd.seeded(1);
  const states = {};
  for (let i = 0; i < 300; i++) {
    const p = P.pickGenerated(skills, states, { now: NOW, ranges: { min: 2, max: 4 } }, rng);
    assert.ok(skills.includes(p.skill));
    assert.ok(p.level >= 2 && p.level <= 4);
    states[p.skill] = M.step(states[p.skill], { result: i % 5 ? 'correct' : 'wrong', at: NOW + i }, { min: 2, max: 4 });
  }
});

test('UC-GH-375 generated difficulty follows the skill level; unseen skills start at the bottom; the range clamps', () => {
  const states = { sum: { level: 3, wrongs: 0, box: 3, nextDue: NOW + DAY }, sub: { level: 9, wrongs: 0, box: 3, nextDue: NOW + DAY } };
  const one = (skill, ranges) => P.pickGenerated([skill], states, { now: NOW, ranges }, () => 0);
  assert.equal(one('sum', { min: 1, max: 5 }).level, 3);
  assert.equal(one('sub', { min: 1, max: 5 }).level, 5, 'clamped to max');
  assert.equal(one('sum', { min: 4, max: 6 }).level, 4, 'clamped to min');
  assert.equal(one('new', { min: 2, max: 6 }).level, 2, 'never seen: bottom of the range');
  assert.equal(one('sum', { sum: { min: 3, max: 3 }, sub: { min: 1, max: 1 } }).level, 3, 'range per skill');
  assert.equal(one('sub', { sum: { min: 3, max: 3 }, sub: { min: 1, max: 1 } }).level, 1);
  assert.equal(one('sum', undefined).level, 3, 'default range 1..5');
  assert.equal(one('sum', { sum: { min: 3, max: 3 } }).why, 'regular');
});

test('UC-GH-375 skills the child misses are over-represented, the others never disappear', () => {
  const skills = ['sum', 'sub', 'mul'];
  const states = {
    sum: { level: 1, wrongs: 2, box: 0, nextDue: NOW + DAY },
    sub: { level: 1, wrongs: 0, box: 4, nextDue: NOW + 9 * DAY },
    mul: { level: 1, wrongs: 0, box: 4, nextDue: NOW + 9 * DAY },
  };
  const rng = Rnd.seeded(99);
  const count = { sum: 0, sub: 0, mul: 0 };
  let why = null;
  for (let i = 0; i < 3000; i++) { const p = P.pickGenerated(skills, states, { now: NOW }, rng); count[p.skill]++; if (p.skill === 'sum') why = p.why; }
  assert.equal(why, 'missed');
  assert.ok(count.sum > count.sub * 2 && count.sum > count.mul * 2, JSON.stringify(count));
  assert.ok(count.sub > 100 && count.mul > 100, 'healthy skills keep coming');
  const again = Array.from({ length: 20 }, ((r) => () => P.pickGenerated(skills, states, { now: NOW }, r).skill)(Rnd.seeded(5)));
  assert.deepEqual(again, Array.from({ length: 20 }, ((r) => () => P.pickGenerated(skills, states, { now: NOW }, r).skill)(Rnd.seeded(5))), 'seeded: reproducible');
});

test('U-POOL-GENERATED: empty skills give null, no states and no rng work, the last skill is reachable', () => {
  assert.equal(P.pickGenerated([], {}, {}, null), null);
  assert.equal(P.pickGenerated(null, null, null, null), null);
  assert.equal(P.pickGenerated(['a', 'b'], null, null, () => 0.9999).skill, 'b');
  assert.equal(P.pickGenerated(['a', 'b'], undefined, undefined, () => 0).skill, 'a');
  const m = Math.random; Math.random = () => 0; try { assert.equal(P.pickGenerated(['a'], {}, {}).skill, 'a'); } finally { Math.random = m; }
});

test('U-POOL-SEED: hashSeed is stable, 32 bit and spreads', () => {
  assert.equal(P.hashSeed('a'), 0xe40c292c);
  assert.equal(P.hashSeed(''), 0x811c9dc5);
  assert.equal(P.hashSeed('abc'), P.hashSeed('abc'));
  assert.notEqual(P.hashSeed('abc'), P.hashSeed('abd'));
  assert.equal(P.hashSeed(12), P.hashSeed('12'));
  assert.ok(P.hashSeed('x'.repeat(50)) >= 0 && P.hashSeed('x'.repeat(50)) < 2 ** 32);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const FILE = path.join(root, 'platform/kit/random.js');
const R = createRequire(import.meta.url)(FILE);

test('U-RANDOM: loads as a browser global when module is undefined', () => {
  const code = fs.readFileSync(FILE, 'utf8');
  const self = {};
  const api = new Function('self', 'module', code + '\nreturn self.Random;')(self, undefined);
  assert.deepEqual(Object.keys(api).sort(), ['pick', 'randInt', 'seeded', 'shuffle', 'shuffled']);
  assert.equal(typeof api.shuffle, 'function');
});

test('U-RANDOM-SEEDED: same seed same sequence, values in [0,1), different seeds differ, known vector', () => {
  const a = R.seeded(42), b = R.seeded(42), c = R.seeded(43);
  const sa = Array.from({ length: 50 }, a), sb = Array.from({ length: 50 }, b), sc = Array.from({ length: 50 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(x => x >= 0 && x < 1));
  assert.equal(new Set(sa).size, 50, 'no repeats in a short run');
  const mean = sa.reduce((s, x) => s + x, 0) / sa.length;
  assert.ok(mean > 0.35 && mean < 0.65, 'roughly uniform');
  assert.equal(R.seeded(1)(), 0.6270739405881613, 'mulberry32 reference value');
  assert.equal(R.seeded(0)(), R.seeded(0)(), 'seed 0 works');
  assert.equal(R.seeded(2 ** 32 + 5)(), R.seeded(5)(), 'seed is taken modulo 2^32');
});

test('U-RANDOM-SHUFFLE: in place, returns the same array, keeps the multiset, deterministic with a seed', () => {
  const arr = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = R.shuffle(arr, R.seeded(7));
  assert.equal(out, arr, 'same reference');
  assert.deepEqual([...arr].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  const again = R.shuffle([1, 2, 3, 4, 5, 6, 7, 8], R.seeded(7));
  assert.deepEqual(again, arr);
  assert.notDeepEqual(arr, [1, 2, 3, 4, 5, 6, 7, 8], 'this seed moves things');
  assert.deepEqual(R.shuffle([], R.seeded(1)), []);
  assert.deepEqual(R.shuffle(['x']), ['x']);
  assert.deepEqual(R.shuffle([1, 2, 3, 4], () => 0), [2, 3, 4, 1], 'rng=0 is the Fisher-Yates rotation');
  assert.deepEqual(R.shuffle([1, 2, 3, 4], () => 0.999999), [1, 2, 3, 4], 'rng~1 swaps with itself');
});

test('U-RANDOM-SHUFFLE: default rng is Math.random and a non-function rng falls back to it', () => {
  const orig = Math.random; let calls = 0;
  Math.random = () => { calls++; return 0; };
  try {
    assert.deepEqual(R.shuffle([1, 2, 3]), [2, 3, 1]);
    assert.equal(calls, 2, 'one call per swap, n-1 calls');
    calls = 0; R.shuffle([1, 2, 3], 'nope'); assert.equal(calls, 2);
    calls = 0; R.shuffle([1, 2, 3], null); assert.equal(calls, 2);
  } finally { Math.random = orig; }
});

test('U-RANDOM-SHUFFLE: unbiased, every permutation of 3 appears about equally often', () => {
  const rng = R.seeded(2026), counts = {}, N = 12000;
  for (let i = 0; i < N; i++) { const k = R.shuffle([0, 1, 2], rng).join(''); counts[k] = (counts[k] || 0) + 1; }
  assert.equal(Object.keys(counts).length, 6);
  for (const k of Object.keys(counts)) assert.ok(Math.abs(counts[k] - N / 6) < N / 6 * 0.1, k + ' ' + counts[k]);
});

test('U-RANDOM-SHUFFLED: copy leaves the input alone and accepts array-likes', () => {
  const src = [1, 2, 3, 4, 5];
  const out = R.shuffled(src, R.seeded(3));
  assert.deepEqual(src, [1, 2, 3, 4, 5]);
  assert.notEqual(out, src);
  assert.deepEqual([...out].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(out, R.shuffle([1, 2, 3, 4, 5], R.seeded(3)));
  assert.deepEqual(R.shuffled('abc', () => 0), ['b', 'c', 'a']);
});

test('U-RANDOM-PICK: returns an element, handles empty/missing, honours rng boundaries', () => {
  const a = ['a', 'b', 'c'];
  assert.equal(R.pick(a, () => 0), 'a');
  assert.equal(R.pick(a, () => 0.34), 'b');
  assert.equal(R.pick(a, () => 0.999999), 'c');
  assert.equal(R.pick([], () => 0), undefined);
  assert.equal(R.pick(null), undefined);
  assert.equal(R.pick(undefined), undefined);
  const rng = R.seeded(5), seen = new Set();
  for (let i = 0; i < 100; i++) seen.add(R.pick(a, rng));
  assert.equal(seen.size, 3);
  assert.ok(a.includes(R.pick(a)));
});

test('U-RANDOM-RANDINT: inclusive bounds, swapped bounds, fractional bounds, single value', () => {
  assert.equal(R.randInt(3, 7, () => 0), 3);
  assert.equal(R.randInt(3, 7, () => 0.999999), 7);
  assert.equal(R.randInt(7, 3, () => 0), 3, 'swapped');
  assert.equal(R.randInt(7, 3, () => 0.999999), 7);
  assert.equal(R.randInt(5, 5, () => 0.5), 5);
  assert.equal(R.randInt(0.2, 2.8, () => 0), 1, 'ceil of min');
  assert.equal(R.randInt(0.2, 2.8, () => 0.999999), 2, 'floor of max');
  assert.equal(R.randInt(-3, -1, () => 0), -3);
  assert.equal(R.randInt(1, 6, () => 0.5), 4);
  const rng = R.seeded(9), seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(R.randInt(1, 6, rng));
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5, 6]);
  const orig = Math.random; Math.random = () => 0; try { assert.equal(R.randInt(2, 4), 2); } finally { Math.random = orig; }
});

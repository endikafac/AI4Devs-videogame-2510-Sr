import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'monedas-EFC/engine.js'));
const I = require(path.join(root, 'monedas-EFC/i18n.js'));
const DATA = require(path.join(root, 'monedas-EFC/data.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

const LONG_DASH = /[—–]/;
const LEVELS = [1, 2, 3, 4, 5, 6];
const ALL = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const rngFor = seed => Rnd.seeded(seed);
const sample = (fn, n = 300) => Array.from({ length: n }, (_, i) => fn(i));

// ---- data ----

test('U-MO-DATA: six levels, denominations of the euro, amounts are whole cents and every level is coherent', () => {
  assert.deepEqual(Object.keys(DATA.LEVELS).map(Number), LEVELS);
  assert.deepEqual(DATA.COINS, [1, 2, 5, 10, 20, 50, 100, 200]);
  assert.deepEqual(DATA.NOTES, [500, 1000, 2000, 5000, 10000]);
  assert.equal(DATA.GOODS.length, 12);
  assert.equal(new Set(DATA.GOODS.map(g => g.key)).size, 12);
  for (const n of LEVELS) {
    const L = DATA.LEVELS[n];
    L.denoms.forEach(d => { assert.ok(ALL.includes(d), `level ${n} denom ${d}`); assert.equal(d % L.step, 0, `level ${n} denom ${d} vs step`); });
    assert.ok(L.denoms.every((d, i) => i === 0 || d > L.denoms[i - 1]), 'sorted');
    assert.ok(L.count[0] >= 2 && L.count[0] <= L.count[1]);
    assert.ok(L.count[2] >= L.denoms[L.denoms.length - 1] * 1, 'cap fits one piece');
    assert.ok(L.price[0] >= L.step && L.price[1] >= L.price[0]);
    assert.ok(L.good[0] >= L.step && L.good[1] >= L.good[0]);
    assert.ok(L.goods[0] >= 2 && L.goods[1] >= L.goods[0] && L.goods[1] <= DATA.GOODS.length);
  }
  // levels grow: finer steps, then bigger amounts
  assert.deepEqual(LEVELS.map(n => DATA.LEVELS[n].step), [100, 100, 10, 5, 1, 1]);
  assert.ok(DATA.LEVELS[2].denoms.includes(5000) && !DATA.LEVELS[1].denoms.includes(5000));
  assert.ok(DATA.LEVELS[6].denoms.includes(10000));
  assert.equal(DATA.meta.currency, 'EUR');
});

// ---- amounts ----

test('U-MO-PARSE: comma or dot, one or two decimals, euro sign and spaces accepted; everything else is not an amount', () => {
  const ok = { '3': 300, '3,5': 350, '3.5': 350, '3,50': 350, '3.05': 305, '0,05': 5, '0': 0, '12': 1200, ' 3 € ': 300, '€3.50': 350, '3,50€': 350, '1 000': 100000 };
  for (const [text, cents] of Object.entries(ok)) {
    assert.equal(E.parseAmount(text), cents, text);
  }
  for (const bad of ['', '   ', 'abc', '3,555', '3,', ',5', '3,,5', '3.5.1', '-3', '3-', '1e3', '3,5 euros', '12345678901', '123456789', null, undefined])
    assert.equal(E.parseAmount(bad), null, String(bad));
  assert.equal(E.parseAmount('999999.99'), 99999999); assert.equal(E.parseAmount('1000000'), null);   // the cap
  assert.equal(E.parseAmount('0,1'), 10);              // one decimal is tens of cents, never units
  assert.equal(E.parseAmount('0,10'), 10);
  assert.equal(E.parseAmount(350), 35000);             // a number is read as euros
  // never a float: 0.1 + 0.2 style sums are exact in cents
  assert.equal(E.parseAmount('0,10') + E.parseAmount('0,20'), E.parseAmount('0,30'));
  assert.equal(E.parseAmount('1.1') * 3, E.parseAmount('3.3'));
});

test('U-MO-FORMAT: es and eu write 3,50 €, en writes €3.50, whole euros drop the decimals unless forced', () => {
  assert.equal(E.format(350, 'es'), '3,50 €');
  assert.equal(E.format(350, 'eu'), '3,50 €');
  assert.equal(E.format(350, 'en'), '€3.50');
  assert.equal(E.format(300, 'es'), '3 €');
  assert.equal(E.format(300, 'en'), '€3');
  assert.equal(E.format(300, 'es', true), '3,00 €');
  assert.equal(E.format(300, 'en', true), '€3.00');
  assert.equal(E.format(5, 'es'), '0,05 €');
  assert.equal(E.format(5, 'en'), '€0.05');
  assert.equal(E.format(0, 'es'), '0 €');
  assert.equal(E.format(105, 'es'), '1,05 €');
  assert.equal(E.format(10, 'es'), '0,10 €');
  assert.equal(E.format(12345, 'es'), '123,45 €');
  assert.equal(E.format(-250, 'es'), '-2,50 €');
  assert.equal(E.format(-250, 'en'), '-€2.50');
  assert.equal(E.format(350), '3,50 €');                 // default language is not English
  assert.equal(E.format(350, 'fr'), '3,50 €');
  // round trip: what is shown can be typed back
  for (const c of [0, 1, 5, 10, 99, 100, 101, 350, 9999, 10000, 12345]) assert.equal(E.parseAmount(E.format(c, 'es', true)), c);
  for (const c of [0, 1, 5, 10, 99, 100, 101, 350, 9999, 10000, 12345]) assert.equal(E.parseAmount(E.format(c, 'en', true)), c);
});

test('U-MO-DENOM: each piece knows its kind, label and metal', () => {
  const want = {
    1: ['coin', '1 c', 'copper'], 2: ['coin', '2 c', 'copper'], 5: ['coin', '5 c', 'copper'], 10: ['coin', '10 c', 'gold'], 20: ['coin', '20 c', 'gold'],
    50: ['coin', '50 c', 'gold'], 100: ['coin', '1 €', 'bimetal'], 200: ['coin', '2 €', 'bimetal'],
    500: ['note', '5 €', 'paper'], 1000: ['note', '10 €', 'paper'], 2000: ['note', '20 €', 'paper'], 5000: ['note', '50 €', 'paper'], 10000: ['note', '100 €', 'paper'],
  };
  for (const [c, [kind, label, metal]] of Object.entries(want)) assert.deepEqual(E.denomInfo(Number(c)), { cents: Number(c), kind, label, metal }, c);
});

// ---- generation ----

test('U-MO-COUNT: pieces come from the level, sorted biggest first, under the cap, and the answer is their sum', () => {
  for (const level of LEVELS) {
    const L = DATA.LEVELS[level];
    sample(i => E.makeCount(DATA, level, rngFor(i))).forEach(q => {
      assert.equal(q.topic, 'count'); assert.equal(q.kind, 'amount');
      assert.ok(q.items.length >= L.count[0] && q.items.length <= L.count[1], `level ${level} n=${q.items.length}`);
      q.items.forEach(c => assert.ok(L.denoms.includes(c)));
      assert.deepEqual(q.items, q.items.slice().sort((a, b) => b - a));
      assert.equal(q.answer, q.items.reduce((a, b) => a + b, 0));
      assert.ok(q.answer <= L.count[2]);
      assert.equal(q.answer % L.step, 0);
    });
  }
  // the pieces vary: all sizes of the level show up
  const seen = new Set(); sample(i => E.makeCount(DATA, 6, rngFor(i)), 400).forEach(q => q.items.forEach(c => seen.add(c)));
  assert.equal(seen.size, DATA.LEVELS[6].denoms.length);
  // a cap that cannot be met falls back to two pieces
  const tight = { LEVELS: { 1: { denoms: [100, 200], step: 100, count: [5, 6, 100] } } };
  const q = E.makeCount(tight, 1, rngFor(1));
  assert.deepEqual(q.items, [200, 100]); assert.equal(q.answer, 300);
});

test('U-MO-EXACT: the price is a multiple of the step inside the range and every piece of the level can be used', () => {
  for (const level of LEVELS) {
    const L = DATA.LEVELS[level];
    sample(i => E.makeExact(DATA, level, rngFor(i))).forEach(q => {
      assert.equal(q.topic, 'exact'); assert.equal(q.kind, 'pay');
      assert.equal(q.price, q.answer);
      assert.equal(q.price % L.step, 0);
      assert.ok(q.price >= L.price[0] && q.price <= L.price[1], `level ${level} price ${q.price}`);
      assert.deepEqual(q.denoms, L.denoms);
      assert.notEqual(q.denoms, L.denoms);   // a copy: the game may not change the data
    });
  }
  const prices = new Set(sample(i => E.makeExact(DATA, 1, rngFor(i)).price, 600));
  assert.equal(prices.size, 30);   // 1 to 30 euros, every price shows up
  assert.ok(prices.has(100) && prices.has(3000));
});

test('U-MO-SUMS: distinct products, prices on the step, total under the cap and equal to the sum', () => {
  for (const level of LEVELS) {
    const L = DATA.LEVELS[level];
    sample(i => E.makeSums(DATA, level, rngFor(i))).forEach(q => {
      assert.equal(q.topic, 'sums'); assert.equal(q.kind, 'amount');
      assert.ok(q.goods.length >= L.goods[0] && q.goods.length <= L.goods[1]);
      assert.equal(new Set(q.goods.map(g => g.key)).size, q.goods.length);
      q.goods.forEach(g => {
        assert.ok(DATA.GOODS.some(x => x.key === g.key && x.ico === g.ico));
        assert.equal(g.price % L.step, 0);
        assert.ok(g.price >= L.good[0] && g.price <= L.good[1]);
      });
      assert.equal(q.answer, q.goods.reduce((a, g) => a + g.price, 0));
      assert.ok(q.answer <= L.sumCap);
    });
  }
  const tight = { GOODS: DATA.GOODS, LEVELS: { 1: { denoms: [100], step: 100, good: [500, 600], goods: [3, 3], sumCap: 100 } } };
  const q = E.makeSums(tight, 1, rngFor(3));
  assert.equal(q.goods.length, 2); assert.equal(q.answer, 200); assert.equal(q.goods[0].price, 100);
});

test('U-MO-CHANGE: the paid piece covers the price, is one of the two smallest that do, and the change is the difference', () => {
  const pays = [100, 200, 500, 1000, 2000, 5000, 10000];
  for (const level of LEVELS) {
    const L = DATA.LEVELS[level];
    sample(i => E.makeChange(DATA, level, rngFor(i))).forEach(q => {
      assert.equal(q.topic, 'change'); assert.equal(q.kind, 'amount');
      assert.ok(q.paid > q.price);
      assert.equal(q.answer, q.paid - q.price);
      assert.ok(q.answer > 0);
      assert.equal(q.price % L.step, 0);
      assert.ok(pays.includes(q.paid) && L.denoms.includes(q.paid));
      const covers = pays.filter(v => v > q.price && L.denoms.includes(v));
      assert.ok(covers.slice(0, 2).includes(q.paid), `level ${level} ${q.price} ${q.paid}`);
    });
  }
  // both of the two smallest covering pieces are used
  const at = new Set(sample(i => E.makeChange(DATA, 1, rngFor(i)), 800).filter(q => q.price === 300).map(q => q.paid));
  assert.deepEqual([...at].sort((a, b) => a - b), [500, 1000]);
  // levels 1 to 4 reach decimals only from level 3 on
  assert.ok(sample(i => E.makeChange(DATA, 1, rngFor(i))).every(q => q.answer % 100 === 0));
  assert.ok(sample(i => E.makeChange(DATA, 5, rngFor(i))).some(q => q.answer % 10 !== 0));
  assert.ok(sample(i => E.makeChange(DATA, 3, rngFor(i))).every(q => q.answer % 10 === 0));
  assert.ok(sample(i => E.makeChange(DATA, 3, rngFor(i))).some(q => q.answer % 100 !== 0));
  assert.ok(sample(i => E.makeChange(DATA, 4, rngFor(i))).every(q => q.answer % 5 === 0));
  // no price can be covered: a safe fallback
  const none = { LEVELS: { 1: { denoms: [1], step: 1, price: [900, 900] } } };
  assert.deepEqual(E.makeChange(none, 1, rngFor(1)), { topic: 'change', kind: 'amount', price: 1, paid: 500, answer: 499 });
});

test('U-MO-SIGNATURE: the same exercise has the same signature, different ones differ', () => {
  const a = { topic: 'count', items: [200, 100] }, b = { topic: 'count', items: [200, 50] };
  assert.notEqual(E.signature(a), E.signature(b));
  assert.equal(E.signature(a), E.signature({ topic: 'count', items: [200, 100] }));
  const s1 = { topic: 'sums', goods: [{ key: 'bread', price: 100 }, { key: 'milk', price: 200 }] };
  const s2 = { topic: 'sums', goods: [{ key: 'milk', price: 200 }, { key: 'bread', price: 100 }] };
  assert.equal(E.signature(s1), E.signature(s2));
  assert.notEqual(E.signature(s1), E.signature({ topic: 'sums', goods: [{ key: 'bread', price: 100 }, { key: 'milk', price: 300 }] }));
  assert.notEqual(E.signature({ topic: 'change', price: 350, paid: 500 }), E.signature({ topic: 'change', price: 350, paid: 1000 }));
  assert.notEqual(E.signature({ topic: 'change', price: 350, paid: 500 }), E.signature({ topic: 'change', price: 300, paid: 500 }));
  assert.notEqual(E.signature({ topic: 'exact', price: 350 }), E.signature({ topic: 'exact', price: 351 }));
  const all = ['count', 'sums', 'change', 'exact'].map(t => E.signature({ topic: t, items: [], goods: [], price: 1, paid: 2 }));
  assert.equal(new Set(all).size, 4);
});

// ---- checking ----

test('U-MO-CHECK-AMOUNT: right, wrong, unreadable (not a wrong answer) and the difference', () => {
  const q = { kind: 'amount', answer: 350 };
  assert.deepEqual(E.check(q, '3,50'), { ok: true, invalid: false, value: 350, diff: 0 });
  assert.equal(E.check(q, '3.5').ok, true);
  assert.equal(E.check(q, ' 3,50 € ').ok, true);
  assert.deepEqual(E.check(q, '3,40'), { ok: false, invalid: false, value: 340, diff: -10 });
  assert.equal(E.check(q, '4').diff, 50);
  assert.equal(E.check(q, '35').ok, false);          // 35 euros, not 3,50
  assert.equal(E.check(q, '350').ok, false);         // 350 euros
  assert.deepEqual(E.check(q, 'tres'), { ok: false, invalid: true, value: null, diff: null });
  assert.equal(E.check(q, '').invalid, true);
  assert.equal(E.check({ kind: 'amount', answer: 0 }, '0').ok, true);
});

test('U-MO-CHECK-PAY: exact, short and over; an empty table is never right', () => {
  const q = { kind: 'pay', price: 350 };
  assert.deepEqual(E.check(q, [200, 100, 50]), { ok: true, total: 350, diff: 0, state: 'exact' });
  assert.deepEqual(E.check(q, [100, 100, 100, 50]), { ok: true, total: 350, diff: 0, state: 'exact' });   // any combination
  assert.deepEqual(E.check(q, [200, 100]), { ok: false, total: 300, diff: -50, state: 'under' });
  assert.deepEqual(E.check(q, [500]), { ok: false, total: 500, diff: 150, state: 'over' });
  assert.deepEqual(E.check(q, []), { ok: false, total: 0, diff: -350, state: 'under' });
  assert.equal(E.check(q).ok, false);
  assert.equal(E.check({ kind: 'pay', price: 0 }, []).ok, false);
});

test('U-MO-SOLUTION: the fewest pieces, biggest first, never above the amount', () => {
  assert.deepEqual(E.solution(388, ALL), [200, 100, 50, 20, 10, 5, 2, 1]);
  assert.deepEqual(E.solution(500, ALL), [500]);
  assert.deepEqual(E.solution(1990, ALL), [1000, 500, 200, 200, 50, 20, 20]);
  assert.deepEqual(E.solution(350, [100, 200, 50, 500]), [200, 100, 50]);   // any order of denominations
  assert.deepEqual(E.solution(0, ALL), []);
  assert.deepEqual(E.solution(70, [10, 20, 50]), [50, 20]);
  for (const level of LEVELS) sample(i => E.makeExact(DATA, level, rngFor(i)), 100).forEach(q => {
    const s = E.solution(q.price, q.denoms);
    assert.equal(E.sum(s), q.price, `level ${level} ${q.price}`);
    assert.equal(E.check(q, s).ok, true);
  });
  const d = [50, 10]; E.solution(60, d); assert.deepEqual(d, [50, 10]);   // the argument is left untouched
});

test('U-MO-GROUPS: pieces counted by value, biggest first', () => {
  assert.deepEqual(E.groups([200, 50, 200, 50, 50]), [[200, 2], [50, 3]]);
  assert.deepEqual(E.groups([5, 100]), [[100, 1], [5, 1]]);
  assert.deepEqual(E.groups([]), []);
  assert.equal(E.sum([]), 0); assert.equal(E.sum([1, 2, 3]), 6);
});

// ---- hints ----

test('U-MO-HINT: step 1 is the tip, step 2 a first part of the work', () => {
  for (const topic of E.TOPICS) assert.deepEqual(E.hint({ topic }, 1), { kind: 'tip', topic });
  assert.deepEqual(E.hint({ topic: 'exact' }, 0), { kind: 'tip', topic: 'exact' });
  // count and sums: subtotal of the first half (rounded up)
  assert.deepEqual(E.hint({ topic: 'count', items: [200, 100, 50] }, 2), { kind: 'part', amount: 300, k: 2, of: 3 });
  assert.deepEqual(E.hint({ topic: 'count', items: [200, 100, 50, 20] }, 2), { kind: 'part', amount: 300, k: 2, of: 4 });
  assert.deepEqual(E.hint({ topic: 'sums', goods: [{ price: 120 }, { price: 80 }] }, 2), { kind: 'part', amount: 120, k: 1, of: 2 });
  assert.deepEqual(E.hint({ topic: 'sums', goods: [{ price: 120 }, { price: 80 }, { price: 5 }] }, 2), { kind: 'part', amount: 200, k: 2, of: 3 });
  // change: count up to the next whole euro, or the next 5 euros from a whole price, never past what was paid
  assert.deepEqual(E.hint({ topic: 'change', price: 350, paid: 500 }, 2), { kind: 'upto', from: 350, to: 400, amount: 50 });
  assert.deepEqual(E.hint({ topic: 'change', price: 499, paid: 500 }, 2), { kind: 'upto', from: 499, to: 500, amount: 1 });
  assert.deepEqual(E.hint({ topic: 'change', price: 300, paid: 500 }, 2), { kind: 'upto', from: 300, to: 500, amount: 200 });
  assert.deepEqual(E.hint({ topic: 'change', price: 600, paid: 1000 }, 2), { kind: 'upto', from: 600, to: 1000, amount: 400 });
  assert.deepEqual(E.hint({ topic: 'change', price: 100, paid: 200 }, 2), { kind: 'upto', from: 100, to: 200, amount: 100 });
  assert.deepEqual(E.hint({ topic: 'change', price: 450, paid: 1000 }, 2), { kind: 'upto', from: 450, to: 500, amount: 50 });
  // exact: the biggest piece that still fits, or done, or over
  const q = { topic: 'exact', price: 350, denoms: [1, 2, 5, 10, 20, 50, 100, 200, 500] };
  assert.deepEqual(E.hint(q, 2, []), { kind: 'next', coin: 200, left: 350 });
  assert.deepEqual(E.hint(q, 2), { kind: 'next', coin: 200, left: 350 });
  assert.deepEqual(E.hint(q, 2, [200]), { kind: 'next', coin: 100, left: 150 });
  assert.deepEqual(E.hint(q, 2, [200, 100]), { kind: 'next', coin: 50, left: 50 });
  assert.deepEqual(E.hint(q, 2, [200, 100, 20]), { kind: 'next', coin: 20, left: 30 });
  assert.deepEqual(E.hint(q, 2, [200, 100, 50]), { kind: 'done' });
  assert.deepEqual(E.hint(q, 2, [200, 200]), { kind: 'over', by: 50 });
  assert.deepEqual(E.hint({ topic: 'exact', price: 7, denoms: [5, 2, 1] }, 2, []), { kind: 'next', coin: 5, left: 7 });   // unsorted denominations
  const d = [5, 2, 1]; E.hint({ topic: 'exact', price: 7, denoms: d }, 2, []); assert.deepEqual(d, [5, 2, 1]);
});

// ---- the table, points, stars ----

test('U-MO-TABLE: add keeps order, take removes the last piece of that value, nothing changes in place', () => {
  const a = [200, 50];
  assert.deepEqual(E.add(a, 100), [200, 50, 100]); assert.deepEqual(a, [200, 50]);
  assert.deepEqual(E.take([200, 50, 200], 200), [200, 50]);
  assert.deepEqual(E.take([50, 200, 50], 50), [50, 200]);
  assert.deepEqual(E.take([200], 50), [200]);
  assert.deepEqual(E.take([], 50), []);
  const b = [200, 50]; const r = E.take(b, 999); assert.notEqual(r, b);
  assert.deepEqual(E.take([200, 50], 200), [50]);
});

test('U-MO-SCORE: 1 point first try, half after a hint, none wrong; stars at 90 % and 70 %', () => {
  assert.equal(E.points(true, 0), 1); assert.equal(E.points(true, 1), 0.5); assert.equal(E.points(true, 2), 0.5); assert.equal(E.points(false, 0), 0); assert.equal(E.points(false, 2), 0);
  assert.equal(E.stars(10, 10), 3); assert.equal(E.stars(9, 10), 3); assert.equal(E.stars(8.9, 10), 2); assert.equal(E.stars(7, 10), 2);
  assert.equal(E.stars(6.9, 10), 1); assert.equal(E.stars(0.5, 10), 1); assert.equal(E.stars(0, 10), 0); assert.equal(E.stars(5, 0), 0);
});

// ---- sessions ----

const drain = (opts, max = 5000) => { const s = E.createSession({ data: DATA, ...opts }); const out = []; let q; while (out.length < max && (q = s.next())) out.push(q); return { s, out }; };

test('U-MO-SESSION: same seed same exercises, different seed different, ids count up, level and tip topic are set', () => {
  const a = drain({ level: 3, seed: 7 }, 40).out, b = drain({ level: 3, seed: 7 }, 40).out, c = drain({ level: 3, seed: 8 }, 40).out;
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map(q => q.sig), c.map(q => q.sig));
  assert.deepEqual(a.map(q => q.id), a.map((_, i) => i + 1));
  a.forEach(q => { assert.equal(q.level, 3); assert.equal(q.tipTopic, q.topic); assert.ok(E.TOPICS.includes(q.topic)); assert.equal(q.sig, E.signature(q)); });
  // all four topics are mixed
  assert.equal(new Set(a.map(q => q.topic)).size, 4);
  // no seed: still works and is random
  const s = E.createSession({ data: DATA, level: 2 }); assert.ok(s.next().id === 1);
});

test('U-MO-SESSION-NOREPEAT: nothing repeats; a small pool is used up and then next() is null; reset starts over', () => {
  const { s, out } = drain({ level: 1, seed: 1, topics: ['exact'] });
  assert.equal(out.length, 30);                        // 1 to 30 euros
  assert.equal(new Set(out.map(q => q.price)).size, 30);
  assert.equal(s.next(), null);
  assert.equal(s.seenCount(), 30);
  s.reset();
  assert.equal(s.seenCount(), 0);
  assert.ok(s.next());
  // a big pool does not repeat in a long session
  const big = drain({ level: 5, seed: 2 }, 1500).out;
  assert.equal(new Set(big.map(q => q.sig)).size, big.length);
  // topics that are used up hand over to the rest
  const mix = drain({ level: 2, seed: 3, topics: ['exact', 'count'] }, 5000).out;
  assert.ok(mix.filter(q => q.topic === 'exact').length <= 99);
  assert.ok(mix.length > 300 && mix.length <= 99 + 290); assert.equal(new Set(mix.map(q => q.sig)).size, mix.length);
});

test('U-MO-SESSION-TOPICS: only the asked topics; unknown topics and an empty list fall back correctly; levels are clamped', () => {
  for (const t of E.TOPICS) assert.ok(drain({ level: 2, seed: 4, topics: [t] }, 25).out.every(q => q.topic === t));
  assert.ok(drain({ level: 2, seed: 4, topics: ['exact', 'nope'] }, 25).out.every(q => q.topic === 'exact'));
  assert.equal(E.createSession({ data: DATA, seed: 1, topics: ['nope'] }).next(), null);
  assert.equal(E.createSession({ data: DATA, seed: 1, topics: [] }).topics.length, 4);
  assert.equal(E.createSession({ data: DATA, seed: 1 }).level, 1);
  assert.equal(E.createSession({ data: DATA, seed: 1, level: 99 }).level, 6);
  assert.equal(E.createSession({ data: DATA, seed: 1, level: -3 }).level, 1);
  assert.equal(E.createSession({ data: DATA, seed: 1, level: 4 }).level, 4);
  assert.equal(E.createSession({ data: DATA, seed: 1, level: 'x' }).level, 1);
  assert.equal(E.MAX_LEVEL, 6);
});

test('U-MO-SESSION-EXAMPLES: lesson examples leave the pool, and a topic with few exercises gives fewer', () => {
  const s = E.createSession({ data: DATA, level: 1, seed: 5, topics: ['exact'] });
  const ex = s.examples('exact', 3);
  assert.equal(ex.length, 3); assert.equal(s.seenCount(), 3);
  const rest = []; let q; while ((q = s.next())) rest.push(q);
  assert.equal(rest.length, 27);
  assert.ok(rest.every(r => !ex.some(e => e.price === r.price)));
  assert.deepEqual(ex.map(e => e.id), [1, 2, 3]);
  const s2 = E.createSession({ data: DATA, level: 1, seed: 5, topics: ['exact'] });
  assert.equal(s2.examples('exact', 40).length, 30);
  assert.equal(E.createSession({ data: DATA, level: 1, seed: 5 }).examples('count', 0).length, 0);
});

test('U-MO-LEVELS-GROW: amounts get finer and bigger with the level (whole euros, then cents, then decimals)', () => {
  const stat = level => { const qs = drain({ level, seed: 9, topics: ['change'] }, 200).out; return { cents: qs.some(q => q.answer % 100 !== 0), max: Math.max(...qs.map(q => q.price)) }; };
  assert.equal(stat(1).cents, false); assert.equal(stat(2).cents, false);
  assert.equal(stat(3).cents, true); assert.equal(stat(5).cents, true);
  assert.ok(stat(2).max > stat(1).max);
});

// ---- i18n ----

test('U-MO-I18N: es, en and eu have the same keys, the four topics, no long dash, placeholders that exist', () => {
  assert.deepEqual(I.LANGS, ['es', 'en', 'eu']);
  const keys = Object.keys(I.UI.es).sort();
  for (const l of I.LANGS) {
    assert.deepEqual(Object.keys(I.UI[l]).sort(), keys, l);
    for (const [k, v] of Object.entries(I.UI[l])) { assert.ok(String(v).length > 0, `${l}.${k}`); assert.ok(!LONG_DASH.test(v), `${l}.${k} long dash`); }
    assert.equal(I.UI[l].levelNames.split(',').length, 6);
    for (const topic of E.TOPICS) {
      const tp = I.topic(l, topic);
      for (const f of ['name', 'ico', 'tip', 'title', 'body']) { assert.ok(tp[f], `${l}.${topic}.${f}`); assert.ok(!LONG_DASH.test(tp[f])); }
    }
    DATA.GOODS.forEach(g => assert.ok(I.UI[l]['good_' + g.key], `${l} good ${g.key}`));
  }
  // every placeholder of the other languages exists in Spanish too
  const ph = s => (String(s).match(/\{(\w+)\}/g) || []).sort().join();
  for (const k of keys) { assert.equal(ph(I.UI.en[k]), ph(I.UI.es[k]), 'en ' + k); assert.equal(ph(I.UI.eu[k]), ph(I.UI.es[k]), 'eu ' + k); }
});

test('U-MO-I18N-FN: lang falls back to Spanish, t fills placeholders, denom names the pieces', () => {
  assert.equal(I.lang('en-US'), 'en'); assert.equal(I.lang('eu-ES'), 'eu'); assert.equal(I.lang('fr'), 'es'); assert.equal(I.lang(), 'es'); assert.equal(I.lang(null), 'es');
  assert.equal(I.t('es', 'count', { n: 2, m: 10 }), 'Ejercicio 2 de 10');
  assert.equal(I.t('fr', 'quit'), 'Salir');
  assert.equal(I.t('en', 'quit'), 'Quit');
  assert.equal(I.fmt('a {x} b {y}', { x: 1 }), 'a 1 b {y}');
  assert.equal(I.fmt('a {x}'), 'a {x}');
  assert.equal(I.fmt('a {x}', { x: 0 }), 'a 0');
  assert.equal(I.topic('fr', 'count').name, 'Contar dinero');
  assert.equal(I.topic('en', 'zzz'), undefined);
  assert.equal(I.denom('es', 1), 'moneda de 1 céntimo'); assert.equal(I.denom('es', 50), 'moneda de 50 céntimos');
  assert.equal(I.denom('es', 100), 'moneda de 1 euro'); assert.equal(I.denom('es', 200), 'moneda de 2 euros');
  assert.equal(I.denom('es', 500), 'billete de 5 euros'); assert.equal(I.denom('es', 10000), 'billete de 100 euros');
  assert.equal(I.denom('en', 20), '20 cent coin'); assert.equal(I.denom('en', 1000), '10 euro note');
  assert.equal(I.denom('eu', 100), '1 euroko txanpona'); assert.equal(I.denom('eu', 2000), '20 euroko billetea');
  for (const l of I.LANGS) ALL.forEach(c => assert.ok(!/\{/.test(I.denom(l, c)), `${l} ${c}`));
});

test('U-MO-FILES: no long dash in the game files and the Basque review note is present', () => {
  for (const f of ['data.js', 'engine.js', 'game.js', 'i18n.js', 'index.html', 'styles.css']) {
    const text = fs.readFileSync(path.join(root, 'monedas-EFC', f), 'utf8');
    assert.ok(!LONG_DASH.test(text), f + ' has a long dash');
  }
  assert.ok(I.UI.es.basqueNote && I.UI.en.basqueNote && I.UI.eu.basqueNote);
  assert.ok(/native/i.test(fs.readFileSync(path.join(root, 'monedas-EFC/i18n.js'), 'utf8')));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'calculoMental-EFC/engine.js'));
const I = require(path.join(root, 'calculoMental-EFC/i18n.js'));
const DATA = require(path.join(root, 'calculoMental-EFC/data.js'));
const AgeLevel = require(path.join(root, 'platform/agelevel.js'));

const LONG_DASH = /[—–]/;
const BANDS = DATA.BANDS;
// Under Stryker (instrumented, one run per mutant) the property tests use fewer seeds to keep a mutation run affordable.
const FAST = !!globalThis.__stryker__;
if (FAST) test.afterEach(t => { if (!t.passed) process.exit(1); });
const SEEDS = Array.from({ length: FAST ? 6 : 30 }, (_, i) => i * 7 + 1);

// ---- an independent oracle: it reads only the words of the question (ask, vars, expr, options), never spec or answer ----

const rnd = (n, u) => Math.round(n / u) * u; // Math.round rounds halves up for positive numbers
const rndFactor = n => (n >= 10 ? rnd(n, 10) : n);
/** What a child should answer, from the visible question only. For choices: the right value (between: a predicate). */
function oracle(q) {
  const v = q.vars;
  switch (q.ask) {
    case 'gap': return v.t - v.a;
    case 'add': return v.a + v.b;
    case 'sub': return v.a - v.b;
    case 'mul': return v.a * v.b;
    case 'div': return v.a / v.b;
    case 'double': return 2 * v.n;
    case 'near': return v.a + v.b;
    case 'half': return v.n / 2;
    case 'pct': return v.n * v.p / 100;
    case 'more': return v.n + v.d;
    case 'less': return v.n - v.d;
    case 'round': return rnd(v.n, v.u);
    case 'estAdd': return rnd(v.a, v.u) + rnd(v.b, v.u);
    case 'estSub': return rnd(v.a, v.u) - rnd(v.b, v.u);
    case 'estMul': return rndFactor(v.a) * rndFactor(v.b);
    case 'place': { const s = String(v.n), i = s.indexOf(String(v.d)); return v.d * 10 ** (s.length - 1 - i); }
    case 'max': return Math.max(...q.options);
    case 'min': return Math.min(...q.options);
    case 'next': { const nums = q.expr.split(',').slice(0, 3).map(Number); return nums[2] + (nums[2] - nums[1]); }
    case 'line': return v.v;
    default: return NaN;
  }
}
const session = (band, sub, seed, extra) => E.createSession(Object.assign({ data: DATA, band, sub, seed }, extra));
/** The tricks of the first version have their own oracle in this file; the ones added in v2 are checked in the U-CM2 tests. */
const NEW_TOPICS = ['missing', 'puzzle', 'order', 'compare', 'word'];
const NEW_SLIPS = ['wrongInverse', 'forgotLast', 'reversedOrder', 'asGiven', 'leadingZero', 'leftToRight', 'forgotStep', 'wrongOp']; // checked in calculoMental2.test.mjs
/** Every question of the band and sub level over several seeds (first version tricks only unless `withNew`). */
function all(band, sub, count, withNew) {
  const out = [];
  for (const seed of SEEDS) { const s = session(band, sub, seed + sub * 1000); for (let i = 0; i < count; i++) { const q = s.next(); if (q && (withNew || (!NEW_TOPICS.includes(q.topic) && !String(q.ask).startsWith('apx')))) out.push(q); } }
  return out;
}
/** Evaluates "a + b + c" or "a × b" (one kind of sign, left to right) with plain digits. */
function evalSide(text) {
  const tok = text.split(' ');
  let acc = Number(tok[0]);
  for (let i = 1; i < tok.length; i += 2) {
    const n = Number(tok[i + 1]);
    acc = tok[i] === '+' ? acc + n : tok[i] === '-' ? acc - n : tok[i] === '×' ? acc * n : acc / n;
  }
  return acc;
}
const numbersIn = q => (q.expr + ' ' + JSON.stringify(q.vars) + ' ' + (q.options || []).join(' ')).match(/\d+/g).map(Number);

// ---- data ----

test('U-CM-DATA: six bands with the ids of AgeLevel, every topic has three sub levels, bands only list known topics', () => {
  assert.deepEqual(BANDS, AgeLevel.BANDS);
  assert.deepEqual(Object.keys(DATA.LEVELS), [...BANDS.slice(0, 5), 'adult']);
  assert.equal(DATA.TOPICS.length, 13);
  for (const b of BANDS) {
    const topics = E.topicsOf(DATA, b);
    assert.ok(topics.length >= 3, b);
    for (const id of Object.keys(DATA.LEVELS[b])) assert.ok(DATA.TOPICS.includes(id), `${b}.${id}`);
    for (const id of topics) { assert.equal(DATA.LEVELS[b][id].length, 3, `${b}.${id}`); for (let s = 1; s <= 3; s++) assert.ok(E.paramsOf(DATA, b, id, s), `${b}.${id}.${s}`); }
  }
  assert.deepEqual(E.topicsOf(DATA, 'b56'), ['make10', 'doubles', 'sense', 'missing', 'puzzle', 'compare', 'word']);
  assert.ok(E.topicsOf(DATA, 'b1112').includes('percent') && !E.topicsOf(DATA, 'b910').includes('percent'));
  assert.deepEqual(E.topicsOf(DATA, 'zzz'), []);
  assert.equal(E.paramsOf(DATA, 'b56', 'percent', 1), null);
  assert.equal(E.paramsOf(DATA, 'b56', 'make10', 9), E.paramsOf(DATA, 'b56', 'make10', 3), 'sub is clamped');
});

// ---- the generator against the oracle ----

for (const band of BANDS) {
  test(`U-CM-PROP ${band}: every question has exactly one right answer, equal to the independent oracle, plausible distractors, valid working`, () => {
    for (const sub of [1, 2, 3]) {
      const qs = all(band, sub, 40);
      assert.ok(qs.length >= (FAST ? 60 : 100), `${band} ${sub} produced ${qs.length}`);
      for (const q of qs) {
        const label = `${band}/${sub}/${q.topic}/${q.ask} ${JSON.stringify(q.vars)}`;
        assert.ok(DATA.TOPICS.includes(q.topic) && q.band === band && q.sub === sub, label);
        assert.ok(['input', 'choice', 'line'].includes(q.kind));
        assert.ok(I.t('es', 'q_' + q.ask, q.vars).indexOf('{') < 0, 'text complete ' + label);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0, 'integer answer ' + label);
        assert.equal(E.solve(q), q.kind === 'choice' ? q.options.indexOf(q.answer) : q.answer, 'solve ' + label);
        if (q.kind === 'choice') {
          assert.equal(q.options.length, 4, label);
          assert.equal(new Set(q.options).size, 4, 'options differ ' + label);
          assert.ok(q.options.every(o => Number.isInteger(o) && o >= 0));
          assert.deepEqual(E.correctOptions(q), [q.options.indexOf(q.answer)], 'one right option ' + label);
          if (q.ask === 'between') {
            assert.deepEqual(q.options.filter(o => o > q.vars.lo && o < q.vars.hi), [q.answer], label);
          } else assert.equal(q.answer, oracle(q), 'oracle ' + label);
        } else assert.equal(q.answer, oracle(q), 'oracle ' + label);
        // typical mistakes: never the answer, integers, no duplicates
        const sv = q.slips.map(s => s.value);
        assert.ok(!sv.includes(q.answer) && new Set(sv).size === sv.length && sv.every(Number.isInteger), 'slips ' + label);
        // the working (chain) is arithmetic that holds, and ends in the answer
        const how = E.explain(q);
        assert.equal(how.vars.ans, q.answer);
        assert.ok(how.vars.chain && !how.vars.chain.includes('undefined') && !how.vars.chain.includes('NaN'), 'chain ' + label);
        for (const seg of String(how.vars.chain).split('; ')) {
          const m = /^(\d+(?: [-+×÷] \d+)+) = (\d+)$/.exec(seg);
          if (m) assert.equal(evalSide(m[1]), Number(m[2]), `step "${seg}" in ${label}`);
        }
        if (q.kind === 'input' && q.topic !== 'make10' && q.topic !== 'sense') {
          const last = String(how.vars.chain).split('; ').pop();
          assert.equal(Number(last.split(' = ').pop()), q.answer, `chain ends in the answer ${label}`);
        }
        if (q.topic === 'make10') assert.equal(Number(how.vars.chain.split('; ').pop().split(' = ').pop()), q.vars.t === undefined ? q.vars.a : q.spec.t);
        assert.ok(I.how('es', how).indexOf('{') < 0 && I.idea('es', q.strategy).length > 0, 'texts ' + label);
      }
    }
  });
}

test('U-CM-PROP-SHAPE: forms of the questions: expression text, ten frames, number line, units', () => {
  const qs = BANDS.flatMap(b => all(b, 3, 30));
  const by = ask => qs.filter(q => q.ask === ask);
  by('gap').forEach(q => assert.ok(/^(\d+ \+ \? = \d+|\? \+ \d+ = \d+)$/.test(q.expr), q.expr));
  by('sub').filter(q => q.topic === 'make10').forEach(q => assert.ok(/^\d+ - \d+ = \?$/.test(q.expr)));
  by('near').forEach(q => assert.equal(Math.abs(q.vars.a - q.vars.b), 1));
  by('half').forEach(q => assert.equal(q.vars.n % 2, 0));
  by('div').forEach(q => assert.equal(q.vars.a % q.vars.b, 0));
  by('pct').forEach(q => { assert.equal(q.expr, ''); assert.ok(Number.isInteger(q.vars.n * q.vars.p / 100)); });
  by('line').forEach(q => { assert.equal(q.kind, 'line'); assert.ok(q.spec.target > 0 && q.spec.target < q.spec.span && q.spec.tol >= 3); });
  by('round').forEach(q => assert.ok(q.vars.n % q.vars.u !== 0 && [10, 100, 1000].includes(q.vars.u)));
  by('estMul').forEach(q => assert.ok(q.vars.a % 10 !== 0 && q.vars.b > 2));
  by('place').forEach(q => assert.equal(new Set(String(q.vars.n)).size, String(q.vars.n).length, 'distinct digits so the digit is unique'));
  by('next').forEach(q => assert.ok(q.expr.endsWith(', ?') && Math.abs(Number(q.expr.split(',')[1]) - Number(q.expr.split(',')[0])) === q.vars.s));
  by('more').concat(by('less')).forEach(q => assert.ok(q.vars.n - q.vars.d >= 0));
  const strategies = new Set(qs.map(q => q.strategy));
  for (const s of ['bond', 'double', 'near', 'half', 'compAdd', 'compSub', 'splitAdd', 'splitSub', 'splitMul', 'x10', 'x100', 'd10', 'd100', 'x5', 'x9', 'x11', 'x25', 'x4', 'pct', 'round', 'estimate', 'line', 'more', 'compare', 'between', 'next', 'place'])
    assert.ok(strategies.has(s) || BANDS.flatMap(b => all(b, 1, 40)).some(q => q.strategy === s), 'strategy produced: ' + s);
});

test('U-CM-GROWTH: difficulty grows by level: the numbers of sub level 3 are not smaller than sub level 1, and bands do not get easier', () => {
  const size = qs => qs.reduce((s, q) => s + Math.log10(1 + Math.max(...numbersIn(q))), 0) / qs.length;
  const perBand = [];
  for (const b of BANDS) {
    const m = sub => size(all(b, sub, 60));
    const s1 = m(1), s3 = m(3);
    assert.ok(s3 >= s1 * 0.97, `${b}: sub 3 (${s3.toFixed(2)}) not easier than sub 1 (${s1.toFixed(2)})`);
    perBand.push(m(2));
  }
  for (let i = 1; i < perBand.length; i++) assert.ok(perBand[i] >= perBand[i - 1] * 0.97, `band ${BANDS[i]} (${perBand[i].toFixed(2)}) not easier than ${BANDS[i - 1]} (${perBand[i - 1].toFixed(2)})`);
  // per topic, where the parameters grow: friends of 100 then 1000 (b910), halves
  const make = sub => Math.max(...all('b910', sub, 60).filter(q => q.topic === 'make10').map(q => q.spec.t));
  assert.equal(make(1), 100); assert.equal(make(2), 1000);
});

test('U-CM-RULES: the typical shapes of each strategy', () => {
  const qs = BANDS.flatMap(b => [1, 2, 3].flatMap(s => all(b, s, 40)));
  qs.filter(q => q.strategy === 'compAdd').forEach(q => { const r = q.how.vars.r, d = q.how.vars.d; assert.equal(q.vars.b, r - d); assert.equal(r % 10, 0); assert.equal(q.how.vars.chain, `${q.vars.a} + ${r} = ${q.vars.a + r}; ${q.vars.a + r} - ${d} = ${q.answer}`); });
  qs.filter(q => q.strategy === 'compSub').forEach(q => { assert.ok(q.vars.a >= q.how.vars.r, 'never goes below zero'); assert.ok(q.vars.a > q.vars.b); });
  qs.filter(q => q.strategy === 'splitAdd' || q.strategy === 'splitSub').forEach(q => { assert.ok(q.how.vars.parts.includes(' + '), 'at least two parts'); assert.equal(q.how.vars.parts.split(' + ').map(Number).reduce((x, y) => x + y), q.vars.b); });
  qs.filter(q => q.strategy === 'splitSub').forEach(q => assert.ok(q.vars.a > q.vars.b));
  qs.filter(q => q.strategy === 'splitMul').forEach(q => { assert.ok(q.vars.a >= 12 && q.vars.b >= 3); assert.equal(q.how.vars.parts.split(' + ').map(Number).reduce((x, y) => x + y), q.vars.a); });
  const noCarry = qs.filter(q => (q.strategy === 'splitAdd') && q.sub === 1 && q.band === 'b78');
  noCarry.forEach(q => { const a = String(q.vars.a).split('').reverse().map(Number), b = String(q.vars.b).split('').reverse().map(Number); b.forEach((x, i) => assert.ok(a[i] + x <= 9, 'no carry at b78 sub 1 ' + q.expr)); });
  qs.filter(q => q.strategy === 'x25').forEach(q => assert.equal(q.vars.a % 4, 0));
  qs.filter(q => q.strategy === 'x11').forEach(q => assert.ok(q.vars.a >= 11 && q.vars.a <= 99));
  qs.filter(q => q.strategy === 'near').forEach(q => assert.equal(q.how.vars.m, Math.min(q.vars.a, q.vars.b)));
  qs.filter(q => q.topic === 'make10' && q.spec.t <= 20).forEach(q => assert.ok(q.spec.a >= 1 && q.spec.a < q.spec.t));
  qs.filter(q => q.ask === 'between').forEach(q => assert.ok(q.vars.lo < q.vars.hi));
  qs.filter(q => q.ask === 'max' || q.ask === 'min').forEach(q => assert.equal(new Set(q.options).size, 4));
});

// ---- the checker ----

function sample(pred) { for (const b of BANDS) for (const s of [1, 2, 3]) { const q = all(b, s, 40).find(pred); if (q) return q; } throw new Error('no sample'); }

test('U-CM-CHECK-INPUT: right, wrong, typical mistake, invalid; spaces are ignored; the checker does not read the stored answer', () => {
  const q = sample(q => q.strategy === 'compAdd');
  assert.deepEqual(E.check(q, q.answer), { ok: true, partial: false, invalid: false, answer: q.answer, slip: null });
  assert.equal(E.check(q, ` ${q.answer} `).ok, true);
  assert.equal(E.check(q, String(q.answer)).ok, true);
  const wrong = E.check(q, q.answer + 1);
  assert.equal(wrong.ok, false); assert.equal(wrong.invalid, false); assert.equal(wrong.answer, q.answer);
  const fix = E.check(q, q.slips[0].value);
  assert.equal(fix.ok, false); assert.equal(fix.slip, 'forgotFix');
  assert.equal(E.check(q, q.slips[1].value).slip, 'wrongWay');
  for (const bad of ['', '  ', 'abc', '12a', '-3', '3.5', '1e3', '1234567890', null, undefined]) { const r = E.check(q, bad); assert.equal(r.invalid, true, String(bad)); assert.equal(r.ok, false); }
  assert.equal(E.check(q, 0).invalid, false);
  const lie = Object.assign({}, q, { answer: q.answer + 5 });
  assert.equal(E.check(lie, q.answer).ok, true, 'recomputes from the spec');
  assert.equal(E.check(lie, q.answer + 5).ok, false);
  assert.equal(E.solve(lie), q.answer);
});

test('U-CM-CHECK-CHOICE: right option, wrong option, invalid index', () => {
  const q = sample(q => q.kind === 'choice' && q.ask === 'estAdd');
  const right = q.options.indexOf(q.answer);
  assert.equal(E.check(q, right).ok, true);
  assert.equal(E.check(q, String(right)).ok, true);
  const other = q.options.findIndex((o, i) => i !== right);
  const r = E.check(q, other);
  assert.equal(r.ok, false); assert.equal(r.invalid, false); assert.equal(r.answer, q.answer); assert.equal(r.slip, null);
  for (const bad of [-1, 4, 1.5, 'x', null, undefined]) assert.equal(E.check(q, bad).invalid, true, String(bad));
  const lie = Object.assign({}, q, { answer: q.options[other] });
  assert.equal(E.check(lie, right).ok, true, 'does not read the stored answer');
  const between = sample(q => q.ask === 'between');
  assert.equal(E.check(between, between.options.indexOf(between.answer)).ok, true);
  assert.equal(E.solve(between), between.options.indexOf(between.answer));
});

test('U-CM-CHECK-LINE: graded by relative error: right inside the tolerance, close up to 2.5 times it, wrong beyond; exact match never needed', () => {
  const q = sample(q => q.kind === 'line' && q.spec.span === 1000);
  const { target, span, tol } = q.spec, tolAbs = span * tol / 100;
  assert.equal(q.kind, 'line');
  assert.equal(E.solve(q), target);
  const at = d => E.check(q, Math.max(0, Math.min(span, Math.round(target + d))));
  assert.equal(at(0).ok, true);
  assert.equal(at(tolAbs).ok, true); assert.equal(at(-tolAbs).ok, true);
  const near = at(tolAbs * 1.5);
  assert.equal(near.ok, false); assert.equal(near.partial, true);
  assert.equal(at(-tolAbs * 2.4).partial, true);
  const far = at(tolAbs * 3);
  assert.equal(far.ok, false); assert.equal(far.partial, false);
  assert.equal(E.check(q, 0).ok, false);
  assert.equal(typeof at(0).error, 'number');
  assert.equal(E.check(q, 'x').invalid, true);
  assert.ok(span === 1000 && tol <= 10);
});

test('U-CM-EXPLAIN-HINT: hint 1 is the idea of the strategy (no answer), hint 2 the first step, a wrong option or half of the line; never the right option', () => {
  for (const b of BANDS) for (const q of all(b, 2, 25)) {
    const h1 = E.hint(q, 1, []);
    assert.equal(h1.kind, 'idea'); assert.equal(h1.strategy, q.strategy);
    const crossed = [];
    for (let k = 0; k < 4; k++) {
      const h2 = E.hint(q, 2, crossed);
      if (q.kind === 'choice') {
        if (h2.kind === 'cross') { assert.ok(!E.correctOptions(q).includes(h2.index) && !crossed.includes(h2.index)); crossed.push(h2.index); } else { assert.equal(h2.kind, 'none'); assert.equal(crossed.length, 3); }
      } else if (q.kind === 'line') {
        assert.equal(h2.kind, 'range'); assert.ok(q.spec.target >= h2.from && q.spec.target <= h2.to && h2.to - h2.from === q.spec.span / 2);
      } else { assert.equal(h2.kind, 'step'); assert.ok(h2.text.length > 0 && h2.text.split(' = ').length === 2 && q.how.vars.chain.startsWith(h2.text)); break; }
    }
    if (q.kind === 'choice') assert.equal(crossed.length, 3, 'three wrong options can be crossed out');
  }
  assert.equal(E.hint(sample(q => q.kind === 'choice'), 2).kind, 'cross');
  const half = E.hint({ kind: 'line', strategy: 'line', spec: { span: 100, target: 20 }, how: { vars: {} } }, 2);
  assert.deepEqual([half.from, half.to], [0, 50]);
  const top = E.hint({ kind: 'line', strategy: 'line', spec: { span: 100, target: 80 }, how: { vars: {} } }, 2);
  assert.deepEqual([top.from, top.to], [50, 100]);
});

test('U-CM-SLIPS: the typical mistakes of a strategy are recognised and named', () => {
  const tags = new Set();
  for (const q of BANDS.flatMap(b => [1, 2, 3].flatMap(s => all(b, s, 40)))) for (const s of q.slips) {
    tags.add(s.tag);
    const r = E.check(q, s.value);
    assert.equal(r.slip, s.tag); assert.equal(r.ok, false);
  }
  for (const tag of tags) for (const l of I.LANGS) assert.ok(I.UI[l]['slip_' + tag], `${l} slip_${tag}`);
  for (const must of ['forgotFix', 'wrongWay', 'forgotPart', 'placeValue', 'addInstead', 'fewZeros', 'forgotHalf', 'forgotSub', 'forgotAdd', 'forgotDivide', 'onlyOnce', 'oneHalf', 'tenOnly', 'quarterOnly', 'tenthWrong', 'wrongPlace', 'forgotOne', 'doubledInstead', 'wrongWayTimes', 'fewZerosDown'])
    assert.ok(tags.has(must), 'tag produced: ' + must);
  for (const l of I.LANGS) for (const k of Object.keys(I.UI[l]).filter(k => k.startsWith('slip_') && !NEW_SLIPS.includes(k.slice(5)))) assert.ok(tags.has(k.slice(5)), `${l}.${k} is used`);
});

// ---- scoring and adaptation ----

test('U-CM-SCORE: 1 point first try, half after a hint or close on the line, none wrong; stars at 90 % and 70 %', () => {
  assert.equal(E.points({ ok: true }, 0), 1);
  assert.equal(E.points({ ok: true }, 1), 0.5);
  assert.equal(E.points({ ok: true, partial: false }, 2), 0.5);
  assert.equal(E.points({ ok: false, partial: true }, 0), 0.5);
  assert.equal(E.points({ ok: false, partial: false }, 0), 0);
  assert.equal(E.stars(10, 10), 3); assert.equal(E.stars(9, 10), 3); assert.equal(E.stars(8.9, 10), 2); assert.equal(E.stars(7, 10), 2);
  assert.equal(E.stars(6.9, 10), 1); assert.equal(E.stars(0.5, 10), 1); assert.equal(E.stars(0, 10), 0); assert.equal(E.stars(5, 0), 0);
});

test('U-CM-ADAPT: three right in a row go up, two wrong in a row go down, always inside 1..3', () => {
  let st = { sub: 1, right: 0, wrong: 0 };
  st = E.adapt(st, true); st = E.adapt(st, true); assert.equal(st.sub, 1);
  st = E.adapt(st, true); assert.deepEqual([st.sub, st.moved], [2, 1]);
  st = E.adapt(st, true); st = E.adapt(st, true); st = E.adapt(st, true); assert.deepEqual([st.sub, st.moved], [3, 1]);
  st = E.adapt(st, true); st = E.adapt(st, true); st = E.adapt(st, true); assert.deepEqual([st.sub, st.moved, st.right], [3, 0, 0], 'no level above 3');
  st = E.adapt(st, false); assert.equal(st.moved, 0); st = E.adapt(st, false); assert.deepEqual([st.sub, st.moved], [2, -1]);
  st = E.adapt(st, false); st = E.adapt(st, true); st = E.adapt(st, false); assert.equal(st.sub, 2, 'a right answer resets the wrong streak');
  st = E.adapt({ sub: 1, right: 0, wrong: 1 }, false); assert.deepEqual([st.sub, st.moved], [1, 0], 'no level below 1');
  assert.equal(E.MAX_SUB, 3);
});

// ---- the session ----

const ids = (band, seed, n, extra) => { const s = session(band, 2, seed, extra); return Array.from({ length: n }, () => s.next()).map(q => q && q.sig); };

test('U-CM-SESSION: same seed same questions, different seed different, ids count up, level is reported, bands differ', () => {
  assert.deepEqual(ids('b78', 5, 20), ids('b78', 5, 20));
  assert.notDeepEqual(ids('b78', 5, 20), ids('b78', 6, 20));
  assert.notDeepEqual(ids('b78', 5, 20), ids('b910', 5, 20));
  const s = session('b78', 2, 3), a = s.next(), b = s.next();
  assert.deepEqual([a.id, b.id], [1, 2]); assert.deepEqual([a.level, a.sub, s.sub], [2, 2, 2]);
  assert.equal(s.band, 'b78'); assert.deepEqual(s.topics, E.topicsOf(DATA, 'b78'));
  assert.equal(typeof E.createSession({ data: DATA, band: 'b78' }).next().sig, 'string', 'works without a seed');
});

test('U-CM-SESSION-MIX: a mix rotates through every topic of the band; one chosen topic gives only that topic', () => {
  for (const band of BANDS) {
    const s = session(band, 1, 11), got = new Set(Array.from({ length: 4 * s.topics.length }, () => s.next().topic));
    assert.deepEqual([...got].sort(), [...s.topics].sort(), band);
  }
  const one = session('b910', 2, 4, { topic: 'times' });
  assert.deepEqual(one.topics, ['times']);
  for (let i = 0; i < 25; i++) assert.equal(one.next().topic, 'times');
  assert.deepEqual(session('b56', 2, 4, { topic: 'percent' }).topics, E.topicsOf(DATA, 'b56'), 'a topic the band does not teach falls back to the mix');
});

test('U-CM-SESSION-NOREPEAT: questions never repeat in a session; examples leave the pool; reset starts over; a small pool runs out', () => {
  for (const band of BANDS) {
    const s = session(band, 2, 9), seen = new Set();
    for (let i = 0; i < 80; i++) { const q = s.next(); assert.ok(q); assert.ok(!seen.has(q.sig), 'repeat ' + q.sig); seen.add(q.sig); }
    assert.equal(s.seenCount(), 80);
  }
  const s = session('b78', 1, 2, { topic: 'doubles' }), ex = s.examples(3, 'doubles');
  assert.equal(ex.length, 3); ex.forEach(q => { assert.equal(q.topic, 'doubles'); assert.equal(q.sub, 1); });
  const later = new Set(Array.from({ length: 30 }, () => s.next().sig));
  ex.forEach(q => assert.ok(!later.has(q.sig), 'lesson example never comes back'));
  assert.equal(s.examples(1, 'zzz')[0].topic, 'doubles', 'unknown topic uses the first topic');
  const small = session('b56', 1, 1, { topic: 'make10' });
  let n = 0; while (small.next()) { n++; assert.ok(n < 100); }
  assert.equal(n, 9, 'friends of 10 at b56 sub 1: nine numbers');
  assert.equal(small.next(), null);
  small.reset();
  assert.ok(small.next(), 'reset gives the pool back'); assert.equal(small.seenCount(), 1);
});

test('U-CM-SESSION-ADAPT: the session moves its level from the answers and the next questions follow', () => {
  const s = session('b78', 1, 7, { topic: 'doubles' });
  assert.equal(s.report(true), 0, 'nothing asked yet: nothing to report');
  s.next();
  assert.equal(s.report(true), 0); assert.equal(s.report(true), 0); assert.equal(s.report(true), 1);
  assert.equal(s.sub, 2); assert.equal(s.next().sub, 2);
  assert.equal(s.report(false), 0); assert.equal(s.report(false), -1); assert.equal(s.sub, 1);
});

test('U-CM-SESSION-WEAK: tricks the child missed come twice as often in a mix', () => {
  const count = weak => { let c = 0; for (const seed of SEEDS) { const s = session('b78', 1, seed, { weak }); for (let i = 0; i < 12; i++) if (s.next().topic === 'sense') c++; } return c; };
  const plain = count({}), withWeak = count({ sense: 3 });
  assert.ok(withWeak > plain * 1.3, `${withWeak} vs ${plain}`);
  const solo = session('b78', 1, 3, { topic: 'sense', weak: { sense: 5 } });
  assert.deepEqual(solo.topics, ['sense']); assert.ok(solo.next());
});

test('U-CM-MAKE-FALLBACK: unknown band uses b78, unknown topic gives nothing, a sub outside 1..3 is clamped', () => {
  assert.equal(E.createSession({ data: DATA, band: 'zzz', seed: 1 }).band, 'b78');
  const rng = () => 0.5;
  assert.equal(E.makeQuestion(DATA, 'b78', 'nope', 1, rng), null);
  assert.equal(E.makeQuestion(DATA, 'b56', 'percent', 1, rng), null);
  assert.equal(session('b78', 9, 1).sub, 3); assert.equal(session('b78', 0, 1).sub, 1); assert.equal(session('b78', 'x', 1).sub, 1);
  assert.equal(E.makeQuestion(DATA, 'b78', 'doubles', 99, () => 0.3).sub, 3);
  assert.ok(Number.isNaN(E.evaluate({ op: 'zzz' })));
});

test('U-CM-HELPERS: rounding goes half up, place parts, evaluator', () => {
  assert.equal(E.roundTo(347, 10), 350); assert.equal(E.roundTo(345, 10), 350); assert.equal(E.roundTo(344, 10), 340); assert.equal(E.roundTo(4999, 1000), 5000); assert.equal(E.roundTo(450, 100), 500); assert.equal(E.roundTo(449, 100), 400);
  assert.deepEqual(E.placeParts(347), [300, 40, 7]); assert.deepEqual(E.placeParts(305), [300, 5]); assert.deepEqual(E.placeParts(40), [40]); assert.deepEqual(E.placeParts(0), []);
  assert.equal(E.evaluate({ op: 'add', a: 2, b: 3 }), 5); assert.equal(E.evaluate({ op: 'pct', p: 25, base: 80 }), 20);
  assert.equal(E.evaluate({ op: 'estMul', a: 48, b: 6 }), 300); assert.equal(E.evaluate({ op: 'estMul', a: 48, b: 52 }), 2500);
  assert.equal(E.evaluate({ op: 'place', digit: 4, pos: 2 }), 400); assert.equal(E.evaluate({ op: 'next', a: 5, s: 5 }), 20);
  assert.equal(E.evaluate({ op: 'ext', mode: 'min', vals: [4, 2, 9] }), 2); assert.equal(E.evaluate({ op: 'ext', mode: 'max', vals: [4, 2, 9] }), 9);
  assert.equal(E.evaluate({ op: 'more', n: 10, d: 3, sign: -1 }), 7); assert.equal(E.evaluate({ op: 'line', target: 40 }), 40);
  assert.equal(E.evaluate({ op: 'gap', t: 10, a: 3 }), 7); assert.equal(E.evaluate({ op: 'div', a: 9, b: 3 }), 3); assert.equal(E.evaluate({ op: 'round', n: 17, u: 10 }), 20);
  assert.equal(E.evaluate({ op: 'estAdd', a: 48, b: 33, u: 10 }), 80); assert.equal(E.evaluate({ op: 'estSub', a: 91, b: 38, u: 10 }), 50);
});

test('U-CM-PERF: a question takes well under 30 ms on average', { skip: globalThis.__stryker__ ? 'not under Stryker' : false }, () => {
  const t0 = process.hrtime.bigint();
  let n = 0;
  for (const b of BANDS) for (const seed of [1, 2, 3, 4, 5]) { const s = session(b, 3, seed); for (let i = 0; i < 20; i++) { s.next(); n++; } }
  assert.ok(Number(process.hrtime.bigint() - t0) / 1e6 / n < 30);
});

// ---- texts ----

test('U-CM-I18N: es, en and eu have the same keys and placeholders, every lesson, no long dash', () => {
  assert.deepEqual(I.LANGS, ['es', 'en', 'eu']);
  const keys = Object.keys(I.UI.es).sort();
  for (const l of I.LANGS) {
    assert.deepEqual(Object.keys(I.UI[l]).sort(), keys, l);
    for (const [k, v] of Object.entries(I.UI[l])) { assert.ok(String(v).length > 0, `${l}.${k}`); assert.ok(!LONG_DASH.test(v), `${l}.${k} long dash`); }
    assert.equal(I.UI[l].bandNames.split(',').length, 6);
    for (const topic of DATA.TOPICS) {
      const tp = I.topic(l, topic);
      for (const f of ['name', 'ico', 'tip', 'title', 'body']) { assert.ok(tp[f], `${l}.${topic}.${f}`); assert.ok(!LONG_DASH.test(tp[f])); }
    }
  }
  const ph = s => (String(s).match(/\{(\w+)\}/g) || []).sort().join();
  for (const k of keys) { assert.equal(ph(I.UI.en[k]), ph(I.UI.es[k]), 'en ' + k); assert.equal(ph(I.UI.eu[k]), ph(I.UI.es[k]), 'eu ' + k); }
  for (const l of I.LANGS) for (const topic of DATA.TOPICS) assert.ok(ph(I.topic(l, topic).body) === '', 'lesson bodies have no placeholders');
});

test('U-CM-I18N-COVERAGE: every question, explanation, hint and unit has a text in every language, with no placeholder left over', () => {
  const qs = BANDS.flatMap(b => [1, 2, 3].flatMap(s => all(b, s, 30)));
  for (const l of I.LANGS) {
    for (const q of qs) {
      assert.ok(I.question(l, q).indexOf('{') < 0, `${l} question ${q.ask} ${JSON.stringify(q.vars)}`);
      assert.ok(I.how(l, q.how).indexOf('{') < 0, `${l} how ${q.strategy}`);
      assert.ok(I.idea(l, q.strategy).length > 0, `${l} idea ${q.strategy}`);
      assert.equal(I.TOPIC_OF[q.strategy], q.topic, 'strategy belongs to its topic ' + q.strategy);
      assert.ok(/\d/.test(I.question(l, q)) || ['max', 'min'].includes(q.ask), 'numbers are written as digits ' + q.ask);
    }
    for (const u of [10, 100, 1000]) assert.ok(I.t(l, 'q_round', { n: 347, u }).indexOf('{') < 0);
  }
  assert.equal(I.t('es', 'q_round', { n: 347, u: 10 }), 'Redondea 347 a la decena más cercana.');
  assert.equal(I.t('en', 'q_round', { n: 347, u: 100 }), 'Round 347 to the nearest hundred.');
  assert.ok(I.t('eu', 'q_round', { n: 347, u: 1000 }).includes('milakora'));
});

test('U-CM-I18N-FN: lang falls back to Spanish, t fills placeholders, letters', () => {
  assert.equal(I.lang('en-US'), 'en'); assert.equal(I.lang('eu-ES'), 'eu'); assert.equal(I.lang('fr'), 'es'); assert.equal(I.lang(), 'es');
  assert.equal(I.t('es', 'count', { n: 2, m: 10 }), 'Ejercicio 2 de 10');
  assert.equal(I.t('fr', 'quit'), 'Salir'); assert.equal(I.t('en', 'quit'), 'Quit');
  assert.equal(I.fmt('a {x} b {y}', { x: 1 }), 'a 1 b {y}'); assert.equal(I.fmt('a {x}', { x: 0 }), 'a 0');
  assert.equal(I.topic('fr', 'make10').name, 'Amigos del 10 y del 100'); assert.equal(I.topic('en', 'zzz'), undefined);
  assert.equal(I.letter(0), 'A'); assert.equal(I.letter(3), 'D');
  assert.equal(I.t('es', 'q_gap', { a: 7, t: 10 }), '¿Cuánto hay que sumar a 7 para llegar a 10?');
  assert.equal(I.t('es', 'q_round', { n: 3, u: 10, uw: 'x' }), 'Redondea 3 a la x más cercana.', 'an explicit uw wins');
  assert.equal(I.t('xx', 'unit_10'), 'decena');
});

test('U-CM-FILES: no long dash in the game files, the Basque review note is present, the page loads what it needs, nothing inline', () => {
  for (const f of ['data.js', 'engine.js', 'game.js', 'i18n.js', 'index.html', 'index.init.js', 'styles.css']) {
    const text = fs.readFileSync(path.join(root, 'calculoMental-EFC', f), 'utf8');
    assert.ok(!LONG_DASH.test(text), f + ' has a long dash');
  }
  assert.ok(I.UI.es.basqueNote && I.UI.en.basqueNote && I.UI.eu.basqueNote);
  assert.ok(/native/i.test(fs.readFileSync(path.join(root, 'calculoMental-EFC/i18n.js'), 'utf8')));
  const html = fs.readFileSync(path.join(root, 'calculoMental-EFC/index.html'), 'utf8');
  for (const s of ['../platform/kit/random.js', '../platform/agelevel.js', 'data.js', 'engine.js', 'i18n.js', 'game.js', 'index.init.js']) assert.ok(html.includes(s), s);
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'no inline script (CSP)');
  assert.ok(!/ style="/.test(html), 'no inline style attribute');
  const css = fs.readFileSync(path.join(root, 'calculoMental-EFC/styles.css'), 'utf8');
  const colors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual([...new Set(colors)].filter(c => c.toLowerCase() !== '#fff' && c.toLowerCase() !== '#f59e0b'), [], 'only platform tokens for colours (white on the brand colour is the one exception)');
});

test('U-CM-REGISTRY: the game is registered in the catalog, the service worker, the progress panel and the coverage gate', () => {
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  assert.ok(/id: 'calculomental', href: 'calculoMental-EFC\/index\.html'/.test(read('index.init.js')));
  for (const f of ['index.html', 'styles.css', 'data.js', 'engine.js', 'i18n.js', 'game.js']) assert.ok(read('sw.js').includes(`'/calculoMental-EFC/${f}'`), f);
  assert.ok(read('platform/progress-panel.js').includes("calculoMental: { icon: '🧠', dir: 'calculoMental-EFC' }"));
  assert.ok(read('tests/package.json').includes('../calculoMental-EFC/engine.js'));
  assert.ok(read('tests/stryker.config.mjs').includes("'calculoMental-EFC/engine.js'"));
});

// ---- exact shapes (kill mutants in the builders): expressions, working, typical mistakes, options, ranges ----

const parts = n => { const s = String(n); return [...s].map((c, i) => Number(c) * 10 ** (s.length - 1 - i)).filter(x => x > 0); };
const ALLQ = () => BANDS.flatMap(b => [1, 2, 3].flatMap(s => all(b, s, 40)));

test('U-CM-EXPR: the big expression of every question is exactly the one in the visible numbers', () => {
  const EXPR = {
    add: v => `${v.a} + ${v.b} = ?`, sub: v => `${v.a} - ${v.b} = ?`, mul: v => `${v.a} × ${v.b} = ?`, div: v => `${v.a} ÷ ${v.b} = ?`,
    double: v => `${v.n} + ${v.n} = ?`, near: v => `${v.a} + ${v.b} = ?`, half: v => `${v.n} ÷ 2 = ?`, estAdd: v => `${v.a} + ${v.b}`, estSub: v => `${v.a} - ${v.b}`,
    estMul: v => `${v.a} × ${v.b}`, place: v => String(v.n),
  };
  const EMPTY = new Set(['pct', 'round', 'max', 'min', 'between', 'more', 'less', 'line']);
  const seen = new Set();
  for (const q of ALLQ()) {
    seen.add(q.ask);
    if (EXPR[q.ask]) assert.equal(q.expr, EXPR[q.ask](q.vars), q.ask);
    else if (EMPTY.has(q.ask)) assert.equal(q.expr, '', q.ask);
    else if (q.ask === 'next') { const nums = q.expr.split(', '); assert.equal(nums.length, 4); assert.equal(nums[3], '?'); assert.ok(nums.slice(0, 3).every(x => /^\d+$/.test(x))); }
    else if (q.ask === 'gap') assert.ok([`${q.vars.a} + ? = ${q.vars.t}`, `? + ${q.vars.a} = ${q.vars.t}`].includes(q.expr));
    else assert.fail('unknown ask ' + q.ask);
  }
  for (const k of [...Object.keys(EXPR), ...EMPTY, 'next', 'gap']) assert.ok(seen.has(k), 'ask produced: ' + k);
});

test('U-CM-CHAIN: the working of every strategy is exactly the independent one', () => {
  const chainOf = q => {
    const v = q.vars, h = q.how.vars, n = v.n;
    switch (q.strategy) {
      case 'bond': {
        const t = q.spec.t, a = q.spec.a, steps = []; let cur = a;
        for (const u of [10, 100, 1000, 10000]) { const nx = Math.min(t, Math.ceil(cur / u) * u); if (cur < t && nx > cur) { steps.push(`${cur} + ${nx - cur} = ${nx}`); cur = nx; } }
        return steps.join('; ') || `${a} + ${t - a} = ${t}`;
      }
      case 'double': return n < 20 ? `${n} + ${n} = ${2 * n}` : parts(n).map(x => `2 × ${x} = ${2 * x}`).concat(parts(n).length > 1 ? [parts(n).map(x => 2 * x).join(' + ') + ' = ' + 2 * n] : []).join('; ');
      case 'near': { const m = Math.min(v.a, v.b); return `${m} + ${m} = ${2 * m}; ${2 * m} + 1 = ${2 * m + 1}`; }
      case 'half': return n < 20 ? `${n} ÷ 2 = ${n / 2}` : parts(n).map(x => `${x} ÷ 2 = ${x / 2}`).concat(parts(n).length > 1 ? [parts(n).map(x => x / 2).join(' + ') + ' = ' + n / 2] : []).join('; ');
      case 'compAdd': return `${v.a} + ${h.r} = ${v.a + h.r}; ${v.a + h.r} - ${h.d} = ${v.a + v.b}`;
      case 'compSub': return `${v.a} - ${h.r} = ${v.a - h.r}; ${v.a - h.r} + ${h.d} = ${v.a - v.b}`;
      case 'splitAdd': case 'splitSub': {
        const sub = q.strategy === 'splitSub'; let cur = v.a; const steps = [];
        for (const x of parts(v.b)) { const nx = sub ? cur - x : cur + x; steps.push(`${cur} ${sub ? '-' : '+'} ${x} = ${nx}`); cur = nx; }
        return steps.join('; ');
      }
      case 'splitMul': return parts(v.a).map(x => `${x} × ${v.b} = ${x * v.b}`).concat([parts(v.a).map(x => x * v.b).join(' + ') + ' = ' + v.a * v.b]).join('; ');
      case 'x10': return `${v.a} × 10 = ${v.a * 10}`;
      case 'x100': return `${v.a} × 100 = ${v.a * 100}`;
      case 'd10': return `${v.a} ÷ 10 = ${v.a / 10}`;
      case 'd100': return `${v.a} ÷ 100 = ${v.a / 100}`;
      case 'x5': return `${v.a} × 10 = ${v.a * 10}; ${v.a * 10} ÷ 2 = ${v.a * 5}`;
      case 'x9': return `${v.a} × 10 = ${v.a * 10}; ${v.a * 10} - ${v.a} = ${v.a * 9}`;
      case 'x11': return `${v.a} × 10 = ${v.a * 10}; ${v.a * 10} + ${v.a} = ${v.a * 11}`;
      case 'x25': return `${v.a} × 100 = ${v.a * 100}; ${v.a * 100} ÷ 4 = ${v.a * 25}`;
      case 'x4': return `${v.a} + ${v.a} = ${2 * v.a}; ${2 * v.a} + ${2 * v.a} = ${4 * v.a}`;
      case 'pct': {
        const p = v.p, b = v.n, x = b / 10, ans = b * p / 100;
        if (p === 10) return `${b} ÷ 10 = ${ans}`; if (p === 50) return `${b} ÷ 2 = ${ans}`; if (p === 1) return `${b} ÷ 100 = ${ans}`;
        if (p === 25) return `${b} ÷ 2 = ${b / 2}; ${b / 2} ÷ 2 = ${ans}`;
        if (p === 75) return `${b} ÷ 2 = ${b / 2}; ${b / 2} ÷ 2 = ${b / 4}; ${b / 4} × 3 = ${ans}`;
        if (p === 5) return `${b} ÷ 10 = ${x}; ${x} ÷ 2 = ${ans}`;
        if (p === 15) return `${b} ÷ 10 = ${x}; ${x} ÷ 2 = ${x / 2}; ${x} + ${x / 2} = ${ans}`;
        return `${b} ÷ 10 = ${x}; ${x} × ${p / 10} = ${ans}`;
      }
      case 'round': return `${Math.floor(v.n / v.u) * v.u} < ${v.n} < ${Math.floor(v.n / v.u) * v.u + v.u}`;
      case 'estimate': { const u = v.u, op = q.ask === 'estSub' ? '-' : '+'; if (q.ask === 'estMul') { const ra = rnd(v.a, 10), rb = rndFactor(v.b); return `${ra} × ${rb} = ${ra * rb}`; } return `${v.a} ≈ ${rnd(v.a, u)}; ${v.b} ≈ ${rnd(v.b, u)}; ${rnd(v.a, u)} ${op} ${rnd(v.b, u)} = ${q.answer}`; }
      case 'line': return `0 < ${v.v} < ${v.max}`;
      case 'more': return `${v.n} ${q.ask === 'more' ? '+' : '-'} ${v.d} = ${q.answer}`;
      case 'compare': return [...q.options].sort((x, y) => x - y).join(' < ');
      case 'between': return `${v.lo} < ${q.answer} < ${v.hi}`;
      case 'next': { const nums = q.expr.split(', ').slice(0, 3).map(Number), s = nums[1] - nums[0]; return `${nums[2]} ${s > 0 ? '+' : '-'} ${Math.abs(s)} = ${q.answer}`; }
      case 'place': { const s = String(v.n), pos = s.length - 1 - s.indexOf(String(v.d)); return `${v.d} × ${10 ** pos} = ${q.answer}`; }
      default: return 'no such strategy ' + q.strategy;
    }
  };
  const done = new Set();
  for (const q of ALLQ()) { assert.equal(q.how.vars.chain, chainOf(q), `${q.strategy} ${JSON.stringify(q.vars)}`); done.add(q.strategy); assert.equal(q.how.strategy, q.strategy); }
  assert.equal(done.size, 27);
  // the pieces the explanation texts name
  for (const q of ALLQ()) {
    const h = q.how.vars;
    if (q.strategy === 'near') assert.equal(h.m, Math.min(q.vars.a, q.vars.b));
    if (q.strategy === 'compAdd' || q.strategy === 'compSub') { assert.equal(h.r - h.d, q.vars.b); assert.ok(h.d >= 1); }
    if (q.strategy.startsWith('split')) assert.equal(h.parts, parts(q.strategy === 'splitMul' ? q.vars.a : q.vars.b).join(' + '));
    if (q.strategy === 'round') { assert.equal(h.hi - h.lo, q.vars.u); assert.ok(h.lo < q.vars.n && q.vars.n < h.hi); }
    if (q.strategy === 'place') assert.equal(h.d, q.vars.d);
  }
});

test('U-CM-SLIPS-EXACT: the typical mistakes of each strategy are exactly the independent ones, in order, without repeats', () => {
  const slipsOf = q => {
    const v = q.vars, h = q.how.vars, n = v.n || 0, out = [];
    switch (q.strategy) {
      case 'near': out.push([2 * Math.min(v.a, v.b), 'forgotOne']); break;
      case 'half': out.push([2 * n, 'doubledInstead']); break;
      case 'compAdd': out.push([v.a + h.r, 'forgotFix'], [v.a + h.r + h.d, 'wrongWay']); break;
      case 'compSub': out.push([v.a - h.r, 'forgotFix'], [v.a - h.r - h.d, 'wrongWay']); break;
      case 'splitAdd': out.push([v.a + parts(v.b).slice(0, -1).reduce((s, x) => s + x, 0), 'forgotPart']); break;
      case 'splitSub': out.push([v.a - parts(v.b).slice(0, -1).reduce((s, x) => s + x, 0), 'forgotPart']); break;
      case 'splitMul': out.push([parts(v.a)[0] * v.b, 'forgotPart'], [Number(String(v.a)[0]) * v.b + (v.a % 10) * v.b, 'placeValue']); break;
      case 'x10': out.push([v.a + 10, 'addInstead']); break;
      case 'x100': out.push([v.a * 10, 'fewZeros']); break;
      case 'd10': out.push([v.a * 10, 'wrongWayTimes']); break;
      case 'd100': out.push([v.a / 100 * 10, 'fewZerosDown']); break;
      case 'x5': case 'x9': case 'x11': out.push([v.a * 10, { x5: 'forgotHalf', x9: 'forgotSub', x11: 'forgotAdd' }[q.strategy]]); break;
      case 'x25': out.push([v.a * 100, 'forgotDivide']); break;
      case 'x4': out.push([2 * v.a, 'onlyOnce']); break;
      case 'pct': { const b = v.n; if (v.p === 25) out.push([b / 2, 'oneHalf']); if (v.p === 20) out.push([b / 10, 'tenOnly']); if (v.p === 75) out.push([b / 4, 'quarterOnly']); if (v.p === 10) out.push([b / 100, 'tenthWrong']); break; }
      case 'more': { const sign = q.ask === 'more' ? 1 : -1; [v.d * 10, v.d / 10].filter(x => Number.isInteger(x) && x >= 1).forEach(x => out.push([v.n + sign * x, 'wrongPlace'])); break; }
      default: break;
    }
    const seen = new Set();
    return out.filter(([value]) => Number.isInteger(value) && value >= 0 && value !== q.answer && !seen.has(value) && seen.add(value)).map(([value, tag]) => ({ value, tag }));
  };
  for (const q of ALLQ()) assert.deepEqual(q.slips, slipsOf(q), `${q.strategy} ${JSON.stringify(q.vars)}`);
  const withSlips = ALLQ().filter(q => q.slips.length);
  assert.ok(withSlips.length > 500);
});

test('U-CM-OPTIONS-EXACT: the wrong options of a choice are the first typical wrong values, distinct from the answer and each other', () => {
  const firstThree = (answer, cands) => { const seen = new Set([answer]); return cands.filter(v => Number.isFinite(v) && v >= 0 && !seen.has(v) && seen.add(v)).slice(0, 3); };
  const wrongOf = q => q.options.filter(o => o !== q.answer).sort((x, y) => x - y);
  const floorTo = (n, u) => Math.floor(n / u) * u, ceilTo = (n, u) => Math.ceil(n / u) * u;
  let checked = 0;
  for (const q of ALLQ()) {
    const v = q.vars;
    let want = null;
    if (q.ask === 'round') {
      const r = rnd(v.n, v.u), other = v.n >= r ? r + v.u : r - v.u;
      want = firstThree(r, [other, rnd(v.n, v.u / 10 >= 1 ? v.u / 10 : v.u * 10), rnd(v.n, v.u * 10), v.n, r + 2 * v.u, Math.max(0, r - 2 * v.u)]);
    } else if (q.ask === 'estAdd' || q.ask === 'estSub') {
      const sub = q.ask === 'estSub', u = v.u, est = q.answer, exact = sub ? v.a - v.b : v.a + v.b, f = (x, y) => (sub ? x - y : x + y);
      want = firstThree(est, [f(floorTo(v.a, u), floorTo(v.b, u)), f(ceilTo(v.a, u), ceilTo(v.b, u)), exact, est + u, est - u, est + 2 * u]);
    } else if (q.ask === 'estMul') {
      const fl = (v.a >= 10 ? floorTo(v.a, 10) : v.a) * (v.b >= 10 ? floorTo(v.b, 10) : v.b), ce = (v.a >= 10 ? ceilTo(v.a, 10) : v.a) * (v.b >= 10 ? ceilTo(v.b, 10) : v.b), rb = rndFactor(v.b);
      want = firstThree(q.answer, [fl, ce, v.a * v.b, q.answer + 10 * rb, Math.max(0, q.answer - 10 * rb), q.answer * 10]);
    } else if (q.ask === 'place') {
      want = firstThree(q.answer, [v.d, q.answer * 10, q.answer / 10, q.answer * 100]);
    }
    if (want) { assert.deepEqual(wrongOf(q), [...want].sort((x, y) => x - y), `${q.ask} ${JSON.stringify(v)}`); checked++; }
    if (q.ask === 'between') {
      const gap = v.hi - v.lo, outside = q.options.filter(o => o !== q.answer);
      assert.equal(outside.length, 3); outside.forEach(o => assert.ok(o <= v.lo || o >= v.hi));
      assert.ok(q.answer - v.lo < gap && v.hi - q.answer < gap);
      assert.ok(outside.some(o => o < v.lo) && outside.some(o => o > v.hi), 'wrong options on both sides: ' + JSON.stringify(q.options));
    }
    if (q.ask === 'max' || q.ask === 'min') {
      assert.equal(q.options.length, 4);
      const digits = o => [...String(o)].sort().join('');
      if (q.sub >= 1 && String(q.options[0]).length >= 3) assert.equal(new Set(q.options.map(digits)).size, 1, 'same digits in a different order');
    }
  }
  assert.ok(checked > (FAST ? 80 : 400));
});

test('U-CM-RANGES: every number of a question respects the parameters of its band, trick and level', () => {
  const seen = {};
  for (const q of ALLQ()) {
    const p = E.paramsOf(DATA, q.band, q.topic, q.sub), v = q.vars, s = q.spec;
    seen[q.topic] = (seen[q.topic] || 0) + 1;
    switch (q.topic) {
      case 'make10': assert.equal(s.t, p.t); assert.ok(s.a >= p.min && s.a < p.t && s.a % p.step === 0); assert.ok(p.forms.includes(q.ask === 'sub' ? 'sub' : q.expr.startsWith('?') ? 'gapL' : 'gap')); break;
      case 'doubles': assert.ok(p.types.includes(q.strategy)); { const n = q.strategy === 'half' ? v.n / 2 : q.strategy === 'near' ? Math.max(v.a, v.b) - (v.a > v.b ? 0 : 1) + (v.a > v.b ? 0 : 0) : v.n; assert.ok(q.strategy === 'near' ? Math.min(v.a, v.b) >= 1 && Math.max(v.a, v.b) <= p.max + 1 : n >= 1 && n <= p.max && n % (p.step || 1) === 0, JSON.stringify(v)); } break;
      case 'compensation': { const h = q.how.vars; assert.ok(h.r % 1 === 0 && h.d >= p.dMin && h.d <= p.dMax && h.r / p.unit >= 2 && h.r / p.unit <= p.kMax && h.r % p.unit === 0, JSON.stringify(h)); assert.ok(v.a <= p.aMax && v.a >= (p.unit <= 10 ? 11 : p.unit + 1) || q.strategy === 'compSub'); assert.ok(v.a <= p.aMax); assert.ok(p.types.includes(q.strategy === 'compAdd' ? 'add' : 'sub')); break; }
      case 'split': assert.ok(p.types.includes(q.strategy === 'splitAdd' ? 'add' : q.strategy === 'splitSub' ? 'sub' : 'mul')); if (q.strategy === 'splitMul') { assert.ok(v.a >= 12 && v.a <= p.mulA && v.b >= 3 && v.b <= p.mulB); } else { assert.ok(v.a <= p.aHi && v.a >= 10 && v.b <= p.bHi && v.b >= 11); } break;
      case 'times': { assert.ok(p.types.includes(q.strategy)); const n = q.strategy === 'd10' ? v.a / 10 : q.strategy === 'd100' ? v.a / 100 : v.a; assert.ok(n >= (q.strategy === 'x11' ? 11 : 2) && n <= Math.max(p.max, q.strategy === 'x25' ? 4 : 0) && (q.strategy !== 'x11' || n <= 99), JSON.stringify(v)); break; }
      case 'percent': assert.ok(p.pcts.includes(v.p) && v.n <= p.max && v.n >= 1 && (v.n * v.p) % 100 === 0); break;
      case 'estimate':
        assert.ok(p.types.includes(q.ask === 'estAdd' ? 'estAdd' : q.ask === 'estSub' ? 'estSub' : q.ask === 'estMul' ? 'estMul' : q.ask === 'line' ? 'line' : 'round' + v.u));
        if (q.ask === 'round') assert.ok(v.n > v.u && v.n <= Math.max(v.u + 2, p.hi) && v.n % v.u !== 0);
        if (q.ask === 'estAdd' || q.ask === 'estSub') { assert.equal(v.u, p.eUnit); assert.ok(v.a > p.eUnit && v.b > p.eUnit && v.a <= p.eHi && v.b <= p.eHi); if (q.ask === 'estSub') assert.ok(v.a - v.b >= 2 * v.u); }
        if (q.ask === 'estMul') { assert.ok(v.a >= 12 && v.a <= p.mHi && v.b <= p.bMax && v.b >= (p.bMax <= 9 ? 3 : 12)); }
        if (q.ask === 'line') { assert.equal(s.span, p.span); assert.equal(s.tol, p.tol); assert.ok(s.target >= 5 * Math.max(1, p.span / 100) && s.target <= 95 * Math.max(1, p.span / 100)); assert.equal(s.target % Math.max(1, p.span / 100), 0); }
        break;
      case 'sense':
        assert.ok(p.types.includes(q.ask === 'less' ? 'more' : q.ask === 'min' ? 'max' : q.ask));
        if (q.ask === 'more' || q.ask === 'less') { assert.ok(p.deltas.includes(v.d)); assert.ok(v.n > v.d && v.n + v.d < p.hi + v.d); assert.ok(q.answer < p.hi + v.d && q.answer >= 0); }
        if (q.ask === 'between') assert.ok(v.hi <= p.hi && v.lo >= 1);
        if (q.ask === 'next') { assert.ok(p.steps.includes(v.s)); const nums = q.expr.split(', ').slice(0, 3).map(Number); assert.equal(nums[2] - nums[1], nums[1] - nums[0]); assert.ok(nums[0] >= 0 && q.answer >= 0); }
        if (q.ask === 'place') assert.ok(String(v.n).length >= 2 && String(v.n).length <= Math.min(6, String(p.hi - 1).length));
        if (q.ask === 'max' || q.ask === 'min') assert.ok(Math.max(...q.options) < p.hi);
        break;
      default: assert.fail('topic');
    }
  }
  assert.equal(Object.keys(seen).length, 8);
});

test('U-CM-DIRECTIONS: sequences go up and down, more and less both appear, rounding rounds up and down, estimation subtracts', () => {
  const qs = ALLQ();
  const next = qs.filter(q => q.ask === 'next').map(q => { const n = q.expr.split(', ').slice(0, 3).map(Number); return n[1] - n[0]; });
  assert.ok(next.some(s => s > 0) && next.some(s => s < 0));
  assert.ok(qs.some(q => q.ask === 'more') && qs.some(q => q.ask === 'less'));
  assert.ok(qs.some(q => q.ask === 'round' && q.answer > q.vars.n) && qs.some(q => q.ask === 'round' && q.answer < q.vars.n));
  assert.ok(qs.some(q => q.ask === 'max') && qs.some(q => q.ask === 'min'));
  assert.ok(qs.some(q => q.ask === 'near' && q.vars.a < q.vars.b) && qs.some(q => q.ask === 'near' && q.vars.a > q.vars.b));
  assert.ok(qs.some(q => q.ask === 'gap' && q.expr.startsWith('?')) && qs.some(q => q.ask === 'gap' && q.expr.includes('+ ?')));
  assert.ok(qs.some(q => q.strategy === 'estimate' && q.ask === 'estSub') && qs.some(q => q.strategy === 'estimate' && q.ask === 'estAdd') && qs.some(q => q.ask === 'estMul'));
  assert.ok(qs.some(q => q.ask === 'line' && q.spec.target < q.spec.span / 2) && qs.some(q => q.ask === 'line' && q.spec.target > q.spec.span / 2));
  assert.ok(qs.some(q => q.ask === 'place' && String(q.vars.n).length >= 4));
  assert.ok(qs.some(q => q.strategy === 'splitSub' && q.band === 'b78' && q.sub === 3 && String(q.vars.a % 10) < String(q.vars.b % 10)), 'borrowing at b78 sub 3');
});

test('U-CM-SIGNATURE: equal questions share a signature, different ones do not (also choices with the same numbers in another order)', () => {
  const qs = ALLQ(), sigs = new Map();
  for (const q of qs) { const k = JSON.stringify([q.topic, q.ask, q.vars, q.expr, q.spec.vals ? [...q.spec.vals].sort((a, b) => a - b) : null]); if (sigs.has(q.sig)) assert.equal(sigs.get(q.sig), k, 'one signature, one question'); sigs.set(q.sig, k); }
  const a = { topic: 't', ask: 'max', vars: {}, expr: '', spec: { vals: [3, 1, 2] } }, b = { topic: 't', ask: 'max', vars: {}, expr: '', spec: { vals: [2, 3, 1] } }, c = { topic: 't', ask: 'max', vars: {}, expr: '', spec: { vals: [2, 3, 4] } };
  assert.equal(E.signature(a), E.signature(b)); assert.notEqual(E.signature(a), E.signature(c));
  assert.notEqual(E.signature(Object.assign({}, a, { expr: 'x' })), E.signature(a)); assert.notEqual(E.signature(Object.assign({}, a, { ask: 'min' })), E.signature(a));
  assert.notEqual(E.signature(Object.assign({}, a, { topic: 'u' })), E.signature(a)); assert.notEqual(E.signature(Object.assign({}, a, { vars: { n: 1 } })), E.signature(a));
  // a max question shows the options in a random order
  const maxes = qs.filter(q => q.ask === 'max' || q.ask === 'min');
  assert.ok(maxes.some(q => q.options.join() !== [...q.options].sort((x, y) => x - y).join()));
});

test('U-CM-CHECK-EDGES: the checker on the edges of its rules', () => {
  const q = sample(q => q.kind === 'input');
  assert.equal(E.check(q, '007').ok, E.check(q, 7).ok);
  assert.equal(E.check(q, '123456789').invalid, false); assert.equal(E.check(q, '1234567890').invalid, true);
  assert.equal(E.check(q, 12.5).invalid, true); assert.equal(E.check(q, NaN).invalid, true);
  assert.deepEqual(Object.keys(E.check(q, q.answer)).sort(), ['answer', 'invalid', 'ok', 'partial', 'slip']);
  const c = sample(q => q.kind === 'choice');
  assert.deepEqual(Object.keys(E.check(c, 0)).sort(), ['answer', 'invalid', 'ok', 'partial', 'slip']);
  assert.equal(E.check(c, '0').invalid, false); assert.equal(E.check(c, '03').invalid, false); assert.equal(E.check(c, ' 1').invalid, true); assert.equal(E.check(c, '1 ').invalid, true); assert.equal(E.check(c, '').invalid, true);
  assert.equal(E.check(c, c.options.length - 1).invalid, false); assert.equal(E.check(c, c.options.length).invalid, true);
  assert.deepEqual(E.check(c, -1), { ok: false, partial: false, invalid: true, answer: c.answer, slip: null });
  assert.deepEqual(E.check(q, 'x'), { ok: false, partial: false, invalid: true, answer: q.answer, slip: null });
  const wrongChoice = c.options.findIndex(o => o !== c.answer);
  assert.deepEqual(E.check(c, wrongChoice), { ok: false, partial: false, invalid: false, answer: c.answer, slip: null });
  const line = sample(q => q.kind === 'line'), { target, span, tol } = line.spec;
  const hi = Math.min(span, Math.ceil(target + span * tol / 100)), lo = Math.floor(target - span * tol / 100);
  assert.equal(E.check(line, target).error, 0);
  const edge = E.check(line, Math.round(target + span * tol / 100)); assert.equal(edge.ok, true);
  assert.equal(E.check(line, Math.round(target + span * tol / 100 * 2.5)).partial, true);
  assert.equal(E.check(line, Math.round(target + span * tol / 100 * 2.6)).partial, false);
  assert.ok(hi >= target && lo <= target);
  const err = E.check(line, target + Math.round(span / 100)).error; assert.equal(err, 1);
  assert.equal(E.check(line, 'x').slip, null);
  const slipQ = sample(q => q.slips.length > 0), w = E.check(slipQ, slipQ.slips[0].value);
  assert.deepEqual([w.ok, w.slip, w.invalid, w.partial], [false, slipQ.slips[0].tag, false, false]);
  assert.equal(E.check(slipQ, slipQ.answer).slip, null);
  let free = slipQ.answer + 1; while (slipQ.slips.some(s => s.value === free)) free++;
  assert.equal(E.check(slipQ, free).slip, null);
});

test('U-CM-SESSION-EXACT: weak tricks with 0 misses do not change the rotation; no seed still gives different sessions; fallbacks', () => {
  const run = extra => Array.from({ length: 15 }, ((s) => () => s.next().sig)(session('b78', 1, 17, extra)));
  assert.deepEqual(run({ weak: { sense: 0 } }), run({}));
  assert.notDeepEqual(run({ weak: { sense: 2 } }), run({}));
  assert.deepEqual(run({ weak: { sense: 2 }, topic: 'sense' }), run({ topic: 'sense' }), 'one topic: nothing to double');
  const a = E.createSession({ data: DATA, band: 'b910' }), b = E.createSession({ data: DATA, band: 'b910' });
  assert.ok(a.next() && b.next());
  const s = session('b56', 1, 3, { topic: 'doubles' });
  let n = 0; while (s.next()) n++;
  assert.equal(n, 6, 'doubles of 1..6 at b56 sub 1');
  assert.equal(s.examples(2, 'doubles').length, 0, 'an empty pool gives no examples');
  const mix = session('b56', 1, 8, { topics: ['make10', 'doubles', 'sense'] });
  const topics = Array.from({ length: 40 }, () => mix.next().topic), last = topics.slice(25);
  assert.ok(last.every(t => t === 'sense'), 'when two tricks run out the third carries on');
});

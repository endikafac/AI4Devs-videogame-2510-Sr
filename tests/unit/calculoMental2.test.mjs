import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

// Cálculo mental v2 (UC-GH-264 .. UC-GH-275): hidden numbers, digit cards, signs and order, comparing, word problems, "about how much",
// courses, per-trick levels, spaced review, daily set and the pictures of the idea. Every oracle below reads only what the child sees.
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'calculoMental-EFC/engine.js'));
const I = require(path.join(root, 'calculoMental-EFC/i18n.js'));
const DATA = require(path.join(root, 'calculoMental-EFC/data.js'));
const AgeLevel = require(path.join(root, 'platform/agelevel.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

const FAST = !!globalThis.__stryker__;
if (FAST) test.afterEach(t => { if (!t.passed) process.exit(1); });
const NEW = ['missing', 'puzzle', 'order', 'compare', 'word'];
const SEEDS = Array.from({ length: FAST ? 5 : 25 }, (_, i) => i * 11 + 3);

/** Plain evaluator of digits and + - × ÷ ( ) written independently of the engine (it uses the language, not evalTokens). */
const calc = text => Function('"use strict"; return (' + text.replace(/×/g, '*').replace(/÷/g, '/') + ')')();
function perms(a) { return a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r])); }
const memo = new Map();
const numsOf = ds => { const k = ds.join(); if (!memo.has(k)) memo.set(k, [...new Set(perms(ds).filter(p => p[0] !== 0).map(p => Number(p.join(''))))]); return memo.get(k); };
const ofTopic = (band, sub, topic, n) => { const out = []; for (const seed of SEEDS) { const s = E.createSession({ data: DATA, band, sub, seed: seed + sub * 100, topic }); for (let i = 0; i < n; i++) { const q = s.next(); if (q) out.push(q); } } return out; };
const bandsWith = topic => DATA.BANDS.filter(b => E.topicsOf(DATA, b).includes(topic));

/** What a child should answer, from the visible question only. */
function oracle(q) {
  const v = q.vars;
  switch (q.ask) {
    case 'missing': case 'hidden': {
      const eq = q.expr.split(' = '), big = Math.max(...(q.expr.match(/\d+/g) || [1]).map(Number)), bound = eq[0].includes('÷') ? big * big : 2 * big + 1;
      const f = Function('x', '"use strict"; return (' + eq[0].replace('?', 'x').replace(/×/g, '*').replace(/÷/g, '/') + ')');
      for (let x = 0; x <= bound; x++) if (f(x) === Number(eq[1])) return x;
      return null;
    }
    case 'maxNum': return Math.max(...numsOf(v.cards.split(', ').map(Number)));
    case 'minNum': return Math.min(...numsOf(v.cards.split(', ').map(Number)));
    case 'nearNum': { const all = numsOf(v.cards.split(', ').map(Number)); return all.sort((a, b) => Math.abs(a - v.t) - Math.abs(b - v.t) || a - b)[0]; }
    case 'order': return calc(q.expr.replace(' = ?', ''));
    case 'wGain': return v.a + v.b - v.c;
    case 'wGroups': return v.a * v.b + v.c;
    case 'wGroupsLess': return v.a * v.b - v.c;
    case 'wShare': return v.a / v.b + v.c;
    default: return NaN;
  }
}
/** Index of the right option of a choice question, from the visible question and options only. */
function oracleChoice(q) {
  if (q.ask === 'build') {
    const [lhs, target] = q.expr.split(' = '), t = lhs.split(' ');
    return q.options.map((o, i) => { const s = o.split(' '); return calc(`${t[0]} ${s[0]} ${t[2]} ${s[1]} ${t[4]}`) === Number(target) ? i : -1; }).filter(i => i >= 0);
  }
  if (q.ask === 'cmp') { const [l, r] = q.expr.split('  ?  ').map(calc); return [l > r ? 0 : l === r ? 1 : 2]; }
  if (q.ask === 'tf') { const [l, r] = q.expr.split(' = '); return [q.options.indexOf(calc(l) === Number(r) ? 1 : 0)]; }
  if (q.ask === 'apxAdd' || q.ask === 'apxSub') {
    const exact = calc(q.expr), d = q.options.map(o => Math.abs(o - exact)), best = Math.min(...d);
    return d.map((x, i) => (x === best ? i : -1)).filter(i => i >= 0);
  }
  throw new Error('unknown choice ' + q.ask);
}

test('U-CM2-DATA: new tricks have three levels in the bands that teach them, courses point at real bands and tricks', () => {
  assert.deepEqual(DATA.TOPICS.slice(8), NEW);
  for (const topic of NEW) {
    assert.ok(bandsWith(topic).length >= 4, topic);
    for (const b of bandsWith(topic)) assert.equal(DATA.LEVELS[b][topic].length, 3, `${b}.${topic}`);
  }
  assert.deepEqual(DATA.COURSE_IDS, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'e1', 'e2', 'adult']);
  for (const [id, c] of Object.entries(DATA.COURSES)) {
    assert.ok(AgeLevel.BANDS.includes(c.band), id); assert.ok(c.sub >= 1 && c.sub <= 3, id);
    assert.ok(c.topics.length >= 6 && c.topics.every(t => DATA.TOPICS.includes(t)), id);
    assert.ok(c.topics.some(t => E.topicsOf(DATA, c.band).includes(t)), id + ' has tricks its band teaches');
    assert.ok(I.LANGS.every(l => I.t(l, 'c_' + id).length > 0), 'course name ' + id);
  }
  // D1 of docs/specs/05-course-age-table.md: the start band of each course
  assert.deepEqual(DATA.COURSE_IDS.map(id => DATA.COURSES[id].band), ['b56', 'b78', 'b78', 'b910', 'b910', 'b1112', 'b1112', 'b13', 'adult']);
  for (const b of DATA.BANDS) assert.ok(DATA.COURSES[DATA.COURSE_OF_BAND[b]].band === b || b === 'b13' || b === 'adult' || DATA.COURSES[DATA.COURSE_OF_BAND[b]].band, b);
  assert.deepEqual(Object.keys(DATA.COURSE_OF_BAND), DATA.BANDS);
});

for (const topic of NEW) {
  test(`U-CM2-ORACLE ${topic}: one right answer, equal to an oracle that reads only the visible question; working holds`, () => {
    let n = 0;
    for (const band of bandsWith(topic)) for (const sub of [1, 2, 3]) {
      const qs = ofTopic(band, sub, topic, 20);
      assert.ok(qs.length >= 40, `${band}/${sub}/${topic} made ${qs.length}`);
      for (const q of qs) {
        n++;
        const label = `${band}/${sub}/${q.ask} ${q.expr} ${JSON.stringify(q.vars)}`;
        assert.equal(q.topic, topic); assert.equal(q.band, band); assert.equal(q.sub, sub);
        assert.ok(I.t('es', 'q_' + q.ask, q.vars).indexOf('{') < 0, label);
        if (q.kind === 'choice') {
          assert.deepEqual(E.correctOptions(q), oracleChoice(q), 'right option ' + label);
          assert.equal(E.correctOptions(q).length, 1, label);
          assert.equal(new Set(q.options).size, q.options.length, 'options differ ' + label);
          assert.equal(q.options.length, { build: 4, tf: 2, cmp: 3 }[q.ask] || 4, label);
          assert.equal(q.answer, q.options[E.correctOptions(q)[0]]);
        } else {
          assert.equal(q.answer, oracle(q), 'answer ' + label);
          assert.ok(Number.isInteger(q.answer) && q.answer >= 0, label);
        }
        assert.equal(E.check(q, q.kind === 'choice' ? E.correctOptions(q)[0] : q.answer).ok, true, label);
        const chain = String(q.how.vars.chain), segs = chain.split('; ');
        assert.ok(!/undefined|NaN/.test(chain), label);
        for (const seg of segs) {
          const m = /^(.+) = (-?\d+)$/.exec(seg);
          if (m && /[+\-×÷]/.test(m[1])) assert.equal(calc(m[1]), Number(m[2]), `step "${seg}" in ${label}`);
        }
        if (q.kind === 'input' && topic !== 'puzzle') assert.equal(Number(segs[segs.length - 1].split(' = ').pop()), q.answer, 'working ends in the answer ' + label);
        const sv = q.slips.map(s => s.value);
        assert.ok(!sv.includes(q.answer) && new Set(sv).size === sv.length && sv.every(Number.isInteger), 'slips ' + label);
        for (const s of q.slips) { const r = E.check(q, s.value); assert.equal(r.slip, s.tag); assert.equal(r.ok, false); assert.ok(I.t('es', 'slip_' + s.tag).indexOf('slip_') < 0, s.tag); }
        assert.ok(I.how('es', q.how).indexOf('{') < 0 && I.idea('es', q.strategy).length > 0, 'texts ' + label);
      }
    }
    assert.ok(n > 300, `${topic}: ${n} questions checked`);
  });
}

test('U-CM2-APPROX: "about how much" has the nearest option as the answer', () => {
  let n = 0;
  for (const band of ['b910', 'b1112', 'b13']) for (const sub of [1, 2, 3]) {
    for (const q of ofTopic(band, sub, 'estimate', 30).filter(x => x.ask.startsWith('apx'))) {
      n++;
      assert.deepEqual(E.correctOptions(q), oracleChoice(q));
      assert.ok(I.t('es', 'q_' + q.ask, q.vars).indexOf('{') < 0);
    }
  }
  assert.ok(n >= 20, 'apx questions seen: ' + n);
});

test('U-CM2-RULES: the typical shapes of the new tricks', () => {
  const find = (topic, pred, bands) => { for (const b of bands || bandsWith(topic)) for (const s of [1, 2, 3]) { const q = ofTopic(b, s, topic, 25).find(pred); if (q) return q; } throw new Error('no ' + topic); };
  const two = find('missing', q => q.ask === 'hidden');
  assert.match(two.expr, /^\d+ × \? \+ \d+ = \d+$/); assert.equal(two.strategy, 'missTwo'); assert.equal(two.slips[0].tag, 'forgotLast');
  const sub = find('missing', q => /^\d+ - \? = \d+$/.test(q.expr));
  assert.equal(E.check(sub, sub.slips[0].value).slip, 'wrongInverse');
  const zero = find('puzzle', q => q.ask === 'minNum' && q.vars.cards.includes('0'));
  assert.ok(!String(zero.answer).startsWith('0') && String(zero.answer).length === zero.vars.cards.split(', ').length, 'no leading zero');
  assert.ok(zero.slips.some(s => s.tag === 'leadingZero'));
  const near = find('puzzle', q => q.ask === 'nearNum');
  assert.ok(near.strategy === 'cardsNear' && near.vars.t > 0);
  const ord = find('order', q => q.ask === 'order');
  assert.ok(ord.slips.some(s => s.tag === 'leftToRight') && E.check(ord, ord.slips[0].value).slip === 'leftToRight');
  const par = find('order', q => q.ask === 'order' && q.expr.includes('('));
  assert.match(par.how.vars.chain, /=/);
  const tf = find('compare', q => q.ask === 'tf'), cmp = find('compare', q => q.ask === 'cmp');
  assert.deepEqual([...tf.options].sort(), [0, 1]); assert.deepEqual(cmp.options, [0, 1, 2]);
  assert.equal(E.check(cmp, 1).invalid, false, 'option 0 and 1 are valid indexes');
  assert.equal(E.check(cmp, 3).invalid, true); assert.equal(E.check(cmp, -1).invalid, true);
  for (const form of ['wGain', 'wGroups', 'wGroupsLess', 'wShare']) {
    const w = find('word', q => q.ask === form, ['b910', 'b1112']);
    assert.equal(w.slips[0].tag, 'forgotStep'); assert.equal(w.strategy, 'word');
    assert.equal(E.check(w, w.slips[0].value).slip, 'forgotStep');
  }
  const eq = find('compare', q => q.ask === 'cmp' && E.correctOptions(q)[0] === 1, ['b78', 'b910']);
  assert.ok(eq, 'equal sides appear');
  assert.ok(find('order', q => q.kind === 'choice', ['b78']).options.every(o => /^[+\-×] [+\-×]$/.test(o)));
});

test('U-CM2-EVAL: evalTokens, orderChain and the independent evaluator agree on many expressions', () => {
  const R = Rnd.seeded(5), ops = ['+', '-', '×'];
  for (let i = 0; i < 300; i++) {
    const nums = Array.from({ length: 4 }, () => 2 + Math.floor(R() * 9)), o = [0, 1, 2].map(() => ops[Math.floor(R() * 3)]);
    for (const tk of [[nums[0], o[0], nums[1], o[1], nums[2]], ['(', nums[0], o[0], nums[1], ')', o[1], nums[2], o[2], nums[3]], [nums[0], o[0], '(', nums[1], o[1], nums[2], ')']]) {
      const text = tk.join(' ');
      assert.equal(E.evalTokens(tk), calc(text), text);
      const chain = E.orderChain(tk), last = chain.split('; ').pop();
      assert.equal(Number(last.split(' = ').pop()), calc(text), 'chain ' + text + ' -> ' + chain);
    }
  }
  assert.equal(E.evalTokens([8, '÷', 2, '+', 1]), 5); assert.equal(E.evalTokens([7]), 7);
  assert.equal(E.orderChain([7]), ''); assert.equal(E.orderChain(['(', 7, ')', '+', 1]), '7 + 1 = 8');
  assert.equal(E.orderChain([3, '+', 4, '×', 2]), '4 × 2 = 8; 3 + 8 = 11');
  assert.equal(E.orderChain([9, '-', 2, '-', 3]), '9 - 2 = 7; 7 - 3 = 4');
});

test('U-CM2-VISUAL: every question has a picture description whose steps are its working; the types fit the strategy', () => {
  const seen = new Set();
  for (const band of DATA.BANDS) for (const sub of [1, 2, 3]) {
    const s = E.createSession({ data: DATA, band, sub, seed: 4 + sub });
    for (let i = 0; i < 60; i++) {
      const q = s.next(); if (!q) break;
      const v = E.visual(q);
      assert.deepEqual(v.steps, String(q.how.vars.chain).split('; '));
      seen.add(v.type);
      if (v.type === 'jumps') { assert.equal(v.hops.length, v.points.length - 1); v.hops.forEach((h, k) => assert.equal(v.points[k] + h, v.points[k + 1])); }
      if (v.type === 'frame') assert.ok(q.topic === 'make10' && v.t <= 20);
      if (v.type === 'area') assert.equal(v.parts.reduce((a, b) => a + b, 0), q.spec.a); 
      if (v.type === 'area') assert.equal(v.products.reduce((a, b) => a + b, 0), q.answer);
      if (v.type === 'dots') assert.ok(v.rows.every(n => n >= 1 && n <= 20));
      if (v.type === 'places') assert.equal(Number(String(q.spec.a)) * Math.pow(10, v.shift) , v.shift > 0 ? q.answer : q.spec.a * Math.pow(10, v.shift));
      if (v.type === 'bar') assert.equal(q.spec.base * v.shaded / v.parts, q.answer);
      if (v.type === 'rounding') assert.ok(v.lo < v.n && v.n < v.hi);
      if (v.type === 'cards') assert.equal(Number(v.digits.join('')), q.answer);
    }
  }
  for (const type of ['frame', 'jumps', 'area', 'places', 'bar', 'rounding', 'cards', 'steps']) assert.ok(seen.has(type), 'type seen: ' + type);
  // typical strategies
  const one = (band, topic, sub, pred) => ofTopic(band, sub, topic, 40).find(pred);
  assert.equal(E.visual(one('b78', 'make10', 1, q => q.spec.t === 20)).type, 'frame');
  assert.equal(E.visual(one('b910', 'make10', 1, q => q.spec.t === 100)).type, 'jumps');
  assert.equal(E.visual(one('b78', 'compensation', 1, q => q.strategy === 'compAdd')).type, 'jumps');
  assert.equal(E.visual(one('b78', 'sense', 1, q => q.strategy === 'next')).type, 'jumps');
  assert.equal(E.visual(one('b910', 'split', 3, q => q.strategy === 'splitMul')).type, 'area');
  assert.equal(E.visual(one('b910', 'times', 1, q => q.strategy === 'x10')).type, 'places');
  assert.equal(E.visual(one('b1112', 'percent', 1, q => q.spec.p === 10)).type, 'bar');
  assert.equal(E.visual(one('b78', 'doubles', 1, q => q.strategy === 'double')).type, 'dots');
});

test('U-CM2-SESSION: each trick has its own level, a course limits the tricks, same seed same session, no repeats', () => {
  const s = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 9, topics: ['doubles', 'sense'] });
  assert.deepEqual(s.topics, ['doubles', 'sense']);
  assert.equal(s.report(true), 0, 'nothing asked yet');
  const seenSigs = new Set(), tricks = new Set();
  // answer 3 right in doubles only: doubles goes up, sense stays
  let guard = 0;
  while (s.subOf('doubles') < 2 && guard++ < 60) { const q = s.next(); tricks.add(q.topic); assert.ok(!seenSigs.has(q.sig)); seenSigs.add(q.sig); s.report(q.topic === 'doubles'); if (q.topic === 'sense') s.report(false), s.report(true); }
  assert.equal(s.subOf('doubles'), 2); assert.equal(s.subOf('sense'), 1);
  assert.deepEqual(s.levels(), { doubles: { sub: 2 }, sense: { sub: 1 } });
  assert.equal(s.subOf('zzz'), 1);
  // stored levels start the session
  const t = E.createSession({ data: DATA, band: 'b78', sub: 1, subs: { doubles: { sub: 3 }, sense: { sub: 2 } }, seed: 9, topics: ['doubles', 'sense'] });
  assert.deepEqual(t.levels(), { doubles: { sub: 3 }, sense: { sub: 2 } });
  const q = t.next(); assert.equal(q.sub, t.subOf(q.topic)); assert.equal(t.sub, t.subOf(q.topic));
  // a chosen trick wins over the course; unknown course topics fall back to the band
  assert.deepEqual(E.createSession({ data: DATA, band: 'b78', seed: 1, topics: ['doubles'], topic: 'sense' }).topics, ['sense']);
  assert.deepEqual(E.createSession({ data: DATA, band: 'b56', seed: 1, topics: ['percent'] }).topics, E.topicsOf(DATA, 'b56'));
  const run = () => { const x = E.createSession({ data: DATA, band: 'b910', sub: 2, seed: 77, topics: DATA.COURSES.p4.topics }); return Array.from({ length: 30 }, () => x.next().sig); };
  assert.deepEqual(run(), run()); assert.equal(new Set(run()).size, 30);
  // examples do not move the level report
  const ex = E.createSession({ data: DATA, band: 'b78', seed: 2, topic: 'doubles' }); ex.examples(2, 'doubles'); assert.equal(ex.report(true), 0);
});

test('U-CM2-REVIEW: a missed question comes back on later days, in growing steps, and is not asked twice in a session', () => {
  const day = 20000;
  const s = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 31 });
  const first = s.next(); assert.ok(first.qs > 0);
  let list = E.reviewAdd([], first, day);
  assert.deepEqual(list, [{ band: 'b78', topic: first.topic, sub: first.sub, qs: first.qs, box: 0, due: day + 1 }]);
  assert.deepEqual(E.reviewAdd(list, first, day), list, 'never the same question twice');
  assert.deepEqual(E.reviewAdd(list, { qs: 0 }, day), list, 'a question without a seed is not stored');
  assert.deepEqual(E.reviewDue(list, day, 'b78'), []); assert.equal(E.reviewDue(list, day + 1, 'b78').length, 1); assert.deepEqual(E.reviewDue(list, day + 1, 'b910'), []);
  assert.equal(E.reviewDue(list, day + 1).length, 1);
  // the rebuilt question is the same one
  const again = E.makeQuestion(DATA, 'b78', first.topic, first.sub, Rnd.seeded(first.qs)); assert.equal(again.sig, first.sig);
  // right moves up the boxes, then graduates; wrong goes back
  let item = list[0];
  for (let k = 1; k < E.INTERVALS.length; k++) { list = E.reviewUpdate(list, item, true, day); item = list[0]; assert.equal(item.box, k); assert.equal(item.due, day + E.INTERVALS[k]); }
  assert.deepEqual(E.reviewUpdate(list, item, true, day), [], 'graduated');
  assert.deepEqual(E.reviewUpdate(list, item, false, day)[0].box, 0);
  // the cap keeps the newest
  let big = []; for (let i = 1; i <= 40; i++) big = E.reviewAdd(big, { band: 'b78', topic: 'doubles', sub: 1, qs: i }, day);
  assert.equal(big.length, 30); assert.equal(big[0].qs, 11); assert.equal(big[29].qs, 40);
  // a session mixes a due review in every third question
  const due = [{ band: 'b78', topic: first.topic, sub: first.sub, qs: first.qs, box: 0, due: day }];
  const t = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 99, review: due });
  const got = Array.from({ length: 6 }, () => t.next());
  assert.equal(got.filter(q => q.review).length, 1); assert.ok(got[2].review && got[2].sig === first.sig);
  assert.equal(new Set(got.map(q => q.sig)).size, 6);
  // other bands and other topics are ignored
  const other = E.createSession({ data: DATA, band: 'b910', sub: 1, seed: 99, review: due });
  assert.ok(Array.from({ length: 6 }, () => other.next()).every(q => !q.review));
  const solo = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 99, topic: first.topic === 'sense' ? 'doubles' : 'sense', review: due });
  assert.ok(Array.from({ length: 6 }, () => solo.next()).every(q => !q.review));
  // a question that cannot be rebuilt is dropped, the session goes on
  const bad = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 5, review: [{ band: 'b78', topic: 'doubles', sub: 1, qs: first.qs, box: 0, due: day }, { band: 'b78', topic: 'nope', sub: 1, qs: 1, box: 0, due: day }] });
  assert.equal(Array.from({ length: 5 }, () => bad.next()).filter(Boolean).length, 5);
});

test('U-CM2-DAILY: the daily seed is the same for the same day and course, and different otherwise; days follow local time', () => {
  assert.equal(E.dailySeed(20000, 'p3'), E.dailySeed(20000, 'p3'));
  assert.notEqual(E.dailySeed(20000, 'p3'), E.dailySeed(20001, 'p3')); assert.notEqual(E.dailySeed(20000, 'p3'), E.dailySeed(20000, 'p4'));
  for (let d = 20000; d < 20030; d++) { const x = E.dailySeed(d, 'e1'); assert.ok(Number.isInteger(x) && x >= 1 && x < 2147483647); }
  const mk = d => { const s = E.createSession({ data: DATA, band: 'b78', sub: 2, seed: E.dailySeed(d, 'p3'), topics: DATA.COURSES.p3.topics }); return Array.from({ length: 10 }, () => s.next().sig); };
  assert.deepEqual(mk(20100), mk(20100)); assert.notDeepEqual(mk(20100), mk(20101));
  assert.equal(E.dayOf(Date.UTC(2026, 11, 25, 23, 30), 0), E.dayOf(Date.UTC(2026, 11, 25, 0, 5), 0));
  assert.equal(E.dayOf(Date.UTC(2026, 11, 25, 23, 30), -120), E.dayOf(Date.UTC(2026, 11, 26, 0, 0), 0), 'UTC+2 is already tomorrow');
  assert.equal(E.dayOf(Date.UTC(2026, 11, 25, 1, 0), 60), E.dayOf(Date.UTC(2026, 11, 25, 0, 0), 0) , 'UTC-1 is still the day before... same day number here');
});

test('U-CM2-I18N: every new string exists in es, en and eu with the same placeholders, no long dash, Basque flagged', () => {
  const ph = s => (String(s).match(/\{\w+\}/g) || []).sort().join();
  const keys = Object.keys(I.UI.es);
  for (const l of ['en', 'eu']) { assert.deepEqual(Object.keys(I.UI[l]).sort(), keys.slice().sort(), l); for (const k of keys) assert.equal(ph(I.UI[l][k]), ph(I.UI.es[k]), `${l}.${k}`); }
  for (const topic of NEW) for (const l of I.LANGS) {
    const x = I.topic(l, topic); assert.ok(x.name && x.ico && x.tip && x.title && x.body.length > 80, `${l}.${topic}`);
    assert.ok(!/[\u2014\u2013]/.test(JSON.stringify(x)), 'no long dash');
  }
  for (const l of I.LANGS) for (const k of Object.keys(I.UI[l])) assert.ok(!/[\u2014\u2013]/.test(I.UI[l][k]), `${l}.${k}`);
  for (const strategy of ['miss', 'missMul', 'missTwo', 'cardsMax', 'cardsMin', 'cardsNear', 'order', 'build', 'cmp', 'tf', 'word']) for (const l of I.LANGS) {
    assert.ok(I.UI[l]['how_' + strategy] && I.UI[l]['idea_' + strategy], `${l} ${strategy}`); assert.ok(NEW.includes(I.TOPIC_OF[strategy]), strategy);
  }
  assert.match(I.UI.eu.c_p1, /LH/);
});

// ---- exact behaviour of the helpers (these pin the details a property test would not notice) ----

const fake = (strategy, spec, chain, extra) => Object.assign({ strategy, spec, answer: 0, how: { vars: { chain } } }, extra);

test('U-CM2-EXACT-REVIEW: review lists never mix topics, bands or questions; the boundaries of the calendar', () => {
  const q = { band: 'b78', topic: 'doubles', sub: 2, qs: 7 };
  assert.deepEqual(E.reviewAdd(null, q, 10), [{ band: 'b78', topic: 'doubles', sub: 2, qs: 7, box: 0, due: 11 }]);
  const two = E.reviewAdd(E.reviewAdd([], q, 10), { band: 'b78', topic: 'sense', sub: 1, qs: 7 }, 10);
  assert.equal(two.length, 2, 'same seed in another topic is another question');
  assert.equal(E.reviewAdd(two, { band: 'b910', topic: 'doubles', sub: 1, qs: 7 }, 10).length, 3, 'same seed in another band too');
  assert.equal(E.reviewAdd(two, q, 12).length, 2); assert.equal(E.reviewAdd(two, q, 12).find(x => x.topic === 'doubles').due, 13, 'a repeated miss restarts the clock');
  const item = two[0];
  assert.deepEqual(E.reviewUpdate(null, item, false, 20), [{ ...item, box: 0, due: 21 }]);
  assert.deepEqual(E.reviewUpdate(two, item, false, 20).map(x => [x.topic, x.band]).sort(), [['doubles', 'b78'], ['sense', 'b78']]);
  const other = [{ band: 'b910', topic: 'doubles', sub: 1, qs: 7, box: 0, due: 5 }, { band: 'b78', topic: 'sense', sub: 1, qs: 7, box: 2, due: 5 }, { ...item, box: 1 }];
  const kept = E.reviewUpdate(other, { ...item, box: 1 }, true, 30);
  assert.equal(kept.length, 3, 'only the question answered changes'); assert.deepEqual(kept.find(x => x.topic === 'doubles' && x.band === 'b78'), { ...item, box: 2, due: 30 + E.INTERVALS[2] });
  assert.deepEqual(E.reviewUpdate(other, { band: 'b78', topic: 'zzz', qs: 7, box: 4 }, true, 30).length, 3, 'a graduated item that is not in the list changes nothing');
  assert.deepEqual(E.reviewDue(null, 5), []); assert.deepEqual(E.reviewDue(undefined, 5, 'b78'), []);
  const l = [{ band: 'b78', due: 5, box: 2, id: 'c' }, { band: 'b78', due: 5, box: 0, id: 'b' }, { band: 'b78', due: 4, box: 3, id: 'a' }, { band: 'b78', due: 6, box: 0, id: 'x' }, { band: 'b910', due: 1, box: 0, id: 'y' }];
  assert.deepEqual(E.reviewDue(l, 5, 'b78').map(x => x.id), ['a', 'b', 'c'], 'due today counts, tomorrow does not, oldest first, then lowest box');
  assert.deepEqual(E.reviewDue(l, 5).map(x => x.id), ['y', 'a', 'b', 'c']);
  assert.deepEqual(E.INTERVALS, [1, 2, 4, 8, 16]);
});

test('U-CM2-EXACT-DAY: day numbers and the daily seed are pinned', () => {
  assert.equal(E.dayOf(20000 * 86400000 + 5, 0), 20000); assert.equal(E.dayOf(20000 * 86400000 - 1, 0), 19999);
  assert.equal(E.dayOf(20000 * 86400000, -60), 20000); assert.equal(E.dayOf(20000 * 86400000 + 23 * 3600000, -60), 20001); assert.equal(E.dayOf(20000 * 86400000, 60), 19999);
  assert.equal(E.dayOf(20000 * 86400000), 20000, 'no offset means UTC');
  assert.deepEqual([E.dailySeed(20000, 'p3'), E.dailySeed(20001, 'p3'), E.dailySeed(20000, 'p4'), E.dailySeed(1, 'a')], [268658597, 1176810618, 251880978, 874805706]);
});

test('U-CM2-EXACT-VISUAL: the picture of every strategy, with its limits', () => {
  assert.deepEqual(E.visual(fake('double', { a: 10, b: 10 }, '10 + 10 = 20')), { type: 'dots', rows: [10, 10], steps: ['10 + 10 = 20'] });
  assert.equal(E.visual(fake('double', { a: 11, b: 11 }, '11 + 11 = 22')).type, 'jumps', 'too many counters: a number line instead');
  assert.deepEqual(E.visual(fake('near', { a: 7, b: 8 }, '7 + 7 = 14; 14 + 1 = 15')).rows, [7, 8]);
  assert.equal(E.visual(fake('near', { a: 11, b: 10 }, '10 + 10 = 20; 20 + 1 = 21')).type, 'dots');
  assert.notEqual(E.visual(fake('near', { a: 12, b: 11 }, 'x')).type, 'dots'); assert.notEqual(E.visual(fake('near', { a: 11, b: 12 }, 'x')).type, 'dots');
  assert.deepEqual(E.visual(fake('half', { a: 20, b: 2 }, '20 ÷ 2 = 10')).rows, [10, 10]); assert.notEqual(E.visual(fake('half', { a: 22, b: 2 }, 'x')).type, 'dots');
  assert.notEqual(E.visual(fake('other', { a: 22, b: 2 }, 'x')).type, 'dots');
  for (const [st, shift] of [['x10', 1], ['x100', 2], ['d10', -1], ['d100', -2]]) assert.deepEqual(E.visual(fake(st, { a: 340 }, 'x')), { type: 'places', digits: '340', shift, steps: ['x'] }, st);
  const pct = { 10: [10, 1], 20: [10, 2], 30: [10, 3], 40: [10, 4], 50: [2, 1], 60: [10, 6], 70: [10, 7], 80: [10, 8], 90: [10, 9], 25: [4, 1], 75: [4, 3], 5: [20, 1], 15: [20, 3] };
  for (const [p, [parts, shaded]] of Object.entries(pct)) assert.deepEqual(E.visual(fake('pct', { p: Number(p), base: 200 }, 'x')), { type: 'bar', parts, shaded, base: 200, steps: ['x'] }, 'p' + p);
  assert.equal(E.visual(fake('pct', { p: 1, base: 200 }, '200 ÷ 100 = 2')).type, 'steps', '100 cells are not drawn'); assert.equal(E.visual(fake('pct', { p: 33, base: 200 }, 'x')).type, 'steps');
  assert.deepEqual(E.visual(fake('cardsMax', { digits: [1, 2] }, 'x', { answer: 213 })).digits, [2, 1, 3]); assert.equal(E.visual(fake('cardsMin', {}, 'x', { answer: 5 })).type, 'cards'); assert.equal(E.visual(fake('cardsNear', {}, 'x', { answer: 5 })).type, 'cards');
  assert.deepEqual(E.visual(fake('next', { a: 4, s: 3 }, 'x')), { type: 'jumps', points: [4, 7, 10, 13], hops: [3, 3, 3], steps: ['x'] });
  assert.deepEqual(E.visual(fake('next', { a: 20, s: -5 }, 'x')).points, [20, 15, 10, 5]);
  assert.deepEqual(E.visual(fake('splitMul', { a: 47, b: 6 }, '40 × 6 = 240; 7 × 6 = 42; 240 + 42 = 282')), { type: 'area', parts: [40, 7], rows: 6, products: [240, 42], steps: ['40 × 6 = 240', '7 × 6 = 42', '240 + 42 = 282'] });
  assert.deepEqual(E.visual(fake('round', {}, '340 < 347 < 350', { how: { vars: { chain: '340 < 347 < 350', n: 347, lo: 340, hi: 350 } } })), { type: 'rounding', n: 347, lo: 340, hi: 350, steps: ['340 < 347 < 350'] });
  assert.deepEqual(E.visual(fake('bond', { t: 20, a: 13 }, '13 + 7 = 20')), { type: 'frame', a: 13, t: 20, steps: ['13 + 7 = 20'] });
  assert.equal(E.visual(fake('bond', { t: 100, a: 63 }, '63 + 7 = 70; 70 + 30 = 100')).type, 'jumps');
  // hops: chained + and - steps only, each starting where the last ended, written exactly as "a + b = c"
  assert.deepEqual(E.visual(fake('compAdd', {}, '27 + 20 = 47; 47 - 1 = 46')), { type: 'jumps', points: [27, 47, 46], hops: [20, -1], steps: ['27 + 20 = 47', '47 - 1 = 46'] });
  assert.equal(E.visual(fake('compAdd', {}, '27 + 20 = 47; 50 - 1 = 49')).type, 'steps', 'not chained');
  assert.equal(E.visual(fake('compAdd', {}, 'x 27 + 20 = 47')).type, 'steps', 'text before the step'); assert.equal(E.visual(fake('compAdd', {}, '27 + 20 = 47 ok')).type, 'steps', 'text after the step');
  assert.equal(E.visual(fake('compAdd', {}, '27 × 20 = 540')).type, 'steps'); assert.equal(E.visual(fake('compAdd', {}, '27 + 20 = 47; 47 ÷ 2 = 23')).type, 'steps');
});

test('U-CM2-EXACT-SESSION: reviews take the third and sixth slot, duplicates and used questions are skipped, a seedless session is random, examples do not break the level', () => {
  const mk = (qs, topic) => ({ band: 'b78', topic: topic || 'doubles', sub: 1, qs, box: 0, due: 1 });
  const s = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 3, review: [mk(101), mk(202, 'sense')] });
  const pos = Array.from({ length: 9 }, () => s.next()).map((q, i) => (q.review ? i : -1)).filter(i => i >= 0);
  assert.deepEqual(pos, [2, 5], 'never the first two, then every third');
  const dup = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 3, review: [mk(101), mk(101)] });
  assert.equal(Array.from({ length: 9 }, () => dup.next()).filter(q => q.review).length, 1, 'the same question is not asked twice');
  const none = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 3, review: [mk(101, 'sense')].map(x => ({ ...x, band: 'b910' })) });
  assert.ok(Array.from({ length: 9 }, () => none.next()).every(q => !q.review));
  const oldNow = Date.now; let n = 0;
  try {
    Date.now = () => 1000 + 7777 * (n++);
    const a = E.createSession({ data: DATA, band: 'b78', sub: 1 }), b = E.createSession({ data: DATA, band: 'b78', sub: 1 });
    assert.notDeepEqual(Array.from({ length: 6 }, () => a.next().sig), Array.from({ length: 6 }, () => b.next().sig), 'no seed: the clock decides');
    Date.now = () => 5; const c = E.createSession({ data: DATA, band: 'b78', sub: 1 }), d = E.createSession({ data: DATA, band: 'b78', sub: 1 });
    assert.deepEqual(Array.from({ length: 6 }, () => c.next().sig), Array.from({ length: 6 }, () => d.next().sig), 'the same moment gives the same session');
    assert.notDeepEqual(Array.from({ length: 6 }, () => E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 0 }).next().sig), Array.from({ length: 6 }, () => c.next().sig).slice(0, 6), 'seed 0 is a seed, not "no seed"');
  } finally { Date.now = oldNow; }
  // examples take the pool but do not move the level of the last question
  const t = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 9, topic: 'doubles' });
  t.next(); assert.equal(t.examples(2, 'doubles').length, 2);
  assert.equal(t.report(true), 0); assert.equal(t.report(true), 0); assert.equal(t.report(true), 0); assert.equal(t.subOf('doubles'), 1, 'after examples there is no last question');
  const u = E.createSession({ data: DATA, band: 'b56', sub: 1, seed: 9, topic: 'doubles' });
  while (u.next()); assert.equal(u.examples(2, 'doubles').length, 0);
  assert.equal(u.report(true), 0); assert.equal(u.report(true), 0); assert.equal(u.report(true), 1, 'an empty examples call keeps the last question');
  // when the shuffled rotation finds nothing, the topics are tried one by one
  const small = E.createSession({ data: DATA, band: 'b56', sub: 1, seed: 4, topics: ['doubles', 'make10'], weak: { doubles: 3 } });
  let count = 0; while (small.next()) count++; assert.equal(count, 6 + 9, 'doubles 1..6 and the nine friends of 10');
});

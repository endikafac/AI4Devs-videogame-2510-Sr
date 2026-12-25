import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'giraEncaja-EFC/engine.js'));
const I = require(path.join(root, 'giraEncaja-EFC/i18n.js'));
const DATA = require(path.join(root, 'giraEncaja-EFC/data.js'));
const Iso = require(path.join(root, 'platform/kit/iso.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

const LONG_DASH = /[—–]/;
const BANDS = DATA.BANDS;
// Under Stryker (instrumented, one run per mutant) the property tests use fewer seeds to keep a mutation run affordable.
const FAST = !!globalThis.__stryker__;
if (FAST) test.afterEach(t => { if (!t.passed) process.exit(1); }); // a killed mutant needs only the first failure
const SEEDS = Array.from({ length: FAST ? 8 : 40 }, (_, i) => i * 7 + 1);

// ---- an independent oracle (own matrices, own canonical form: nothing here calls the engine's geometry) ----

const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
const MATS = [];
for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]])
  for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]]) {
    const m = [0, 1, 2].map(r => [0, 1, 2].map(c => (p[r] === c ? s[r] : 0)));
    MATS.push(m);
  }
const flatMat = m => m[2][2] === 1 && m[2][0] === 0 && m[2][1] === 0 && m[0][2] === 0 && m[1][2] === 0;
const mats = (dim, proper) => MATS.filter(m => (proper ? det(m) === 1 : true) && (dim === 3 || flatMat(m)));
const mul = (m, c) => [0, 1, 2].map(r => m[r][0] * c[0] + m[r][1] * c[1] + m[r][2] * c[2]);
const shape = cells => { const mn = [0, 1, 2].map(i => Math.min(...cells.map(c => c[i]))); return cells.map(c => c.map((v, i) => v - mn[i]).join(',')).sort().join('|'); };
/** True when b is a turned copy of a (proper rotations only), or also a mirrored copy when `any`. */
const oracle = (a, b, dim, any) => a.length === b.length && mats(dim, !any).some(m => shape(a.map(c => mul(m, c))) === shape(b));
const extent = cells => [0, 1, 2].map(i => Math.max(...cells.map(c => c[i])) - Math.min(...cells.map(c => c[i])) + 1);
const connectedOracle = cells => {
  const set = new Set(cells.map(c => c.join(',')));
  const seen = new Set([cells[0].join(',')]); const queue = [cells[0]];
  while (queue.length) { const c = queue.pop(); for (let i = 0; i < 3; i++) for (const d of [-1, 1]) { const n = c.slice(); n[i] += d; const k = n.join(','); if (set.has(k) && !seen.has(k)) { seen.add(k); queue.push(n); } } }
  return seen.size === cells.length;
};
/** A turning question: flat figures up to b910, cubes from b1112 (the skill can be forced). */
const skillOf = band => (['b1112', 'b13', 'adult'].includes(band) ? 'rot3' : 'rot2');
const question = (band, sub, seed, skill) => { const S = E.createSession({ data: DATA, band, sub, seed, skill: skill || skillOf(band) }); return S.next(); };

// ---- data ----

test('U-GE-DATA: six bands with the ids of AgeLevel, a learning path of ten skills, every skill has parameters from its first band', () => {
  assert.deepEqual(BANDS, ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult']);
  assert.deepEqual(DATA.SKILLS.map(s => s.id), ['hands', 'rot2', 'rot3', 'mirror', 'views', 'count', 'fold', 'section', 'nets', 'fit']);
  assert.deepEqual(Object.keys(DATA.LEVELS), DATA.SKILLS.map(s => s.id));
  for (const sk of DATA.SKILLS) {
    assert.ok(BANDS.includes(sk.from));
    for (const b of BANDS) {
      const P = DATA.params(sk.id, b);
      assert.ok(P, sk.id + ' ' + b);
      if (BANDS.indexOf(b) < BANDS.indexOf(sk.from)) continue;
      assert.ok(DATA.skillsFor(b).includes(sk.id));
    }
  }
  assert.deepEqual(DATA.skillsFor('b56'), ['hands', 'rot2', 'mirror', 'count', 'fold', 'fit']);
  assert.equal(DATA.skillsFor('adult').length, 10);
  assert.equal(DATA.params('nope', 'b78'), null);
  assert.equal(DATA.params('rot3', 'b56'), DATA.LEVELS.rot3.b78, 'a band below the first one uses the first');
  for (const skill of ['rot2', 'rot3', 'mirror']) {
    let prev = null;
    for (const b of BANDS) {
      const L = DATA.LEVELS[skill][b]; if (!L) continue;
      assert.ok(L.dim === 2 || L.dim === 3);
      assert.equal(L.cells.length, 3);
      assert.ok(L.cells[0] <= L.cells[1] && L.cells[1] <= L.cells[2] && L.cells[0] >= 4, skill + b);
      assert.ok(L.options >= 2 && L.options <= 4);
      assert.ok(L.bound.length === 3 && L.bound.every(v => v >= 1));
      if (L.dim === 2) assert.ok(L.rots.length >= 1 && L.rots.every(r => r >= 1 && r <= 3)); else assert.equal(L.rots.length, 0);
      if (prev) { assert.ok(L.options >= prev.options); assert.ok(L.cells[2] >= prev.cells[2]); }
      prev = L;
    }
  }
  assert.deepEqual(BANDS.filter(b => DATA.LEVELS.rot2[b].mirror), ['b910', 'b1112', 'b13', 'adult']);
  assert.deepEqual(BANDS.filter(b => DATA.LEVELS.rot3[b] && DATA.LEVELS.rot3[b].mirror), ['b1112', 'b13', 'adult']);
  assert.equal(DATA.LEVELS.rot2.b56.options, 2); assert.equal(DATA.LEVELS.rot2.b13.options, 4);
  assert.deepEqual(DATA.LEVELS.rot2.b56.rots, [2]);
  for (const sk of ['views', 'count', 'fold', 'section', 'nets', 'fit']) for (const b of BANDS) { const P = DATA.params(sk, b); assert.ok(P.options >= 2 && P.options <= 4, sk + b); }
});

// ---- the generator against the oracle ----

const TURN_PAIRS = [].concat(BANDS.map(b => ['rot2', b]), BANDS.filter(b => DATA.LEVELS.rot3[b]).map(b => ['rot3', b]));
for (const [skill, band] of TURN_PAIRS) {
  test(`U-GE-PROP ${skill} ${band}: over many seeds exactly one option is a turned copy, no distractor is congruent to the answer, mirrors only where allowed`, () => {
    const L = DATA.LEVELS[skill][band];
    let mirrors = 0, total = 0;
    for (const sub of [1, 2, 3]) for (const seed of SEEDS) {
      const q = question(band, sub, seed + sub * 1000, skill);
      assert.ok(q, `${band} ${sub} ${seed} generated`);
      assert.equal(q.skill, skill); assert.equal(q.kind, 'choice'); assert.equal(q.stem[0].t, L.dim === 2 ? 'flat' : 'iso');
      total++;
      const dim = L.dim;
      assert.equal(q.dim, dim);
      assert.equal(q.options.length, L.options);
      [q.target, ...q.options.map(o => o.cells)].forEach(cells => {
        assert.equal(cells.length, L.cells[sub - 1], 'cell count');
        assert.ok(connectedOracle(cells), 'connected');
        assert.ok(cells.every(c => c.every(Number.isInteger)));
        assert.equal(new Set(cells.map(c => c.join(','))).size, cells.length, 'no duplicate cells');
      });
      assert.ok(extent(q.target).every((e, i) => e <= L.bound[i]), 'bound');
      assert.ok(extent(q.target).slice(0, dim).every(e => e >= 2), 'spans');
      if (dim === 2) [q.target, ...q.options.map(o => o.cells)].forEach(cells => assert.ok(cells.every(c => c[2] === 0)));
      const rotated = q.options.map((o, i) => (oracle(q.target, o.cells, dim, false) ? i : -1)).filter(i => i >= 0);
      assert.deepEqual(rotated, [q.answer], 'oracle');
      assert.deepEqual(E.solve(q), [q.answer], 'solve');
      q.options.forEach((o, i) => q.options.forEach((p, j) => { if (i < j && i !== q.answer && j !== q.answer) assert.ok(!oracle(o.cells, p.cells, dim, false), 'distractors differ'); }));
      q.options.forEach((o, i) => { if (i !== q.answer) assert.ok(!oracle(q.options[q.answer].cells, o.cells, dim, false), 'distractor vs answer'); });
      q.options.forEach((o, i) => {
        if (i === q.answer) { assert.equal(o.mirror, false); return; }
        const mirrored = oracle(q.target, o.cells, dim, true);
        assert.equal(mirrored, o.mirror, 'flag matches geometry');
        if (o.mirror) { mirrors++; assert.ok(L.mirror, 'mirror only where allowed'); }
      });
      assert.ok(q.options.filter(o => o.mirror).length <= 1);
      if (!L.mirror) assert.equal(q.options.filter(o => o.mirror).length, 0);
      const pics = [q.target, ...q.options.map(o => o.cells)].map(c => (dim === 2 ? shape(c) : Iso.signature(c)));
      assert.equal(new Set(pics).size, pics.length, 'all pictures differ');
      assert.ok(q.focus.length >= 1 && q.focus.every(i => i >= 0 && i < q.target.length));
    }
    if (L.mirror) assert.ok(mirrors >= total * 0.8, `mirror distractor present in most questions (${mirrors}/${total})`);
    else assert.equal(mirrors, 0);
  });
}

test('U-GE-PROP-ROTS: the answer of b56 is the target turned half a turn; b78 uses one to three quarter turns', () => {
  for (const seed of SEEDS) {
    const q = question('b56', 1, seed);
    const half = q.target.map(c => [-c[0], -c[1], 0]);
    assert.equal(shape(half), shape(q.options[q.answer].cells));
  }
  const seen = new Set();
  for (const seed of SEEDS) {
    const q = question('b78', 2, seed);
    const t = E.explain(q).turns.length; assert.ok(t >= 1 && t <= 3); seen.add(t);
  }
  assert.ok(seen.size >= 2);
});

test('U-GE-PERF: a question takes well under 30 ms (best of three batches, about 10 ms on an idle machine), cubes included', { skip: globalThis.__stryker__ ? 'instrumented code is slower' : false }, () => {
  for (const [skill, band] of TURN_PAIRS) {
    let best = Infinity;
    for (let batch = 0; batch < 3; batch++) {
      const S = E.createSession({ data: DATA, band, skill, sub: 3, seed: 5 + batch });
      const t0 = process.hrtime.bigint(); let n = 0;
      for (let i = 0; i < 25; i++) { if (S.next()) n++; }
      best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6 / Math.max(1, n));
    }
    assert.ok(best < 30, `${skill} ${band} ${best.toFixed(1)} ms`);
  }
});

// ---- geometry helpers ----

test('U-GE-GEOM: normalize, canon and congruent agree with the oracle on turned and mirrored copies', () => {
  const L = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0]];
  assert.deepEqual(E.normalize([[5, 3, 2], [4, 3, 2]]), [[0, 0, 0], [1, 0, 0]]);
  assert.equal(E.ROT[2].length, 4); assert.equal(E.ROT[3].length, 24);
  for (const m of mats(2, true)) assert.ok(E.congruent(L, L.map(c => mul(m, c)), 2, false));
  assert.ok(!E.congruent(L, E.mirror(L), 2, false), 'L is chiral');
  assert.ok(E.congruent(L, E.mirror(L), 2, true));
  assert.ok(E.isChiral(L, 2));
  const T = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 1, 0]];
  assert.ok(!E.isChiral(T, 2));
  assert.ok(!E.congruent(L, T, 2, true));
  assert.ok(!E.congruent(L, L.slice(0, 3), 2, true));
  const screw = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]];
  assert.ok(E.isChiral(screw, 3)); assert.ok(!E.congruent(screw, E.mirror(screw), 3, false)); assert.ok(E.congruent(screw, E.mirror(screw), 3, true));
  assert.ok(E.congruent(screw, E.turnTimes(E.turnTimes(screw, 'x', 1), 'y', 3), 3, false));
  assert.ok(E.congruent(screw, E.turn(screw, 'x'), 3, false) && E.congruent(screw, E.turn(screw, 'y'), 3, false) && E.congruent(screw, E.turn(screw, 'z'), 3, false));
  for (const ax of ['x', 'y', 'z']) assert.deepEqual(E.turnTimes(screw, ax, 4), E.normalize(screw));
  assert.deepEqual(E.turnTimes(screw, 'z', 0), E.normalize(screw));
  assert.deepEqual(E.turn([[0, 0, 0], [1, 0, 0]], 'z'), [[0, 0, 0], [0, 1, 0]]);
  assert.deepEqual(E.turnKeep([[0, 0, 0], [1, 0, 0]], 'z'), [[0, 0, 0], [0, 1, 0]]);
  assert.deepEqual(E.turnKeep([[1, 0, 0], [0, 0, 0]], 'z'), [[0, 1, 0], [0, 0, 0]]);
});

test('U-GE-TURNS: the shortest turns between two copies, none for a different figure', () => {
  const L = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0]];
  assert.deepEqual(E.turnsBetween(L, L, 2), []);
  assert.deepEqual(E.turnsBetween(L, E.turnTimes(L, 'z', 1), 2), ['z']);
  assert.deepEqual(E.turnsBetween(L, E.turnTimes(L, 'z', 3), 2), ['z', 'z', 'z']);
  assert.equal(E.turnsBetween(L, E.mirror(L), 2), null);
  const screw = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]];
  for (const m of mats(3, true)) {
    const b = E.normalize(screw.map(c => mul(m, c)));
    const turns = E.turnsBetween(screw, b, 3);
    assert.ok(turns && turns.length <= 4, 'reachable in few turns');
    let c = screw; turns.forEach(a => { c = E.turn(c, a); });
    assert.deepEqual(E.normalize(c), b);
  }
});

test('U-GE-SHAPES: grow, modify and connected', () => {
  const rnd = Rnd.seeded(3);
  for (let i = 0; i < 40; i++) {
    const dim = i % 2 ? 3 : 2, bound = dim === 2 ? [4, 4, 1] : [3, 3, 3];
    const s = E.grow(dim, 5, bound, rnd);
    assert.equal(s.length, 5); assert.ok(connectedOracle(s)); assert.ok(extent(s).every((e, k) => e <= bound[k]));
    if (dim === 2) assert.ok(s.every(c => c[2] === 0));
    const m = E.modify(s, dim, bound, rnd);
    if (m) { assert.equal(m.length, 5); assert.ok(connectedOracle(m)); assert.ok(!oracle(s, m, dim, true)); assert.ok(extent(m).every((e, k) => e <= bound[k])); }
  }
  assert.equal(E.grow(2, 9, [2, 2, 1], Rnd.seeded(1)), null, 'cannot fit 9 cells in 2 by 2');
  assert.equal(E.connected([], 2), false);
  assert.ok(E.connected([[0, 0, 0], [1, 0, 0]], 2)); assert.ok(!E.connected([[0, 0, 0], [2, 0, 0]], 2));
  assert.ok(E.connected([[0, 0, 0], [0, 0, 1]], 3)); assert.ok(!E.connected([[0, 0, 0], [1, 1, 0]], 3));
  assert.equal(E.modify([[0, 0, 0], [1, 0, 0]], 2, [2, 1, 1], Rnd.seeded(1)), null, 'no other shape fits');
});

test('U-GE-LINE: longest straight line of a figure', () => {
  assert.deepEqual(E.longestLine([[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0]]), { len: 3, idx: [0, 1, 2] });
  assert.equal(E.longestLine([[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 3, 0], [1, 3, 0]]).len, 4);
  assert.equal(E.longestLine([[0, 0, 0], [0, 0, 1], [0, 0, 2]]).len, 3);
  assert.equal(E.longestLine([[0, 0, 0], [1, 1, 0]]).len, 1);
});

// ---- checking ----

test('U-GE-CHECK: right, different, mirror and invalid; the checker does not read the stored answer', () => {
  const q = question('b910', 2, 4);
  const right = q.answer, mirrorIdx = q.options.findIndex(o => o.mirror), otherIdx = q.options.findIndex((o, i) => i !== right && !o.mirror);
  assert.ok(mirrorIdx >= 0 && otherIdx >= 0);
  assert.deepEqual(E.check(q, right), { ok: true, invalid: false, answer: right, why: null });
  assert.deepEqual(E.check(q, mirrorIdx), { ok: false, invalid: false, answer: right, why: 'mirror' });
  assert.deepEqual(E.check(q, otherIdx), { ok: false, invalid: false, answer: right, why: 'different' });
  assert.equal(E.check(q, 99).invalid, true); assert.equal(E.check(q, -1).ok, false); assert.equal(E.check(q, undefined).invalid, true);
  const forged = Object.assign({}, q, { answer: otherIdx });
  assert.equal(E.check(forged, right).ok, true); assert.equal(E.check(forged, otherIdx).ok, false);
  assert.deepEqual(E.solve(forged), [right]);
});

test('U-GE-EXPLAIN: the turns lead from the target to the right option, step by step', () => {
  for (const band of BANDS) for (const seed of [1, 2, 3, 4, 5]) {
    const q = question(band, 2, seed), ey = E.explain(q);
    assert.equal(ey.answer, q.answer);
    assert.equal(ey.states.length, ey.turns.length);
    assert.ok(ey.turns.every(a => (q.dim === 2 ? a === 'z' : 'xyz'.includes(a))));
    const last = ey.states.length ? ey.states[ey.states.length - 1] : E.normalize(q.target);
    assert.equal(shape(last), shape(q.options[q.answer].cells));
    if (q.dim === 2) assert.ok(ey.turns.length >= 1 && ey.turns.length <= 3);
  }
});

test('U-GE-HINT: step 1 is the longest line of the target, step 2 crosses out a wrong option, never the right one', () => {
  const q = question('b1112', 1, 9);
  const h1 = E.hint(q, 1); assert.equal(h1.kind, 'line'); assert.deepEqual(h1.idx, q.focus); assert.equal(h1.len, h1.idx.length);
  assert.equal(E.hint(q, 0).kind, 'line');
  const crossed = [];
  for (let i = 0; i < q.options.length - 1; i++) {
    const h = E.hint(q, 2, crossed);
    assert.equal(h.kind, 'cross'); assert.notEqual(h.index, q.answer); assert.ok(!crossed.includes(h.index)); crossed.push(h.index);
  }
  assert.equal(E.hint(q, 2, crossed).kind, 'none');
  assert.equal(E.hint(q, 2).kind, 'cross');
});

test('U-GE-DESCRIBE: flat figures as rows, cubes as layers from the bottom, counted from 1', () => {
  assert.deepEqual(E.describe([[0, 0, 0], [1, 0, 0], [1, 1, 0]], 2), { n: 3, rows: [{ row: 1, cols: [1, 2] }, { row: 2, cols: [2] }] });
  assert.deepEqual(E.describe([[3, 2, 4], [2, 2, 4], [2, 2, 5]], 3), { n: 3, layers: [{ layer: 1, rows: [{ row: 1, cols: [1, 2] }] }, { layer: 2, rows: [{ row: 1, cols: [1] }] }] });
  for (const band of ['b78', 'b13']) {
    const q = question(band, 1, 2), d = E.describe(q.target, q.dim);
    for (const l of I.LANGS) { const text = I.describe(l, d); assert.ok(text.length > 10 && !/\{/.test(text), `${l} ${text}`); }
  }
});

// ---- score and adaptive level ----

test('U-GE-SCORE: 1 point first try, half after a hint, none wrong; stars at 90 % and 70 %', () => {
  assert.equal(E.points(true, 0), 1); assert.equal(E.points(true, 1), 0.5); assert.equal(E.points(true, 2), 0.5); assert.equal(E.points(false, 0), 0); assert.equal(E.points(false, 2), 0);
  assert.equal(E.stars(0, 0), 0); assert.equal(E.stars(0, 10), 0); assert.equal(E.stars(1, 10), 1);
  assert.equal(E.stars(6.9, 10), 1); assert.equal(E.stars(7, 10), 2); assert.equal(E.stars(8.9, 10), 2); assert.equal(E.stars(9, 10), 3); assert.equal(E.stars(10, 10), 3);
});

test('U-GE-ADAPT: three right in a row go up, two wrong in a row go down, always inside 1..3', () => {
  let st = { sub: 1, right: 0, wrong: 0 };
  st = E.adapt(st, true); st = E.adapt(st, true); assert.equal(st.sub, 1); assert.equal(st.moved, 0);
  st = E.adapt(st, true); assert.equal(st.sub, 2); assert.equal(st.moved, 1); assert.equal(st.right, 0);
  st = E.adapt(st, false); assert.equal(st.sub, 2); st = E.adapt(st, true); assert.equal(st.wrong, 0);
  st = E.adapt(st, false); st = E.adapt(st, false); assert.equal(st.sub, 1); assert.equal(st.moved, -1);
  st = E.adapt(st, false); st = E.adapt(st, false); assert.equal(st.sub, 1); assert.equal(st.moved, 0, 'floor');
  st = { sub: 3, right: 2, wrong: 0 }; st = E.adapt(st, true); assert.equal(st.sub, 3); assert.equal(st.moved, 0); assert.equal(st.right, 0, 'ceiling resets the streak');
  for (let i = 0; i < 50; i++) { st = E.adapt(st, i % 3 !== 0); assert.ok(st.sub >= 1 && st.sub <= 3); }
});

// ---- session ----

test('U-GE-SESSION: same seed same questions, different seed different, ids count up, level is reported', () => {
  const a = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 42 }), b = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 42 }), c = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 43 });
  const qa = [a.next(), a.next(), a.next()], qb = [b.next(), b.next(), b.next()], qc = [c.next(), c.next(), c.next()];
  assert.deepEqual(qa, qb);
  assert.notDeepEqual(qa.map(q => q.sig), qc.map(q => q.sig));
  assert.deepEqual(qa.map(q => q.id), [1, 2, 3]);
  assert.equal(a.band, 'b78'); assert.equal(a.dim, 2); assert.equal(a.sub, 1); assert.equal(qa[0].level, 1);
  assert.equal(E.createSession({ data: DATA, band: 'b13', seed: 1 }).dim, 2);
  assert.equal(E.createSession({ data: DATA, band: 'b13', seed: 1, skill: 'rot3' }).dim, 3);
  assert.equal(E.createSession({ data: DATA, band: 'b13', seed: 1, skill: 'nope' }).skill, 'rot2', 'unknown skill falls back');
  assert.equal(E.createSession({ data: DATA, band: 'nope', seed: 1 }).band, 'b78', 'unknown band falls back');
  assert.equal(E.createSession({ data: DATA, band: 'b78', sub: 9, seed: 1 }).sub, 3);
  assert.equal(E.createSession({ data: DATA, band: 'b78', sub: 0, seed: 1 }).sub, 1);
  assert.ok(E.createSession({ data: DATA, band: 'b78' }).next(), 'no seed uses the clock');
});

test('U-GE-SESSION-ADAPT: the session moves its level from the answers and the next questions follow', () => {
  const S = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 8 });
  assert.equal(S.report(true), 0); assert.equal(S.report(true), 0); assert.equal(S.report(true), 1); assert.equal(S.sub, 2);
  assert.equal(S.next().sub, 2); assert.equal(S.next().level, 2);
  assert.equal(S.report(false), 0); assert.equal(S.report(false), -1); assert.equal(S.sub, 1);
});

test('U-GE-SESSION-NOREPEAT: 40 questions never repeat; examples leave the pool; reset starts over; a small pool runs out', () => {
  for (const band of ['b56', 'b78', 'b1112']) {
    const S = E.createSession({ data: DATA, band, sub: 2, seed: 77 });
    const sigs = new Set();
    for (let i = 0; i < 40; i++) { const q = S.next(); assert.ok(q, band + ' ' + i); assert.ok(!sigs.has(q.sig)); sigs.add(q.sig); assert.equal(q.sig, E.signature(q)); }
    assert.equal(S.seenCount(), 40);
  }
  const S = E.createSession({ data: DATA, band: 'b78', sub: 2, seed: 5 });
  const ex = S.examples(3); assert.equal(ex.length, 3);
  assert.equal(S.seenCount(), 3);
  const more = Array.from({ length: 30 }, () => S.next().sig);
  ex.forEach(e => assert.ok(!more.includes(e.sig)));
  S.reset(); assert.equal(S.seenCount(), 0);
  const tiny = { BANDS: ['b56'], params: () => ({ dim: 2, cells: [4, 4, 4], options: 2, rots: [2], mirror: false, bound: [2, 2, 1] }) };
  const T = E.createSession({ data: tiny, band: 'b56', sub: 1, seed: 1 });
  assert.equal(T.next(), null); assert.deepEqual(T.examples(3), []);
});

test('U-GE-MAKE-FALLBACK: an unknown band uses the first one, a sub outside 1..3 is clamped, an unknown skill gives nothing', () => {
  const q = E.makeQuestion(DATA, 'rot2', 'nope', 9, Rnd.seeded(1));
  assert.equal(q.sub, 3); assert.equal(q.dim, 2); assert.equal(q.options.length, 2);
  assert.equal(E.makeQuestion(DATA, 'rot2', 'b78', 0, Rnd.seeded(1)).sub, 1);
  assert.equal(E.makeQuestion(DATA, 'nope', 'b78', 1, Rnd.seeded(1)), null);
});

// ---- Iso (shared renderer) ----

test('U-ISO-GEOMETRY: projection, faces in painter order, three faces per cube', () => {
  assert.deepEqual(Iso.project(0, 0, 0), [0, 0]); assert.deepEqual(Iso.project(1, 0, 0), [1, 0.5]); assert.deepEqual(Iso.project(0, 1, 0), [-1, 0.5]); assert.deepEqual(Iso.project(0, 0, 1), [0, -1]);
  const cells = [[1, 1, 1], [0, 0, 0]];
  const fs2 = Iso.faces(cells);
  assert.equal(fs2.length, 6);
  assert.deepEqual(fs2.map(f => f.t), ['L', 'R', 'T', 'L', 'R', 'T']);
  assert.deepEqual(fs2.slice(0, 3).map(f => f.cell), [1, 1, 1], 'far cube (smaller sum) first');
  fs2.forEach(f => assert.equal(f.pts.length, 4));
});

test('U-ISO-SIGNATURE: equal for the same picture anywhere, different for different pictures', () => {
  const a = [[0, 0, 0], [1, 0, 0], [1, 1, 0]];
  assert.equal(Iso.signature(a), Iso.signature(a.map(c => [c[0] + 3, c[1] + 3, c[2]])), 'moved along the view ray of the picture');
  assert.equal(Iso.signature([[0, 0, 0]]), Iso.signature([[2, 2, 2]]), 'same cube, shifted along the line of sight');
  assert.equal(Iso.signature([]), '');
  assert.notEqual(Iso.signature(a), Iso.signature([[0, 0, 0], [1, 0, 0], [0, 1, 0]]));
  assert.notEqual(Iso.signature([[0, 0, 0]]), Iso.signature([[0, 0, 0], [0, 0, 1]]));
  // a cube completely hidden behind others adds nothing to the picture
  const front = [[1, 1, 1], [1, 1, 2], [2, 1, 1], [1, 2, 1]];
  assert.equal(Iso.signature(front), Iso.signature(front.concat([[0, 0, 0]])));
  assert.notEqual(Iso.signature([[0, 0, 0], [1, 1, 1]]), Iso.signature([[0, 0, 0], [1, 1, 1], [0, 0, 1]]));
});

test('U-ISO-SVG: iso and flat pictures are valid SVG text, described or hidden, with marks and highlights', () => {
  const cells = [[0, 0, 0], [1, 0, 0], [1, 1, 0]];
  const s = Iso.isoSvg(cells, { color: '#3b82f6', label: 'A <figure> & "x"', hi: [1] });
  assert.ok(s.startsWith('<svg') && s.endsWith('</svg>'));
  assert.ok(s.includes('role="img"') && s.includes('aria-label="A &lt;figure&gt; &amp; &quot;x&quot;"'));
  assert.equal((s.match(/<polygon/g) || []).length, 9 + 3, 'nine faces plus the outline of one cube');
  const hidden = Iso.isoSvg(cells, {});
  assert.ok(hidden.includes('aria-hidden="true"') && !hidden.includes('role="img"'));
  assert.ok(hidden.includes('viewBox="0 0 ') && /width="[\d.]+"/.test(hidden));
  for (const mark of Iso.MARKS) {
    const flat = Iso.flatSvg(cells, { mark, hi: [0] });
    assert.equal((flat.match(/<rect/g) || []).length, 3 + 1);
    assert.equal(/<circle/.test(flat), mark === 'dot'); assert.equal(/<line/.test(flat), mark === 'slash'); assert.equal(/<path/.test(flat), mark === 'plus');
    const iso = Iso.isoSvg(cells, { mark });
    assert.equal(/<circle/.test(iso), mark === 'dot'); assert.equal(/<line/.test(iso), mark === 'slash'); assert.equal(/<path/.test(iso), mark === 'plus');
  }
  assert.deepEqual(Iso.MARKS, ['none', 'slash', 'dot', 'plus']);
  assert.equal(Iso.shade('#808080', 1), '#808080'); assert.equal(Iso.shade('#808080', 2), '#ffffff'); assert.equal(Iso.shade('#808080', 0), '#000000');
  assert.ok(Iso.flatSvg(cells, { cls: 'x' }).includes('class="x"'));
  assert.notEqual(Iso.isoSvg(cells, { color: '#ff0000' }), Iso.isoSvg(cells, { color: '#00ff00' }));
});

test('U-ISO-GOLDEN: exact faces, exact SVG text of cubes and flat figures with every mark, exact picture signatures (render snapshots)', () => {
  const G = JSON.parse(fs.readFileSync(path.join(root, 'tests/unit/giraEncaja.iso-golden.json'), 'utf8'));
  const sha = s => createHash('sha1').update(s).digest('hex').slice(0, 12);
  assert.deepEqual(Iso.faces([[0, 0, 0]]), G.faces);
  assert.equal(Iso.isoSvg([[0, 0, 0]], { color: '#3b82f6', label: 'x' }), G.iso1);
  assert.equal(Iso.isoSvg([[0, 0, 0], [1, 0, 1]], { color: '#f59e0b', mark: 'dot', hi: [1], unit: 10, cls: 'c' }), G.iso2);
  assert.equal(Iso.isoSvg([[0, 0, 0]], { color: '#10b981', mark: 'slash' }), G.iso3);
  assert.equal(Iso.isoSvg([[0, 0, 0]], { color: '#ec4899', mark: 'plus' }), G.iso4);
  assert.equal(Iso.flatSvg([[2, 3, 0], [3, 3, 0]], { color: '#3b82f6', mark: 'plus', hi: [1], label: 'f' }), G.flat);
  assert.equal(Iso.flatSvg([[0, 0, 0]], { color: '#10b981', mark: 'dot', unit: 10 }), G.flat2);
  assert.equal(Iso.flatSvg([[0, 0, 0]], { color: '#10b981', mark: 'slash' }), G.flat3);
  for (const [cells, key] of [[[[0, 0, 0]], 'sig1'], [[[0, 0, 0], [1, 0, 0], [1, 1, 1]], 'sig2'], [[[0, 0, 0], [0, 1, 0]], 'sig3']]) {
    const s = Iso.signature(cells);
    assert.deepEqual([s.length, sha(s)], G[key], key);
  }
  assert.deepEqual([Iso.shade('#3b82f6', 1.18), Iso.shade('#3b82f6', 0.95), Iso.shade('#3b82f6', 0.7)], G.sh);
});

// ---- i18n and files ----

test('U-GE-I18N: es, en and eu have the same keys and placeholders, both lessons, no long dash', () => {
  assert.deepEqual(I.LANGS, ['es', 'en', 'eu']);
  const keys = Object.keys(I.UI.es).sort();
  for (const l of I.LANGS) {
    assert.deepEqual(Object.keys(I.UI[l]).sort(), keys, l);
    for (const [k, v] of Object.entries(I.UI[l])) { assert.ok(String(v).length > 0, `${l}.${k}`); assert.ok(!LONG_DASH.test(v), `${l}.${k} long dash`); }
    assert.equal(I.UI[l].bandNames.split(',').length, 6);
    for (const topic of DATA.SKILLS.map(x => x.id)) {
      const tp = I.topic(l, topic);
      assert.ok(I.UI[l]['q_' + topic] || topic === 'views' || topic === 'hands', 'question ' + topic);
      for (const f of ['name', 'ico', 'tip', 'title', 'body']) { assert.ok(tp[f], `${l}.${topic}.${f}`); assert.ok(!LONG_DASH.test(tp[f])); }
    }
  }
  const ph = s => (String(s).match(/\{(\w+)\}/g) || []).sort().join();
  for (const k of keys) { assert.equal(ph(I.UI.en[k]), ph(I.UI.es[k]), 'en ' + k); assert.equal(ph(I.UI.eu[k]), ph(I.UI.es[k]), 'eu ' + k); }
});

test('U-GE-I18N-FN: lang falls back to Spanish, t fills placeholders, steps and letters', () => {
  assert.equal(I.lang('en-US'), 'en'); assert.equal(I.lang('eu-ES'), 'eu'); assert.equal(I.lang('fr'), 'es'); assert.equal(I.lang(), 'es');
  assert.equal(I.t('es', 'count', { n: 2, m: 10 }), 'Ejercicio 2 de 10');
  assert.equal(I.t('fr', 'quit'), 'Salir'); assert.equal(I.t('en', 'quit'), 'Quit');
  assert.equal(I.fmt('a {x} b {y}', { x: 1 }), 'a 1 b {y}'); assert.equal(I.fmt('a {x}', { x: 0 }), 'a 0');
  assert.equal(I.topic('fr', 'rot2').name, 'Girar 2D'); assert.equal(I.topic('en', 'rot2').name, 'Turn 2D'); assert.equal(I.topic('eu', 'fit').ico, '🧱');
  assert.equal(I.letter(0), 'A'); assert.equal(I.letter(3), 'D');
  assert.equal(I.steps('es', 2, ['z']), 'un cuarto de vuelta como las agujas del reloj');
  assert.equal(I.steps('es', 2, ['z', 'z']), 'media vuelta como las agujas del reloj');
  assert.equal(I.steps('en', 2, ['z', 'z', 'z']), 'three quarter turns clockwise');
  assert.ok(I.steps('es', 3, ['z', 'x']).includes(', luego '));
  for (const l of I.LANGS) assert.ok(!/\{/.test(I.steps(l, 3, ['x', 'y', 'z'])));
  assert.ok(I.describe('es', { n: 2, rows: [{ row: 1, cols: [1, 2] }] }).includes('Fila 1: columnas 1, 2'));
  assert.ok(I.describe('en', { n: 2, layers: [{ layer: 1, rows: [{ row: 1, cols: [1, 2] }] }] }).includes('Layer 1'));
});

test('U-GE-FILES: no long dash in the game files, the Basque review note is present, the page loads the shared renderer', () => {
  for (const f of ['data.js', 'engine.js', 'skills.js', 'draw.js', 'game.js', 'i18n.js', 'index.html', 'styles.css']) {
    const text = fs.readFileSync(path.join(root, 'giraEncaja-EFC', f), 'utf8');
    assert.ok(!LONG_DASH.test(text), f + ' has a long dash');
  }
  assert.ok(!LONG_DASH.test(fs.readFileSync(path.join(root, 'platform/kit/iso.js'), 'utf8')));
  assert.ok(I.UI.es.basqueNote && I.UI.en.basqueNote && I.UI.eu.basqueNote);
  assert.ok(/native/i.test(fs.readFileSync(path.join(root, 'giraEncaja-EFC/i18n.js'), 'utf8')));
  const html = fs.readFileSync(path.join(root, 'giraEncaja-EFC/index.html'), 'utf8');
  assert.ok(html.includes('../platform/kit/iso.js') && html.includes('../platform/agelevel.js'));
});

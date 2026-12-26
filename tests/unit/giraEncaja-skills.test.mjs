import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'giraEncaja-EFC/engine.js'));
const S = require(path.join(root, 'giraEncaja-EFC/skills.js'));
const D = require(path.join(root, 'giraEncaja-EFC/draw.js'));
const I = require(path.join(root, 'giraEncaja-EFC/i18n.js'));
const DATA = require(path.join(root, 'giraEncaja-EFC/data.js'));
const Iso = require(path.join(root, 'platform/kit/iso.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

const BANDS = DATA.BANDS;
const FAST = !!globalThis.__stryker__;
if (FAST) test.afterEach(t => { if (!t.passed) process.exit(1); }); // a killed mutant needs only the first failure
const SEEDS = Array.from({ length: FAST ? 4 : 14 }, (_, i) => i * 5 + 2);
const LONG_DASH = /[—–]/;
const session = (skill, band, sub, seed) => E.createSession({ data: DATA, band, skill, sub, seed });
const offered = skill => BANDS.filter(b => DATA.skillsFor(b).includes(skill));
const each = (skill, fn) => { for (const band of offered(skill)) for (const sub of [1, 2, 3]) for (const seed of SEEDS) { const q = session(skill, band, sub, seed + sub * 100).next(); assert.ok(q, `${skill} ${band} ${sub} ${seed}`); fn(q, band, sub); } };

// ---- independent oracles (own code, nothing calls the engine) ----

const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
const MATS = [];
for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]])
  for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]]) MATS.push([0, 1, 2].map(r => [0, 1, 2].map(c => (p[r] === c ? s[r] : 0))));
const flatMat = m => m[2][2] === 1 && m[2][0] === 0 && m[2][1] === 0 && m[0][2] === 0 && m[1][2] === 0;
const mats = (dim, proper) => MATS.filter(m => (proper ? det(m) === 1 : true) && (dim === 3 || flatMat(m)));
const mul = (m, c) => [0, 1, 2].map(r => m[r][0] * c[0] + m[r][1] * c[1] + m[r][2] * c[2]);
const shape = cells => { const mn = [0, 1, 2].map(i => Math.min(...cells.map(c => c[i]))); return cells.map(c => c.map((v, i) => v - mn[i]).join(',')).sort().join('|'); };
const oracle = (a, b, dim, any) => a.length === b.length && mats(dim, !any).some(m => shape(a.map(c => mul(m, c))) === shape(b));
const exactSet = cells => cells.map(c => c[0] + ',' + c[1]).sort().join(';');
/** Projections computed directly from the cells with plain sets. */
function views(cells) {
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), zs = cells.map(c => c[2]);
  const x0 = Math.min(...xs), y1 = Math.max(...ys), z1 = Math.max(...zs), y0 = Math.min(...ys);
  void y0;
  const set = f => [...new Set(cells.map(f))].sort();
  return {
    top: shape(set(c => (c[0] - x0) + ',' + (c[1] - y0)).map(k => k.split(',').map(Number).concat([0]))),
    front: shape(set(c => (c[0] - x0) + ',' + (z1 - c[2])).map(k => k.split(',').map(Number).concat([0]))),
    right: shape(set(c => (y1 - c[1]) + ',' + (z1 - c[2])).map(k => k.split(',').map(Number).concat([0]))),
  };
}
const flatShape = cells => shape(cells.map(c => [c[0], c[1], 0]));

// ---- hands ----

test('U-GE-HANDS: a turn question needs exactly the asked number of turns, the figure has no turning symmetry, predictions have one right number', () => {
  each('hands', (q, band, sub) => {
    const P = DATA.params('hands', band);
    assert.equal(q.skill, 'hands'); assert.equal(q.dim, P.dim); assert.equal(q.goal.length, P.cells[sub - 1]);
    const turns = E.turnsBetween(q.start, q.goal, q.dim);
    assert.ok(turns, 'reachable');
    if (q.dim === 2) {
      assert.equal(new Set(mats(2, true).map(m => shape(q.goal.map(c => mul(m, c))))).size, 4, 'no turning symmetry');
      assert.ok(turns.every(a => a === 'z'));
    }
    if (q.kind === 'turn') {
      assert.equal(turns.length, P.turns[sub - 1]); assert.equal(q.need, turns.length); assert.deepEqual(q.options, []);
      assert.notEqual(shape(q.start), shape(q.goal)); assert.deepEqual(E.solve(q), []);
      assert.equal(q.stem[0].role, 'model'); assert.equal(E.hint(q, 1).kind, 'turns'); assert.equal(E.hint(q, 1).n, turns.length);
    } else {
      assert.equal(q.dim, 2); assert.equal(sub, 3); assert.equal(q.options.length, 3); assert.deepEqual(q.options.map(o => o.n), [1, 2, 3]);
      const right = q.options.map((o, i) => { let c = q.start; for (let k = 0; k < o.n; k++) c = E.turn(c, 'z'); return shape(c) === shape(q.goal) ? i : -1; }).filter(i => i >= 0);
      assert.deepEqual(right, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]); assert.equal(q.need, q.answer + 1);
      assert.equal(E.check(q, q.answer).ok, true); assert.deepEqual(E.check(q, (q.answer + 1) % 3), { ok: false, invalid: false, answer: q.answer, why: 'turns' });
      assert.equal(E.check(q, 9).invalid, true);
    }
    const ex = E.explain(q);
    assert.equal(ex.states.length, turns.length);
    assert.equal(shape(ex.states.length ? ex.states[ex.states.length - 1] : q.start), shape(q.goal));
  });
});

test('U-GE-HANDS-RESULT: points depend on the number of taps, a wrong pose scores nothing, hints cross out a wrong number', () => {
  const q = session('hands', 'b78', 2, 9).next();
  assert.equal(q.kind, 'turn');
  let c = q.start; const min = E.turnsBetween(q.start, q.goal, 2).length;
  for (let k = 0; k < min; k++) c = E.turnKeep(c, 'z');
  assert.ok(E.samePose(c, q.goal));
  assert.deepEqual(E.turnResult(q, c, min), { solved: true, min, taps: min, ok: true, points: 1 });
  assert.deepEqual(E.turnResult(q, c, min + 1), { solved: true, min, taps: min + 1, ok: true, points: 0.5 });
  assert.deepEqual(E.turnResult(q, c, min + 2), { solved: true, min, taps: min + 2, ok: false, points: 0.5 });
  assert.deepEqual(E.turnResult(q, c, min + 3), { solved: true, min, taps: min + 3, ok: false, points: 0 });
  assert.deepEqual(E.turnResult(q, q.start, 1), { solved: false, min, taps: 1, ok: false, points: 0 });
  const p = session('hands', 'b78', 3, 9).next();
  assert.equal(p.kind, 'choice');
  const h = E.hint(p, 2, []); assert.equal(h.kind, 'cross'); assert.notEqual(h.index, p.answer);
  assert.equal(E.hint(p, 2, [0, 1, 2]).kind, 'none');
  assert.equal(E.hint(p, 1).kind, 'cross', 'hands has no line hint');
});

test('U-GE-HANDS-3D: cubes turn about three axes, the minimum is the asked one', () => {
  for (const sub of [1, 2, 3]) {
    const q = session('hands', 'b1112', sub, 4).next();
    assert.equal(q.dim, 3); assert.equal(q.kind, 'turn');
    assert.equal(E.turnsBetween(q.start, q.goal, 3).length, sub);
    assert.ok(E.explain(q).turns.every(a => 'xyz'.includes(a)));
  }
});

// ---- mirror ----

test('U-GE-MIRROR: exactly one option is the mirror image, never a turned copy; the turned copy is a trap; distractors are other figures', () => {
  each('mirror', (q, band) => {
    const L = DATA.params('mirror', band), dim = L.dim;
    assert.equal(q.mode, 'mirror'); assert.equal(q.options.length, L.options);
    const mirrorIdx = q.options.map((o, i) => (!oracle(q.target, o.cells, dim, false) && oracle(q.target, o.cells, dim, true) ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(mirrorIdx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
    assert.ok(q.options.some((o, i) => i !== q.answer && oracle(q.target, o.cells, dim, false)), 'a turned copy is offered as the trap');
    q.options.forEach((o, i) => { if (i !== q.answer && !oracle(q.target, o.cells, dim, true)) assert.ok(!oracle(q.target, o.cells, dim, false)); });
    assert.ok(E.isChiral(q.target, dim));
    const trap = q.options.findIndex((o, i) => i !== q.answer && oracle(q.target, o.cells, dim, false));
    assert.deepEqual(E.check(q, trap), { ok: false, invalid: false, answer: q.answer, why: 'turned' });
    const other = q.options.findIndex((o, i) => i !== q.answer && i !== trap);
    if (other >= 0) assert.equal(E.check(q, other).why, 'different');
    const ex = E.explain(q);
    assert.equal(ex.flip, true); assert.equal(shape(ex.states[0]), shape(E.mirror(q.target).map(c => c.slice())));
    assert.equal(shape(ex.states[ex.states.length - 1]), shape(q.options[q.answer].cells));
  });
});

// ---- views ----

test('U-GE-VIEWS: the right view or figure matches the projection computed by the oracle, no other option does', () => {
  each('views', (q, band, sub) => {
    const L = DATA.params('views', band), v = views(q.stack);
    assert.equal(q.mode, L.modes[sub - 1]); assert.equal(q.options.length, L.options);
    assert.equal(q.stack.length, L.n[sub - 1]);
    if (q.mode === 'view') {
      assert.ok(['front', 'top', 'right'].includes(q.which));
      const idx = q.options.map((o, i) => (flatShape(o.cells) === v[q.which] ? i : -1)).filter(i => i >= 0);
      assert.deepEqual(idx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
      assert.equal(new Set(q.options.map(o => flatShape(o.cells))).size, q.options.length, 'distinct views');
      q.options.forEach(o => assert.equal(o.t, 'flat'));
    } else {
      assert.equal(q.stem.length, 3); assert.deepEqual(q.stem.map(p => p.role), ['top', 'front', 'right']);
      assert.deepEqual(q.stem.map(p => flatShape(p.cells)), [v.top, v.front, v.right]);
      const idx = q.options.map((o, i) => { const w = views(o.cells); return w.top === v.top && w.front === v.front && w.right === v.right ? i : -1; }).filter(i => i >= 0);
      assert.deepEqual(idx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
      const pics = q.options.map(o => Iso.signature(o.cells)); assert.equal(new Set(pics).size, pics.length);
      q.options.forEach(o => assert.equal(o.t, 'iso'));
    }
    const wrong = q.options.findIndex((o, i) => i !== q.answer), r = E.check(q, wrong);
    assert.equal(r.ok, false); assert.ok(['otherSide', 'swapped', 'different', 'differs'].includes(r.why));
    assert.equal(E.check(q, q.answer).ok, true);
    assert.ok(E.explain(q).views.top.length >= 1);
  });
});

test('U-GE-VIEWS-CONVENTION: front is the left face of the drawing, right the right face, top from above with the front at the bottom', () => {
  const stack = [[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 0]];
  assert.deepEqual(S.project(stack, 'front'), E.normalize([[0, 1, 0], [1, 1, 0], [1, 0, 0]]), 'x to the right, z up');
  assert.equal(flatShape(S.project(stack, 'front')), views(stack).front);
  assert.equal(flatShape(S.project(stack, 'right')), views(stack).right);
  assert.equal(flatShape(S.project(stack, 'top')), views(stack).top);
  assert.deepEqual(S.project(stack, 'top'), E.normalize([[0, 0, 0], [1, 0, 0], [1, 1, 0]]));
  assert.ok(S.sameViews(stack, S.viewsOf(stack)));
  assert.ok(!S.sameViews([[0, 0, 0], [1, 0, 0]], S.viewsOf(stack)));
});

// ---- count ----

test('U-GE-COUNT: the right number is the number of cubes, hidden cubes really are hidden in the drawing, the trap is the count of visible cubes', () => {
  each('count', (q, band, sub) => {
    const L = DATA.params('count', band), total = q.stack.length;
    assert.equal(total, L.n[sub - 1]); assert.equal(q.options.length, L.options);
    assert.equal(q.options.filter(o => o.n === total).length, 1); assert.deepEqual(E.solve(q), [q.answer]);
    assert.equal(q.options[q.answer].n, total);
    assert.ok(q.options.every(o => o.t === 'num' && Number.isInteger(o.n) && o.n >= 1));
    assert.deepEqual(q.options.map(o => o.n), q.options.map(o => o.n).sort((a, b) => a - b), 'ascending');
    const hid = S.hiddenCells(q.stack);
    assert.equal(hid.length, q.hidden);
    assert.ok(q.hidden >= L.hid[sub - 1][0] && q.hidden <= L.hid[sub - 1][1]);
    hid.forEach(i => { const rest = q.stack.filter((c, j) => j !== i); assert.equal(Iso.signature(rest), Iso.signature(q.stack), 'a hidden cube changes nothing in the picture'); });
    if (q.hidden) { assert.ok(q.options.some(o => o.n === total - q.hidden), 'visible count is a trap'); assert.equal(E.check(q, q.options.findIndex(o => o.n === total - q.hidden)).why, 'visible'); }
    const ex = E.explain(q); assert.equal(ex.layers.reduce((a, b) => a + b, 0), total); assert.equal(ex.total, total);
    const lower = q.options.findIndex(o => o.n < total && o.n !== total - q.hidden);
    if (lower >= 0) assert.equal(E.check(q, lower).why, 'less');
    const higher = q.options.findIndex(o => o.n > total);
    if (higher >= 0) assert.equal(E.check(q, higher).why, 'more');
    assert.equal(E.hint(q, 1).kind, 'layers'); assert.equal(E.hint(q, 1).bottom, ex.layers[0]);
  });
});

test('U-GE-STACK: stacks stand on the floor, are joined and have no floating cube', () => {
  const rnd = Rnd.seeded(4);
  for (let i = 0; i < 60; i++) {
    const g = [[2, 2], [3, 3], [4, 3]][i % 3], st = S.makeStack(g, 3, 6, rnd);
    assert.ok(st);
    const set = new Set(st.map(c => c.join(',')));
    st.forEach(c => { if (c[2] > 0) assert.ok(set.has([c[0], c[1], c[2] - 1].join(',')), 'supported'); });
    assert.equal(Math.min(...st.map(c => c[2])), 0);
    assert.ok(E.connected(st, 3));
  }
  assert.equal(S.makeStack([2, 2], 1, 9, Rnd.seeded(1)), null, 'more cubes than the floor can hold');
  assert.deepEqual(S.layerCounts([[0, 0, 0], [1, 0, 0], [0, 0, 1]]), [2, 1]);
  assert.deepEqual(S.hiddenCells([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]), [0]);
  assert.deepEqual(S.hiddenCells([[0, 0, 0], [1, 1, 1]]), [0]);
  const moved = S.moveCube([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1]], [2, 2], 2, Rnd.seeded(3));
  assert.ok(moved === null || moved.length === 5);
});

// ---- section ----

test('U-GE-SECTION: the right option is the footprint of the cut layer, the silhouette and other layers are traps', () => {
  each('section', (q, band, sub) => {
    const L = DATA.params('section', band);
    assert.equal(q.stack.length, L.n[sub - 1]); assert.equal(q.options.length, L.options);
    const top = Math.max(...q.stack.map(c => c[2]));
    assert.ok(q.cut >= 1 && q.cut <= top);
    const foot = exactSet(q.stack.filter(c => c[2] === q.cut));
    const idx = q.options.map((o, i) => (exactSet(o.cells) === foot ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(idx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
    assert.equal(new Set(q.options.map(o => exactSet(o.cells))).size, q.options.length);
    assert.equal(q.stem.length, 2); assert.equal(q.stem[1].cells.length, q.stack.filter(c => c[2] <= q.cut).length);
    assert.equal(q.stem[1].hi.length, q.stack.filter(c => c[2] === q.cut).length);
    assert.ok(q.stem[1].hi.every(i => q.stem[1].cells[i][2] === q.cut));
    q.options.forEach(o => { assert.equal(o.t, 'board'); assert.deepEqual([o.w, o.h], q.grid); assert.ok(o.cells.every(c => c[0] < o.w && c[1] < o.h)); });
    const sil = q.options.findIndex(o => exactSet(o.cells) === exactSet(S.project(q.stack, 'top')));
    if (sil >= 0 && sil !== q.answer) assert.equal(E.check(q, sil).why, 'silhouette');
    const ex = E.explain(q); assert.equal(exactSet(ex.foot), foot); assert.equal(ex.cut, q.cut);
  });
});

// ---- fold ----

/** Folds a sheet physically: every cell of the folded paper keeps the list of original squares lying on it (stack merging). */
function oracleHoles(n, ops, punches) {
  let sheet = new Map(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) sheet.set(x + ',' + y, [[x, y]]);
  for (const op of ops) {
    const next = new Map();
    const keys = [...sheet.keys()].map(k => k.split(',').map(Number));
    const xs = keys.map(k => k[0]), ys = keys.map(k => k[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (const [k, list] of sheet) {
      let [x, y] = k.split(',').map(Number);
      if (op.axis === 'V') { const w = x1 - x0 + 1, mid = x0 + w / 2; if (op.side === 'R' ? x >= mid : x < mid) x = x0 + x1 - x; }
      else { const h = y1 - y0 + 1, mid = y0 + h / 2; if (op.side === 'B' ? y >= mid : y < mid) y = y0 + y1 - y; }
      const nk = x + ',' + y; next.set(nk, (next.get(nk) || []).concat(list));
    }
    sheet = next;
  }
  return punches.flatMap(p => sheet.get(p.join(',')) || []);
}
test('U-GE-FOLD: the unfolded sheet matches the layer-stacking oracle, exactly one option is right, wrong ones differ, the explanation unfolds step by step', () => {
  each('fold', (q, band, sub) => {
    const L = DATA.params('fold', band);
    assert.equal(q.n, L.size); assert.equal(q.ops.length, L.folds[sub - 1]); assert.equal(q.punches.length, L.punches[sub - 1]); assert.equal(q.options.length, L.options);
    const right = exactSet(oracleHoles(q.n, q.ops, q.punches));
    const idx = q.options.map((o, i) => (exactSet(o.holes) === right ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(idx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
    assert.equal(new Set(q.options.map(o => exactSet(o.holes))).size, q.options.length);
    q.options.forEach(o => { assert.equal(o.t, 'holes'); assert.ok(o.holes.every(c => c[0] >= 0 && c[0] < q.n && c[1] >= 0 && c[1] < q.n)); assert.equal(new Set(o.holes.map(c => c.join(','))).size, o.holes.length); });
    assert.equal(q.stem.length, q.ops.length + 1); assert.equal(q.stem[q.ops.length].role, 'punch');
    q.stem.slice(0, q.ops.length).forEach((p, i) => { assert.deepEqual(p.crease, { axis: q.ops[i].axis, side: q.ops[i].side }); assert.deepEqual(p.rect, q.ops[i].rect); });
    q.ops.forEach((op, i) => assert.deepEqual(op.rect, i ? S.rectAfter(q.ops[i - 1]) : { x0: 0, y0: 0, x1: q.n, y1: q.n }));
    const fin = S.rectAfter(q.ops[q.ops.length - 1]);
    q.punches.forEach(p => assert.ok(p[0] >= fin.x0 && p[0] < fin.x1 && p[1] >= fin.y0 && p[1] < fin.y1, 'punch inside the folded paper'));
    const ex = E.explain(q);
    assert.equal(ex.steps.length, q.ops.length + 1); assert.equal(ex.steps[0].role, 'folded'); assert.equal(exactSet(ex.steps[ex.steps.length - 1].holes), right);
    ex.steps.forEach((st, i) => { if (i) assert.ok(st.holes.length >= ex.steps[i - 1].holes.length); });
    const wrong = q.options.findIndex((o, i) => i !== q.answer), r = E.check(q, wrong);
    assert.equal(r.ok, false); assert.ok(['unfolded', 'place', 'count'].includes(r.why));
  });
});

test('U-GE-FOLD-GEOMETRY: folds halve the sheet, a hole is repeated on the far side of every crease', () => {
  const ops = [{ axis: 'V', side: 'R', rect: { x0: 0, y0: 0, x1: 4, y1: 4 } }];
  assert.deepEqual(S.rectAfter(ops[0]), { x0: 0, y0: 0, x1: 2, y1: 4 });
  assert.deepEqual(S.rectAfter({ axis: 'V', side: 'L', rect: { x0: 0, y0: 0, x1: 4, y1: 4 } }), { x0: 2, y0: 0, x1: 4, y1: 4 });
  assert.deepEqual(S.rectAfter({ axis: 'H', side: 'B', rect: { x0: 0, y0: 0, x1: 4, y1: 4 } }), { x0: 0, y0: 0, x1: 4, y1: 2 });
  assert.deepEqual(S.rectAfter({ axis: 'H', side: 'T', rect: { x0: 0, y0: 0, x1: 4, y1: 4 } }), { x0: 0, y0: 2, x1: 4, y1: 4 });
  assert.deepEqual(S.foldCell(ops[0], [3, 1]), [0, 1]); assert.deepEqual(S.foldCell(ops[0], [1, 1]), [1, 1]);
  assert.deepEqual(S.foldCell({ axis: 'V', side: 'L', rect: ops[0].rect }, [0, 2]), [3, 2]);
  assert.deepEqual(S.foldCell({ axis: 'H', side: 'B', rect: ops[0].rect }, [2, 3]), [2, 0]);
  assert.deepEqual(S.foldCell({ axis: 'H', side: 'T', rect: ops[0].rect }, [2, 0]), [2, 3]);
  assert.deepEqual(S.foldAll(ops, [2, 2]), [1, 2]);
  assert.deepEqual(S.holesFor(4, ops, [[0, 1]]).map(c => c.join(',')).sort(), ['0,1', '3,1']);
  const rnd = Rnd.seeded(6);
  for (let k = 0; k < 20; k++) { const seq = S.foldSeq(8, 3, rnd); assert.equal(seq.length, 3); let r = { x0: 0, y0: 0, x1: 8, y1: 8 }; seq.forEach(op => { assert.deepEqual(op.rect, r); r = S.rectAfter(op); }); assert.equal((r.x1 - r.x0) * (r.y1 - r.y0), 8); }
  assert.equal(S.foldSeq(1, 2, rnd).length, 0, 'a one square sheet cannot be folded');
});

// ---- nets ----

test('U-GE-NETS: the 11 nets of a cube are found by folding, the option is right when its shape is one of them, wrong ones fail by overlap or by a 2 by 2 block', () => {
  const bank = S.netBank();
  assert.equal(bank.nets.length, 11); assert.equal(bank.others.length, 24);
  assert.equal(S.netBank(), bank, 'cached');
  const canon = cells => { const best = []; for (const m of mats(2, false)) best.push(shape(cells.map(c => mul(m, c)))); return best.sort()[0]; };
  const netSet = new Set(bank.nets.map(canon));
  assert.equal(netSet.size, 11);
  // the cross and the long line of four are the two famous cases
  const cross = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [1, 1, 0], [1, -1, 0]];
  assert.ok(S.foldNet(cross).ok); assert.ok(netSet.has(canon(cross)));
  const line = [0, 1, 2, 3, 4, 5].map(x => [x, 0, 0]); assert.ok(!S.foldNet(line).ok); assert.ok(!netSet.has(canon(line)));
  const block = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [2, 0, 0], [3, 0, 0]]; const rb = S.foldNet(block); assert.ok(!rb.ok); assert.ok(rb.cycle);
  const l = S.foldNet([[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0], [4, 1, 0]]); assert.ok(!l.ok); assert.ok(l.dup.length >= 2);
  assert.deepEqual(S.foldNet(cross).labels.slice().sort(), [1, 2, 3, 4, 5, 6]); assert.equal(S.foldNet(cross).labels[0], 6);
  each('nets', (q, band, sub) => {
    const L = DATA.params('nets', band);
    assert.equal(q.options.length, L.options); assert.deepEqual(q.stem, []);
    const idx = q.options.map((o, i) => (netSet.has(canon(o.cells)) ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(idx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
    q.options.forEach(o => { assert.equal(o.cells.length, 6); assert.ok(E.connected(o.cells, 2)); });
    assert.equal(new Set(q.options.map(o => canon(o.cells))).size, q.options.length);
    const wrong = q.options.findIndex((o, i) => i !== q.answer), r = E.check(q, wrong);
    assert.equal(r.ok, false); assert.equal(r.why, S.foldNet(q.options[wrong].cells).cycle ? 'block' : 'overlap');
    const ex = E.explain(q); assert.equal(ex.folded.length, q.options.length);
    assert.deepEqual(ex.folded[q.answer].labels.slice().sort(), [1, 2, 3, 4, 5, 6]); assert.equal(ex.folded[q.answer].ok, true);
    assert.equal(ex.folded[wrong].ok, false);
    if (sub === 1) q.options.forEach((o, i) => { if (i !== q.answer) { const f = S.foldNet(o.cells); assert.ok(f.cycle || f.dup.length >= 4, 'easy distractors are clearly wrong'); } });
  });
});

// ---- fit ----

test('U-GE-FIT: the right piece is a turned copy of the hole, the pieces and the hole fill the board exactly, the mirror piece is a trap from b910', () => {
  const traps = { b56: 0, b78: 0 };
  each('fit', (q, band, sub) => {
    const L = DATA.params('fit', band);
    assert.equal(q.hole.length, L.hole[sub - 1]); assert.equal(q.rest.length, L.rest[sub - 1]); assert.equal(q.options.length, L.options);
    const all = new Set(q.hole.concat(q.rest).map(c => c.join(',')));
    assert.equal(all.size, q.hole.length + q.rest.length, 'no overlap');
    assert.ok(E.connected(q.hole, 2) && E.connected(q.rest, 2) && E.connected(q.hole.concat(q.rest), 2));
    const idx = q.options.map((o, i) => (oracle(q.hole, o.cells, 2, false) ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(idx, [q.answer]); assert.deepEqual(E.solve(q), [q.answer]);
    q.options.forEach(o => assert.equal(o.cells.length, q.hole.length));
    const b = q.stem[0]; assert.equal(b.t, 'board'); assert.deepEqual(b.hole, q.hole); assert.deepEqual(b.cells, q.rest);
    assert.ok(q.hole.concat(q.rest).every(c => c[0] < b.w && c[1] < b.h));
    const mirrorIdx = q.options.findIndex((o, i) => i !== q.answer && oracle(q.hole, o.cells, 2, true));
    if (mirrorIdx >= 0) { assert.ok(!['b56', 'b78'].includes(band)); assert.equal(E.check(q, mirrorIdx).why, 'mirror'); }
    else if (['b56', 'b78'].includes(band)) traps[band]++;
    const other = q.options.findIndex((o, i) => i !== q.answer && !oracle(q.hole, o.cells, 2, true));
    if (other >= 0) assert.equal(E.check(q, other).why, 'different');
    const ex = E.explain(q);
    assert.equal(shape(ex.states.length ? ex.states[ex.states.length - 1] : q.options[q.answer].cells), shape(q.hole));
    assert.equal(ex.final.cells.length, q.hole.length + q.rest.length); assert.deepEqual(ex.final.piece, q.hole);
    assert.equal(E.hint(q, 1).kind, 'tip'); assert.equal(E.hint(q, 1).n, q.hole.length);
  });
  assert.ok(traps.b56 > 0 && traps.b78 > 0);
});

// ---- hints, sessions, signatures, performance ----

test('U-GE-HINTS: every skill crosses out wrong options only, one at a time, then nothing is left', () => {
  for (const skill of ['rot2', 'mirror', 'views', 'count', 'fold', 'section', 'nets', 'fit']) {
    const q = session(skill, DATA.skillsFor('b13').includes(skill) ? 'b13' : 'b78', 2, 3).next(), crossed = [];
    const first = E.hint(q, 1); assert.ok(['line', 'tip', 'layers'].includes(first.kind), skill);
    for (let i = 0; i < q.options.length - 1; i++) { const h = E.hint(q, 2, crossed); assert.equal(h.kind, 'cross'); assert.ok(!E.solve(q).includes(h.index)); crossed.push(h.index); }
    assert.equal(E.hint(q, 2, crossed).kind, 'none');
  }
});

test('U-GE-SESSIONS: every skill is reproducible from a seed, never repeats, labels its questions and reports the level', () => {
  for (const skill of DATA.SKILLS.map(s => s.id)) {
    const band = DATA.skillsFor('b78').includes(skill) ? 'b78' : 'b910';
    const a = session(skill, band, 1, 21), b = session(skill, band, 1, 21);
    const qa = Array.from({ length: 12 }, () => a.next()), qb = Array.from({ length: 12 }, () => b.next());
    assert.deepEqual(qa, qb, skill);
    assert.equal(new Set(qa.map(q => q.sig)).size, 12, skill + ' no repeats');
    qa.forEach((q, i) => { assert.equal(q.skill, skill); assert.equal(q.id, i + 1); assert.equal(q.band, band); assert.equal(E.signature(q), q.sig); assert.ok(q.tipTopic === skill); });
    assert.equal(a.skill, skill);
  }
});

test('U-GE-SESSION-MOVES-UP: when a level has nothing new the session goes up a level instead of repeating', () => {
  const s = session('hands', 'b56', 1, 5);
  const seen = new Set(); let n = 0;
  for (let i = 0; i < 400; i++) { const q = s.next(); if (!q) break; assert.ok(!seen.has(q.sig)); seen.add(q.sig); n++; }
  assert.ok(n > 40); assert.equal(s.sub, 3);
});

test('U-GE-SKILLS-PERF: a question of any skill takes well under 60 ms', { skip: globalThis.__stryker__ ? 'instrumented code is slower' : false }, () => {
  for (const skill of ['hands', 'mirror', 'views', 'count', 'fold', 'section', 'nets', 'fit']) for (const band of offered(skill).filter((b, i) => i % 2 === 0)) {
    let best = Infinity;
    for (let batch = 0; batch < 3; batch++) {
      const s = session(skill, band, 3, 5 + batch), t0 = process.hrtime.bigint(); let n = 0;
      for (let i = 0; i < 12; i++) if (s.next()) n++;
      best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6 / Math.max(1, n));
    }
    assert.ok(best < 60, `${skill} ${band} ${best.toFixed(1)} ms`);
  }
});

test('U-GE-REGISTRY: every skill of the path is registered, an unknown skill has no question', () => {
  for (const sk of DATA.SKILLS) { const def = E.REG[sk.id]; assert.ok(def && def.make && def.solve && def.check && def.explain && def.sig && def.hint, sk.id); }
  assert.equal(E.makeQuestion(DATA, 'zzz', 'b78', 1, Rnd.seeded(1)), null);
  assert.equal(E.clampSub(7), 3); assert.equal(E.clampSub(0), 1); assert.equal(E.clampSub(2), 2);
});

// ---- mastery, spaced review, recommendation ----

test('U-GE-MASTERY: record follows the adaptive rule, keeps ten recent answers, spaces the review and reports mastery', () => {
  const t0 = 1_000_000, DAY = 86400000;
  let st = null;
  const seq = [true, true, true];
  seq.forEach((ok, i) => { st = E.record(st, ok, t0 + i); });
  assert.equal(st.sub, 2); assert.equal(st.moved, 1); assert.equal(st.answered, 3); assert.equal(st.correct, 3); assert.equal(st.box, 1);
  assert.equal(st.due, t0 + 2 + E.REVIEW_DAYS[1] * DAY);
  st = E.record(st, false, t0 + 10);
  assert.equal(st.box, 0); assert.equal(st.due, t0 + 10); assert.equal(st.sub, 2); assert.equal(st.moved, 0);
  st = E.record(st, false, t0 + 11); assert.equal(st.sub, 1); assert.equal(st.moved, -1);
  for (let i = 0; i < 30; i++) st = E.record(st, true, t0 + 100 + i);
  assert.equal(st.sub, 3); assert.equal(st.recent.length, 10); assert.ok(st.box <= E.REVIEW_DAYS.length - 1); assert.equal(st.box, E.REVIEW_DAYS.length - 1);
  assert.equal(E.mastery(st).stage, 'mastered'); assert.equal(E.mastery(st).pct, 100);
  assert.deepEqual(E.mastery(null), { stage: 'new', pct: 0, sub: 1 });
  assert.equal(E.mastery(E.record(null, true, 1)).stage, 'learning');
  const mid = E.mastery({ sub: 2, answered: 8, recent: [1, 1, 0, 1], right: 0, wrong: 0 });
  assert.equal(mid.stage, 'practising'); assert.equal(mid.pct, Math.round((1 + 0.75) / 3 * 100));
  const sloppy = Object.assign({}, st, { recent: [1, 1, 1, 0, 0, 1, 1, 1, 0, 0] });
  assert.notEqual(E.mastery(sloppy).stage, 'mastered'); assert.ok(E.mastery(sloppy).pct < 100);
  assert.ok(E.reviewDue(st, st.due + 1) && !E.reviewDue(st, st.due - 1) && !E.reviewDue(E.record(null, true, 1), 1e15));
  assert.equal(E.blankSkill().sub, 1);
});

test('U-GE-RECOMMEND: keep the last skill while it is not mastered, then a due review, then the first one not mastered, else the least recently seen', () => {
  const skills = ['hands', 'rot2', 'mirror'], now = 5e9;
  const master = (last, due) => { let st = null; for (let i = 0; i < 30; i++) st = E.record(st, true, last); return Object.assign({}, st, { due }); };
  assert.deepEqual(E.recommend({}, skills, now, null), { skill: 'hands', reason: 'next' });
  assert.deepEqual(E.recommend({}, skills, now, 'rot2'), { skill: 'rot2', reason: 'continue' });
  assert.deepEqual(E.recommend({}, skills, now, 'zzz'), { skill: 'hands', reason: 'next' });
  const prog = { hands: master(1000, now + 1), rot2: master(2000, now - 5) };
  assert.deepEqual(E.recommend(prog, skills, now, 'hands'), { skill: 'rot2', reason: 'review' }, 'last is mastered, rot2 is due');
  assert.deepEqual(E.recommend({ hands: master(1000, now + 1), rot2: master(2000, now + 1) }, skills, now, null), { skill: 'mirror', reason: 'next' });
  const all = { hands: master(300, now + 1), rot2: master(100, now + 1), mirror: master(200, now + 1) };
  assert.deepEqual(E.recommend(all, skills, now, null), { skill: 'rot2', reason: 'again' });
  assert.deepEqual(E.recommend(null, skills, now, null), { skill: 'hands', reason: 'next' });
  assert.equal(E.recommend({}, [], now, null), null);
  assert.equal(E.recommend({ hands: master(1, now - 9), rot2: master(1, now - 99) }, skills, now, null).skill, 'rot2', 'the oldest due review first');
});

// ---- drawing ----

test('U-GE-DRAW: every picture type is valid SVG text, described or hidden, with no NaN, and boards and sheets draw what they are told', () => {
  const pics = [
    { t: 'flat', cells: [[0, 0, 0], [1, 0, 0]] }, { t: 'iso', cells: [[0, 0, 0], [0, 0, 1]], hi: [0] }, { t: 'num', n: 12 },
    { t: 'board', w: 3, h: 2, cells: [[0, 0, 0], [1, 0, 0]], hole: [[2, 0, 0]] }, { t: 'board', w: 3, h: 2, cells: [[0, 0, 0], [1, 0, 0], [2, 0, 0]], piece: [[2, 0, 0]] },
    { t: 'holes', n: 4, holes: [[0, 0], [3, 3]] }, { t: 'holes', n: 8, holes: [] },
    { t: 'fold', n: 4, rect: { x0: 0, y0: 0, x1: 4, y1: 4 }, crease: { axis: 'V', side: 'R' }, holes: [] }, { t: 'fold', n: 4, rect: { x0: 0, y0: 0, x1: 4, y1: 4 }, crease: { axis: 'V', side: 'L' }, holes: [] },
    { t: 'fold', n: 8, rect: { x0: 0, y0: 0, x1: 8, y1: 4 }, crease: { axis: 'H', side: 'B' }, holes: [[1, 1]] }, { t: 'fold', n: 8, rect: { x0: 0, y0: 4, x1: 8, y1: 8 }, crease: { axis: 'H', side: 'T' }, holes: [] },
    { t: 'fold', n: 4, rect: { x0: 0, y0: 0, x1: 2, y1: 4 }, crease: null, holes: [[0, 0]] },
    { t: 'net', cells: [[0, 0, 0], [1, 0, 0]], labels: [6, 3], dup: [1] }, { t: 'net', cells: [[0, 0, 0]] },
  ];
  for (const p of pics) {
    const hidden = D.svg(p, {}), shown = D.svg(p, { label: 'a "b" <c>' });
    assert.ok(hidden.startsWith('<svg') && hidden.endsWith('</svg>'), p.t); assert.ok(hidden.includes('aria-hidden="true"'));
    assert.ok(shown.includes('role="img"') && shown.includes('aria-label="a &quot;b&quot; &lt;c&gt;"'));
    assert.ok(!/NaN|undefined|Infinity/.test(hidden + shown), p.t + ' ' + hidden);
    assert.ok(/viewBox="0 0 [\d.]+ [\d.]+"/.test(hidden));
  }
  assert.equal(D.svg({ t: 'zzz' }, {}), '');
  assert.ok(D.svg({ t: 'num', n: 7 }, {}).includes('>7<'));
  assert.equal((D.svg({ t: 'holes', n: 4, holes: [[0, 0], [3, 3]] }, {}).match(/<circle/g) || []).length, 2);
  assert.equal((D.svg({ t: 'board', w: 3, h: 2, cells: [[0, 0, 0]], hole: [[1, 0, 0], [2, 0, 0]] }, {}).match(/stroke-dasharray="4 3"/g) || []).length, 2);
  assert.ok(D.svg({ t: 'fold', n: 4, rect: { x0: 0, y0: 0, x1: 4, y1: 4 }, crease: { axis: 'V', side: 'R' }, holes: [] }, {}).includes('stroke-dasharray="5 3"'), 'creases are dashed');
  assert.ok(D.svg({ t: 'net', cells: [[0, 0, 0], [1, 0, 0]], labels: [6, 3], dup: [] }, {}).includes('>6<'));
  assert.ok(D.svg({ t: 'iso', cells: [[0, 0, 0]], hi: [0] }, {}).includes('#dc2626'));
  assert.ok(D.svg({ t: 'flat', cells: [[0, 0, 0], [1, 0, 0]], hi: [1] }, {}).includes('#dc2626'), 'flat figures outline their cells too');
  assert.ok(!D.svg({ t: 'flat', cells: [[0, 0, 0]] }, {}).includes('#dc2626'));
  assert.ok(D.svg({ t: 'flat', cells: [[0, 0, 0]] }, { color: '#112233', mark: 'dot' }).includes('circle'));
});

// ---- i18n of the new skills ----

test('U-GE-I18N-SKILLS: descriptions of every picture type and the fold sentence exist in the three languages', () => {
  const fig = (cells, dim) => I.describe('es', E.describe(cells, dim));
  const cases = [
    [{ t: 'flat', cells: [[0, 0, 0], [1, 0, 0]] }, /Figura de 2 cuadrados/], [{ t: 'iso', cells: [[0, 0, 0], [0, 0, 1]] }, /Capa 1/], [{ t: 'num', n: 9 }, /^9$/],
    [{ t: 'board', w: 3, h: 2, cells: [[0, 0, 0]], hole: [[1, 0, 0]] }, /Hueco: fila 1 columna 2/], [{ t: 'board', w: 3, h: 2, cells: [[0, 0, 0]] }, /Tablero de 3 por 2/],
    [{ t: 'holes', n: 4, holes: [[1, 2]] }, /1 agujeros en: fila 3 columna 2/], [{ t: 'holes', n: 4, holes: [] }, /sin agujeros/],
    [{ t: 'fold', n: 4, rect: { x0: 0, y0: 0, x1: 2, y1: 4 }, holes: [[0, 0]] }, /2 por 4\. Agujeros en/], [{ t: 'fold', n: 4, rect: { x0: 0, y0: 0, x1: 2, y1: 4 }, holes: [] }, /2 por 4\.$/],
    [{ t: 'net', cells: [[0, 0, 0], [1, 0, 0]] }, /Red de seis cuadrados/],
  ];
  for (const [p, re] of cases) { assert.match(I.describePic('es', p, fig), re); for (const l of ['en', 'eu']) { const text = I.describePic(l, p, (c, d) => I.describe(l, E.describe(c, d))); assert.ok(text.length > 0 && !/\{/.test(text), l + ' ' + p.t); } }
  assert.equal(I.describePic('es', { t: 'zzz' }, fig), '');
  assert.equal(I.foldText('es', [{ axis: 'V', side: 'R' }, { axis: 'H', side: 'T' }]), 'Dobla la mitad derecha sobre la izquierda, luego la mitad de arriba hacia abajo.');
  assert.equal(I.foldText('en', [{ axis: 'V', side: 'L' }]), 'Fold the left half over the right.');
  assert.equal(I.posList('es', []), 'ninguna'); assert.equal(I.posList('es', [[1, 1], [0, 0]]), 'fila 1 columna 1; fila 2 columna 2');
  assert.equal(I.steps('es', 2, []), 'ya está igual');
  for (const l of I.LANGS) for (const sk of DATA.SKILLS) { assert.ok(!LONG_DASH.test(I.t(l, 'L_' + sk.id + '_b'))); assert.ok(I.t(l, 'tip_' + sk.id).length > 20); }
  const html = fs.readFileSync(path.join(root, 'giraEncaja-EFC/index.html'), 'utf8');
  for (const f of ['skills.js', 'draw.js', 'engine.js', 'data.js', 'i18n.js', 'game.js']) assert.ok(html.includes(`<script src="${f}">`), f);
  assert.ok(html.indexOf('engine.js') < html.indexOf('skills.js'));
});

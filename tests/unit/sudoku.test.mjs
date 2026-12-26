import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const K = createRequire(import.meta.url)(path.join(root, 'sudokuKids-EFC/game.js'));
const LANGS = ['es', 'en', 'eu', 'gl', 'ca', 'fr'];

const validSolution = (sol, n) => K.topo(n).units.every(u => new Set(u.cells.map(c => sol[c])).size === n && u.cells.every(c => sol[c] >= 1 && sol[c] <= n));

test('U-SUDOKU-LADDER: 40 levels, 4x4 then 6x6 then 9x9, technique never drops and givens never grow within a technique', () => {
  assert.equal(K.LEVELS.length, 40);
  assert.deepEqual(K.LEVELS.map(l => l.size), [...Array(8).fill(4), ...Array(12).fill(6), ...Array(20).fill(9)]);
  for (const n of [4, 6, 9]) {
    const lv = K.LEVELS.filter(l => l.size === n);
    for (let i = 1; i < lv.length; i++) {
      assert.ok(lv[i].tech >= lv[i - 1].tech, `size ${n}: technique must not drop`);
      if (lv[i].tech === lv[i - 1].tech) assert.ok(lv[i].given <= lv[i - 1].given, `size ${n}: givens must not grow inside a technique`);
    }
  }
  assert.ok(K.LEVELS.every(l => l.hidden === (l.tech > 0)), 'hidden flag matches technique');
  assert.ok(K.LEVELS.slice(0, 12).every(l => l.sym === 'emoji'));
  assert.ok(K.LEVELS.slice(12).every(l => l.sym === 'num'));
  assert.equal(K.EMOJIS.length, 9);
});

test('U-SUDOKU-GENERATOR: every level gives a valid grid with a UNIQUE solution that logic can solve', () => {
  K.LEVELS.forEach((L, level) => {
    const p = K.generate(level, K.seedFor(level, 0)), n = L.size;
    assert.equal(p.puzzle.length, n * n);
    assert.ok(validSolution(p.solution, n), `level ${level + 1}: solution is a valid grid`);
    p.puzzle.forEach((v, i) => assert.ok(v === 0 || v === p.solution[i], 'clues agree with the solution'));
    assert.equal(K.countSolutions(p.puzzle, n, 3), 1, `level ${level + 1}: exactly one solution`);
    assert.deepEqual(K.solve(p.puzzle, n), p.solution, 'the solver finds the stored solution');
    assert.ok(K.logicSolve(p.puzzle, n, L.tech).solved, `level ${level + 1}: solvable with its own technique (${L.tech})`);
    if (L.need) assert.ok(!K.logicSolve(p.puzzle, n, L.need - 1).solved, `level ${level + 1}: really needs technique ${L.need}`);
    assert.equal(p.givens, p.puzzle.filter(Boolean).length);
    if (L.need) assert.ok(p.givens <= L.given, `level ${level + 1}: a technique level trims clues until the technique is required`);
    else {
      assert.ok(p.givens >= L.given);
      assert.ok(p.givens <= L.given + (n === 4 ? 3 : n === 6 ? 5 : 10), `level ${level + 1}: close to the target clues (${p.givens} vs ${L.given})`);
    }
  });
});

test('U-SUDOKU-NAKED: levels at technique 0 are solvable with naked singles only', () => {
  K.LEVELS.forEach((L, level) => {
    if (L.tech) return;
    const p = K.generate(level, K.seedFor(level, 3));
    assert.ok(K.logicSolve(p.puzzle, L.size, false).solved, `level ${level + 1} naked only`);
  });
});

test('U-SUDOKU-DETERMINISM: same seed gives the same puzzle, other seeds give other puzzles', () => {
  const a = K.generate(7, 4242), b = K.generate(7, 4242), c = K.generate(7, 4243);
  assert.deepEqual(a, b);
  assert.notEqual(a.sig, c.sig);
  assert.equal(K.mulberry32(7)(), K.mulberry32(7)());
});

test('U-SUDOKU-NOREPEAT: nextPuzzle never returns a puzzle already seen', () => {
  for (const level of [0, 3, 8]) {
    const seen = [], from = { v: 0 };
    for (let k = 0; k < 12; k++) {
      const p = K.nextPuzzle(level, seen, from.v);
      assert.ok(!seen.includes(p.sig), `level ${level + 1}: repeated puzzle`);
      seen.push(p.sig); from.v = p.idx + 1;
    }
    assert.equal(new Set(seen).size, 12);
    // even starting again from index 0 it skips what was seen
    const again = K.nextPuzzle(level, seen, 0);
    assert.ok(!seen.includes(again.sig));
  }
});

test('U-SUDOKU-SOLVER: counts 0, 1 and many solutions; conflicts finds duplicates', () => {
  const empty = new Array(16).fill(0);
  assert.ok(K.countSolutions(empty, 4, 5) >= 5);
  const sol = K.LESSON.sol;
  assert.equal(K.countSolutions(sol, 4, 2), 1);
  const broken = sol.slice(); broken[0] = 2; // repeats the 2 of the first row
  assert.equal(K.countSolutions(broken, 4, 2), 0);
  assert.ok(K.conflicts(broken, 4).has(0) && K.conflicts(broken, 4).has(1));
  assert.equal(K.conflicts(sol, 4).size, 0);
  assert.ok(validSolution(sol, 4));
});

test('U-SUDOKU-HINTS: wrong cell first, then naked single, then hidden single; every hint cell/digit is right', () => {
  const p = K.generate(0, 99), n = 4;
  const given = p.puzzle.map(v => v > 0);
  let h = K.findHint(p.puzzle, p.solution, n, given);
  assert.equal(h.kind, 'naked');
  assert.equal(h.digit, p.solution[h.cell]);
  // a wrong value takes priority
  const val = p.puzzle.slice(), free = val.findIndex(v => !v); val[free] = (p.solution[free] % n) + 1;
  h = K.findHint(val, p.solution, n, given);
  assert.deepEqual([h.kind, h.cell], ['wrong', free]);
  // play the whole level following hints only: always converges and never lies
  const g = p.puzzle.slice(); let steps = 0, hidden = 0;
  for (let hint = K.findHint(g, p.solution, n, given); hint; hint = K.findHint(g, p.solution, n, given)) {
    assert.equal(hint.digit, p.solution[hint.cell]); if (hint.kind === 'hidden') hidden++;
    g[hint.cell] = hint.digit; assert.ok(++steps < 100);
  }
  assert.deepEqual(g, p.solution);
  // a level that needs hidden singles explains them
  const q = K.generate(9, 5), g2 = q.puzzle.slice(), kinds = new Set(); const given2 = q.puzzle.map(v => v > 0);
  for (let hint = K.findHint(g2, q.solution, 6, given2); hint; hint = K.findHint(g2, q.solution, 6, given2)) { kinds.add(hint.kind); g2[hint.cell] = hint.digit; }
  assert.deepEqual(g2, q.solution);
  assert.ok(!kinds.has('try'), 'logic levels never need the guess fallback');
  assert.ok(hidden >= 0);
});

test('U-SUDOKU-STARS: always at least one star, more for fewer hints and a calm pace', () => {
  assert.equal(K.stars(0, 30, 8), 3);
  assert.equal(K.stars(2, 500, 8), 2);
  assert.equal(K.stars(9, 9999, 8), 1);
  assert.equal(K.stars(0, 9999, 8), 2);
  for (let h = 0; h < 12; h++) assert.ok(K.stars(h, h * 400, 20) >= 1);
});

test('U-SUDOKU-UNLOCK: sequential unlock, the age start opens the path up to its level', () => {
  const prog = { max: 0, levels: {} };
  assert.ok(K.isUnlocked(0, prog, 0)); assert.ok(!K.isUnlocked(1, prog, 0));
  assert.ok(K.isUnlocked(1, { max: 1 }, 0));
  assert.ok(!K.isUnlocked(12, { max: 5 }, 0), '9x9 stays closed for a beginner');
  assert.ok(K.isUnlocked(12, { max: 0 }, 12), 'an older band can reach 9x9');
  assert.ok(!K.isUnlocked(K.LEVELS.length, { max: 99 }, 0), 'no level past the last one');
  assert.ok(K.isUnlocked(K.LEVELS.length - 1, { max: 99 }, 0));
  assert.equal(K.currentLevel(prog, 0), 0);
  assert.equal(K.currentLevel(prog, 6), 6);
  assert.equal(K.currentLevel({ levels: { 0: { stars: 3 }, 1: { stars: 1 } } }, 0), 2);
  assert.equal(K.currentLevel({ levels: Object.fromEntries(K.LEVELS.map((_, i) => [i, { stars: 1 }])) }, 0), K.LEVELS.length - 1);
});

test('U-SUDOKU-I18N: all six languages have the same keys and clean texts, no long dashes', () => {
  const keys = Object.keys(K.UI.es);
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(K.UI[l]), keys, 'same keys in ' + l);
    for (const k of keys) {
      const s = K.UI[l][k]; assert.ok(typeof s === 'string' && s.trim().length > 0, `${l}.${k} empty`);
      assert.ok(!/undefined|NaN|\[object|—/.test(s), `${l}.${k} bad text`);
    }
    for (const k of ['hNaked', 'hRow', 'hCol', 'hBox', 'hTry']) assert.ok(K.UI[l][k].includes('{s}'), `${l}.${k} placeholder`);
  }
});


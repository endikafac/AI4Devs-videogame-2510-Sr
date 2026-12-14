import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function loadPF(store = {}) {
  const ctx = {
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    PlatformI18n: { t: k => k },
    console
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('platform/firestore.js') + ';this.PF = PlatformFirestore;', ctx);
  return ctx.PF;
}

function allFinite(o, p = '') {
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0, `${p}${k} = ${v}`);
    else if (v && typeof v === 'object' && !Array.isArray(v)) allFinite(v, `${p}${k}.`);
  }
}

// ---- NaN guard --------------------------------------------------------------------------------------------
test('U-SAFE-NAN: a result without numbers never stores NaN or Infinity', async () => {
  const PF = loadPF();
  const { stats } = await PF.updateGameStats('u1', 'memory', { operation: 'x' });
  allFinite(stats);
  assert.equal(stats.totalGames, 1);
  assert.equal(stats.totalCorrect, 0);
  assert.equal(stats.byLevel.level_1.bestTime, 0);
});

test('U-SAFE-NAN: strings, negatives and Infinity are coerced to finite non-negative numbers', async () => {
  const PF = loadPF();
  const { stats } = await PF.updateGameStats('u1', 'memory', {
    operation: 'x', correctAnswers: '7', totalAttempts: -3, elapsedSeconds: Infinity, bestStreak: NaN, totalQuestions: undefined, level: 'abc'
  });
  allFinite(stats);
  assert.equal(stats.totalCorrect, 7);
  assert.equal(stats.totalAttempts, 0);
  assert.equal(stats.totalTime, 0);
});

test('U-SAFE-NAN: valid numbers are kept as they are', async () => {
  const PF = loadPF();
  const { stats } = await PF.updateGameStats('u1', 'memory', {
    operation: 'x', correctAnswers: 8, totalAttempts: 10, totalQuestions: 10, elapsedSeconds: 42, bestStreak: 5, level: 2
  });
  assert.equal(stats.totalCorrect, 8);
  assert.equal(stats.totalAttempts, 10);
  assert.equal(stats.totalTime, 42);
  assert.equal(stats.bestStreak, 5);
  assert.equal(stats.byLevel.level_2.bestTime, 42);
});

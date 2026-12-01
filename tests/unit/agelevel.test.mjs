import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const FILE = path.join(root, 'platform/agelevel.js');
const SUDOKU_LEVELS = 20;

// Loads the UMD file as a browser would: `module` undefined, `self` = a fake window.
function load(win) {
  const code = fs.readFileSync(FILE, 'utf8');
  return new Function('self', 'module', code + '\nreturn self.AgeLevel;')(win, undefined);
}
const store = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

test('U-AGELEVEL: API shape, bands and start levels that never go down with age', () => {
  const A = createRequire(import.meta.url)(FILE);
  assert.deepEqual(A.BANDS, ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult']);
  for (const f of ['get', 'set', 'ask', 'ensure', 'startLevel']) assert.equal(typeof A[f], 'function', f);
  for (const game of ['sudoku', 'nonogram', 'crossword', 'wordsearch']) {
    const t = A._start[game];
    assert.equal(t.length, 6, game);
    assert.equal(t[0], 0);
    for (let i = 1; i < 6; i++) assert.ok(t[i] >= t[i - 1], game + ' monotonic');
  }
  assert.ok(A._start.sudoku.every(i => i < SUDOKU_LEVELS));
  assert.ok(A._start.sudoku[2] >= 6 && A._start.sudoku[2] < 12, '6x6 from 9-10');
  assert.ok(A._start.sudoku[4] >= 12 && A._start.sudoku[5] >= 12, '9x9 only for the oldest bands');
  // no window: harmless
  assert.equal(A.get(), null);
  assert.equal(A.set('b78'), false);
  assert.equal(A.startLevel('sudoku'), 0);
  assert.equal(A.startLevel('nobody'), 0);
  assert.doesNotThrow(() => A.ask(() => {}));
});

test('U-AGELEVEL-STORE: set/get per owner, rejects bad bands, reuses the Lectura band, no leaks between profiles', () => {
  const ls = store(), win = { localStorage: ls, PlatformAuth: { currentUser: null } };
  const A = load(win);
  assert.equal(A.get(), null);
  assert.equal(A.set('nope'), false);
  assert.equal(A.set('b910'), true);
  assert.equal(ls.m.gh_age_guest, 'b910');
  assert.equal(A.get(), 'b910');
  assert.equal(A.startLevel('sudoku'), A._start.sudoku[2]);
  let got = null; A.ensure(b => { got = b; });
  assert.equal(got, 'b910', 'known band: ensure answers at once, no modal');

  win.PlatformAuth.currentUser = { uid: 'u1' }; win.PlatformFirestore = { _pid: () => 'p9' };
  assert.equal(A.get(), null, 'another profile starts unknown');
  ls.m.reading_u1_p9 = JSON.stringify({ band: 'b1112' });
  assert.equal(A.get(), 'b1112', 'band already stored by Lectura is reused');
  assert.equal(A.set('b13'), true);
  assert.equal(ls.m.gh_age_u1_p9, 'b13');
  assert.equal(A.get(), 'b13', 'own key wins over Lectura');
  win.PlatformFirestore = { _pid: () => 'p2' };
  assert.equal(A.get(), null);
  win.PlatformFirestore = { _pid: () => { throw new Error('no player'); } };
  assert.equal(A.set('adult'), true); assert.equal(ls.m.gh_age_u1, 'adult');
});

test('U-AGELEVEL-TEXT: the question exists in six languages, short and clean', () => {
  const A = createRequire(import.meta.url)(FILE);
  for (const l of ['es', 'en', 'eu', 'gl', 'ca', 'fr']) {
    const t = A.TXT[l]; assert.ok(t && t.q.length > 8 && t.s.length > 20 && t.yrs, l);
    assert.ok(!/undefined|—/.test(t.q + t.s), l);
  }
  assert.match(A.TXT.es.q, /Cuántos años tienes/);
});

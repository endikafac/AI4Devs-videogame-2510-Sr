// Pixel Detective (nonogram-EFC): clue generation, line solver, uniqueness of every picture, hints, ladder,
// no-repeat picture choice, progress model, level choice from the age band (stub of window.AgeLevel) and the six-language labels.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const E = require(path.join(root, 'nonogram-EFC/engine.js'));
const D = require(path.join(root, 'nonogram-EFC/pictures.js'));
const PICS = D.pics;
const LANGS = ['es', 'en', 'eu', 'gl', 'ca', 'fr'];
const mask = p => E.maskOf(p.rows);

function loadGame(ageStub) {
  const sandbox = { NonogramEngine: E, NG_PICS: PICS, NG_PALETTE: D.palette, Dyn: {}, console, setTimeout, clearTimeout };
  sandbox.window = sandbox; sandbox.localStorage = { getItem: () => null, setItem() {} };
  if (ageStub) sandbox.AgeLevel = ageStub;
  vm.createContext(sandbox);
  return vm.runInContext(fs.readFileSync(path.join(root, 'nonogram-EFC/game.js'), 'utf8') + '\n;NonogramGame', sandbox);
}

// ------------------------------------------------------------ clues and line solver
test('U-NONO-CLUES: clues of a grid, empty lines have no clue, transposition', () => {
  assert.deepEqual(E.runsOf([1, 1, 0, 1, 0]), [2, 1]);
  assert.deepEqual(E.runsOf([0, 0, 0]), []);
  assert.deepEqual(E.runsOf([1, 1, 1]), [3]);
  const heart = PICS.find(p => p.id === 'heart');
  const c = E.cluesOf(mask(heart));
  assert.deepEqual(c.rows, [[1, 1], [5], [5], [3], [1]]);
  assert.deepEqual(c.cols, [[2], [4], [4], [4], [2]]);
  assert.deepEqual(E.transpose([[1, 2, 3], [4, 5, 6]]), [[1, 4], [2, 5], [3, 6]]);
});

test('U-NONO-LINE: the line solver finds forced cells and detects contradictions', () => {
  assert.deepEqual(E.solveLine([5], [-1, -1, -1, -1, -1]), [1, 1, 1, 1, 1]);
  assert.deepEqual(E.solveLine([], [-1, -1, -1]), [0, 0, 0]);
  assert.deepEqual(E.solveLine([3], [-1, -1, -1, -1, -1]), [-1, -1, 1, -1, -1]);
  assert.deepEqual(E.solveLine([4], [-1, -1, -1, -1, -1]), [-1, 1, 1, 1, -1]);
  assert.deepEqual(E.solveLine([2, 1], [-1, -1, -1, -1]), [1, 1, 0, 1]);
  assert.deepEqual(E.solveLine([2], [1, -1, -1, -1]), [1, 1, 0, 0]);
  assert.equal(E.solveLine([3], [1, 0, -1, -1, -1]), null);
  assert.equal(E.solveLine([2, 2], [-1, -1, -1]), null);
  assert.equal(E.arrangements([2, 1], [-1, -1, -1, -1, -1]).length, 3);
});

test('U-NONO-UNIQUE: a counter-example with two solutions is detected as multiple', () => {
  const two = E.analyse([[1, 0], [0, 1]]);
  assert.equal(two.status, 'multiple');
  assert.equal(E.countSolutions([[1], [1]], [[1], [1]], 5).count, 2);
  assert.equal(E.analyse([[1, 1], [1, 1]]).status, 'logic');
  assert.equal(E.countSolutions([[3], [3], [3]], [[1], [1], [1]], 2).count, 0);
});

// ------------------------------------------------------------ the catalogue
test('U-NONO-PICTURES: about 40 pictures, well formed, all six names, interests covered', () => {
  assert.ok(PICS.length >= 40 && PICS.length <= 44, 'about 40 pictures, got ' + PICS.length);
  const ids = new Set();
  for (const p of PICS) {
    assert.ok(!ids.has(p.id), 'unique id ' + p.id); ids.add(p.id);
    assert.ok(E.SIZES.includes(p.size), p.id + ' size');
    assert.equal(p.rows.length, p.size, p.id + ' rows');
    for (const r of p.rows) { assert.equal(r.length, p.size, p.id + ' row width'); for (const ch of r) assert.ok(ch === '.' || D.palette[ch], p.id + ' colour ' + ch); }
    assert.ok(p.lv >= 1 && p.lv <= E.PER_SIZE, p.id + ' lv');
    const names = p.n.split('|'); assert.equal(names.length, 6, p.id + ' six names'); names.forEach(x => { assert.ok(x.trim().length > 0); assert.ok(!/[—–]/.test(x), 'no dashes'); });
    const filled = p.rows.join('').replace(/\./g, '').length; assert.ok(filled >= 8, p.id + ' has enough cells');
  }
  const themes = new Set(PICS.map(p => p.theme));
  for (const th of ['animals', 'dinosaurs', 'space', 'sports', 'vehicles', 'food', 'music', 'nature', 'robots', 'magic']) assert.ok(themes.has(th), 'theme ' + th);
});

test('U-NONO-SOLVER: every picture is solved by line logic alone, so its solution is unique', () => {
  for (const p of PICS) {
    const m = mask(p), a = E.analyse(m);
    assert.equal(a.status, 'logic', p.id + ' status ' + a.status);
    const r = E.propagate(a.clues.rows, a.clues.cols);
    assert.deepEqual(r.grid, m, p.id + ' solved grid equals the picture');
    assert.equal(E.countSolutions(a.clues.rows, a.clues.cols, 2).count, 1, p.id + ' exactly one solution');
  }
});

// ------------------------------------------------------------ ladder
test('U-NONO-LADDER: 40 levels, 5x5, 8x8, 10x10, 12x12, 15x15; hand drawn up to 10x10, generated beyond', () => {
  assert.equal(E.LEVELS, 40);
  assert.deepEqual([1, 8, 9, 16, 17, 24, 25, 32, 33, 40].map(l => E.levelInfo(l).size), [5, 5, 8, 8, 10, 10, 12, 12, 15, 15]);
  assert.deepEqual([1, 8, 9, 16, 17, 24, 25, 40].map(l => E.levelInfo(l).rank), [1, 8, 1, 8, 1, 8, 1, 8]);
  for (let l = 1; l <= E.LEVELS; l++) {
    const info = E.levelInfo(l);
    if (l <= 24) { assert.equal(info.generated, false); assert.ok(PICS.some(p => p.size === info.size && p.lv === info.rank), 'level ' + l + ' has a picture of its own'); }
    else { assert.equal(info.generated, true); assert.ok(E.DIFF_IDS.includes(info.diff)); }
  }
  const order = [25, 27, 30, 32].map(l => E.DIFF_IDS.indexOf(E.levelInfo(l).diff)); assert.deepEqual(order, [...order].sort((a, b) => a - b), 'difficulty grows with the level');
  assert.equal(E.levelInfo(0).level, 1); assert.equal(E.levelInfo(99).level, 40);
});

test('U-NONO-NOREPEAT: a profile never gets the same picture twice while others exist in the size', () => {
  for (const size of E.SIZES.slice(0, 3)) {
    const pool = PICS.filter(p => p.size === size), seen = [];
    const lv0 = (E.SIZES.indexOf(size)) * E.PER_SIZE + 1;
    for (let i = 0; i < pool.length; i++) {
      const pick = E.pickPicture(PICS, lv0 + (i % E.PER_SIZE), seen, () => 0.3);
      assert.equal(pick.repeat, false, size + ' pick ' + i);
      assert.ok(!seen.includes(pick.pic.id), 'repeat of ' + pick.pic.id);
      assert.equal(pick.pic.size, size);
      seen.push(pick.pic.id);
    }
    const last = E.pickPicture(PICS, lv0, seen, () => 0.3);
    assert.equal(last.repeat, true, 'only when everything has been seen');
    assert.ok(pool.some(p => p.id === last.pic.id), 'repeat stays inside the size');
  }
});

test('U-NONO-NOREPEAT2: replaying one level walks through its pool first, then the nearest pictures', () => {
  const lvl = 1, rank = E.levelInfo(lvl).rank, pool = PICS.filter(p => p.size === 5 && p.lv === rank), seen = [];
  const got = [];
  for (let i = 0; i < pool.length; i++) { const pk = E.pickPicture(PICS, lvl, seen, Math.random); assert.ok(pool.includes(pk.pic), 'own pool first'); got.push(pk.pic.id); seen.push(pk.pic.id); }
  assert.equal(new Set(got).size, pool.length);
  const more = E.pickPicture(PICS, lvl, seen, Math.random);
  assert.equal(more.repeat, false); assert.ok(!seen.includes(more.pic.id)); assert.equal(more.pic.size, 5);
});

// ------------------------------------------------------------ hints
test('U-NONO-HINT: hints give a reason, never build on mistakes and finish every picture', () => {
  for (const p of PICS) {
    const m = mask(p), cl = E.cluesOf(m), n = p.size;
    const st = E.blank(n, n);
    for (let guard = 0; guard < n * n + 2; guard++) {
      const h = E.hint(st, cl.rows, cl.cols, m);
      if (!h) break;
      assert.ok(['zero', 'full', 'overlap', 'complete', 'logic', 'reveal'].includes(h.reason.kind), 'kind ' + h.reason.kind);
      assert.equal(h.v, m[h.r][h.c] ? 1 : 0, p.id + ' hint is right');
      assert.equal(st[h.r][h.c] === (m[h.r][h.c] ? 1 : 0), false, 'hint targets an undecided or wrong cell');
      st[h.r][h.c] = h.v;
      if (E.isSolved(st, cl.rows, cl.cols)) break;
    }
    assert.equal(E.isSolved(st, cl.rows, cl.cols), true, p.id + ' solved by following hints');
  }
});

test('U-NONO-HINT2: the explanation kinds match the situation', () => {
  const full = E.reasonFor([2, 1], [-1, -1, -1, -1], 0, 1); assert.equal(full.kind, 'full');
  const ov = E.reasonFor([4], [-1, -1, -1, -1, -1], 2, 1); assert.deepEqual([ov.kind, ov.run, ov.slack, ov.n], ['overlap', 4, 1, 5]);
  const zero = E.reasonFor([], [-1, -1, -1], 1, 0); assert.equal(zero.kind, 'zero');
  const comp = E.reasonFor([2], [1, 1, -1, -1], 2, 0); assert.equal(comp.kind, 'complete');
  // a wrong filled cell is ignored by the hint
  const m = [[1, 1, 0], [0, 0, 0], [0, 0, 0]], cl = E.cluesOf(m), st = E.blank(3, 3); st[1][1] = 1;
  const h = E.hint(st, cl.rows, cl.cols, m); assert.ok(h && !(h.r === 1 && h.c === 1 && h.v === 1));
  assert.deepEqual(E.wrongCells(st, m), [[1, 1]]);
});

test('U-NONO-WIN: any grid that shows every clue wins, partial or wrong grids do not', () => {
  const heart = PICS.find(p => p.id === 'heart'), m = mask(heart), cl = E.cluesOf(m);
  const st = m.map(r => r.map(v => (v ? 1 : 0)));
  assert.equal(E.isSolved(st, cl.rows, cl.cols), true);
  const unknown = m.map(r => r.map(v => (v ? 1 : -1)));
  assert.equal(E.isSolved(unknown, cl.rows, cl.cols), true, 'undecided cells count as empty');
  st[0][0] = 1; assert.equal(E.isSolved(st, cl.rows, cl.cols), false);
  assert.equal(E.lineDone([1, 1, 0, 1, -1], [2, 1]), true);
  assert.equal(E.lineDone([1, 0, 0, 1, -1], [2, 1]), false);
});

// ------------------------------------------------------------ progress
test('U-NONO-PROGRESS: unlock after finishing, start level from the age, stars, album, sanitize', () => {
  const p = E.blankProgress();
  assert.equal(E.isUnlocked(p, 1, 0), true); assert.equal(E.isUnlocked(p, 2, 0), false); assert.equal(E.highestUnlocked(p, 0), 1);
  E.complete(p, 1, 'apple', 3);
  assert.equal(E.isUnlocked(p, 2, 0), true); assert.equal(E.isUnlocked(p, 3, 0), false);
  assert.deepEqual(p.levels[1], { stars: 3 }); assert.deepEqual(p.album.apple, { stars: 3 }); assert.deepEqual(p.seen, ['apple']);
  E.complete(p, 1, 'apple', 1); assert.equal(p.levels[1].stars, 3, 'stars never go down'); assert.deepEqual(p.seen, ['apple']);
  // age start: every level up to the start is open although nothing was played, and the one after it needs a win
  const q = E.blankProgress();
  assert.equal(E.highestUnlocked(q, 8), 9); assert.equal(E.isUnlocked(q, 9, 8), true); assert.equal(E.isUnlocked(q, 10, 8), false); assert.equal(E.isUnlocked(q, 1, 8), true);
  E.complete(q, 9, 'cat8', 2); assert.equal(E.isUnlocked(q, 10, 8), true);
  assert.equal(E.isUnlocked(q, 41, 8), false); assert.equal(E.isUnlocked(q, 0, 8), false);
  assert.equal(E.starsFor(0, 0), 3); assert.equal(E.starsFor(1, 1), 3); assert.equal(E.starsFor(3, 0), 2); assert.equal(E.starsFor(9, 9), 1);
  const dirty = E.sanitize({ levels: { 1: { stars: 9 }, 99: { stars: 1 }, x: 5 }, seen: ['a', 5, 'b'], album: { apple: { stars: 0 } }, learned: 'yes', xp: -4, last: 500 });
  assert.deepEqual(dirty.levels, { 1: { stars: 3 } }); assert.deepEqual(dirty.seen, ['a', 'b']); assert.equal(dirty.album.apple.stars, 1);
  assert.equal(dirty.learned, true); assert.equal(dirty.xp, 0); assert.equal(dirty.last, 40);
  assert.deepEqual(E.sanitize(null), E.blankProgress()); assert.deepEqual(E.sanitize('junk'), E.blankProgress());
});

// ------------------------------------------------------------ level choice from the age band (stub)
test('U-NONO-AGE: the game starts at the level AgeLevel recommends and falls back to the easiest one', () => {
  const START = [0, 2, 5, 8, 11, 14], BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
  BANDS.forEach((band, i) => {
    const g = loadGame({ BANDS, get: () => band, startLevel: game => (game === 'nonogram' ? START[i] : 0) });
    assert.equal(g.ageStart(), START[i]); assert.equal(g.curLevel(), START[i] + 1, band);
  });
  assert.equal(loadGame(null).ageStart(), 0); assert.equal(loadGame(null).curLevel(), 1, 'no AgeLevel: easiest');
  assert.equal(loadGame({ startLevel: () => { throw new Error('x'); } }).curLevel(), 1, 'a failing AgeLevel falls back');
  assert.equal(loadGame({ startLevel: () => 999 }).curLevel(), 40, 'out of range is clamped');
  // finishing the start level moves the suggestion on
  const g = loadGame({ get: () => 'b910', startLevel: () => 5 });
  g.state.prog.levels[6] = { stars: 2 }; assert.equal(g.curLevel(), 7);
});

// ------------------------------------------------------------ labels
test('U-NONO-I18N: every label exists in the six languages with the same placeholders and no long dashes', () => {
  const g = loadGame(null), TXT = g.TXT, ph = s => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
  for (const k of Object.keys(TXT)) {
    assert.deepEqual(Object.keys(TXT[k]).sort(), [...LANGS].sort(), k + ' languages');
    const base = ph(TXT[k].es);
    for (const l of LANGS) {
      const s = TXT[k][l]; assert.ok(typeof s === 'string' && s.trim().length > 0, k + '/' + l);
      assert.ok(!/[—–]/.test(s), k + '/' + l + ' has a long dash');
      assert.equal(ph(s), base, k + '/' + l + ' placeholders');
    }
  }
  for (const k of ['sub', 'play', 'learn', 'album', 'fill', 'mark', 'hint', 'zBoard', 'zTools', 'soft', 'l1', 'l2', 'l3', 'l4', 'r_full', 'r_overlap', 'r_zero', 'r_complete', 'r_logic1', 'r_logic0']) assert.ok(TXT[k], 'label ' + k);
  const html = fs.readFileSync(path.join(root, 'nonogram-EFC/index.html'), 'utf8');
  assert.ok(!/[—–]/.test(html.replace(/<title>[^<]*<\/title>/, '')), 'no long dash in the page text');
});

// ------------------------------------------------------------ crossword / word search ladder helper (ladder.js, same file in both folders)
const G = require(path.join(root, 'crossword-EFC/ladder.js'));
function ladderIn(win) {
  const ctx = { window: win }; Object.assign(ctx, win); vm.createContext(ctx);
  return vm.runInContext(fs.readFileSync(path.join(root, 'crossword-EFC/ladder.js'), 'utf8').replace(/typeof self !== 'undefined' \? self : this/, 'window') + '\n;window.GameLadder', ctx);
}

test('U-LADDER-COPIES: both games ship the same ladder.js', () => {
  assert.equal(fs.readFileSync(path.join(root, 'crossword-EFC/ladder.js'), 'utf8'), fs.readFileSync(path.join(root, 'wordSearch-EFC/ladder.js'), 'utf8'));
});

test('U-LADDER-UNLOCK: open levels come from the age start or from the best finished level, replay is always possible', () => {
  assert.equal(G.unlockedUpTo([], 0, 10), 1); assert.equal(G.unlockedUpTo([], 4, 10), 5);
  assert.equal(G.unlockedUpTo([1], 0, 10), 2); assert.equal(G.unlockedUpTo([1, 2, 3], 0, 10), 4);
  assert.equal(G.unlockedUpTo([10], 0, 10), 10, 'capped at the last level'); assert.equal(G.unlockedUpTo([3], 6, 10), 7);
  assert.equal(G.unlockedUpTo([], 99, 10), 10); assert.equal(G.unlockedUpTo(null, -3, 10), 1);
  assert.equal(G.isUnlocked(1, [], 0, 10), true); assert.equal(G.isUnlocked(2, [], 0, 10), false); assert.equal(G.isUnlocked(2, [1], 0, 10), true);
  assert.equal(G.isUnlocked(1, [5], 5, 10), true, 'a finished level is always open'); assert.equal(G.isUnlocked(0, [], 0, 10), false); assert.equal(G.isUnlocked(11, [10], 0, 10), false);
  // never everything locked, whatever the data
  for (const start of [0, 3, 9]) assert.ok(G.unlockedUpTo([], start, 10) >= 1);
});

test('U-LADDER-RECOMMENDED: the suggestion starts at the age level and moves on with each finished level', () => {
  assert.equal(G.recommended([], 0, 10), 1); assert.equal(G.recommended([], 5, 10), 6);
  assert.equal(G.recommended([6], 5, 10), 7); assert.equal(G.recommended([6, 7, 8, 9, 10], 5, 10), 1, 'then the levels below the start');
  assert.equal(G.recommended([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5, 10), 10);
});

test('U-LADDER-NOREPEAT: a puzzle already dealt is not dealt again while a new one can be built', () => {
  const options = ['a', 'b', 'c', 'd'], seen = [];
  for (let i = 0; i < 4; i++) {
    let k = 0;
    const r = G.pickFresh(() => options[(k++ + i) % 4], x => x, seen, 8);
    assert.equal(r.repeat, false); assert.ok(!seen.includes(r.sig)); seen.push(r.sig);
  }
  assert.equal(new Set(seen).size, 4);
  const again = G.pickFresh(() => 'a', x => x, seen, 5); assert.equal(again.repeat, true, 'unavoidable repeat is reported');
  assert.equal(G.pickFresh(() => null, x => x, [], 3).result, null, 'a builder that always fails gives no result');
  // random builders find the unseen option
  let fails = 0;
  for (let t = 0; t < 200; t++) { const s2 = ['a', 'b', 'c']; const r = G.pickFresh(() => 'abcd'[Math.floor(Math.random() * 4)], x => x, s2, 30); if (r.repeat || s2.includes(r.sig)) fails++; }
  assert.equal(fails, 0);
  assert.equal(G.signature(['b', 'a']), G.signature(['a', 'b'])); assert.notEqual(G.signature(['a', 'b']), G.signature(['a', 'c']));
  assert.deepEqual(G.remember(['x', 'y'], 'x', 3), ['y', 'x']); assert.equal(G.remember(['1', '2', '3'], '4', 3).length, 3);
  assert.deepEqual(G.freshWords(['a', 'b', 'c', 'd'], ['a', 'b'], 2, x => x), ['c', 'd']);
  assert.deepEqual(G.freshWords(['a', 'b', 'c'], ['a', 'b'], 2, x => x), ['a', 'b', 'c'], 'not enough fresh words: keep the pool');
});

test('U-LADDER-PROFILE-AGE: storage key per profile and the start level from AgeLevel (stub), with fallbacks', () => {
  const guest = ladderIn({});
  assert.equal(guest.storageKey('base'), 'base'); assert.equal(guest.startIndex('crossword', 10), 0); assert.equal(guest.band(), null); assert.equal(guest.hasAge(), false);
  const kid = ladderIn({ PlatformAuth: { currentUser: { uid: 'u123' } }, PlatformFirestore: { _pid: () => 'kid789' } });
  assert.equal(kid.storageKey('base'), 'base_u123_kid789');
  const adult = ladderIn({ PlatformAuth: { currentUser: { uid: 'u123' } }, PlatformFirestore: { _pid: () => '' } });
  assert.equal(adult.storageKey('base'), 'base_u123');
  const START = { crossword: [0, 1, 3, 5, 7, 9] };
  const aged = (i, extra) => ladderIn(Object.assign({ AgeLevel: { get: () => ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'][i], startLevel: g => START[g][i], ensure: cb => cb('b56') } }, extra));
  [0, 1, 3, 5, 7, 9].forEach((s, i) => { assert.equal(aged(i).startIndex('crossword', 10), s); assert.equal(aged(i).hasAge(), true); });
  assert.equal(ladderIn({ AgeLevel: { startLevel: () => 99 } }).startIndex('crossword', 10), 9, 'clamped');
  assert.equal(ladderIn({ AgeLevel: { startLevel: () => { throw new Error('x'); } } }).startIndex('crossword', 10), 0, 'a failing AgeLevel falls back to the easiest');
  assert.equal(ladderIn({ AgeLevel: { startLevel: () => 'x' } }).startIndex('crossword', 10), 0);
  assert.equal(G.defaultPack('b56'), 'pack:kids'); assert.equal(G.defaultPack('b78'), 'pack:kids'); assert.equal(G.defaultPack('adult'), null); assert.equal(G.defaultPack(null), null);
});

test('U-LADDER-PACKS-I18N: theme packs map to categories and every label exists in six languages', () => {
  assert.deepEqual(G.packCategories('pack:sports'), ['deportes', 'transporte']); assert.equal(G.packCategories('animales'), null); assert.equal(G.packCategories('pack:nope'), null);
  assert.ok(G.PACK_IDS.length >= 7);
  for (const id of G.PACK_IDS) assert.ok(G.TXT[id], 'pack label ' + id);
  const ph = s => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
  for (const k of Object.keys(G.TXT)) {
    assert.deepEqual(Object.keys(G.TXT[k]).sort(), [...LANGS].sort(), k);
    for (const l of LANGS) { const s = G.TXT[k][l]; assert.ok(s && s.trim(), k + '/' + l); assert.ok(!/[—–]/.test(s), k + '/' + l + ' dash'); assert.equal(ph(s), ph(G.TXT[k].es), k + '/' + l); }
  }
  // every category named by a pack exists in the crossword clues or the word search words (or is the other game's)
  const cw = fs.readFileSync(path.join(root, 'crossword-EFC/clues.js'), 'utf8'), ws = fs.readFileSync(path.join(root, 'wordSearch-EFC/words.js'), 'utf8');
  const cats = new Set([...(cw + ws).matchAll(/category:\s*'([a-z]+)'/g)].map(m => m[1]));
  for (const id of G.PACK_IDS) assert.ok(G.PACKS[id].some(c => cats.has(c)), 'pack ' + id + ' has words');
});

// ------------------------------------------------------------ endless mode and the long ladders
const avgRuns = (mask) => { const c = E.cluesOf(mask), n = mask.length; return c.rows.concat(c.cols).reduce((a, x) => a + x.length, 0) / (2 * n); };

test('U-ENDLESS-NONO-GEN: random pictures of every size and difficulty are valid and solved by line logic', () => {
  for (const diff of E.DIFF_IDS) for (const size of E.SIZES) for (let k = 0; k < 3; k++) {
    const g = E.generate(size, diff, E.rng(1000 * size + k * 17 + diff.length), []);
    const m = g.mask, where = `${diff} ${size} #${k}`;
    assert.equal(m.length, size, where); m.forEach(r => assert.equal(r.length, size, where));
    assert.ok(['logic', 'unique'].includes(g.status), where + ' status ' + g.status);
    const cl = E.cluesOf(m), p = E.propagate(cl.rows, cl.cols);
    if (g.status === 'logic') assert.deepEqual(p.grid, m, where + ' logic grid is the picture');
    assert.equal(E.countSolutions(cl.rows, cl.cols, 2).count, 1, where + ' unique solution');
    const ratio = m.flat().reduce((a, b) => a + b, 0) / (size * size); assert.ok(ratio >= 0.3 && ratio <= 0.85, where + ' fill ' + ratio);
    if (diff !== 'expert') m.forEach(r => assert.deepEqual(r, [...r].reverse(), where + ' symmetric'));
  }
});

test('U-ENDLESS-NONO-DIFFICULTY: harder levels have more, shorter runs per line', () => {
  for (const size of [8, 10, 12]) {
    const avg = {};
    for (const d of E.DIFF_IDS) { const r = E.rng(77 + size); let s = 0; for (let k = 0; k < 14; k++) s += avgRuns(E.generate(size, d, r, []).mask); avg[d] = s / 14; }
    assert.ok(avg.easy < avg.expert, `size ${size}: easy ${avg.easy.toFixed(2)} < expert ${avg.expert.toFixed(2)}`);
    assert.ok(avg.medium < avg.expert, `size ${size}: medium < expert`);
    assert.ok(avg.easy <= avg.hard + 0.05, `size ${size}: easy <= hard`);
  }
  // the ladder past 10x10 follows the same difficulty
  assert.equal(E.diffForRank(1), 'easy'); assert.equal(E.diffForRank(8), 'expert');
});

test('U-ENDLESS-NONO-FRESH: every picture is different, a long series never repeats, a seed gives the same picture', () => {
  for (const [size, diff] of [[5, 'expert'], [8, 'medium'], [10, 'hard'], [12, 'expert'], [15, 'medium']]) {
    const seen = [], rows = new Set();
    for (let i = 0; i < 60; i++) {
      const p = E.generatedPicture(size, diff, Math.random, seen);
      assert.equal(p.repeat, false, `${size}/${diff} repeat at ${i}`); assert.ok(!seen.includes(p.sig)); seen.push(p.sig); rows.add(p.rows.join('/').replace(/[a-z]/g, 'x'));
      assert.equal(p.size, size); assert.equal(p.generated, true); assert.equal(p.rows.length, size);
      p.rows.forEach(r => { assert.equal(r.length, size); for (const ch of r) assert.ok(ch === '.' || D.palette[ch]); });
      assert.deepEqual(E.maskOf(p.rows).map(r => r.join('')), E.maskOf(p.rows).map(r => r.join('')));
    }
    assert.equal(new Set(seen).size, 60); assert.equal(rows.size, 60, 'all shapes differ');
  }
  const a = E.generate(10, 'medium', E.rng(42), []).mask, b = E.generate(10, 'medium', E.rng(42), []).mask, c = E.generate(10, 'medium', E.rng(43), []).mask;
  assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  // a picture already seen is not dealt again while others can be built
  const first = E.generate(5, 'easy', E.rng(5), []); const again = E.generate(5, 'easy', E.rng(5), [first.sig]);
  assert.notEqual(again.sig, first.sig);
});

test('U-ENDLESS-NONO-HINT: hints finish generated pictures too', () => {
  for (const [size, diff] of [[12, 'medium'], [15, 'hard'], [10, 'expert']]) {
    const g = E.generate(size, diff, E.rng(size * 3), []), m = g.mask, cl = E.cluesOf(m), st = E.blank(size, size);
    for (let i = 0; i < size * size + 2 && !E.isSolved(st, cl.rows, cl.cols); i++) { const h = E.hint(st, cl.rows, cl.cols, m); assert.ok(h); st[h.r][h.c] = h.v; }
    assert.equal(E.isSolved(st, cl.rows, cl.cols), true, `${size} ${diff}`);
  }
});

test('U-ENDLESS-PARAMS: free mode difficulty and size for crossword and word search', () => {
  for (const kind of ['crossword', 'wordsearch']) {
    const sizes = G.FREE_SIZES[kind]; assert.equal(sizes.length, 5);
    for (const size of sizes) {
      const rows = G.DIFF_IDS.map(d => G.freeParams(kind, d, size));
      rows.forEach(p => { assert.equal(p.size, size); assert.ok(p.lenMax <= p.size && p.lenMin <= p.lenMax); assert.ok(p.words >= 4); });
      for (let i = 1; i < rows.length; i++) { assert.ok(rows[i].words >= rows[i - 1].words, kind + ' words grow'); assert.ok(rows[i].lenMax >= rows[i - 1].lenMax, kind + ' length grows'); assert.ok(rows[i].dirs >= rows[i - 1].dirs); }
      assert.ok(rows[3].words > rows[0].words || size < 8);
    }
    assert.equal(G.freeParams(kind, 'easy', sizes[0]).size, sizes[0]); assert.equal(G.freeParams(kind, 'nope', 3).size, sizes[2], 'bad input falls back');
    const small = G.freeParams(kind, 'medium', sizes[0]), large = G.freeParams(kind, 'medium', sizes[4]); assert.ok(large.words > small.words, 'bigger size, more words');
  }
  assert.deepEqual(G.freeParams('wordsearch', 'easy', 12).dirs, 2); assert.equal(G.freeParams('wordsearch', 'expert', 12).dirs, 8);
});

test('U-LADDER-30: crossword and word search have 30 growing levels', () => {
  const load = (file, extra) => {
    const sb = { console, setTimeout, clearTimeout, document: { addEventListener() {}, getElementById: () => null }, localStorage: { getItem: () => null, setItem() {} }, Dyn: {}, WS_WORDS: [], CW_CLUES: [] };
    sb.window = sb; vm.createContext(sb);
    return vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8') + extra, sb);
  };
  const cw = load('crossword-EFC/game.js', '\n;[CW_LEVELS, CW_MAX]'), ws = load('wordSearch-EFC/game.js', '\n;[WS_LEVELS, WS_MAX]');
  assert.equal(cw[1], 30); assert.equal(cw[0].length, 30); assert.equal(ws[1], 30); assert.equal(Object.keys(ws[0]).length, 30);
  const L = cw[0], W = Array.from({ length: 30 }, (_, i) => ws[0][i + 1]);
  for (let i = 1; i < 30; i++) {
    assert.ok(L[i].size >= L[i - 1].size && L[i].target >= L[i - 1].target && L[i].maxLen >= L[i - 1].maxLen && L[i].minLen >= L[i - 1].minLen, 'crossword grows at ' + (i + 1));
    assert.ok(W[i].size >= W[i - 1].size && W[i].words >= W[i - 1].words && W[i].lenMax >= W[i - 1].lenMax && W[i].dirs >= W[i - 1].dirs && W[i].lenMin >= W[i - 1].lenMin, 'wordsearch grows at ' + (i + 1));
  }
  assert.deepEqual([L[0].size, L[29].size], [7, 15]); assert.deepEqual([W[0].size, W[29].size], [8, 19]);
  assert.deepEqual([...new Set(W.map(w => w.dirs))], [2, 4, 8]);
  L.forEach(l => assert.ok(l.minLen <= l.maxLen && l.maxLen <= 15)); W.forEach(w => assert.ok(w.lenMin <= w.lenMax && w.lenMax <= w.size));
  assert.ok(W.every(w => w.words <= w.size + 2));
});

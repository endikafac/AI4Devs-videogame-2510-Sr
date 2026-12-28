import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function loadPF(store = {}, db = undefined) {
  const ctx = {
    GamesHubDB: db,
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

// ---- Erasure (RGPD) ---------------------------------------------------------------------------------------
/** In-memory Firestore: enough surface for erasure (collection/doc/get/delete/where) with injectable denials. */
function fakeDB(seed, denied = [], deniedReads = []) {
  const data = new Map(Object.entries(seed));
  const calls = { deletes: [], queries: 0, docs: 0 };
  const direct = (col, p) => [...data.keys()].filter(k => k.startsWith(col + '/') && !k.slice(col.length + 1).includes('/')).map(k => k.slice(col.length + 1)).map(id => docRef(col + '/' + id));
  const snapDoc = path => ({ id: path.split('/').pop(), ref: docRef(path), exists: data.has(path), data: () => data.get(path) });
  function docRef(path) {
    return {
      path, id: path.split('/').pop(),
      get: async () => { calls.queries++; calls.docs++; return snapDoc(path); },
      delete: async () => {
        calls.deletes.push(path);
        if (denied.includes(path)) { const e = new Error('denied'); e.code = 'permission-denied'; throw e; }
        data.delete(path);
      },
      collection: name => colRef(path + '/' + name)
    };
  }
  function colRef(path, filter) {
    return {
      path,
      doc: id => docRef(path + '/' + id),
      where: (f, op, v) => colRef(path, d => d[f] === v),
      get: async () => {
        if (deniedReads.includes(path)) throw new Error('denied');
        const docs = direct(path).map(r => snapDoc(r.path)).filter(s => !filter || filter(s.data()));
        calls.queries++; calls.docs += Math.max(1, docs.length);
        return { docs, size: docs.length, forEach: fn => docs.forEach(fn) };
      }
    };
  }
  return { collection: p => colRef(p), data, calls };
}

function loadIdentity(db, store = {}) {
  const ctx = {
    GamesHubDB: db, console, PlatformI18n: { t: k => k },
    localStorage: { getItem: k => store[k] ?? null, setItem() {}, removeItem: k => { delete store[k]; } },
    PlatformFirestore: { _pid: () => '', _owner: u => u, setActivePlayer() {} },
    GamesHubAuth: { currentUser: { delete: async () => { ctx.authDeleted = true; } } }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('platform/identity.js') + ';this.PI = PlatformIdentity;', ctx);
  return ctx;
}

const SEED = () => ({
  'users/own': { username: 'Luna', nicknameKey: 'luna' },
  'users/own/games/mathmaster': { totalGames: 1 },
  'users/own/players/kid1': { username: 'Pipo', nicknameKey: 'pipo' },
  'users/own/players/kid1/games/memory': { totalGames: 1 },
  'users/own/guardians/gran': { uid: 'gran' },
  'users/own/memberships/other': { ownerUid: 'other' },
  'users/other/guardians/own': { uid: 'own' },
  'users/other/guardians/someone': { uid: 'someone' },
  'invites/own_0': { ownerUid: 'own', email: 'a@b.co' },
  'invites/own_3': { ownerUid: 'own', email: 'c@b.co' },
  'invites/zzz_1': { ownerUid: 'zzz', email: 'x@b.co' },
  'nicknames/luna': { uid: 'own' },
  'nicknames/pipo': { uid: 'own' },
  // scores for a game that has NO stats doc any more, and for a game with one
  'leaderboard/snake/scores/own': { uid: 'own' },
  'leaderboard/snake/scores/own_kid1': { uid: 'own' },
  'leaderboard/mathmaster/scores/own': { uid: 'own' },
  'leaderboard/memory/scores/own_kid1': { uid: 'own' },
  'leaderboard/memory/scores/zzz': { uid: 'zzz' }
});

test('U-ERASE-ALL: deleteAccount removes subcollections, scores of every game, nicknames, invites, memberships and the guardian doc elsewhere', async () => {
  const db = fakeDB(SEED());
  const ctx = loadIdentity(db);
  await ctx.PI.deleteAccount('own');
  const left = [...db.data.keys()];
  assert.deepEqual(left.filter(k => k.startsWith('users/own')), [], 'own subtree gone');
  assert.deepEqual(left.filter(k => /^leaderboard\/[^/]+\/scores\/own(_|$)/.test(k)), [], 'scores gone, also for games without a stats doc');
  assert.deepEqual(left.filter(k => k.startsWith('nicknames/')), [], 'nicknames gone');
  assert.deepEqual(left.filter(k => k.startsWith('invites/own_')), [], 'sent invites gone');
  assert.ok(!left.includes('users/other/guardians/own'), 'guardian doc in the other family gone');
  assert.ok(left.includes('users/other/guardians/someone'), 'others untouched');
  assert.ok(left.includes('invites/zzz_1') && left.includes('leaderboard/memory/scores/zzz'), 'other people data untouched');
  assert.equal(ctx.authDeleted, true);
});

test('U-ERASE-ALL: a failed delete is reported (not swallowed), the rest is still erased and the auth account is kept', async () => {
  const db = fakeDB(SEED(), ['leaderboard/snake/scores/own']);
  const store = { games_hub_x: '1' };
  const ctx = loadIdentity(db, store);
  await assert.rejects(ctx.PI.deleteAccount('own'), e => {
    assert.equal(e.code, 'partial-erasure');
    assert.deepEqual([...e.failures.map(f => f.path)], ['leaderboard/snake/scores/own']);
    return true;
  });
  assert.ok(db.data.has('users/own'), 'profile is kept so a retry still knows what to erase');
  assert.ok(db.data.has('leaderboard/snake/scores/own'));
  assert.notEqual(ctx.authDeleted, true);
  assert.equal(store.games_hub_x, '1', 'local data kept until the erasure completes');
});

test('U-ERASE-ALL: deletePlayer erases the child scores for every game and the nickname, and reports failures', async () => {
  const db = fakeDB(SEED());
  const ctx = loadIdentity(db);
  await ctx.PI.deletePlayer('own', 'kid1');
  const left = [...db.data.keys()];
  assert.deepEqual(left.filter(k => k.includes('own_kid1') || k.includes('players/kid1')), []);
  assert.ok(!left.includes('nicknames/pipo'));
  assert.ok(left.includes('users/own'));

  const db2 = fakeDB(SEED(), ['nicknames/pipo']);
  const c2 = loadIdentity(db2);
  await assert.rejects(c2.PI.deletePlayer('own', 'kid1'), e => e.code === 'partial-erasure' && e.failures[0].path === 'nicknames/pipo');
  assert.ok(db2.data.has('users/own/players/kid1'), 'child doc kept so the delete can be retried');
});

test('U-ERASE-ALL: Jakin-mina progress of the adult and of the children is erased with the account and with the child', async () => {
  const seed = () => ({ ...SEED(), 'users/own/jakinmina/jm-prof': { v: '{}' }, 'users/own/jakinmina/ing-v1': { v: '{}' },
    'users/own/players/kid1/jakinmina/jm-prof': { v: '{}' }, 'users/own/players/kid1/jakinmina/irak-v1': { v: '{}' }, 'users/zzz/jakinmina/jm-prof': { v: '{}' } });
  const db = fakeDB(seed());
  await loadIdentity(db).PI.deleteAccount('own');
  assert.deepEqual([...db.data.keys()].filter(k => k.includes('jakinmina') && k.startsWith('users/own')), []);
  assert.ok(db.data.has('users/zzz/jakinmina/jm-prof'), 'other people data untouched');

  const db2 = fakeDB(seed());
  await loadIdentity(db2).PI.deletePlayer('own', 'kid1');
  assert.deepEqual([...db2.data.keys()].filter(k => k.includes('kid1')), []);
  assert.ok(db2.data.has('users/own/jakinmina/jm-prof'), 'the adult copy stays when a child is erased');

  const db3 = fakeDB(seed(), ['users/own/jakinmina/ing-v1']);
  await assert.rejects(loadIdentity(db3).PI.deleteAccount('own'), e => e.code === 'partial-erasure' && e.failures[0].path === 'users/own/jakinmina/ing-v1');
  assert.ok(db3.data.has('users/own'), 'profile kept so the erasure can be retried');

  const db4 = fakeDB(seed(), ['users/own/players/kid1/jakinmina/jm-prof']);
  await assert.rejects(loadIdentity(db4).PI.deletePlayer('own', 'kid1'), e => e.failures[0].path === 'users/own/players/kid1/jakinmina/jm-prof');
  assert.ok(db4.data.has('users/own/players/kid1'), 'child kept so the delete can be retried');
});

test('U-ERASE-ALL: mathMaster deleteUser delegates to the full erasure of the platform', () => {
  const src = read('mathMaster-EFC/storage.js');
  assert.ok(src.includes('PlatformIdentity.eraseAccountData'));
});

// ---- Progress panel reads ----------------------------------------------------------------------------------
import { createRequire } from 'node:module';
const requireCjs = createRequire(import.meta.url);

const GAME_IDS = ['reading', 'mapas', 'calcpath', 'vocabmaster', 'clock', 'fractions', 'tablemaster', 'mathmaster', 'typingMaster', 'memory',
  'repaso', 'englishVerbs', 'euskera', 'geoQuiz', 'wordSearch', 'crossword', 'sudoku', 'nonogram', 'snake', 'tablaPeriodica', 'vocabmasterX'];
const KIDS = ['kidaaaa1', 'kidbbbb2', 'kidcccc3', 'kiddddd4'];

function familySeed() {
  const seed = { 'users/ownerabc1': { username: 'Mum' } };
  for (const k of KIDS) {
    seed['users/ownerabc1/players/' + k] = { username: 'Kid ' + k, avatar: 'x', kind: 'child' };
    for (const g of GAME_IDS) seed['users/ownerabc1/players/' + k + '/games/' + g] = { totalGames: 1, daily: {} };
  }
  return seed;
}

function loadPanel(db) {
  const PF = loadPF({}, db);
  globalThis.GamesHubDB = db;
  globalThis.PlatformFirestore = PF;
  globalThis.PlatformJakinmina = requireCjs(path.join(root, 'platform/jakinmina-sync.js'));
  globalThis.window = globalThis.window || globalThis;
  return requireCjs(path.join(root, 'platform/progress-panel.js'));
}

test('U-PROG-READS: a family of 4 children x 21 games costs 10 queries and 93 documents, and a redraw costs nothing', async () => {
  const db = fakeDB(familySeed());
  const P = loadPanel(db);
  const cache = {};
  const first = await P.loadData('ownerabc1', cache);
  assert.equal(first.kids.length, 4);
  for (const k of first.kids) assert.equal(Object.keys(first.stats[k.key]).length, 21);
  // 1 players + 1 memberships + 4 games (one query per child, never one read per game) + 4 jakinmina (one per child)
  assert.equal(db.calls.queries, 10, 'queries');
  assert.equal(db.calls.docs, 93, 'documents billed (4 players + 84 stats docs + 1 for the empty memberships query + 4 for the empty jakinmina queries)');
  const again = await P.loadData('ownerabc1', cache);   // language change, same page
  assert.equal(again, first);
  assert.equal(db.calls.queries, 10, 'cached redraw reads nothing');
});

test('U-PROG-READS: the cache is per account and expires', async () => {
  const db = fakeDB(familySeed());
  const P = loadPanel(db);
  const cache = {};
  await P.loadData('ownerabc1', cache, 1000);
  await P.loadData('ownerabc1', cache, 1000 + P.CACHE_MS + 1);
  assert.equal(db.calls.queries, 20, 'expired entry is read again');
  await P.loadData('otheruid99', cache, 1000 + P.CACHE_MS + 2);
  assert.equal(db.calls.queries, 22, 'another account never reuses it (players + memberships)');
});

test('U-PROG-READS: synced Jakin-mina progress is summarised per child; a refused or missing read never breaks the panel', async () => {
  const seed = familySeed();
  seed['users/ownerabc1/players/kidaaaa1/jakinmina/jm-prof'] = { v: JSON.stringify({ xp: 40, days: { a: { min: 12 } }, streak: { last: 'x', n: 3 } }) };
  seed['users/ownerabc1/players/kidaaaa1/jakinmina/ing-v1'] = { v: JSON.stringify({ known: { cat: 1 } }) };
  const db = fakeDB(seed, [], ['users/ownerabc1/players/kidbbbb2/jakinmina']);
  const P = loadPanel(db);
  const r = await P.loadData('ownerabc1', {});
  const key = pid => r.kids.find(k => k.pid === pid).key;
  assert.deepEqual(r.jm[key('kidaaaa1')], { xp: 40, streak: 3, days: 1, minutes: 12, words: 1 });
  assert.equal(r.jm[key('kidbbbb2')], null, 'read refused: no card, no error');
  assert.equal(r.jm[key('kidcccc3')], null, 'nothing synced: no card');
  assert.equal(r.kids.find(k => k.pid === 'kidbbbb2').statsFailed, undefined, 'the stats were fine');
});

test('U-PROG-READS: a child whose stats are refused is flagged, the others still load', async () => {
  const db = fakeDB(familySeed(), [], ['users/ownerabc1/players/kidbbbb2/games']);
  const P = loadPanel(db);
  const r = await P.loadData('ownerabc1', {});
  assert.equal(r.kids.find(k => k.pid === 'kidbbbb2').statsFailed, true);
  assert.equal(r.stats[r.kids.find(k => k.pid === 'kidaaaa1').key] !== null, true);
  assert.equal(r.stats[r.kids.find(k => k.pid === 'kidbbbb2').key], null);
});

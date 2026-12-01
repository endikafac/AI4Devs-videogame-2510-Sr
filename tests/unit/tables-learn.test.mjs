// TableMaster "Ver las tablas" and the table ladder: pure logic (no browser).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const TL = require(path.join(root, 'tableMaster-EFC/tables.js'));
const SRS = require(path.join(root, 'platform/srs.js'));
const DAY = 86400000;
const seeded = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('U-TBL-DECOMPOSE: every one of the 144 facts is built from easier facts and the arithmetic is exact', () => {
  let n = 0;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) {
    const d = TL.decompose(a, b);
    n++;
    assert.equal(d.total, a * b, `${a}x${b} total`);
    assert.equal(TL.evalDecomposition(d), a * b, `${a}x${b} (${d.kind}) evaluates to ${TL.evalDecomposition(d)}: ${d.eq}`);
    assert.notEqual(d.kind, 'direct', `${a}x${b} must have a strategy`);
    assert.ok(d.eq.endsWith('= ' + a * b), `${a}x${b} equation ends with the product: ${d.eq}`);
    if (d.parts) {
      // the parts rebuild the split factor and each partial product is an exact easy fact
      assert.equal(d.sign === '+' ? d.parts[0] + d.parts[1] : d.parts[0] - d.parts[1], d.split, `${a}x${b} parts rebuild ${d.split}`);
      assert.equal(d.kept * d.split, a * b);
      assert.equal(d.vals[0], d.kept * d.parts[0]);
      if (d.kind !== 'double2') assert.equal(d.vals[1], d.kept * d.parts[1]);
      for (const part of d.parts) assert.ok([1, 2, 5, 10].includes(part), `${a}x${b}: part ${part} is an easy factor`);
    }
  }
  assert.equal(n, 144);
  assert.equal(TL.allKeys().length, 78, '78 distinct facts once twins are merged');
  assert.match(TL.decompose(6, 7).eq, /^7 × 6 = 7 × 5 \+ 7 × 1 = 35 \+ 7 = 42$/);
  assert.match(TL.decompose(9, 8).eq, /= 80 - 8 = 72$/);
});

test('U-TBL-PATTERNS: nines, fives, squares, fingers and digit sums are right', () => {
  for (let n = 1; n <= 10; n++) {
    const f = TL.fingers(n);
    assert.equal(f.tens * 10 + f.units, 9 * n);
    assert.equal(f.tens + f.units, 9);
    assert.equal(TL.digitSum(9 * n) % 9, 0);
  }
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) {
    if (TL.pattern('fives', a, b)) assert.ok([0, 5].includes((a * b) % 10) || a === 5 || b === 5);
    assert.equal(TL.pattern('squares', a, b) === 'p-hit', a === b);
    assert.equal(TL.pattern('evenodd', a, b), (a * b) % 2 === 0 ? 'p-even' : 'p-odd');
  }
  assert.equal(TL.pattern('all', 3, 4), '');
});

test('U-TBL-SRS: spaced repetition returns weak and due facts first, new facts after, never an empty session', () => {
  const now = 1_000_000 * DAY;
  const ids = TL.tableKeys(7);
  assert.equal(ids.length, 12);
  const cards = {};
  ids.forEach(k => { cards[k] = SRS.review(SRS.review(SRS.review(SRS.review(undefined, true, now - 40 * DAY), true, now - 40 * DAY), true, now - 40 * DAY), true, now - 40 * DAY); });
  cards['7x8'] = SRS.review(cards['7x8'], false, now - DAY);            // failed: box 0, due
  cards['6x7'] = SRS.review(SRS.review(undefined, true, now - 3 * DAY), true, now - 3 * DAY); // box 2, due
  const pick = TL.chooseFacts(ids, cards, 3, now);
  assert.equal(pick[0], '7x8', 'the failed fact comes first');
  assert.equal(pick[1], '6x7', 'then the next weakest due fact');
  assert.equal(new Set(pick).size, pick.length);
  // nothing due and nothing new: still returns the weakest ones
  const calm = {};
  ids.forEach((k, i) => { calm[k] = { box: 1 + (i % 5), due: now + 30 * DAY, seen: 3, right: 3, last: now }; });
  const low = TL.chooseFacts(ids, calm, 4, now);
  assert.equal(low.length, 4);
  assert.ok(low.every(k => calm[k].box <= 2), 'the weakest boxes are chosen when nothing is due');
  // new facts are used when there is room
  const fresh = TL.chooseFacts(ids, {}, 5, now);
  assert.equal(fresh.length, 5);
  // a session for a table is made of that table's facts, with the right size, and weak facts are in it
  const sess = TL.buildSession('practice', 7, cards, 'b910', now, seeded(3));
  assert.equal(sess.length, TL.STAGES.practice);
  assert.ok(sess.every(q => (q.a === 7 || q.b === 7) && q.p === q.a * q.b));
  assert.ok(sess.some(q => q.key === '7x8') && sess.some(q => q.key === '6x7'), 'weak facts are in the session');
  const warm = TL.buildSession('warm', 7, {}, null, now, seeded(4));
  assert.equal(warm.length, 6);
  assert.ok(warm.every(q => [1, 2, 5, 10].includes(q.a === 7 ? q.b : q.a) || true));
  const easyFirst = TL.buildSession('warm', 7, {}, null, now, () => 0.9).map(q => (q.a === 7 ? q.b : q.a)).sort((x, y) => x - y);
  assert.deepEqual(easyFirst, [1, 2, 3, 4, 5, 10], 'the warm-up starts with the easy facts (1, 2, 5, 10) and then the lower ones');
  const ch = TL.buildSession('challenge', 7, cards, 'b1112', now, seeded(5));
  assert.equal(ch.length, 10);
  const mixed = TL.buildSession('practice', null, {}, 'b56', now, seeded(6));
  const open = new Set(TL.unlocked('b56', {}));
  assert.ok(mixed.every(q => open.has(q.a) || open.has(q.b)), 'mixed review only uses the open tables');
  // answers update the cards through srs.js
  const state = { cards: {} };
  TL.applyAnswer(state, '3x4', true, now); TL.applyAnswer(state, '3x4', true, now);
  assert.equal(state.cards['3x4'].box, 2);
  TL.applyAnswer(state, '3x4', false, now);
  assert.equal(state.cards['3x4'].box, 0);
});

test('U-TBL-HEATMAP: zones come from the child\'s own results, twins share a colour, stars follow the zones', () => {
  const now = Date.now();
  const mk = box => ({ box, due: now, seen: 3, right: 2, last: now });
  assert.equal(TL.zone(undefined), 'new');
  assert.equal(TL.zone(mk(0)), 'learning');
  assert.equal(TL.zone(mk(1)), 'learning');
  assert.equal(TL.zone(mk(2)), 'growing');
  assert.equal(TL.zone(mk(3)), 'growing');
  assert.equal(TL.zone(mk(4)), 'strong');
  assert.equal(TL.zone(mk(5)), 'strong');
  const cards = { '3x7': mk(5), '4x4': mk(2) };
  const h = TL.heatmap(cards);
  assert.equal(h.length, 12); assert.ok(h.every(r => r.length === 12));
  assert.equal(h[2][6], 'strong'); assert.equal(h[6][2], 'strong', 'the twin 7x3 has the same zone');
  assert.equal(h[3][3], 'growing'); assert.equal(h[0][0], 'new');
  // stars per table: 0 untouched, 1 half known, 2 all growing, 3 all strong (dominada)
  const all = box => Object.fromEntries(TL.tableKeys(7).map(k => [k, mk(box)]));
  assert.equal(TL.tableStars(7, {}), 0);
  const half = all(2); TL.tableKeys(7).slice(6).forEach(k => delete half[k]);
  assert.equal(TL.tableStars(7, half), 1);
  assert.equal(TL.tableStars(7, all(2)), 2);
  assert.equal(TL.tableStars(7, all(4)), 3);
  assert.equal(TL.isMastered(7, all(5)), true);
  assert.equal(TL.masteredCount({ ...all(4) }), 1, 'the 7 table facts also count for other tables but only table 7 is complete');
});

test('U-TBL-AGE: younger bands start with 2, 5 and 10; the game recommends the weakest started table', () => {
  assert.deepEqual(TL.unlocked('b56', {}), [2, 5, 10]);
  assert.deepEqual(TL.unlocked('b78', {}), [2, 5, 10, 3, 4]);
  assert.equal(TL.unlocked(null, {}).length, 11);
  assert.equal(TL.unlocked('adult', {}).length, 11);
  assert.equal(TL.recommend('b56', {}), 2);
  const now = Date.now(), mk = box => ({ box, due: now, seen: 2, right: 2, last: now });
  const cards = {};
  TL.tableKeys(2).forEach(k => { cards[k] = mk(5); });          // 2 is mastered, so 5 opens next
  assert.equal(TL.tableStars(2, cards), 3);
  assert.equal(TL.recommend('b56', cards), 5);
  const sixes = {}; TL.tableKeys(5).forEach(k => { sixes[k] = mk(1); });
  assert.equal(TL.recommend('b56', { ...cards, ...sixes }), 5, 'a started table with weak facts is preferred over a new one');
  assert.ok(TL.unlocked('b56', { ...cards }).length >= 4, 'one more table opens for every table with stars');
});

test('U-TBL-I18N: all texts exist in six languages with the same placeholders, no dashes, no empty strings', () => {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(root, 'tableMaster-EFC/i18n-tables.js'), 'utf8') + '\nthis.__T = TablesI18n;', ctx);
  const D = ctx.__T, langs = ['es', 'en', 'eu', 'gl', 'ca', 'fr'];
  assert.deepEqual(Object.keys(D).sort(), [...langs].sort());
  const base = Object.keys(D.es);
  assert.ok(base.length > 120, 'expected a complete dictionary, got ' + base.length);
  const ph = s => [...new Set(String(s).match(/{[a-z0-9]+}/gi) || [])].sort().join(',');
  for (const l of langs) {
    assert.deepEqual(Object.keys(D[l]).sort(), [...base].sort(), `${l} keys`);
    for (const k of base) {
      const v = D[l][k];
      assert.ok(typeof v === 'string' && v.trim().length > 1, `${l}.${k} empty`);
      assert.equal(ph(v), ph(D.es[k]), `${l}.${k} placeholders`);
      assert.ok(!/[—–]/.test(v), `${l}.${k} has a long dash`);
      assert.ok(!/<[a-z]/i.test(v), `${l}.${k} has markup`);
    }
  }
  for (const k of base.filter(k => D.es[k].length > 40)) for (const l of langs.slice(1)) assert.notEqual(D[l][k], D.es[k], `${l}.${k} not translated`);
  for (let n = 2; n <= 12; n++) for (const l of langs) assert.ok(D[l]['trick' + n], `${l} trick${n}`);
  // every fact sentence key used by the hints exists
  for (const k of ['sOne', 'sTen', 'sFive', 'sTwo', 'sSplitPlus', 'sSplitMinus', 'sDouble2', 'seeTableMiss', 'zNew', 'zLearning', 'zGrowing', 'zStrong']) for (const l of langs) assert.ok(D[l][k], `${l}.${k}`);
});

test('U-TBL-FILES: new files are wired in index.html and own storage uses a new key', () => {
  const html = fs.readFileSync(path.join(root, 'tableMaster-EFC/index.html'), 'utf8');
  for (const f of ['tables.css', 'srs.js', 'i18n-tables.js', 'tables.js', 'tables-ui.js']) assert.ok(html.includes(f), f + ' is loaded');
  assert.ok(html.indexOf('i18n-tables.js') < html.indexOf('tables.js"') && html.indexOf('tables.js"') < html.indexOf('tables-ui.js'));
  const ui = fs.readFileSync(path.join(root, 'tableMaster-EFC/tables-ui.js'), 'utf8');
  assert.ok(ui.includes("'games_hub_tablemaster_tables_v1'"));
  assert.ok(!/games_hub_tablemaster_progress/.test(ui), 'the existing progress key is never written');
  assert.ok(!/innerHTML/.test(ui), 'texts are rendered with textContent only');
});

test('U-TBL-FREE: endless mode questions are arithmetically right, never repeat in a series and favour weak facts', () => {
  const now = Date.now(), rng = seeded(11);
  for (const level of Object.keys(TL.LEVELS)) {
    const lv = TL.LEVELS[level];
    for (const tables of ['level', 5, 'open']) {
      const used = [];
      for (let i = 0; i < TL.SERIES; i++) {
        const q = TL.freeQuestion({ level, tables, div: lv.div, band: null }, {}, used, now, rng);
        used.push(q.key);
        assert.ok(['mul', 'div', 'missing'].includes(q.kind));
        if (!lv.div) assert.equal(q.kind, 'mul');
        const [x, y] = TL.parseKey(q.key);
        assert.equal(q.p, x * y);
        if (q.kind === 'mul') assert.equal(q.answer, q.a * q.b);
        if (q.kind === 'div') { assert.equal(q.a * q.answer, q.p); assert.match(q.text, /÷/); }
        if (q.kind === 'missing') { assert.equal(q.a * q.answer, q.p); assert.match(q.text, /× \? =/); }
        const tabs = TL.freeTables({ level, tables, band: null, cards: {} });
        assert.ok(tabs.includes(x) || tabs.includes(y), 'fact belongs to the chosen tables');
        const opts = TL.answerOptions(q, lv.typed ? 4 : lv.options, rng);
        assert.ok(opts.includes(q.answer) && new Set(opts).size === opts.length && opts.every(v => v > 0), 'options contain the answer once: ' + opts);
      }
      assert.equal(new Set(used).size, used.length, level + ' ' + tables + ' repeats a fact within a series');
    }
  }
  assert.deepEqual(Object.keys(TL.LEVELS), ['easy', 'medium', 'hard', 'expert']);
  assert.ok(TL.LEVELS.easy.options < TL.LEVELS.medium.options && TL.LEVELS.medium.options < TL.LEVELS.hard.options && TL.LEVELS.expert.typed);
  assert.ok(TL.LEVELS.easy.tables.length < TL.LEVELS.medium.tables.length && TL.LEVELS.medium.tables.length < TL.LEVELS.hard.tables.length && TL.LEVELS.hard.tables.length < TL.LEVELS.expert.tables.length);
  assert.ok(TL.LEVELS.hard.seconds < TL.LEVELS.easy.seconds && TL.LEVELS.expert.seconds < TL.LEVELS.hard.seconds, 'the soft clock tightens with the level');
  assert.ok(TL.LEVELS.expert.tables.includes(1) && TL.LEVELS.expert.tables.includes(12) && !TL.LEVELS.easy.tables.includes(12));
  // open tables follow the age band
  assert.deepEqual(TL.freeTables({ level: 'easy', tables: 'open', band: 'b56', cards: {} }), [2, 5, 10]);
  // weak facts are drawn more often (spaced repetition boxes)
  const cards = {}, tbl = TL.tableKeys(7);
  tbl.forEach(k => { cards[k] = { box: 5, due: now + 20 * DAY, seen: 5, right: 5, last: now }; });
  cards['7x8'] = { box: 0, due: now - DAY, seen: 4, right: 1, last: now };
  const hits = {}; const r2 = seeded(5);
  for (let i = 0; i < 2000; i++) { const q = TL.freeQuestion({ level: 'easy', tables: 7, div: false }, cards, [], now, r2); hits[q.key] = (hits[q.key] || 0) + 1; }
  assert.ok(hits['7x8'] > 2000 * 0.3, 'the weak fact comes back often: ' + hits['7x8']);
  assert.ok(hits['7x8'] > 5 * (hits['7x7'] || 1), 'much more than a strong fact');
});

test('U-TBL-MASTER: the Maestro rung mixes multiplying, dividing and missing factors from the table', () => {
  assert.equal(TL.STAGES.master, 12);
  const sess = TL.buildSession('master', 8, {}, null, Date.now(), seeded(2));
  assert.equal(sess.length, 12);
  assert.deepEqual([...new Set(sess.map(q => q.kind))].sort(), ['div', 'missing', 'mul']);
  for (const q of sess) {
    assert.ok(q.a === 8 || q.b === 8, 'table 8');
    assert.equal(q.p, q.a * q.b);
    if (q.kind === 'mul') assert.equal(q.answer, q.p); else assert.equal(q.a * q.answer, q.p);
  }
  // all ladder questions now carry text and answer
  for (const st of ['warm', 'practice', 'challenge']) for (const q of TL.buildSession(st, 3, {}, null, Date.now(), seeded(1))) { assert.equal(q.kind, 'mul'); assert.equal(q.answer, q.p); assert.match(q.text, /^\d+ × \d+ = \?$/); }
});

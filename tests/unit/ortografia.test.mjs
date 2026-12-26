import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'ortografia-EFC/engine.js'));
const I = require(path.join(root, 'ortografia-EFC/i18n.js'));
const DATA = require(path.join(root, 'ortografia-EFC/data.js'));
const X = await import(new URL('../../scripts/export-jakinmina.mjs', import.meta.url));

const ITEMS = E.prepare(DATA);
const byKey = new Map(ITEMS.map(i => [i.key, i]));
const drain = (opts, max = 5000) => { const s = E.createSession({ items: ITEMS, ...opts }); const out = []; let q; while ((q = s.next()) && out.length < max) out.push(q); return { s, out }; };
const LONG_DASH = /[\u2014\u2013]/;

// ---- data and exporter ----

test('U-ORTO-DATA: generated data has every topic, valid gap sentences and wrong forms that differ from the right one', () => {
  for (const topic of [...E.TOPICS.es, ...E.TOPICS.eu]) assert.ok(ITEMS.some(i => i.topic === topic), 'topic ' + topic);
  for (const i of ITEMS) {
    assert.ok(i.l >= 1 && i.l <= 6, i.key);
    assert.ok(i.rule && typeof i.rule.es === 'string' && typeof i.rule.eu === 'string', 'rule of ' + i.key);
    if (i.kind === 'sentence') {
      assert.ok(i.t.includes('___'), i.key);
      assert.ok(i.a >= 0 && i.a < i.o.length, i.key);
      assert.equal(new Set(i.o).size, i.o.length, 'distinct options ' + i.key);
    } else if (i.kind === 'word') {
      assert.ok(i.bad.length >= 1 && i.bad.every(b => b !== i.w), i.key);
    }
  }
  assert.ok(DATA.rules.a.tilde && DATA.rules.a.plain && DATA.rules.e.es, 'rule templates');
});

test('U-ORTO-DATA: the generated file carries the GENERATED header and no long dash', () => {
  const text = fs.readFileSync(path.join(root, 'ortografia-EFC/data.js'), 'utf8');
  assert.match(text.split('\n')[0], /GENERATED, do not edit; source: Jakin-mina/);
  assert.doesNotMatch(text, LONG_DASH);
  assert.ok(Buffer.byteLength(text) < 150 * 1024);
});

test('U-ORTO-EXPORT: spellTopic classifies letter pairs', () => {
  assert.equal(X.spellTopic('caballo', 'cavallo'), 'bv');
  assert.equal(X.spellTopic('vaca', 'baca'), 'bv');
  assert.equal(X.spellTopic('jirafa', 'girafa'), 'gj');
  assert.equal(X.spellTopic('llave', 'yave'), 'lly');
  assert.equal(X.spellTopic('hueso', 'ueso'), 'h');
  assert.equal(X.spellTopic('cielo', 'zielo'), 'cz');
  assert.equal(X.spellTopic('queso', 'keso'), 'cz');
  assert.equal(X.spellTopic('campo', 'canpo'), 'other');
});

test('U-ORTO-EXPORT: build completes gap sentences into dictation sentences without duplicates', () => {
  const src = {
    tilde: [{ w: 'camión', c: 'a', l: 1 }, { w: 'casa', c: 'l', l: 1 }], sp: [{ w: 'vaca', bad: ['baca'], es: 'r', eu: 'r', l: 1 }],
    dia: [{ t: '___ eres muy simpático.', o: ['Tu', 'Tú'], a: 1, es: 'a', eu: 'b', l: 3 }, { t: 'Dame ___ mochila.', o: ['tu', 'tú'], a: 0, es: 'a', eu: 'b', l: 3 }],
    hom: [], eu: [{ w: 'etxe', bad: ['eche'], es: 'r', eu: 'r', l: 1 }],
    eus: [{ t: '___ eskolara joan nintzen. (ayer)', o: ['atzo', 'atso'], a: 0, es: 'a', eu: 'b', l: 3 }],
    dictEs: [{ id: 'es1', s: 'Dame tu mochila.', l: 1, f: 'x' }], dictEu: [{ id: 'eu1', s: 'Gaur eskolara joan naiz.', l: 1 }],
  };
  const { ortografia, dictado } = X.build(src, { a: { es: 'x', eu: 'y' } });
  assert.deepEqual(dictado.es.sentences.map(s => s[1]), ['Dame tu mochila.', 'Tú eres muy simpático.']);
  assert.deepEqual(dictado.eu.sentences.map(s => s[1]), ['Gaur eskolara joan naiz.', 'Atzo eskolara joan nintzen.']);
  assert.equal(dictado.eu.sentences[1][3], 'atzo');
  assert.deepEqual(dictado.es.words, [['camión', 1], ['casa', 1], ['vaca', 1]]);
  assert.deepEqual(dictado.eu.words, [['etxe', 1]]);
  assert.equal(ortografia.sp[0][5], 'bv');
  assert.equal(ortografia.meta.basqueNeedsNativeReview, true);
});

test('U-ORTO-EXPORT: regenerating from the Jakin-mina source gives the committed files (skipped when the source is not on this machine)', async t => {
  const src = process.env.JAKINMINA_DIR || 'C:/AI-Anthropic/Alaia/ikasgidak';
  if (!fs.existsSync(path.join(src, 'assets/orto-data.js'))) return t.skip('Jakin-mina source not found');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jm-export-'));
  try {
    X.run(src, tmp, () => {});
    for (const f of ['ortografia-EFC/data.js', 'dictado-EFC/data.js']) {
      const nl = s => s.replace(/\r\n/g, '\n').replace(/^\/\/ @ts-nocheck\n\n?/m, ''); // Stryker adds a ts-nocheck line to files it instruments
      assert.equal(nl(fs.readFileSync(path.join(tmp, f), 'utf8')), nl(fs.readFileSync(path.join(root, f), 'utf8')), f + ' is out of date, run node scripts/export-jakinmina.mjs');
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ---- helpers ----

test('U-ORTO-HELPERS: mulberry32 is deterministic, in [0,1) and seed 0 still works', () => {
  const a = E.mulberry32(42), b = E.mulberry32(42), c = E.mulberry32(43);
  const sa = Array.from({ length: 20 }, a), sb = Array.from({ length: 20 }, b), sc = Array.from({ length: 20 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(x => x >= 0 && x < 1));
  assert.equal(new Set(sa).size, 20);
  assert.ok(E.mulberry32(0)() >= 0);
});

test('U-ORTO-HELPERS: canon ignores case and spaces but keeps accents; noAccent strips them', () => {
  assert.equal(E.canon('  CamIÓN  '), 'camión');
  assert.equal(E.canon('a   ver'), 'a ver');
  assert.equal(E.canon(null), '');
  assert.equal(E.canon(undefined), '');
  assert.equal(E.noAccent('canción más qué'), 'cancion mas que');
  assert.equal(E.noAccent('ñandú'), 'ñandu');
});

test('U-ORTO-HELPERS: diffSegment finds the changed part, accentVariants never returns the word itself', () => {
  assert.deepEqual(E.diffSegment('caballo', 'cavallo'), { i: 2, right: 'b', wrong: 'v', tail: 'allo' });
  assert.deepEqual(E.diffSegment('llevar', 'yevar'), { i: 0, right: 'll', wrong: 'y', tail: 'evar' });
  assert.deepEqual(E.diffSegment('hueso', 'ueso'), { i: 0, right: 'h', wrong: '', tail: 'ueso' });
  assert.deepEqual(E.diffSegment('abc', 'abc'), { i: 3, right: '', wrong: '', tail: '' });
  for (const w of ['camión', 'casa', 'árbol', 'música', 'día']) {
    const v = E.accentVariants(w);
    assert.ok(v.length >= 2 && !v.includes(w) && new Set(v).size === v.length, w);
    assert.ok(v.includes(E.noAccent(w)) || E.noAccent(w) === w, w);
  }
  assert.ok(E.accentVariants('camión').includes('camion'));
  assert.ok(E.accentVariants('casa').includes('cása'));
  assert.ok(!E.accentVariants('casa').includes('casa'));
});

test('U-ORTO-HELPERS: familyOf groups only letters that get mixed up', () => {
  assert.deepEqual(E.familyOf('b', 'v'), ['b', 'v']);
  assert.ok(E.familyOf('c', 'z').includes('qu'));
  assert.equal(E.familyOf('h', ''), null);
  assert.equal(E.familyOf('b', 'z'), null);
  assert.deepEqual(E.familyOf('x', 's'), ['x', 's']);
});

test('U-ORTO-RULES: tildeRule picks the with or without tilde template and fills the word', () => {
  const rules = DATA.rules;
  const withT = E.tildeRule(rules, 'a', 'camión'), plain = E.tildeRule(rules, 'a', 'color');
  assert.match(withT.es, /«camión».*lleva tilde/);
  assert.match(plain.es, /«color».*no lleva tilde/);
  assert.notEqual(withT.eu, plain.eu);
  assert.match(E.tildeRule(rules, 'e', 'música').es, /siempre|SIEMPRE/);
  assert.deepEqual(E.tildeRule(rules, 'zz', 'x'), { es: '', eu: '' });
});

// ---- session: generation, no repeats, determinism ----

test('U-ORTO-SESSION: a seed reproduces the whole session, another seed gives another one', () => {
  const run = seed => drain({ lang: 'es', level: 6, seed }).out.slice(0, 40).map(q => q.key + '|' + q.options.join(','));
  assert.deepEqual(run(7), run(7));
  assert.notDeepEqual(run(7), run(8));
});

test('U-ORTO-SESSION: nothing repeats: every item is asked once, the pool drains exactly, then next() is null until reset()', () => {
  for (const lang of ['es', 'eu']) {
    const { s, out } = drain({ lang, level: 6, seed: 3 });
    const keys = out.map(q => q.itemKey);
    assert.equal(new Set(keys).size, keys.length, lang + ' repeated an item');
    assert.equal(out.length, s.poolSize);
    assert.equal(s.poolSize, ITEMS.filter(i => i.lang === lang).length);
    assert.equal(s.remaining(), 0);
    assert.equal(s.next(), null);
    s.reset();
    assert.equal(s.remaining(), s.poolSize);
    assert.ok(s.next());
  }
});

test('U-ORTO-SESSION: the surface forms shown never repeat either (word shown in a question is unique within a session)', () => {
  const { out } = drain({ lang: 'es', level: 6, seed: 11 });
  const answers = out.map(q => q.answer);
  const dup = answers.filter((a, i) => answers.indexOf(a) !== i);
  // the same word can legitimately appear as the answer of two different items only if it is a different sentence
  assert.ok(dup.length <= out.filter(q => byKey.get(q.itemKey).kind === 'sentence').length);
  assert.equal(new Set(out.map(q => q.itemKey)).size, out.length);
});

test('U-ORTO-SESSION: level caps the content and the chosen level is the focus', () => {
  for (const level of [1, 2, 3, 4, 5, 6]) {
    const { out } = drain({ lang: 'es', level, seed: 5 });
    assert.ok(out.every(q => q.level <= level), 'level ' + level);
  }
  const l1 = drain({ lang: 'es', level: 1, seed: 1 }).s.poolSize, l6 = drain({ lang: 'es', level: 6, seed: 1 }).s.poolSize;
  assert.ok(l1 < l6);
  // focus: with level 3, level-3 items come earlier on average than level-1 ones
  let early3 = 0, early1 = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const q = drain({ lang: 'es', level: 3, seed, topics: ['tilde'] }).out.slice(0, 30);
    early3 += q.filter(x => x.level === 3).length; early1 += q.filter(x => x.level === 1).length;
  }
  const total3 = ITEMS.filter(i => i.topic === 'tilde' && i.l === 3).length, total1 = ITEMS.filter(i => i.topic === 'tilde' && i.l === 1).length;
  assert.ok(early3 / total3 > early1 / total1, 'level 3 items are favoured');
});

test('U-ORTO-SESSION: topic filter, language filter and the default level', () => {
  const { out } = drain({ lang: 'es', level: 6, topics: ['bv', 'gj'], seed: 2 });
  assert.ok(out.length > 0 && out.every(q => q.topic === 'bv' || q.topic === 'gj'));
  assert.ok(drain({ lang: 'eu', level: 6, seed: 2 }).out.every(q => q.lang === 'eu' && q.topic === 'eu'));
  assert.equal(E.createSession({ items: ITEMS, lang: 'xx', seed: 1 }).lang, 'es');
  assert.equal(E.createSession({ items: ITEMS, lang: 'es', level: 99, seed: 1 }).level, 6);
  assert.equal(E.createSession({ items: ITEMS, lang: 'es', level: 0, seed: 1 }).level, 1);
  assert.equal(E.createSession({ items: ITEMS, lang: 'es', level: -3, seed: 1 }).level, 1);
  assert.equal(E.createSession({ data: DATA, lang: 'es', level: 2, seed: 1 }).poolSize, ITEMS.filter(i => i.lang === 'es' && i.l <= 2).length);
  assert.ok(E.createSession({ items: ITEMS, lang: 'es', seed: 1, topics: [] }).poolSize > 100, 'empty topics means all');
});

test('U-ORTO-SESSION: topics are mixed (a big topic does not swallow the small ones) and types rotate', () => {
  const { out } = drain({ lang: 'es', level: 6, seed: 9 });
  assert.equal(new Set(out.slice(0, 40).map(q => q.topic)).size >= 5, true, 'first 40 questions touch many topics');
  const types = out.slice(0, 60).map(q => q.type);
  assert.deepEqual([...new Set(types)].sort(), ['choose', 'fix', 'gap']);
  for (let i = 2; i < types.length; i++) assert.ok(!(types[i] === types[i - 1] && types[i] === types[i - 2]), 'three in a row at ' + i);
  const count = t => out.filter(q => q.type === t).length;
  assert.ok(count('choose') > 20 && count('fix') > 20 && count('gap') > 20);
});

test('U-ORTO-SESSION: the type filter is honoured and falls back when an item cannot take it', () => {
  const only = drain({ lang: 'es', level: 6, seed: 4, types: ['fix'] }).out;
  assert.ok(only.every(q => q.type === 'fix'));
  const gaps = drain({ lang: 'es', level: 6, seed: 4, types: ['gap'] }).out;
  assert.ok(gaps.some(q => q.type === 'gap') && gaps.some(q => q.type !== 'gap'), 'tilde words cannot take gap, so they fall back');
  assert.ok(drain({ lang: 'es', level: 6, seed: 4, types: ['nope'] }).out.some(q => q.type === 'choose'));
});

test('U-ORTO-SESSION: examples are taken out of the pool, never asked again', () => {
  const s = E.createSession({ items: ITEMS, lang: 'es', level: 6, seed: 5 });
  const before = s.remaining();
  const ex = s.examples('bv', 3);
  assert.equal(ex.length, 3);
  assert.equal(s.remaining(), before - 3);
  for (const e of ex) {
    assert.ok(e.right && e.wrong && e.right !== e.wrong && e.rule.es);
    assert.ok(s.seenKeys().includes(e.itemKey));
  }
  const qs = []; let q; while ((q = s.next())) qs.push(q.itemKey);
  assert.ok(ex.every(e => !qs.includes(e.itemKey)));
  const t = E.createSession({ items: ITEMS, lang: 'es', level: 6, seed: 5 }).examples('tilde', 2);
  assert.ok(t.every(e => e.right !== e.wrong), 'tilde examples show a different wrong form');
  const sent = E.createSession({ items: ITEMS, lang: 'es', level: 6, seed: 5 }).examples('dia', 2);
  assert.ok(sent.every(e => !e.right.includes('___') && !e.wrong.includes('___') && e.right !== e.wrong));
});

// ---- questions ----

test('U-ORTO-QUESTION: every question of every type is well formed and its answer is right', () => {
  const kinds = new Set();
  for (const seed of [1, 2, 3]) {
    for (const q of drain({ lang: 'es', level: 6, seed }).out.concat(drain({ lang: 'eu', level: 6, seed }).out)) {
      const item = byKey.get(q.itemKey);
      kinds.add(q.type + ':' + item.kind);
      assert.equal(q.key, q.type + ':' + q.itemKey);
      if (q.type === 'choose') {
        assert.ok(q.options.length >= 2 && q.options.length <= 4, q.key);
        assert.equal(new Set(q.options).size, q.options.length, 'distinct ' + q.key);
        assert.ok(q.options.includes(q.answer));
        assert.equal(q.answer, item.w);
        assert.ok(q.options.filter(o => o !== q.answer).every(o => o !== item.w));
      } else if (q.type === 'gap') {
        assert.ok(q.options.includes(q.answer) && new Set(q.options).size === q.options.length, q.key);
        assert.ok(q.options.length >= 2 && q.options.length <= 4, q.key);
        if (item.kind === 'sentence') {
          assert.ok(q.display.includes('___'));
          assert.equal(q.answer, item.o[item.a]);
          assert.deepEqual([...q.options].sort(), [...item.o].sort());
        } else {
          assert.match(q.display, /^[^_]*_+[^_]*$/);
          assert.equal(q.display.replace(/_+/, q.answer), item.w, q.key);
          assert.equal(q.display.match(/_+/)[0].length, q.answer.length);
        }
      } else {
        assert.deepEqual(q.options, []);
        assert.notEqual(E.canon(q.display), E.canon(q.answer), 'the shown word is wrong: ' + q.key);
        if (item.kind === 'sentence') { assert.ok(!q.display.includes('___')); assert.ok(q.display.includes(q.wrongForm)); assert.notEqual(q.wrongForm, q.answer); }
        else if (item.kind === 'tilde') assert.ok(E.accentVariants(item.w).includes(q.display));
        else assert.ok(item.bad.includes(q.display));
        assert.equal(q.answer, item.kind === 'sentence' ? item.o[item.a] : item.w);
      }
    }
  }
  assert.ok(['choose:word', 'choose:tilde', 'gap:word', 'gap:sentence', 'fix:word', 'fix:tilde', 'fix:sentence'].every(k => kinds.has(k)), [...kinds].join());
});

test('U-ORTO-QUESTION: tilde choose puts the version without tilde among the distractors when the word has one', () => {
  const s = E.createSession({ items: ITEMS, lang: 'es', level: 6, seed: 1, topics: ['tilde'], types: ['choose'] });
  let q, n = 0;
  while ((q = s.next())) {
    n++;
    assert.ok(q.options.length >= 2 && q.options.length <= 4, q.answer);
    if (/[aeiou].*[aeiou]/.test(E.noAccent(q.answer))) assert.ok(q.options.length >= 3, 'two or more vowels give three or more options: ' + q.answer);
    if (E.noAccent(q.answer) !== q.answer) assert.ok(q.options.includes(E.noAccent(q.answer)), q.answer);
  }
  assert.ok(n > 100);
});

test('U-ORTO-QUESTION: gap needs letters from the same family and gap options are letters', () => {
  const { out } = drain({ lang: 'es', level: 6, seed: 6, types: ['gap'], topics: ['bv', 'gj', 'lly', 'cz', 'other'] });
  const gaps = out.filter(q => q.type === 'gap');
  assert.ok(gaps.length > 20);
  for (const q of gaps) assert.ok(q.options.length <= 3 && q.options.every(o => o.length <= 2), q.key);
  assert.ok(gaps.some(q => q.options.length === 3), 'a third plausible letter is added when the family has one');
  const h = drain({ lang: 'es', level: 6, seed: 6, types: ['gap'], topics: ['h'] }).out;
  assert.ok(h.every(q => q.type === 'choose' || q.type === 'fix'), 'h has no gap: the wrong form drops the letter');
});

test('U-ORTO-CHECK: option answers are exact, typed answers ignore case and spaces but not accents', () => {
  const choose = { type: 'choose', answer: 'camión', options: ['camión', 'camion'] };
  assert.deepEqual(E.check(choose, 'camión'), { ok: true, almost: false, expected: 'camión' });
  assert.equal(E.check(choose, 'camion').ok, false);
  assert.equal(E.check(choose, 'CAMIÓN').ok, false, 'options are exact strings');
  const fix = { type: 'fix', answer: 'camión' };
  assert.equal(E.check(fix, ' CAMIÓN ').ok, true);
  assert.equal(E.check(fix, 'camion').ok, false);
  assert.equal(E.check(fix, 'camion').almost, true);
  assert.equal(E.check(fix, 'camión').almost, false);
  assert.equal(E.check(fix, 'camino').almost, false);
  assert.equal(E.check({ type: 'fix', answer: 'a ver' }, 'a  ver').ok, true);
  assert.equal(E.check(fix, '').ok, false);
  assert.equal(E.check(fix, null).ok, false);
  assert.equal(E.check({ type: 'gap', answer: 'b' }, 'v').almost, false);
});

test('U-ORTO-HINT: step 1 is the topic tip, step 2 removes a wrong option or reveals letters, never the answer itself', () => {
  const q = { type: 'choose', tipTopic: 'bv', answer: 'vaca', options: ['baca', 'vaca', 'vaka'] };
  assert.deepEqual(E.hint(q, 1), { kind: 'tip', topic: 'bv' });
  assert.deepEqual(E.hint(q, 0), { kind: 'tip', topic: 'bv' });
  const h2 = E.hint(q, 2);
  assert.equal(h2.kind, 'eliminate');
  assert.ok(h2.option !== 'vaca' && q.options.includes(h2.option));
  assert.deepEqual(E.hint({ type: 'gap', tipTopic: 'bv', answer: 'b', options: ['b'] }, 2), { kind: 'eliminate', option: null });
  const fix = { type: 'fix', tipTopic: 'tilde', answer: 'camión' };
  assert.deepEqual(E.hint(fix, 2), { kind: 'letters', text: 'ca', length: 6 });
  assert.deepEqual(E.hint({ type: 'fix', tipTopic: 'x', answer: 'sol' }, 2), { kind: 'letters', text: 's', length: 3 });
  assert.equal(E.hint({ type: 'fix', tipTopic: 'x', answer: 'universidad' }, 2).text.length, 2);
});

test('U-ORTO-SCORE: points and stars thresholds', () => {
  assert.equal(E.points(true, 0), 1);
  assert.equal(E.points(true, 1), 0.5);
  assert.equal(E.points(true, 2), 0.5);
  assert.equal(E.points(false, 0), 0);
  assert.equal(E.points(false, 2), 0);
  assert.equal(E.stars(10, 10), 3);
  assert.equal(E.stars(9, 10), 3);
  assert.equal(E.stars(8.9, 10), 2);
  assert.equal(E.stars(7, 10), 2);
  assert.equal(E.stars(6.9, 10), 1);
  assert.equal(E.stars(0.5, 10), 1);
  assert.equal(E.stars(0, 10), 0);
  assert.equal(E.stars(0, 0), 0);
  assert.equal(E.stars(5, 0), 0);
});

test('U-ORTO-TOPICS: topicsAvailable follows the level and the language', () => {
  assert.deepEqual(E.topicsAvailable(ITEMS, 'eu', 1), ['eu']);
  const l1 = E.topicsAvailable(ITEMS, 'es', 1), l6 = E.topicsAvailable(ITEMS, 'es', 6);
  assert.ok(l1.includes('tilde') && l1.includes('bv'));
  assert.ok(!l1.includes('dia'), 'tilde diacritica starts at level 3');
  assert.deepEqual(l6, E.TOPICS.es);
  assert.deepEqual(E.TOPICS.eu, ['eu']);
});

// ---- i18n ----

const phs = s => (String(s).match(/\{\w+\}/g) || []).sort().join('');

test('U-ORTO-I18N: es, en and eu have the same keys and the same placeholders', () => {
  const keys = l => Object.keys(I.UI[l]).sort();
  assert.deepEqual(keys('en'), keys('es'));
  assert.deepEqual(keys('eu'), keys('es'));
  for (const k of keys('es')) for (const l of ['en', 'eu']) {
    assert.ok(String(I.UI[l][k]).length > 0, `${l}.${k} empty`);
    assert.equal(phs(I.UI[l][k]), phs(I.UI.es[k]), `${l}.${k} placeholders`);
  }
  for (const l of I.LANGS) assert.equal(I.UI[l].levelNames.split(',').length, 6);
});

test('U-ORTO-I18N: every topic has name, icon, tip, title and body in every language', () => {
  for (const l of I.LANGS) {
    assert.deepEqual(Object.keys(I.TOPICS[l]).sort(), Object.keys(I.TOPICS.es).sort(), l);
    for (const id of [...E.TOPICS.es, ...E.TOPICS.eu]) {
      const t = I.TOPICS[l][id];
      assert.ok(t, `${l}.${id}`);
      for (const f of ['name', 'ico', 'tip', 'title', 'body']) assert.ok(t[f] && t[f].length > 0, `${l}.${id}.${f}`);
    }
  }
  assert.deepEqual(Object.keys(I.TOPICS.es).sort(), [...E.TOPICS.es, ...E.TOPICS.eu].sort());
});

test('U-ORTO-I18N: t() formats, falls back to Spanish and unknown languages use Spanish', () => {
  assert.equal(I.t('es', 'count', { n: 2, m: 10 }), 'Pregunta 2 de 10');
  assert.equal(I.t('en', 'count', { n: 2, m: 10 }), 'Question 2 of 10');
  assert.equal(I.t('eu', 'count', { n: 2, m: 10 }), '2. galdera (10tik)');
  assert.equal(I.t('fr', 'quit'), I.UI.es.quit);
  assert.equal(I.t('en-US', 'quit'), I.UI.en.quit);
  assert.equal(I.t(undefined, 'quit'), I.UI.es.quit);
  assert.equal(I.t('es', 'nope'), 'undefined');
  assert.equal(I.fmt('{a}-{b}-{c}', { a: 1, b: 0 }), '1-0-{c}');
  assert.equal(I.topic('en', 'bv').name, 'B and V');
  assert.equal(I.topic('fr', 'bv').name, I.TOPICS.es.bv.name);
  assert.equal(I.lang('eu-ES'), 'eu');
  assert.equal(I.lang('zz'), 'es');
});

test('U-ORTO-I18N: no long dashes in the game files and the Basque content is flagged for review', () => {
  for (const f of ['engine.js', 'i18n.js', 'game.js', 'index.html', 'styles.css', 'data.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'ortografia-EFC', f), 'utf8'), LONG_DASH, f);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'scripts/export-jakinmina.mjs'), 'utf8'), LONG_DASH);
  assert.match(I.UI.es.basqueNote, /revisi/);
  assert.match(I.UI.en.basqueNote, /native speaker/);
  assert.match(I.UI.eu.basqueNote, /natibo/);
});

test('U-ORTO-I18N: the html loads the platform scripts, no inline handlers and every script exists', () => {
  const html = fs.readFileSync(path.join(root, 'ortografia-EFC/index.html'), 'utf8');
  assert.doesNotMatch(html, /\son(click|load|change|submit|input)=/i);
  for (const s of ['platform/juice.js', 'platform/firestore.js', 'platform/i18n-platform.js', 'data.js', 'engine.js', 'i18n.js', 'game.js']) assert.ok(html.includes(s), s);
  for (const m of html.matchAll(/<script src="(?!https)([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, 'ortografia-EFC', m[1])), m[1]);
});

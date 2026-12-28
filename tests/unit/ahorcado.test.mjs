import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'ahorcado-EFC/engine.js'));
const I = require(path.join(root, 'ahorcado-EFC/i18n.js'));
const DATA = require(path.join(root, 'ahorcado-EFC/data.js'));
const X = await import(new URL('../../scripts/export-ahorcado.mjs', import.meta.url));

const ITEMS = E.prepare(DATA);
const drain = (opts, max = 5000) => { const s = E.createSession({ items: ITEMS, ...opts }); const out = []; let q; while ((q = s.next()) && out.length < max) out.push(q); return { s, out }; };
const LONG_DASH = /[—–]/;
/** A question for a made-up word, to test the game rules without depending on the data. */
const q = (word, extra = {}) => ({ id: 1, type: 'classic', lang: 'es', word, letters: E.norm(word), emoji: '🐶', pic: '🐶', meaning: 'dog', lives: 6, given: [], ...extra });

// ---- data and exporter (UC-GH-171) ----

test('U-AHO-DATA: every language has words, topics are known, words are letters only and the three bands are used', () => {
  for (const lang of E.LANGS) {
    const items = ITEMS.filter(i => i.lang === lang);
    assert.ok(items.length >= 50, lang);
    for (const i of items) {
      assert.ok(DATA.topics[i.topic], 'topic of ' + i.key);
      assert.match(i.w, /^[a-zñáéíóúü]+$/, i.key);
      assert.ok(i.meaning && typeof i.meaning === 'string', 'meaning of ' + i.key);
      assert.equal(i.letters.length, [...i.w].length, 'normalised length of ' + i.key);
    }
    assert.equal(new Set(items.map(i => i.key)).size, items.length, 'unique keys ' + lang);
  }
  assert.ok(ITEMS.filter(i => i.lang === 'eu').length < ITEMS.filter(i => i.lang === 'es').length, 'Basque is the thin set');
  for (const l of [1, 2, 3]) assert.ok(ITEMS.some(i => i.l === l && i.lang === 'es'), 'band ' + l);
  for (const id of Object.keys(DATA.topics)) for (const l of ['es', 'en', 'eu']) assert.ok(I.topicName(DATA, l, id), id + l);
  assert.equal(I.topicName(DATA, 'es', 'nope'), 'nope');
});

test('U-AHO-DATA: the generated file has the GENERATED header, no long dash, and is up to date with the sources', () => {
  const file = path.join(root, 'ahorcado-EFC/data.js');
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text.split('\n')[0], /GENERATED, do not edit; source: vocabMaster-EFC/);
  assert.doesNotMatch(text, LONG_DASH);
  assert.ok(Buffer.byteLength(text) < 60 * 1024);
  const nl = s => s.replace(/\r\n/g, '\n').replace(/^\/\/ @ts-nocheck\n\n?/m, '');   // Stryker adds a ts-nocheck line to files it instruments
  assert.equal(nl(X.render(X.buildData(root))), nl(text), 'run: node scripts/export-ahorcado.mjs');
});

test('U-AHO-EXPORT: words with spaces or hyphens are left out, Basque topics are mapped to the shared ids', () => {
  const d = X.buildData(root);
  for (const lang of ['es', 'en', 'eu']) for (const row of d[lang]) assert.doesNotMatch(row[0], /[ \-']/);
  assert.ok(!d.en.some(r => r[0] === 'ice cream'));
  assert.deepEqual([...new Set(d.eu.map(r => r[1]))].sort(), ['animals', 'body', 'colors', 'family', 'food', 'school']);
});

// ---- letters ----

test('U-AHO-NORM: accents and case are ignored, the n with tilde is its own letter', () => {
  assert.equal(E.norm('Pájaro'), 'pajaro');
  assert.equal(E.norm('ÁÉÍÓÚÜ'), 'aeiouu');
  assert.equal(E.norm('Año'), 'año');
  assert.equal(E.norm(null), '');
  assert.equal(E.norm(undefined), '');
  assert.equal(E.norm('niño') === E.norm('nino'), false);
});

test('U-AHO-NORM: levelOf uses the length bands 5, 7 and longer', () => {
  assert.equal(E.levelOf('gato'), 1);
  assert.equal(E.levelOf('perro'), 1);
  assert.equal(E.levelOf('caballo'), 2);
  assert.equal(E.levelOf('pantalon'), 3);
  assert.equal(E.levelOf('abcdef'), 2);
});

test('U-AHO-LETTER: letterKey accepts the alphabet of the language only', () => {
  assert.equal(E.letterKey(q('a'), 'A'), 'a');
  assert.equal(E.letterKey(q('a'), 'á'), 'a');
  assert.equal(E.letterKey(q('a'), 'ñ'), 'ñ');
  assert.equal(E.letterKey(q('a', { lang: 'en' }), 'ñ'), '');
  assert.equal(E.letterKey(q('a', { lang: 'eu' }), 'ñ'), 'ñ');
  for (const bad of ['1', ' ', '', 'ab', '-', 'Enter', null, undefined]) assert.equal(E.letterKey(q('a'), bad), '', String(bad));
  for (const l of E.LANGS) assert.ok(E.ALPHABET[l].includes('z') && E.ALPHABET[l].includes('a'));
});

// ---- one word ----

test('U-AHO-PLAY: a right letter fills every place and an accented letter matches its plain key', () => {
  const g = E.newGame(q('pájaro'));
  assert.deepEqual(E.guess(g, 'a'), { ok: true, invalid: false, repeated: false, hit: true, left: 6 });
  assert.deepEqual(E.mask(g), [null, 'á', null, 'a', null, null]);
  assert.equal(E.status(g), 'playing');
  E.guess(g, 'P'); E.guess(g, 'j'); E.guess(g, 'r'); E.guess(g, 'o');
  assert.equal(E.status(g), 'won');
  assert.deepEqual(E.mask(g).join(''), 'pájaro');
});

test('U-AHO-PLAY: a wrong letter costs a life, a repeated or invalid one costs nothing, the game ends at zero lives', () => {
  const g = E.newGame(q('sol', { lives: 3 }));
  assert.deepEqual(E.guess(g, 'z'), { ok: true, invalid: false, repeated: false, hit: false, left: 2 });
  assert.equal(E.guess(g, 'z').repeated, true);
  assert.equal(E.guess(g, 'Z').left, 2);
  assert.equal(E.guess(g, '5').invalid, true);
  assert.equal(E.guess(g, '5').left, 2);
  E.guess(g, 'x');
  assert.equal(E.status(g), 'playing');
  const last = E.guess(g, 'q');
  assert.equal(last.left, 0);
  assert.equal(E.status(g), 'lost');
  const after = E.guess(g, 's');
  assert.equal(after.over, true);
  assert.equal(after.ok, false);
  assert.equal(E.mask(g).every(c => c === null), true, 'a lost game does not reveal by itself');
  assert.deepEqual(g.wrong, ['z', 'x', 'q']);
});

test('U-AHO-PLAY: a repeated right letter is a repeat too, and a won game accepts no more letters', () => {
  const g = E.newGame(q('ya'));
  E.guess(g, 'y');
  assert.equal(E.guess(g, 'y').repeated, true);
  E.guess(g, 'a');
  assert.equal(E.status(g), 'won');
  assert.equal(E.guess(g, 'z').over, true);
  assert.equal(g.wrong.length, 0);
});

test('U-AHO-PLAY: the vowels type starts with the vowels given and the blind type hides the picture', () => {
  const s = E.createSession({ items: ITEMS, lang: 'es', level: 3, seed: 5 });
  const seen = { classic: 0, vowels: 0, blind: 0 };
  let n = 0, qq;
  while ((qq = s.next()) && n < 60) {
    n++; seen[qq.type]++;
    if (qq.type === 'vowels') {
      assert.ok(qq.given.length >= 1 && qq.given.every(c => 'aeiou'.includes(c) && qq.letters.includes(c)), qq.word);
      const g = E.newGame(qq);
      assert.ok(E.mask(g).some(c => c !== null));
      assert.equal(E.status(g), 'playing', 'a word with consonants is never won by the given vowels');
    } else assert.deepEqual(qq.given, []);
    if (qq.type === 'blind') { assert.equal(qq.emoji, ''); assert.ok(qq.pic); } else assert.equal(qq.emoji, qq.pic);
  }
  assert.ok(seen.classic > 5 && seen.vowels > 5 && seen.blind > 5, JSON.stringify(seen));
});

test('U-AHO-HINT: the first hint is the meaning (and the picture), the second reveals the most frequent hidden letter, then none', () => {
  const g = E.newGame(q('banana', { emoji: '', pic: '🍌', meaning: 'banana' }));
  assert.deepEqual(E.hint(g), { kind: 'meaning', text: 'banana', emoji: '🍌' });
  assert.equal(g.guessed.length, 0);
  assert.deepEqual(E.hint(g), { kind: 'letter', letter: 'a' });
  assert.deepEqual(E.mask(g), [null, 'a', null, 'a', null, 'a']);
  assert.equal(g.wrong.length, 0, 'a hint costs no life');
  assert.equal(E.hint(g), null);
  assert.equal(E.MAX_HINTS, 2);
});

test('U-AHO-HINT: ties go to the first letter of the word, a won or lost game gives no hint, a hint can finish the word', () => {
  const g = E.newGame(q('sol'));
  E.hint(g);
  assert.equal(E.hint(g).letter, 's');
  const one = E.newGame(q('ya'));
  E.guess(one, 'y');
  E.hint(one);
  assert.equal(E.hint(one).letter, 'a');
  assert.equal(E.status(one), 'won');
  const lost = E.newGame(q('sol', { lives: 1 }));
  E.guess(lost, 'z');
  assert.equal(E.hint(lost), null);
  assert.equal(lost.hints, 0);
  assert.deepEqual(E.missing(E.newGame(q('casa'))).sort(), ['a', 'c', 's']);
});

test('U-AHO-POINTS: 1 clean, 0.75 with up to two misses, 0.5 with more or after a hint, 0 when lost; stars at 85 and 60 percent', () => {
  const won = (misses, hints) => { const g = E.newGame(q('ab', { lives: 8 })); 'zxqvwk'.slice(0, misses).split('').forEach(c => E.guess(g, c)); g.hints = hints; E.guess(g, 'a'); E.guess(g, 'b'); return E.points(g); };
  assert.equal(won(0, 0), 1);
  assert.equal(won(1, 0), 0.75);
  assert.equal(won(2, 0), 0.75);
  assert.equal(won(3, 0), 0.5);
  assert.equal(won(0, 1), 0.5);
  const lost = E.newGame(q('ab', { lives: 1 })); E.guess(lost, 'z');
  assert.equal(E.points(lost), 0);
  const playing = E.newGame(q('ab'));
  assert.equal(E.points(playing), 0);
  assert.equal(E.stars(0, 8), 0);
  assert.equal(E.stars(1, 8), 1);
  assert.equal(E.stars(4.8, 8), 2);
  assert.equal(E.stars(4.7, 8), 1);
  assert.equal(E.stars(6.8, 8), 3);
  assert.equal(E.stars(6.7, 8), 2);
  assert.equal(E.stars(5, 0), 0);
});

// ---- session ----

test('U-AHO-SESSION: the same seed gives the same words, another seed gives another order', () => {
  const key = o => drain(o).out.slice(0, 25).map(x => x.key).join();
  assert.equal(key({ lang: 'es', level: 3, seed: 42 }), key({ lang: 'es', level: 3, seed: 42 }));
  assert.notEqual(key({ lang: 'es', level: 3, seed: 42 }), key({ lang: 'es', level: 3, seed: 43 }));
  assert.equal(key({ lang: 'es', level: 3, seed: 0 }), key({ lang: 'es', level: 3, seed: 0 }));
});

test('U-AHO-SESSION: nothing repeats, the whole pool is used up exactly once, then next() is null until reset', () => {
  for (const [lang, level] of [['es', 3], ['en', 3], ['eu', 3], ['es', 1], ['eu', 1]]) {
    const { s, out } = drain({ lang, level, seed: 9 });
    const pool = ITEMS.filter(i => i.lang === lang && i.l <= level).length;
    assert.equal(out.length, pool, lang + level);
    assert.equal(new Set(out.map(x => x.itemKey)).size, pool);
    assert.ok(out.every(x => x.lang === lang && x.level <= level && x.lives === E.LIVES[level]));
    assert.equal(s.next(), null);
    assert.equal(s.remaining(), 0);
    s.reset();
    assert.equal(s.remaining(), pool);
    assert.deepEqual(s.seenKeys(), []);
    assert.ok(s.next());
  }
});

test('U-AHO-SESSION: the level is the focus, words of the chosen band come first more often, lives shrink with the level', () => {
  assert.deepEqual([E.LIVES[1], E.LIVES[2], E.LIVES[3]], [8, 7, 6]);
  let top = 0, total = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = E.createSession({ items: ITEMS, lang: 'es', level: 3, seed });
    for (let i = 0; i < 10; i++) { const x = s.next(); total++; if (x.level === 3) top++; }
  }
  const share3 = ITEMS.filter(i => i.lang === 'es' && i.l === 3).length / ITEMS.filter(i => i.lang === 'es').length;
  assert.ok(top / total > share3 + 0.05, `${top / total} vs ${share3}`);
  const lvl1 = drain({ lang: 'es', level: 1, seed: 1 }).out;
  assert.ok(lvl1.every(x => x.level === 1));
});

test('U-AHO-SESSION: options are normalised: unknown language falls back to es, level is clamped, topics and types filter', () => {
  assert.equal(E.createSession({ items: ITEMS, lang: 'xx', seed: 1 }).lang, 'es');
  assert.equal(E.createSession({ items: ITEMS, lang: 'es', level: 99, seed: 1 }).level, 3);
  assert.equal(E.createSession({ items: ITEMS, lang: 'es', level: -4, seed: 1 }).level, 1);
  assert.equal(E.createSession({ items: ITEMS, lang: 'es', level: 'x', seed: 1 }).level, 1);
  const topic = drain({ lang: 'en', level: 3, topics: ['animals'], seed: 2 }).out;
  assert.ok(topic.length >= 10 && topic.every(x => x.topic === 'animals'));
  const classic = drain({ lang: 'es', level: 3, types: ['classic'], seed: 2 }).out;
  assert.ok(classic.every(x => x.type === 'classic'));
  const bogus = drain({ lang: 'es', level: 3, types: ['nope'], seed: 2 }).out;
  assert.ok(bogus.length > 0 && bogus.some(x => x.type !== 'nope'));
  const fromData = E.createSession({ data: DATA, lang: 'eu', level: 3, seed: 1 });
  assert.equal(fromData.poolSize, 54);
  const noSeed = E.createSession({ items: ITEMS, lang: 'es', level: 1 });
  assert.ok(noSeed.next());
});

test('U-AHO-SESSION: types are mixed and balanced, the same type never comes twice in a row when another is possible', () => {
  const out = drain({ lang: 'es', level: 3, seed: 8 }).out.slice(0, 60);
  const count = {}; out.forEach(x => { count[x.type] = (count[x.type] || 0) + 1; });
  assert.equal(Object.keys(count).length, 3);
  assert.ok(Math.max(...Object.values(count)) - Math.min(...Object.values(count)) <= 3, JSON.stringify(count));
  let runs = 0; for (let i = 1; i < out.length; i++) if (out[i].type === out[i - 1].type) runs++;
  assert.ok(runs <= 3, 'repeated type in a row: ' + runs);
  const level1 = drain({ lang: 'es', level: 1, seed: 8 }).out;
  assert.ok(level1.every(x => x.type !== 'blind'), 'blind starts at level 2');
  assert.deepEqual(E.typesFor({ letters: 'sol' }, 3), ['classic', 'blind']);
  assert.deepEqual(E.typesFor({ letters: 'casa' }, 1), ['classic', 'vowels']);
  assert.deepEqual(E.typesFor({ letters: 'casa' }, 2), ['classic', 'vowels', 'blind']);
});

test('U-AHO-SESSION: lesson examples leave the pool, belong to the session language, and are never asked', () => {
  const s = E.createSession({ items: ITEMS, lang: 'en', level: 3, topics: ['food'], seed: 4 });
  const before = s.remaining();
  const ex = s.examples(3);
  assert.equal(ex.length, 3);
  assert.equal(s.remaining(), before - 3);
  assert.ok(ex.every(e => e.word && e.meaning && e.topic === 'food' && e.itemKey.startsWith('en:')));
  const asked = []; let x; while ((x = s.next())) asked.push(x.itemKey);
  ex.forEach(e => assert.ok(!asked.includes(e.itemKey)));
  assert.equal(asked.length, before - 3);
  assert.equal(E.createSession({ items: ITEMS, lang: 'eu', level: 1, seed: 1 }).examples(500).length, 19);
});

test('U-AHO-SESSION: topicsAvailable lists the topics of a language and level, sorted', () => {
  const es = E.topicsAvailable(ITEMS, 'es', 3);
  assert.deepEqual(es, Object.keys(DATA.topics).sort());
  assert.deepEqual(E.topicsAvailable(ITEMS, 'eu', 3), ['animals', 'body', 'colors', 'family', 'food', 'school']);
  assert.deepEqual(E.topicsAvailable([], 'es', 3), []);
  assert.deepEqual(E.topicsAvailable(ITEMS, 'xx', 3), []);
});

// ---- interface strings ----

test('U-AHO-I18N: es, en and eu have the same keys, placeholders match, no long dash, unknown languages fall back to Spanish', () => {
  const keys = l => Object.keys(I.UI[l]).sort().join();
  assert.equal(keys('en'), keys('es'));
  assert.equal(keys('eu'), keys('es'));
  const holes = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k of Object.keys(I.UI.es)) for (const l of ['en', 'eu']) assert.equal(holes(I.UI[l][k]), holes(I.UI.es[k]), `${l}.${k}`);
  for (const l of I.LANGS) for (const v of Object.values(I.UI[l])) assert.doesNotMatch(v, LONG_DASH);
  assert.equal(I.t('fr', 'quit'), I.UI.es.quit);
  assert.equal(I.t('en-US', 'quit'), 'Quit');
  assert.equal(I.t(undefined, 'quit'), 'Salir');
  assert.equal(I.t('es', 'lives', { n: 3, m: 8 }), 'Vidas: 3 de 8');
  assert.equal(I.t('es', 'lives'), 'Vidas: {n} de {m}');
  assert.equal(I.fmt('{a}{a}', { a: 0 }), '00');
  for (const l of I.LANGS) assert.equal(I.UI[l].levelNames.split(',').length, 3);
});

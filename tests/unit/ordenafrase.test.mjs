import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'ordenaFrase-EFC/engine.js'));
const I = require(path.join(root, 'ordenaFrase-EFC/i18n.js'));
const DATA = require(path.join(root, 'ordenaFrase-EFC/data.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

const ITEMS = E.prepare(DATA);
const byKey = new Map(ITEMS.map(i => [i.key, i]));
const LONG_DASH = /[—–]/;
const drain = (opts, max = 5000) => { const s = E.createSession({ items: ITEMS, ...opts }); const out = []; let q; while ((q = s.next()) && out.length < max) out.push(q); return { s, out }; };
const item = (text, alts = []) => E.prepare({ es: [['x', 1, 'svo', text, alts]] })[0];

// ---- data ----

test('U-OF-DATA: every language has the three topics at levels 1..6, unique ids and sentences that tokenize', () => {
  assert.equal(DATA.meta.basqueNeedsNativeReview, true);
  for (const lang of E.LANGS) {
    const rows = DATA[lang];
    assert.ok(rows.length >= 24, lang);
    assert.equal(new Set(rows.map(r => r[0])).size, rows.length, 'unique ids ' + lang);
    for (const topic of E.TOPICS[lang]) {
      const mine = rows.filter(r => r[2] === topic);
      assert.ok(mine.length >= 8, `${lang}/${topic} has ${mine.length}`);
      assert.ok(mine.some(r => r[1] === 1) && mine.some(r => r[1] >= 5), `${lang}/${topic} spans the levels`);
    }
    for (const [id, l, topic, text, alts] of rows) {
      assert.ok(l >= 1 && l <= E.MAX_LEVEL, id);
      assert.ok(E.TOPICS[lang].includes(topic), id);
      assert.ok(E.tokenize(text).words.length >= 2, id);
      assert.ok(Array.isArray(alts), id);
    }
  }
});

test('U-OF-DATA: the file has no long dash, every alternative uses exactly the words of the sentence, level grows with length', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'ordenaFrase-EFC/data.js'), 'utf8'), LONG_DASH);
  for (const it of ITEMS) {
    const q = E.build(it, Rnd.seeded(1), 1);
    assert.equal(q.valid.length, it.orders.length, 'all alternatives valid in ' + it.key);
    const sorted = o => o.slice().sort().join('|');
    for (const o of it.orders) assert.equal(sorted(o), sorted(it.orders[0]), 'same words in ' + it.key);
  }
  for (const lang of E.LANGS) {
    const avg = l => { const x = ITEMS.filter(i => i.lang === lang && i.l === l); return x.reduce((a, i) => a + i.words.length, 0) / x.length; };
    assert.ok(avg(6) > avg(1) + 3, lang + ' level 6 is longer than level 1');
  }
});

test('U-OF-I18N: es, en and eu have the same keys and topics; every placeholder survives; no long dash', () => {
  const keys = Object.keys(I.UI.es).sort();
  for (const l of ['en', 'eu']) assert.deepEqual(Object.keys(I.UI[l]).sort(), keys, l);
  for (const l of I.LANGS) for (const [k, v] of Object.entries(I.UI[l])) {
    assert.ok(String(v).length > 0, `${l}.${k}`);
    assert.doesNotMatch(String(v), LONG_DASH);
  }
  for (const l of I.LANGS) for (const id of ['svo', 'sov', 'adj', 'q']) {
    const tp = I.topic(l, id);
    assert.ok(tp.name && tp.ico && tp.tip && tp.title && tp.body.length > 40, `${l}/${id}`);
    assert.doesNotMatch(JSON.stringify(tp), LONG_DASH);
  }
  assert.equal(I.t('en', 'count', { n: 2, m: 10 }), 'Sentence 2 of 10');
  assert.equal(I.t('gl', 'quit'), I.t('es', 'quit'));
  assert.equal(I.t('xx', 'quit'), I.t('es', 'quit'));
  assert.equal(I.fmt('{a}-{b}', { a: 1 }), '1-{b}');
  assert.equal(I.topic('fr', 'svo').name, I.topic('es', 'svo').name);
  assert.equal(I.topic('en', 'nope'), undefined);
  assert.equal(I.UI.es.levelNames.split(',').length, 6);
});

// ---- tokenize, canon, orders ----

test('U-OF-TOKENS: tokenize separates the final mark and canon ignores case and punctuation', () => {
  assert.deepEqual(E.tokenize('Ana bebe agua.'), { words: ['Ana', 'bebe', 'agua'], end: '.' });
  assert.deepEqual(E.tokenize('  ¿Dónde   vives?  '), { words: ['¿Dónde', 'vives'], end: '?' });
  assert.deepEqual(E.tokenize('Hola, amigo!!'), { words: ['Hola,', 'amigo'], end: '!!' });
  assert.deepEqual(E.tokenize('sin marca'), { words: ['sin', 'marca'], end: '' });
  assert.deepEqual(E.tokenize(''), { words: [], end: '' });
  assert.deepEqual(E.tokenize(null), { words: [], end: '' });
  assert.equal(E.canon('¿Dónde,'), 'dónde');
  assert.equal(E.canon('  ÁRBOL.'), 'árbol');
  assert.equal(E.canon(null), '');
  assert.equal(E.canon('a;b:c!d"'), 'abcd');
});

test('U-OF-PREPARE: alternatives are kept, a duplicate of the main order is dropped', () => {
  const it = item('Hoy como pan.', ['Como pan hoy.', 'Hoy como pan.', 'como PAN hoy']);
  assert.equal(it.orders.length, 2);
  assert.deepEqual(it.orders[0], ['hoy', 'como', 'pan']);
  assert.deepEqual(it.orders[1], ['como', 'pan', 'hoy']);
  assert.equal(it.end, '.');
  assert.equal(E.prepare({}).length, 0);
  assert.equal(E.prepare({ es: [['k', 2, 'q', '¿Qué es?']] })[0].orders.length, 1);
});

test('U-OF-VALID: validOrders matches repeated words in reading order and drops impossible alternatives', () => {
  const tiles = [{ id: 0, text: 'el' }, { id: 1, text: 'perro' }, { id: 2, text: 've' }, { id: 3, text: 'el' }, { id: 4, text: 'gato' }];
  const v = E.validOrders(tiles, [['el', 'perro', 've', 'el', 'gato'], ['el', 'gato', 've', 'el', 'perro'], ['la', 'x']]);
  assert.deepEqual(v, [[0, 1, 2, 3, 4], [0, 4, 2, 3, 1]]);
  assert.deepEqual(E.validOrders(tiles, [['el', 'perro']]), [], 'a shorter order leaves tiles unused, so it is dropped');
});

// ---- build and check ----

test('U-OF-BUILD: the tiles are the words of the sentence, never already in a valid order, and keep their data', () => {
  for (const it of ITEMS) for (let seed = 1; seed <= 3; seed++) {
    const q = E.build(it, Rnd.seeded(seed), 7);
    assert.equal(q.id, 7); assert.equal(q.itemKey, it.key); assert.equal(q.key, it.key);
    assert.equal(q.lang, it.lang); assert.equal(q.level, it.l); assert.equal(q.topic, it.topic); assert.equal(q.tipTopic, it.topic);
    assert.equal(q.end, it.end); assert.equal(q.answer, it.words.join(' '));
    assert.equal(q.tiles.length, it.words.length);
    assert.deepEqual(q.tiles.map(t => t.id).sort((a, b) => a - b), it.words.map((_, i) => i));
    const shown = q.tiles.map(t => E.canon(t.text)).join('|');
    assert.ok(!it.orders.some(o => o.join('|') === shown), 'shuffled ' + it.key);
  }
});

test('U-OF-BUILD: a sentence that cannot be shuffled (one word, or all words the same) still builds', () => {
  const one = E.build(item('Hola.'), Rnd.seeded(1), 1);
  assert.equal(one.tiles.length, 1);
  const same = E.build(item('no no no.'), Rnd.seeded(1), 1);
  assert.equal(same.tiles.length, 3);
  assert.equal(E.check(same, [0, 1, 2]).ok, true);
});

test('U-OF-CHECK: right order, other valid order, repeated words, wrong, incomplete, marks', () => {
  const it = item('Hoy mis amigos juegan en el parque.', ['Mis amigos juegan en el parque hoy.', 'Mis amigos juegan hoy en el parque.']);
  const q = E.build(it, Rnd.seeded(4), 1);
  const idOf = w => q.tiles.find(t => E.canon(t.text) === w).id;
  const line = ws => ws.map(idOf);
  const main = 'hoy mis amigos juegan en el parque'.split(' ');
  assert.equal(E.check(q, line(main)).ok, true);
  assert.equal(E.check(q, line('mis amigos juegan en el parque hoy'.split(' '))).ok, true, 'other valid order');
  assert.equal(E.check(q, line('mis amigos juegan hoy en el parque'.split(' '))).ok, true);
  const bad = E.check(q, line('parque el en juegan amigos mis hoy'.split(' ')));
  assert.equal(bad.ok, false); assert.equal(bad.complete, true); assert.equal(bad.expected, q.answer);
  assert.equal(bad.rightCount, bad.marks.filter(Boolean).length);
  const swapped = E.check(q, line('hoy mis amigos juegan el en parque'.split(' ')));
  assert.equal(swapped.ok, false);
  assert.deepEqual(swapped.marks, [true, true, true, true, false, false, true]);
  assert.equal(swapped.rightCount, 5);
  const partial = E.check(q, line(['hoy', 'mis']));
  assert.equal(partial.ok, false); assert.equal(partial.complete, false); assert.deepEqual(partial.marks, [true, true]);
  const empty = E.check(q, []);
  assert.equal(empty.ok, false); assert.deepEqual(empty.marks, []);
  // the marks follow the valid order that fits best, not always the first
  const second = E.check(q, line('mis amigos juegan en el parque jamás'.split(' ').slice(0, 6)));
  assert.equal(second.marks.every(Boolean), true);
});

test('U-OF-CHECK: repeated words are interchangeable and case or commas never matter', () => {
  const q = E.build(item('El perro ve al perro.'), Rnd.seeded(9), 1);
  const ids = w => q.tiles.filter(t => E.canon(t.text) === w).map(t => t.id);
  const [p1, p2] = ids('perro');
  assert.equal(E.check(q, [ids('el')[0], p2, ids('ve')[0], ids('al')[0], p1]).ok, true);
  const c = E.build(item('Después de comer, mi padre lava los platos.', ['Mi padre lava los platos después de comer.']), Rnd.seeded(2), 1);
  const by = w => c.tiles.find(t => E.canon(t.text) === w).id;
  assert.equal(E.check(c, ['mi', 'padre', 'lava', 'los', 'platos', 'después', 'de', 'comer'].map(by)).ok, true);
});

// ---- hints ----

test('U-OF-HINT: step 1 is the topic tip, step 2 names the next tile and flags a wrong tile in the way', () => {
  const q = E.build(item('Ana bebe agua.'), Rnd.seeded(3), 1);
  const idOf = w => q.tiles.find(t => t.text === w).id;
  assert.deepEqual(E.hint(q, 1, []), { kind: 'tip', topic: 'svo' });
  assert.deepEqual(E.hint(q, 0, []), { kind: 'tip', topic: 'svo' });
  const h0 = E.hint(q, 2, []);
  assert.equal(h0.kind, 'next'); assert.equal(h0.text, 'Ana'); assert.equal(h0.position, 0); assert.equal(h0.wrongAt, false); assert.equal(h0.tile, idOf('Ana'));
  const h1 = E.hint(q, 2, [idOf('Ana')]);
  assert.equal(h1.text, 'bebe'); assert.equal(h1.position, 1); assert.equal(h1.wrongAt, false);
  const h2 = E.hint(q, 2, [idOf('agua'), idOf('bebe')]);
  assert.equal(h2.text, 'Ana'); assert.equal(h2.position, 0); assert.equal(h2.wrongAt, true);
  const h3 = E.hint(q, 2, [idOf('Ana'), idOf('bebe'), idOf('agua')]);
  assert.equal(h3.tile, null); assert.equal(h3.position, 3);
  assert.equal(E.hint(q, 2).text, 'Ana', 'placed is optional');
  // with two valid orders the hint follows the one the line already starts with
  const a = E.build(item('Hoy como pan.', ['Como pan hoy.']), Rnd.seeded(5), 1);
  const ai = w => a.tiles.find(t => E.canon(t.text) === w).id;
  assert.equal(E.hint(a, 2, [ai('como')]).text, 'pan');
  assert.equal(E.hint(a, 2, [ai('hoy')]).text, 'como');
  assert.equal(E.closestOrder(a, [ai('como'), ai('pan')])[2], ai('hoy'));
});

// ---- moves on the line ----

test('U-OF-MOVES: place, remove, shift and bank are pure and keep every tile once', () => {
  const p = [3, 1];
  assert.deepEqual(E.place(p, 7), [3, 1, 7]);
  assert.deepEqual(E.place(p, 7, 0), [7, 3, 1]);
  assert.deepEqual(E.place(p, 7, 1), [3, 7, 1]);
  assert.deepEqual(E.place(p, 7, 99), [3, 1, 7]);
  assert.deepEqual(E.place(p, 7, -5), [7, 3, 1]);
  assert.deepEqual(E.place(p, 7, 1.9), [3, 7, 1]);
  assert.deepEqual(E.place([3, 1, 7], 3, 2), [1, 7, 3], 'a tile already on the line is moved, not duplicated');
  assert.deepEqual(E.place([3, 1, 7], 7, 0), [7, 3, 1]);
  assert.deepEqual(p, [3, 1], 'input untouched');
  assert.deepEqual(E.remove([3, 1, 7], 1), [3, 7]);
  assert.deepEqual(E.remove([3, 1], 9), [3, 1]);
  assert.deepEqual(E.shift([1, 2, 3], 1, -1), [2, 1, 3]);
  assert.deepEqual(E.shift([1, 2, 3], 1, 1), [1, 3, 2]);
  assert.deepEqual(E.shift([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepEqual(E.shift([1, 2, 3], 2, 1), [1, 2, 3]);
  assert.deepEqual(E.shift([1, 2, 3], 5, 1), [1, 2, 3]);
  assert.deepEqual(E.shift([1, 2, 3], -1, 1), [1, 2, 3]);
  const q = E.build(item('Ana bebe agua.'), Rnd.seeded(1), 1);
  const ids = q.tiles.map(t => t.id);
  assert.deepEqual(E.bank(q, []).map(t => t.id), ids);
  assert.deepEqual(E.bank(q, [ids[0]]).map(t => t.id), ids.slice(1));
  assert.deepEqual(E.bank(q, ids), []);
});

// ---- scoring ----

test('U-OF-SCORE: points 1 / 0.5 / 0 and star thresholds 90 % and 70 %', () => {
  assert.equal(E.points(true, 0), 1); assert.equal(E.points(true, 1), 0.5); assert.equal(E.points(true, 2), 0.5); assert.equal(E.points(false, 0), 0);
  assert.equal(E.stars(10, 10), 3); assert.equal(E.stars(9, 10), 3); assert.equal(E.stars(8.9, 10), 2); assert.equal(E.stars(7, 10), 2);
  assert.equal(E.stars(6.9, 10), 1); assert.equal(E.stars(0.5, 10), 1); assert.equal(E.stars(0, 10), 0); assert.equal(E.stars(0, 0), 0); assert.equal(E.stars(5, 0), 0);
});

// ---- session ----

test('U-OF-SESSION: no sentence repeats, the pool is used up, then next() is null; reset() starts over', () => {
  for (const lang of E.LANGS) {
    const { s, out } = drain({ lang, level: 6, seed: 5 });
    assert.equal(out.length, s.poolSize); assert.equal(out.length, 27);
    assert.equal(new Set(out.map(q => q.itemKey)).size, out.length);
    assert.equal(s.next(), null); assert.equal(s.remaining(), 0);
    s.reset(); assert.equal(s.remaining(), 27); assert.ok(s.next());
  }
});

test('U-OF-SESSION: the same seed gives the same session, other seeds differ; levels and topics filter the pool', () => {
  const names = o => drain(o).out.map(q => q.itemKey + ':' + q.tiles.map(t => t.id).join(','));
  assert.deepEqual(names({ lang: 'es', level: 6, seed: 42 }), names({ lang: 'es', level: 6, seed: 42 }));
  assert.notDeepEqual(names({ lang: 'es', level: 6, seed: 42 }), names({ lang: 'es', level: 6, seed: 43 }));
  const l1 = drain({ lang: 'en', level: 1, seed: 1 }).out;
  assert.ok(l1.length > 0 && l1.every(q => q.level === 1 && q.lang === 'en'));
  const onlyQ = drain({ lang: 'eu', level: 6, topics: ['q'], seed: 1 }).out;
  assert.equal(onlyQ.length, 9); assert.ok(onlyQ.every(q => q.topic === 'q'));
  assert.equal(E.createSession({ items: ITEMS, lang: 'zz', seed: 1 }).lang, 'es');
  assert.equal(E.createSession({ items: ITEMS, level: 99, seed: 1 }).level, 6);
  assert.equal(E.createSession({ items: ITEMS, level: 0, seed: 1 }).level, 1);
  assert.equal(E.createSession({ data: DATA, lang: 'eu', seed: 1 }).poolSize > 0, true);
  assert.ok(E.createSession({ items: ITEMS, topics: [], seed: 1 }).next(), 'empty topics means every topic');
  assert.ok(E.createSession({ items: ITEMS }).next(), 'no seed still works');
});

test('U-OF-SESSION: the chosen level is the focus (weights 3 / 2 / 1) and topics are mixed', () => {
  let atLevel = 0, easier = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const q = E.createSession({ items: ITEMS, lang: 'es', level: 4, seed }).next();
    if (q.level === 4) atLevel++; else easier++;
  }
  // one of seven sentences per topic is level 4: 14 % if the level did not matter, about 27 % with the weights
  assert.ok(atLevel / 200 > 0.2, `${atLevel} of 200 at level 4 (${easier} easier)`);
  const topics = new Set();
  for (let seed = 1; seed <= 60; seed++) topics.add(E.createSession({ items: ITEMS, lang: 'es', level: 6, seed }).next().topic);
  assert.equal(topics.size, 3);
  const first = new Set();
  for (let seed = 1; seed <= 60; seed++) first.add(E.createSession({ items: ITEMS, lang: 'es', level: 6, seed }).next().level);
  assert.ok(first.size >= 3, 'varied levels');
});

test('U-OF-SESSION: lesson examples come from the topic in order and never come back as questions', () => {
  const s = E.createSession({ items: ITEMS, lang: 'es', level: 6, topics: ['svo', 'adj', 'q'], seed: 8 });
  const ex = s.examples('q', 3);
  assert.equal(ex.length, 3);
  for (const e of ex) {
    const it = byKey.get(e.itemKey);
    assert.equal(it.topic, 'q'); assert.equal(e.text, it.text); assert.deepEqual(e.words, it.words); assert.equal(e.end, it.end);
    assert.notEqual(e.words, it.words, 'a copy');
  }
  assert.equal(s.seenKeys().length, 3);
  const rest = []; let q; while ((q = s.next())) rest.push(q.itemKey);
  assert.equal(rest.length, 24);
  for (const e of ex) assert.ok(!rest.includes(e.itemKey));
  assert.deepEqual(s.examples('q', 3), [], 'nothing left of that topic');
});

test('U-OF-TOPICS: topicsAvailable lists the topics that have a sentence up to the level', () => {
  assert.deepEqual(E.topicsAvailable(ITEMS, 'es', 1), ['svo', 'adj', 'q']);
  assert.deepEqual(E.topicsAvailable(ITEMS, 'eu', 6), ['sov', 'adj', 'q']);
  assert.deepEqual(E.topicsAvailable([], 'es', 6), []);
  assert.deepEqual(E.topicsAvailable(ITEMS, 'xx', 6), []);
  assert.deepEqual(E.topicsAvailable(ITEMS.filter(i => i.topic === 'q' && i.l >= 3), 'es', 2), []);
});

test('U-OF-ROUND: a perfect round of 10 plays through check() and earns 3 stars', () => {
  const s = E.createSession({ items: ITEMS, lang: 'en', level: 6, seed: 3 });
  let score = 0;
  for (let i = 0; i < 10; i++) {
    const q = s.next();
    const r = E.check(q, q.valid[0]);
    score += E.points(r.ok, 0);
  }
  assert.equal(score, 10); assert.equal(E.stars(score, 10), 3);
});

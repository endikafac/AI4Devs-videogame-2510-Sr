import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'dictado-EFC/engine.js'));
const I = require(path.join(root, 'dictado-EFC/i18n.js'));
const DATA = require(path.join(root, 'dictado-EFC/data.js'));
const LONG_DASH = /[—–]/;

const drain = (opts, max = 5000) => { const s = E.createSession({ data: DATA, ...opts }); const out = []; let q; while ((q = s.next()) && out.length < max) out.push(q); return { s, out }; };
const types = ops => ops.map(o => o.type);

// ---- data ----

test('U-DICT-DATA: generated data has words and sentences in both languages, levels 1..6, header and no long dash', () => {
  for (const lang of ['es', 'eu']) {
    assert.ok(DATA[lang].words.length >= 15 && DATA[lang].sentences.length >= 10, lang);
    for (const [w, l] of DATA[lang].words) assert.ok(w && !w.includes(' ') && l >= 1 && l <= 6, w);
    const ids = DATA[lang].sentences.map(s => s[0]);
    assert.equal(new Set(ids).size, ids.length, 'unique sentence ids ' + lang);
    for (const [, s, l] of DATA[lang].sentences) assert.ok(s.length > 5 && l >= 1 && l <= 6, s);
  }
  assert.equal(DATA.meta.basqueNeedsNativeReview, true);
  const text = fs.readFileSync(path.join(root, 'dictado-EFC/data.js'), 'utf8');
  assert.match(text.split('\n')[0], /GENERATED, do not edit; source: Jakin-mina/);
  assert.doesNotMatch(text, LONG_DASH);
  assert.ok(Buffer.byteLength(text) < 150 * 1024);
});

// ---- tokenize and compare ----

test('U-DICT-TOKENIZE: punctuation never counts, accents and inner apostrophes stay', () => {
  assert.deepEqual(E.tokenize('¿Dónde has dejado la mochila?'), ['Dónde', 'has', 'dejado', 'la', 'mochila']);
  assert.deepEqual(E.tokenize('—¿Vienes? —Sí, claro.'), ['Vienes', 'Sí', 'claro']);
  assert.deepEqual(E.tokenize('  hola   mundo  '), ['hola', 'mundo']);
  assert.deepEqual(E.tokenize("l'ama d’aquí"), ["l'ama", 'd’aquí']);
  assert.deepEqual(E.tokenize('año 2026'), ['año', '2026']);
  assert.deepEqual(E.tokenize(''), []);
  assert.deepEqual(E.tokenize(null), []);
  assert.deepEqual(E.tokenize(undefined), []);
  assert.deepEqual(E.tokenize('...!!'), []);
  assert.deepEqual(E.tokenize('camio\u0301n'), ['camión'], 'decomposed accents are normalised');
});

test('U-DICT-COMPARE: ok, case, accent (also with different case) and wrong', () => {
  assert.equal(E.compareWord('camión', 'camión'), 'ok');
  assert.equal(E.compareWord('Camión', 'camión'), 'case');
  assert.equal(E.compareWord('camión', 'camion'), 'accent');
  assert.equal(E.compareWord('camión', 'Camion'), 'accent');
  assert.equal(E.compareWord('cama', 'camión'), 'wrong');
  assert.equal(E.compareWord('ñu', 'nu'), 'accent', 'the tilde of n counts as an accent mark');
  assert.equal(E.compareWord('a', 'b'), 'wrong');
});

test('U-DICT-LETTERS: letter diff marks extra and missing letters', () => {
  assert.deepEqual(E.diffLetters('camión', 'camion'), [{ kind: 'same', s: 'cami' }, { kind: 'missing', s: 'ó' }, { kind: 'extra', s: 'o' }, { kind: 'same', s: 'n' }]);
  const d = E.diffLetters('hueso', 'ueso');
  assert.deepEqual(d, [{ kind: 'missing', s: 'h' }, { kind: 'same', s: 'ueso' }]);
  assert.deepEqual(E.diffLetters('vaca', 'baca'), [{ kind: 'missing', s: 'v' }, { kind: 'extra', s: 'b' }, { kind: 'same', s: 'aca' }]);
  assert.deepEqual(E.diffLetters('casa', 'casa'), [{ kind: 'same', s: 'casa' }]);
  assert.deepEqual(E.diffLetters('', 'ab'), [{ kind: 'extra', s: 'ab' }]);
  assert.deepEqual(E.diffLetters('ab', ''), [{ kind: 'missing', s: 'ab' }]);
  assert.deepEqual(E.diffLetters('', ''), []);
  // rebuilding: same + extra gives the typed word, same + missing gives the expected word
  for (const [x, y] of [['camión', 'camion'], ['caballo', 'cavallo'], ['llave', 'yave'], ['hueso', 'ueso'], ['extraño', 'estraño']]) {
    const dd = E.diffLetters(x, y);
    assert.equal(dd.filter(s => s.kind !== 'missing').map(s => s.s).join(''), y);
    assert.equal(dd.filter(s => s.kind !== 'extra').map(s => s.s).join(''), x);
  }
});

// ---- diff of texts ----

test('U-DICT-DIFF: identical text, case and punctuation differences are all ok or case', () => {
  assert.deepEqual(types(E.diff('El gato duerme.', 'El gato duerme.')), ['ok', 'ok', 'ok']);
  assert.deepEqual(types(E.diff('El gato duerme.', 'el gato duerme')), ['case', 'ok', 'ok']);
  assert.deepEqual(types(E.diff('¿Dónde está?', 'donde esta')), ['accent', 'accent']);
  assert.deepEqual(E.diff('', ''), []);
});

test('U-DICT-DIFF: a missing word is missing, an extra word is extra, in reading order', () => {
  const miss = E.diff('el gato negro duerme', 'el gato duerme');
  assert.deepEqual(types(miss), ['ok', 'ok', 'missing', 'ok']);
  assert.equal(miss[2].expected, 'negro');
  const extra = E.diff('el gato duerme', 'el gato negro duerme');
  assert.deepEqual(types(extra), ['ok', 'ok', 'extra', 'ok']);
  assert.equal(extra[2].typed, 'negro');
  assert.deepEqual(types(E.diff('uno dos tres', '')), ['missing', 'missing', 'missing']);
  assert.deepEqual(types(E.diff('', 'uno dos')), ['extra', 'extra']);
  assert.deepEqual(types(E.diff('uno dos tres', 'tres')), ['missing', 'missing', 'ok']);
  assert.deepEqual(types(E.diff('uno dos tres', 'uno')), ['ok', 'missing', 'missing']);
});

test('U-DICT-DIFF: a misspelled word is a substitution with letter detail, not a missing plus an extra', () => {
  const d = E.diff('Mañana iremos a la playa', 'Mañana iremos a la playa');
  assert.ok(d.every(o => o.type === 'ok'));
  const w = E.diff('vamos a la playa con mis primos', 'bamos a la playa con mis primos');
  assert.deepEqual(types(w), ['wrong', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
  assert.equal(w[0].expected, 'vamos');
  assert.equal(w[0].typed, 'bamos');
  assert.deepEqual(w[0].letters.map(s => s.kind), ['missing', 'extra', 'same']);
  const two = E.diff('la casa grande', 'la caza grande');
  assert.deepEqual(types(two), ['ok', 'wrong', 'ok']);
  const swap = E.diff('uno dos', 'dos uno');
  assert.equal(swap.length >= 2, true);
  assert.ok(swap.some(o => o.type !== 'ok'));
});

test('U-DICT-DIFF: alignment survives one wrong, one missing and one extra word together', () => {
  const d = E.diff('Mi hermano toca el piano en la escuela', 'Mi ermano toca piano en la la escuela');
  const count = k => d.filter(o => o.type === k).length;
  assert.deepEqual([count('ok'), count('wrong'), count('missing'), count('extra')], [6, 1, 1, 1]);
  assert.equal(d[1].type, 'wrong');
  assert.equal(d[3].expected, 'el');
  assert.equal(d[3].type, 'missing');
  assert.deepEqual(d.filter(o => o.type !== 'extra').map(o => o.expected), E.tokenize('Mi hermano toca el piano en la escuela'));
});

test('U-DICT-DIFF: every dictation of the real data diffs to all ok against itself and rebuilds from its ops', () => {
  for (const lang of ['es', 'eu']) for (const [, s] of DATA[lang].sentences) {
    const d = E.diff(s, s);
    assert.deepEqual(d.map(o => o.expected), E.tokenize(s));
    assert.ok(d.every(o => o.type === 'ok'), s);
    const noAcc = E.diff(s, E.stripAccents(s));
    assert.ok(noAcc.every(o => o.type === 'ok' || o.type === 'accent'), s);
    const rebuilt = E.diff(s, 'zzz ' + s).filter(o => o.type !== 'extra').map(o => o.expected);
    assert.deepEqual(rebuilt, E.tokenize(s));
  }
});

// ---- evaluate and tolerance ----

test('U-DICT-MODES: levels map to easy, normal and strict', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(E.modeForLevel), ['easy', 'easy', 'normal', 'normal', 'strict', 'strict']);
  assert.deepEqual(E.MODES.easy, { case: 1, accent: 1 });
  assert.deepEqual(E.MODES.normal, { case: 1, accent: 0.5 });
  assert.deepEqual(E.MODES.strict, { case: 0.5, accent: 0 });
});

test('U-DICT-EVAL: a perfect text scores 1 in every mode and is exact', () => {
  for (const mode of ['easy', 'normal', 'strict']) {
    const r = E.evaluate('Tú puedes ayudarme si tienes tiempo.', 'tú puedes ayudarme si tienes tiempo'.replace('tú', 'Tú'), { mode });
    assert.equal(r.score, 1);
    assert.equal(r.exact, true);
    assert.equal(r.total, 6);
    assert.equal(r.counts.ok, 6);
  }
});

test('U-DICT-EVAL: accents and capitals are weighted by the tolerance mode', () => {
  const exp = 'El camión pasó por la plaza', typed = 'el camion paso por la plaza';
  const easy = E.evaluate(exp, typed, { mode: 'easy' }), normal = E.evaluate(exp, typed, { mode: 'normal' }), strict = E.evaluate(exp, typed, { mode: 'strict' });
  assert.deepEqual(easy.counts, { ok: 3, case: 1, accent: 2, wrong: 0, missing: 0, extra: 0 });
  assert.equal(easy.score, 1);
  assert.equal(easy.exact, false, 'forgiven is not exact');
  assert.equal(normal.score, (3 + 1 + 2 * 0.5) / 6);
  assert.equal(strict.score, (3 + 0.5) / 6);
  assert.ok(easy.score > normal.score && normal.score > strict.score);
  assert.equal(E.evaluate(exp, typed, { mode: 'bogus' }).mode, 'normal');
  assert.equal(E.evaluate(exp, typed).mode, 'normal');
});

test('U-DICT-EVAL: wrong and missing score 0, extra words take half a word off, never below 0 or above 1', () => {
  assert.equal(E.evaluate('uno dos tres cuatro', 'uno dos tres cuatro', { mode: 'strict' }).score, 1);
  assert.equal(E.evaluate('uno dos tres cuatro', 'uno dos', { mode: 'strict' }).score, 0.5);
  assert.equal(E.evaluate('uno dos tres cuatro', 'uno dos tres kuatro', { mode: 'strict' }).score, 0.75);
  assert.equal(E.evaluate('uno dos', 'uno dos tres', { mode: 'strict' }).score, (2 - 0.5) / 2);
  assert.equal(E.evaluate('uno', 'a b c d e f', { mode: 'strict' }).score, 0);
  assert.equal(E.evaluate('uno dos', '', { mode: 'strict' }).score, 0);
  assert.equal(E.evaluate('', '', { mode: 'strict' }).score, 0);
  assert.equal(E.evaluate('', 'algo', { mode: 'strict' }).score, 0);
  assert.equal(E.evaluate('', '').exact, false);
  assert.equal(E.evaluate('uno', 'uno', { mode: 'strict' }).exact, true);
});

test('U-DICT-ASSIST: showing the text halves the score, each hint (two at most) takes 10 percent', () => {
  assert.equal(E.applyAssist(1, {}), 1);
  assert.equal(E.applyAssist(1, null), 1);
  assert.equal(E.applyAssist(1, { hints: 1 }), 0.9);
  assert.equal(E.applyAssist(1, { hints: 2 }), 0.8);
  assert.equal(E.applyAssist(1, { hints: 9 }), 0.8);
  assert.equal(E.applyAssist(1, { hints: -3 }), 1);
  assert.equal(E.applyAssist(1, { revealed: true }), 0.5);
  assert.equal(E.applyAssist(0.8, { revealed: true, hints: 2 }), 0.4);
  assert.equal(E.evaluate('uno dos', 'uno dos', { mode: 'easy', revealed: true }).score, 0.5);
  assert.equal(E.evaluate('uno dos', 'uno dos', { mode: 'easy', hints: 1 }).score, 0.9);
});

test('U-DICT-STARS: item and round stars and the pass mark', () => {
  assert.deepEqual([1, 0.9, 0.89, 0.6, 0.59, 0.01, 0].map(E.itemStars), [3, 3, 2, 2, 1, 1, 0]);
  assert.equal(E.roundStars([]), 0);
  assert.equal(E.roundStars([1, 1, 1]), 3);
  assert.equal(E.roundStars([1, 0.8]), 3);
  assert.equal(E.roundStars([1, 0.7]), 2);
  assert.equal(E.roundStars([0.5, 0.5]), 1);
  assert.equal(E.roundStars([0, 0]), 0);
  assert.equal(E.PASS, 0.8);
});

// ---- speech helpers ----

test('U-DICT-CHUNKS: slow dictation pauses at commas, semicolons and colons', () => {
  assert.deepEqual(E.chunks('Ayer, cuando llegué, ya había salido.'), ['Ayer,', 'cuando llegué,', 'ya había salido.']);
  assert.deepEqual(E.chunks('Uno; dos: tres'), ['Uno;', 'dos:', 'tres']);
  assert.deepEqual(E.chunks('Sin pausas'), ['Sin pausas']);
  assert.deepEqual(E.chunks(''), []);
  assert.deepEqual(E.chunks(null), []);
  assert.deepEqual(E.chunks(' , '), [',']);
});

test('U-DICT-VOICE: pickVoice prefers the exact locale, then the language, and returns null when there is none', () => {
  const v = (lang, name) => ({ lang, name });
  const list = [v('en-GB', 'a'), v('es-MX', 'b'), v('es_ES', 'c'), v('fr-FR', 'd')];
  assert.equal(E.pickVoice(list, 'es').name, 'c');
  assert.equal(E.pickVoice([v('es-MX', 'b'), v('en-US', 'x')], 'es').name, 'b');
  assert.equal(E.pickVoice(list, 'eu'), null, 'no Basque voice: the text fallback is used');
  assert.equal(E.pickVoice([v('eu-ES', 'z')], 'eu').name, 'z');
  assert.equal(E.pickVoice([v('eu', 'z')], 'eu').name, 'z');
  assert.equal(E.pickVoice([], 'es'), null);
  assert.equal(E.pickVoice(null, 'es'), null);
  assert.equal(E.pickVoice([null, { lang: 3 }, v('ES-es', 'u')], 'es').name, 'u');
  assert.equal(E.pickVoice(list, 'zz').name, 'c', 'unknown language falls back to Spanish');
  assert.deepEqual(E.VOICE_LANG, { es: 'es-ES', eu: 'eu-ES' });
});

test('U-DICT-HINT: step 1 gives the word count and first letter, step 2 the first word, never the whole text', () => {
  const item = { text: '¿Dónde has dejado la mochila?' };
  assert.deepEqual(E.hint(item, 1), { kind: 'count', words: 5, letter: 'D' });
  assert.deepEqual(E.hint(item, 0), { kind: 'count', words: 5, letter: 'D' });
  assert.deepEqual(E.hint(item, 2), { kind: 'first', text: 'Dónde' });
  assert.deepEqual(E.hint({ text: '' }, 1), { kind: 'count', words: 0, letter: '' });
  assert.deepEqual(E.hint({ text: '' }, 2), { kind: 'first', text: '' });
});

// ---- session ----

test('U-DICT-SESSION: a seed reproduces the session, another seed gives another one', () => {
  const run = seed => drain({ lang: 'es', level: 6, kind: 'mixed', seed }).out.slice(0, 40).map(q => q.key);
  assert.deepEqual(run(5), run(5));
  assert.notDeepEqual(run(5), run(6));
  assert.deepEqual(E.createSession({ data: DATA, lang: 'es', seed: 5 }).next().key, E.createSession({ data: DATA, lang: 'es', seed: 5 }).next().key);
});

test('U-DICT-SESSION: nothing repeats, the pool drains exactly, reset() starts over', () => {
  for (const lang of ['es', 'eu']) for (const kind of ['words', 'sentences', 'mixed']) {
    const { s, out } = drain({ lang, level: 6, kind, seed: 2 });
    const keys = out.map(q => q.key);
    assert.equal(new Set(keys).size, keys.length, `${lang}/${kind} repeated`);
    assert.equal(out.length, s.poolSize);
    assert.equal(s.remaining(), 0);
    assert.equal(s.next(), null);
    s.reset();
    assert.equal(s.remaining(), s.poolSize);
    assert.deepEqual(s.seenKeys(), []);
    assert.ok(s.next());
  }
  const all = drain({ lang: 'es', level: 6, kind: 'mixed', seed: 2 }).out;
  assert.equal(new Set(all.map(q => q.text.toLowerCase())).size, all.length, 'no text twice');
  assert.deepEqual(all.map(q => q.id), all.map((_, i) => i + 1));
});

test('U-DICT-SESSION: kind filter, level cap and mode by level', () => {
  const w = drain({ lang: 'es', level: 6, kind: 'words', seed: 1 }).out, s = drain({ lang: 'es', level: 6, kind: 'sentences', seed: 1 }).out;
  assert.ok(w.every(q => q.kind === 'word') && s.every(q => q.kind === 'sentence'));
  assert.ok(w.length > 100 && s.length > 30);
  for (let level = 1; level <= 6; level++) {
    const x = drain({ lang: 'es', level, kind: 'mixed', seed: 1 });
    assert.ok(x.out.every(q => q.level <= level));
    assert.equal(x.s.mode, E.modeForLevel(level));
  }
  assert.ok(drain({ lang: 'es', level: 1 }).s.poolSize < drain({ lang: 'es', level: 6 }).s.poolSize);
  assert.equal(E.createSession({ data: DATA, lang: 'xx' }).lang, 'es');
  assert.equal(E.createSession({ data: DATA, lang: 'es', level: 99 }).level, 6);
  assert.equal(E.createSession({ data: DATA, lang: 'es', level: 0 }).level, 1);
  assert.equal(E.createSession({ data: DATA, lang: 'es', level: -2 }).level, 1);
  assert.equal(E.createSession({ data: DATA, lang: 'es', kind: 'nope' }).kind, 'mixed');
  assert.ok(drain({ lang: 'eu', level: 6, kind: 'mixed', seed: 1 }).out.every(q => q.text.length > 0));
});

test('U-DICT-SESSION: mixed mode alternates words and sentences, never three of a kind in a row while both remain', () => {
  const out = drain({ lang: 'es', level: 6, kind: 'mixed', seed: 3 }).out.slice(0, 80);
  const ks = out.map(q => q.kind);
  assert.ok(ks.includes('word') && ks.includes('sentence'));
  for (let i = 2; i < ks.length; i++) assert.ok(!(ks[i] === ks[i - 1] && ks[i] === ks[i - 2]), 'three in a row at ' + i);
});

test('U-DICT-SESSION: the chosen level is the focus (level items come earlier)', () => {
  let early = 0, easy = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const q = drain({ lang: 'es', level: 3, kind: 'words', seed }).out.slice(0, 30);
    early += q.filter(x => x.level === 3).length; easy += q.filter(x => x.level === 1).length;
  }
  const t3 = DATA.es.words.filter(x => x[1] === 3).length, t1 = DATA.es.words.filter(x => x[1] === 1).length;
  assert.ok(early / t3 > easy / t1);
});

test('U-DICT-SESSION: a perfect dictation of each item evaluates to 1 (the item text is what is dictated)', () => {
  const { out } = drain({ lang: 'es', level: 6, kind: 'mixed', seed: 9 });
  for (const q of out) assert.equal(E.evaluate(q.text, q.text, { mode: E.modeForLevel(q.level) }).score, 1, q.text);
});

// ---- i18n and files ----

const phs = s => (String(s).match(/\{\w+\}/g) || []).sort().join('');

test('U-DICT-I18N: es, en and eu have the same keys and placeholders, nothing empty', () => {
  const keys = l => Object.keys(I.UI[l]).sort();
  assert.deepEqual(keys('en'), keys('es'));
  assert.deepEqual(keys('eu'), keys('es'));
  for (const k of keys('es')) for (const l of ['en', 'eu']) {
    assert.ok(String(I.UI[l][k]).length > 0, `${l}.${k}`);
    assert.equal(phs(I.UI[l][k]), phs(I.UI.es[k]), `${l}.${k} placeholders`);
  }
  for (const l of I.LANGS) assert.equal(I.UI[l].levelNames.split(',').length, 6);
});

test('U-DICT-I18N: t() formats and falls back to Spanish', () => {
  assert.equal(I.t('es', 'count', { n: 1, m: 8 }), 'Dictado 1 de 8');
  assert.equal(I.t('en', 'count', { n: 1, m: 8 }), 'Dictation 1 of 8');
  assert.equal(I.t('eu', 'count', { n: 1, m: 8 }), '1. diktaketa (8tik)');
  assert.equal(I.t('fr', 'quit'), I.UI.es.quit);
  assert.equal(I.t('en-GB', 'quit'), I.UI.en.quit);
  assert.equal(I.t(undefined, 'quit'), I.UI.es.quit);
  assert.equal(I.t('es', 'nope'), 'undefined');
  assert.equal(I.fmt('{a} {b}', { a: 0 }), '0 {b}');
  assert.equal(I.lang('eu-ES'), 'eu');
  assert.equal(I.lang('zz'), 'es');
});

test('U-DICT-I18N: no long dashes in the game files, Basque flagged for review, no audio files or external requests', () => {
  for (const f of ['engine.js', 'i18n.js', 'game.js', 'index.html', 'styles.css', 'data.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'dictado-EFC', f), 'utf8'), LONG_DASH, f);
  }
  assert.match(I.UI.es.basqueNote, /revisi/);
  assert.match(I.UI.en.basqueNote, /native speaker/);
  assert.match(I.UI.eu.basqueNote, /natibo/);
  const files = fs.readdirSync(path.join(root, 'dictado-EFC'));
  assert.ok(files.every(f => !/\.(mp3|wav|ogg|m4a)$/i.test(f)), 'no audio files');
  const game = fs.readFileSync(path.join(root, 'dictado-EFC/game.js'), 'utf8');
  assert.doesNotMatch(game, /\bfetch\(|XMLHttpRequest|new Audio\(|<audio/);
  assert.match(game, /speechSynthesis/);
});

test('U-DICT-I18N: the html loads the platform scripts, no inline handlers and every script exists', () => {
  const html = fs.readFileSync(path.join(root, 'dictado-EFC/index.html'), 'utf8');
  assert.doesNotMatch(html, /\son(click|load|change|submit|input)=/i);
  for (const s of ['platform/juice.js', 'platform/firestore.js', 'platform/i18n-platform.js', 'data.js', 'engine.js', 'i18n.js', 'game.js']) assert.ok(html.includes(s), s);
  for (const m of html.matchAll(/<script src="(?!https)([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, 'dictado-EFC', m[1])), m[1]);
});

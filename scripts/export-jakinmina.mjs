#!/usr/bin/env node
// Exports the Jakin-mina spelling content (single source of truth) into the Games Hub games
// ortografia-EFC and dictado-EFC as generated data files. Content stays owned by Jakin-mina:
// never edit the generated files, fix the source and run this script again.
//
//   node scripts/export-jakinmina.mjs [path/to/ikasgidak]
//
// Source files (read only): assets/orto-data.js (words "word|category|level", gap sentences, dictations)
// and assets/orto.js (the WHY rule templates and category names, evaluated in a sandbox).
// English sets are not exported (see docs/use-cases/12-new-games.md, "Not done").
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.resolve(process.argv[2] || process.env.JAKINMINA_DIR || 'C:/AI-Anthropic/Alaia/ikasgidak');
const HEADER = 'GENERATED, do not edit; source: Jakin-mina (assets/orto-data.js, assets/orto.js). Regenerate with: node scripts/export-jakinmina.mjs';

/** Loads orto-data.js, which assigns window.ORTO, in a sandbox. */
export function loadSourceData(srcDir) {
  const code = fs.readFileSync(path.join(srcDir, 'assets/orto-data.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: 'orto-data.js' });
  if (!sandbox.window.ORTO) throw new Error('orto-data.js did not define window.ORTO');
  return sandbox.window.ORTO;
}

/** Extracts the WHY object literal from orto.js and turns each rule into {es, eu} templates with {w}. */
export function loadRules(srcDir) {
  const code = fs.readFileSync(path.join(srcDir, 'assets/orto.js'), 'utf8');
  const start = code.indexOf('const WHY = {');
  if (start < 0) throw new Error('WHY rules not found in orto.js');
  let depth = 0, end = -1;
  for (let i = code.indexOf('{', start); i < code.length; i++) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  const why = vm.runInNewContext('(' + code.slice(code.indexOf('{', start), end) + ')', {});
  const MARK = '\u0001';
  const rules = {};
  for (const [cat, fn] of Object.entries(why)) {
    const withT = fn(MARK + '\u00e1'), without = fn(MARK + 'a');
    const fix = r => ({ es: r.es.split(MARK + '\u00e1').join('{w}').split(MARK + 'a').join('{w}'), eu: r.eu.split(MARK + '\u00e1').join('{w}').split(MARK + 'a').join('{w}') });
    const a = fix(withT), b = fix(without);
    rules[cat] = (a.es === b.es && a.eu === b.eu) ? a : { tilde: a, plain: b };
  }
  return rules;
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/** Classifies a spelling pair (right vs first wrong form) into a topic id. */
export function spellTopic(right, wrong) {
  const a = right.toLowerCase(), b = wrong.toLowerCase();
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  const pair = (p, q) => (x === p && y === q) || (x === q && y === p);
  if (pair('b', 'v')) return 'bv';
  if (pair('g', 'j')) return 'gj';
  if (pair('ll', 'y')) return 'lly';
  if (x === 'h' || y === 'h') return 'h';
  if (['c', 'z', 'qu', 's', 'k'].includes(x) && ['c', 'z', 'qu', 's', 'k'].includes(y)) return 'cz';
  return 'other'; // m/n before p and b, x/s in ex-: one "other rules" topic
}

/** Builds the compact ortografia and dictado payloads from the parsed source. */
export function build(orto, rules) {
  const sp = orto.sp.map(x => [x.w, x.bad, x.es, x.eu, x.l, spellTopic(x.w, x.bad[0])]);
  const gap = list => list.map(x => [x.t, x.o, x.a, x.es, x.eu, x.l]);
  const ortografia = {
    meta: { source: 'Jakin-mina', levels: '1 = 1 ESO ... 4 = 4 ESO, 5 = 1 Bach, 6 = 2 Bach', basqueNeedsNativeReview: true },
    rules,
    tilde: orto.tilde.map(x => [x.w, x.c, x.l]),
    dia: gap(orto.dia), hom: gap(orto.hom), eus: gap(orto.eus),
    sp,
    eu: orto.eu.map(x => [x.w, x.bad, x.es, x.eu, x.l]),
  };

  // Dictation: curated sentences + the gap sentences completed with their right option + single words.
  const done = (x, lang, n) => {
    const right = x.o[x.a];
    let s = x.t.replace('___', right).replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (x.t.startsWith('___')) s = cap(s);
    return { id: `${lang}-g${n}`, s, l: x.l, f: right };
  };
  const seenS = new Set();
  const addS = (arr, o) => { const k = o.s.toLowerCase(); if (!seenS.has(k)) { seenS.add(k); arr.push(o); } };
  const sentEs = [], sentEu = [];
  orto.dictEs.forEach(x => addS(sentEs, { id: x.id, s: x.s, l: x.l, f: x.f }));
  [...orto.dia, ...orto.hom].forEach((x, n) => addS(sentEs, done(x, 'es', n + 1)));
  orto.dictEu.forEach(x => addS(sentEu, { id: x.id, s: x.s, l: x.l }));
  orto.eus.forEach((x, n) => addS(sentEu, done(x, 'eu', n + 1)));
  const seenW = new Set();
  const wordsEs = [], wordsEu = [];
  const addW = (arr, w, l) => { const k = w.toLowerCase(); if (!seenW.has(k) && !w.includes(' ')) { seenW.add(k); arr.push([w, l]); } };
  orto.tilde.forEach(x => addW(wordsEs, x.w, x.l));
  orto.sp.forEach(x => addW(wordsEs, x.w, x.l));
  orto.eu.forEach(x => addW(wordsEu, x.w, x.l));
  const dictado = {
    meta: { source: 'Jakin-mina', levels: ortografia.meta.levels, basqueNeedsNativeReview: true },
    es: { words: wordsEs, sentences: sentEs.map(o => [o.id, o.s, o.l, o.f || '']) },
    eu: { words: wordsEu, sentences: sentEu.map(o => [o.id, o.s, o.l, o.f || '']) },
  };
  return { ortografia, dictado };
}

// Spanish dialogue lines start with a raya (long dash): escape it so no literal long dash sits in the generated text.
const json = v => JSON.stringify(v).replace(/\u2014/g, '\\u2014');

function wrap(globalName, payload) {
  return `/* ${HEADER} */\n(function (root, factory) {\n  if (typeof module === 'object' && module.exports) module.exports = factory();\n  else root.${globalName} = factory();\n}(typeof self !== 'undefined' ? self : this, function () {\n  return ${json(payload)};\n}));\n`;
}

export function run(srcDir = SRC, outRoot = ROOT, log = console.log) {
  const { ortografia, dictado } = build(loadSourceData(srcDir), loadRules(srcDir));
  const out = [['ortografia-EFC', 'OrtografiaData', ortografia], ['dictado-EFC', 'DictadoData', dictado]];
  for (const [dir, name, payload] of out) {
    const file = path.join(outRoot, dir, 'data.js');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const text = wrap(name, payload);
    if (/\u2014/.test(text)) throw new Error(`${dir}: long dash in generated content, fix it in the source`);
    if (Buffer.byteLength(text) > 150 * 1024) throw new Error(`${dir}: data.js is larger than 150KB`);
    fs.writeFileSync(file, text);
    log(`${path.relative(outRoot, file)}  ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`);
  }
}

if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('export-jakinmina.mjs')) run();

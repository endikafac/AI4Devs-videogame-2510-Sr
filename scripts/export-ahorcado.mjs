#!/usr/bin/env node
// Builds ahorcado-EFC/data.js from vocabulary that already lives in the repo (nothing is invented here):
//   - vocabMaster-EFC/vocab/en/*.json  -> Spanish words (with the English word as meaning) and English words
//                                         (with the Spanish word as meaning), 10 topics, emoji per word
//   - euskera-EFC/data.js (vocabulary_topics) -> Basque words (with the Spanish word as meaning), 6 topics
// The output is generated: never edit ahorcado-EFC/data.js by hand, change the sources and run
//   node scripts/export-ahorcado.mjs
// A unit test regenerates it and fails when the committed file is out of date.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const HEADER = 'GENERATED, do not edit; source: vocabMaster-EFC/vocab and euskera-EFC/data.js. Regenerate with: node scripts/export-ahorcado.mjs';
const WORD = /^[a-zñáéíóúü]+$/;
// Basque topic ids of euskera-EFC mapped to the shared topic ids of vocabMaster
const EU_TOPIC = { familia: 'family', koloreak: 'colors', animaliak: 'animals', gorputza: 'body', janaria: 'food', eskola: 'school' };

export function buildData(root = ROOT) {
  const dir = path.join(root, 'vocabMaster-EFC/vocab');
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const topics = {}, es = [], en = [], eu = [];
  const have = { es: new Set(), en: new Set(), eu: new Set() };   // a word is asked once even when two sources share it
  const add = (lang, list, row) => { if (!have[lang].has(row[0])) { have[lang].add(row[0]); list.push(row); } };
  for (const p of index.packs) {
    const pack = JSON.parse(fs.readFileSync(path.join(dir, p.file), 'utf8'));
    const id = p.id.replace(/^en-/, '');
    topics[id] = { icon: p.icon, name: { es: p.name.es, en: p.name.en, eu: p.name.eu } };
    for (const [wEn, wEs, emoji] of pack.words) {
      const a = wEs.toLowerCase(), b = wEn.toLowerCase();
      if (WORD.test(a)) add('es', es, [a, id, emoji, b]);
      if (WORD.test(b)) add('en', en, [b, id, emoji, a]);
    }
  }
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'euskera-EFC/data.js'), 'utf8') + ';this.M = EUSKERA_MODULE', sandbox);
  for (const t of sandbox.M.vocabulary_topics) {
    const id = EU_TOPIC[t.id];
    if (!id) continue;
    for (const w of t.words) {
      const word = w.eu.toLowerCase();
      if (WORD.test(word)) add('eu', eu, [word, id, w.es.replace(/\/.*$/, '').toLowerCase()]);
    }
  }
  return { meta: { source: 'vocabMaster-EFC, euskera-EFC', basqueNeedsNativeReview: true, note: 'es/en: [word, topic, emoji, meaning]; eu: [word, topic, meaning (es)]' }, topics, es, en, eu };
}

export function render(data) {
  return `/* ${HEADER} */\n(function (root, factory) {\n  if (typeof module === 'object' && module.exports) module.exports = factory();\n  else root.AhorcadoData = factory();\n}(typeof self !== 'undefined' ? self : this, function () {\n  return ${JSON.stringify(data)};\n}));\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const out = path.join(ROOT, 'ahorcado-EFC/data.js');
  fs.writeFileSync(out, render(buildData()));
  console.log('wrote', out);
}

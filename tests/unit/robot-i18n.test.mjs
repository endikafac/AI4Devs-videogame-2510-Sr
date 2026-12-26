import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'robot-EFC/engine.js'));
const I = require(path.join(root, 'robot-EFC/i18n.js'));
const DATA = require(path.join(root, 'robot-EFC/data.js'));

const LONG_DASH = /[—–]/;

test('should_have_the_same_keys_in_es_en_and_eu', () => {
  const keys = Object.keys(I.UI.es).sort();
  for (const l of ['en', 'eu']) assert.deepEqual(Object.keys(I.UI[l]).sort(), keys, l);
  for (const l of ['en', 'eu']) for (const c of Object.keys(I.LESSONS.es)) assert.deepEqual(Object.keys(I.LESSONS[l][c]).sort(), Object.keys(I.LESSONS.es[c]).sort(), l + c);
});

test('should_keep_the_same_placeholders_in_every_language', () => {
  const ph = s => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const k of Object.keys(I.UI.es)) for (const l of ['en', 'eu']) assert.equal(ph(I.UI[l][k]), ph(I.UI.es[k]), `${l}.${k}`);
});

test('should_not_use_long_dashes_or_leave_empty_strings', () => {
  for (const l of I.LANGS) {
    for (const [k, v] of Object.entries(I.UI[l])) { assert.ok(String(v).length > 0, k); assert.ok(!LONG_DASH.test(v), `${l}.${k}`); }
    for (const [c, d] of Object.entries(I.LESSONS[l])) for (const [k, v] of Object.entries(d)) assert.ok(v && !LONG_DASH.test(v), `${l}.${c}.${k}`);
  }
});

test('should_fall_back_to_spanish_for_other_languages_and_fill_placeholders', () => {
  assert.equal(I.t('fr', 'title'), 'Programa al robot');
  assert.equal(I.t('en-US', 'title'), 'Program the robot');
  assert.equal(I.t('eu', 'level', { n: 3 }), '3. maila');
  assert.equal(I.t('es', 'blocksCount', { n: 1, m: 4 }), 'Bloques 1 de 4');
  assert.equal(I.fmt('{x}', {}), '{x}');
  assert.equal(I.lesson('fr', 'seq').title, I.LESSONS.es.seq.title);
  assert.equal(I.lang(null), 'es');
});

test('should_describe_every_shipped_level_in_every_language', () => {
  for (const d of DATA.LEVELS) {
    const f = E.facts(E.parseLevel(d));
    for (const l of I.LANGS) {
      const text = I.describe(l, f);
      assert.ok(!/\{\w+\}/.test(text), `${d.id} ${l}: ${text}`);
      assert.ok(text.includes(String(f.w)));
      if (f.stars.length) assert.ok(text.includes(I.UI[l].descStars.split('{')[0].trim()));
    }
  }
});

test('should_name_blocks_and_write_trace_lines', () => {
  assert.equal(I.blockName('es', { t: 'fwd' }), 'Avanzar');
  assert.equal(I.blockName('en', { t: 'repeat', n: 3 }), 'Repeat 3 times');
  assert.equal(I.blockName('eu', { t: 'if', c: 'r' }), 'gorria pisatzen badu');
  assert.equal(I.blockName('es', { t: 'call' }), 'Llamar a la función');
  const ev = { step: 3, t: 'fwd', x: 1, y: 3, d: 0, ok: true, star: true };
  assert.equal(I.traceLine('es', ev), 'Paso 3: avanzar, ahora en la columna 2, fila 4. ¡Estrella recogida!');
  assert.match(I.traceLine('es', { step: 1, t: 'left', x: 0, y: 0, d: 3, ok: true }), /girar a la izquierda, mira a la izquierda/);
  assert.match(I.traceLine('es', { step: 1, t: 'right', x: 0, y: 0, d: 1, ok: true }), /derecha/);
  assert.match(I.traceLine('es', { step: 2, t: 'repeat', x: 0, y: 0, d: 1, ok: true }, { n: 4 }), /repetir 4 veces/);
  assert.match(I.traceLine('es', { step: 2, t: 'repeat', x: 0, y: 0, d: 1, ok: true }), /repetir  veces/);
  assert.match(I.traceLine('en', { step: 2, t: 'if', cond: true, x: 0, y: 0, d: 1, ok: true }, { c: 'b' }), /on blue\? Yes/);
  assert.match(I.traceLine('en', { step: 2, t: 'if', cond: false, x: 0, y: 0, d: 1, ok: true }), /No/);
  assert.match(I.traceLine('es', { step: 2, t: 'call', x: 0, y: 0, d: 1, ok: true }), /llamar/);
  assert.match(I.traceLine('es', { step: 2, t: 'fwd', x: 0, y: 0, d: 1, ok: false, reason: 'wall' }), /muro/);
  assert.match(I.traceLine('es', { step: 2, t: 'fwd', x: 0, y: 0, d: 1, ok: false, reason: 'edge' }), /sale del mapa/);
  assert.match(I.traceLine('es', { step: 2, t: 'call', x: 0, y: 0, d: 1, ok: false, reason: 'depth' }), /demasiadas/);
});

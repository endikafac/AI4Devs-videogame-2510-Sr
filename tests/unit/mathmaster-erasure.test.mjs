// UC-GH-96: MathMaster shows the failed items of a partial erasure instead of failing silently.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '../..');
const load = (file, expr) => vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8') + '\n;' + expr, { window: {}, localStorage: {}, document: { addEventListener() {}, readyState: "loading" }, navigator: {} });
const I18n = load('mathMaster-EFC/i18n.js', 'MathMasterI18n');
const Storage = load('mathMaster-EFC/storage.js', 'MathMasterStorage');
const LANGS = ['es-ES', 'en-US', 'eu-ES', 'gl-ES', 'ca-ES', 'fr-FR'];

test('UC-GH-96 should_list_failed_items_when_erasure_is_partial', () => {
  I18n.currentLanguage = 'en-US';
  const err = Object.assign(new Error('x'), { code: 'partial-erasure', failures: [{ path: 'users/u1/games/a', code: 'permission-denied' }, { path: 'nicknames/k' }] });
  const msg = Storage.erasureErrorMessage(err, (k, p) => I18n.t(k, p));
  assert.match(msg, /2 items/);
  assert.match(msg, /users\/u1\/games\/a \(permission-denied\)/);
  assert.match(msg, /nicknames\/k/);
});

test('UC-GH-96 should_ignore_other_errors_when_building_the_message', () => {
  assert.equal(Storage.erasureErrorMessage(new Error('boom'), () => 'x'), null);
  assert.equal(Storage.erasureErrorMessage(null, () => 'x'), null);
});

test('UC-GH-96 should_translate_the_message_when_language_is_any_of_the_six', () => {
  for (const l of LANGS) {
    I18n.currentLanguage = l;
    const msg = I18n.t('erasureIncomplete', { count: 3, items: 'a/b' });
    assert.notEqual(msg, 'erasureIncomplete', l);
    assert.ok(msg.includes('3') && msg.includes('a/b'), l);
  }
});

test('UC-GH-96 should_catch_partial_erasure_in_both_confirm_callbacks_when_deleting', () => {
  const src = fs.readFileSync(path.join(root, 'mathMaster-EFC/game.js'), 'utf8');
  assert.equal((src.match(/reportErasureError\(err\)\) return;/g) || []).length, 2);
});

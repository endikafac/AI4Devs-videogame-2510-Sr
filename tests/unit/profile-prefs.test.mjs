// UC-GH-340: language and theme are chosen per profile; Spanish and light are the defaults.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '../..');
const src = f => fs.readFileSync(path.join(root, f), 'utf8');

function makeCtx(initial = {}) {
  const store = { ...initial };
  const attrs = {};
  const calls = { setLanguage: [], sync: 0 };
  const ctx = {
    console,
    window: {},
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    document: {
      documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: k => attrs[k] ?? null },
      addEventListener() {}, dispatchEvent() {}, getElementById: () => null, querySelector: () => null,
      querySelectorAll: () => [], readyState: 'loading',
    },
    PlatformI18n: {
      currentLanguage: 'es-ES',
      translations: { 'es-ES': {}, 'en-US': {}, 'eu-ES': {} },
      setLanguage(l) { calls.setLanguage.push(l); this.currentLanguage = l; return true; },
    },
    CustomEvent: class {}, setTimeout, clearTimeout,
    Dom: { esc: v => String(v ?? '') },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src('platform/platform-header.js') + ';this.PH = PlatformHeader;', ctx);
  ctx.PH._syncLanguage = () => { calls.sync++; };
  return { ctx, store, attrs, calls, PH: ctx.PH };
}

test('should_use_spanish_and_light_when_a_new_profile_has_no_saved_choices', () => {
  const { PH, attrs, calls, store, ctx } = makeCtx();
  ctx.PlatformI18n.currentLanguage = 'en-US'; // the device was left in English by someone else
  PH._userProfile = { uid: 'u1', pid: 'k1' };
  PH._applyProfilePrefs();
  assert.equal(ctx.PlatformI18n.currentLanguage, 'es-ES');
  assert.equal(attrs['data-theme'], 'light');
  assert.deepEqual(calls.setLanguage, ['es-ES']);
  assert.deepEqual(JSON.parse(store['games_hub_prefs_u1_k1']), { lang: 'es-ES', theme: 'light' });
});

test('should_restore_each_profile_own_language_and_theme_when_it_becomes_active', () => {
  const { PH, attrs, ctx } = makeCtx({
    games_hub_prefs_u1_k1: JSON.stringify({ lang: 'eu-ES', theme: 'dark' }),
    games_hub_prefs_u1_k2: JSON.stringify({ lang: 'en-US', theme: 'light' }),
  });
  PH._userProfile = { uid: 'u1', pid: 'k1' };
  PH._applyProfilePrefs();
  assert.equal(ctx.PlatformI18n.currentLanguage, 'eu-ES');
  assert.equal(attrs['data-theme'], 'dark');
  PH._userProfile = { uid: 'u1', pid: 'k2' };
  PH._applyProfilePrefs();
  assert.equal(ctx.PlatformI18n.currentLanguage, 'en-US');
  assert.equal(attrs['data-theme'], 'light');
});

test('should_save_the_choice_in_the_active_profile_only_when_the_theme_is_toggled', () => {
  const { PH, store, attrs } = makeCtx();
  PH._userProfile = { uid: 'u1', pid: 'k1' };
  attrs['data-theme'] = 'light';
  PH._toggleTheme();
  assert.equal(JSON.parse(store['games_hub_prefs_u1_k1']).theme, 'dark');
  assert.equal(store['games_hub_prefs_u1_k2'], undefined);
  assert.equal(store['games_hub_theme'], 'dark');
});

test('should_ignore_an_unknown_saved_language_and_fall_back_to_spanish', () => {
  const { PH, ctx } = makeCtx({ games_hub_prefs_u1: JSON.stringify({ lang: 'xx-XX', theme: 'purple' }) });
  ctx.PlatformI18n.currentLanguage = 'en-US';
  PH._userProfile = { uid: 'u1' };
  PH._applyProfilePrefs();
  assert.equal(ctx.PlatformI18n.currentLanguage, 'es-ES');
  assert.equal(ctx.document.documentElement.getAttribute('data-theme'), 'light');
});

test('should_not_touch_device_choices_when_nobody_is_signed_in', () => {
  const { PH, calls, store } = makeCtx({ games_hub_theme: 'dark' });
  PH._userProfile = null;
  PH._applyProfilePrefs();
  PH._savePrefs();
  assert.equal(calls.setLanguage.length, 0);
  assert.equal(store['games_hub_theme'], 'dark');
  assert.equal(Object.keys(store).filter(k => k.startsWith('games_hub_prefs_')).length, 0);
});

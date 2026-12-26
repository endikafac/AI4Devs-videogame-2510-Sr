import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '../..');

/** Loads platform/i18n-platform.js with a fake document, localStorage and navigator language. */
function load({ stored = null, nav = 'es-ES', lang = 'es' } = {}) {
  const store = stored ? { games_hub_language: stored } : {};
  const documentElement = { lang };
  const ctx = {
    document: { documentElement, dispatchEvent() {} },
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    navigator: { language: nav },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    console
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'platform/i18n-platform.js'), 'utf8') + ';this.PI = PlatformI18n;', ctx);
  return { PI: ctx.PI, el: documentElement };
}

test('should_set_html_lang_from_stored_language_when_page_loads', () => {
  assert.equal(load({ stored: 'en-US' }).el.lang, 'en');
  assert.equal(load({ stored: 'eu-ES' }).el.lang, 'eu');
});

// UC-GH-340: Castilian Spanish is the default; the browser language no longer decides.
test('should_set_html_lang_to_spanish_when_nothing_is_stored_whatever_the_browser_says', () => {
  assert.equal(load({ nav: 'fr-FR' }).el.lang, 'es');
  assert.equal(load({ nav: 'en-US' }).el.lang, 'es');
  assert.equal(load({ nav: 'de-DE', lang: 'xx' }).el.lang, 'es');
});

test('should_update_html_lang_when_language_changes', () => {
  const { PI, el } = load();
  assert.equal(PI.setLanguage('en-US'), true);
  assert.equal(el.lang, 'en');
});

test('should_keep_html_lang_when_language_is_unsupported', () => {
  const { PI, el } = load({ stored: 'en-US' });
  assert.equal(PI.setLanguage('zz-ZZ'), false);
  assert.equal(el.lang, 'en');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const RC = require(path.join(root, 'platform/reading-comfort.js'));

// ── tiny fake DOM: just what reading-comfort.js touches ──
class El {
  constructor(tag = 'div') { this.tag = tag; this.attrs = {}; this.children = []; this.hidden = false; this.value = ''; this.checked = false; this.listeners = {}; this._text = ''; this.className = ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  get lang() { return this.attrs.lang || ''; }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  fire(t, ev) { (this.listeners[t] || []).forEach(f => f(ev)); }
  appendChild(c) { this.children.push(c); return c; }
  get textContent() { return this.children.length ? this.children.map(c => c.textContent).join('') : this._text; }
  set textContent(v) { this.children = []; this._text = v; }
}
function makeDoc(lang = 'es-ES') {
  const html = new El('html'); if (lang) html.setAttribute('lang', lang);
  const ids = {};
  for (const id of ['platform-reading-btn', 'rc-options', 'rc-player-note', 'rc-spacing', 'rc-font', 'rc-tint', 'rc-syllables']) ids[id] = new El(id.startsWith('rc-s') || id === 'rc-font' || id === 'rc-tint' ? 'select' : 'div');
  const doc = new El('doc');
  doc.documentElement = html; doc.nodes = []; doc.ids = ids;
  doc.getElementById = id => ids[id] || null;
  doc.querySelectorAll = () => doc.nodes;
  doc.createElement = tag => new El(tag);
  doc.createTextNode = t => { const n = new El('#text'); n._text = t; return n; };
  return doc;
}
const store = (init = {}) => { const m = { ...init }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const brokenStore = () => ({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } });

test('should_return_a_complete_valid_setting_when_normalizing_anything', () => {
  assert.deepEqual(RC.normalize(null), { on: false, spacing: 'wide', font: 'default', tint: 'off', syllables: false });
  assert.deepEqual(RC.normalize(undefined), RC.normalize({}));
  assert.deepEqual(RC.normalize('x'), RC.normalize({}));
  assert.deepEqual(RC.normalize({ on: true, spacing: 'xwide', font: 'legible', tint: 'gray', syllables: true }), { on: true, spacing: 'xwide', font: 'legible', tint: 'gray', syllables: true });
  assert.deepEqual(RC.normalize({ on: 'yes', spacing: 'huge', font: 'comic', tint: 'red', syllables: 1 }), { on: false, spacing: 'wide', font: 'default', tint: 'off', syllables: false });
  for (const s of RC.SPACING) assert.equal(RC.normalize({ spacing: s }).spacing, s);
  for (const f of RC.FONTS) assert.equal(RC.normalize({ font: f }).font, f);
  for (const t of RC.TINTS) assert.equal(RC.normalize({ tint: t }).tint, t);
});
test('should_switch_the_comfort_on_when_the_player_flag_is_true_whatever_the_device_says', () => {
  assert.equal(RC.effective({ on: false }, true).on, true);
  assert.equal(RC.effective({ on: false }, false).on, false);
  assert.equal(RC.effective({ on: true }, false).on, true);
  assert.equal(RC.effective({ on: false }, 'true').on, false);
  assert.equal(RC.effective(null, undefined).on, false);
  assert.equal(RC.effective({ on: false, spacing: 'xwide' }, true).spacing, 'xwide');
});
test('should_set_no_attributes_when_off_and_all_of_them_when_on', () => {
  const off = RC.attrsFor({ on: false, spacing: 'xwide' });
  assert.deepEqual(Object.values(off), [null, null, null, null, null]);
  const on = RC.attrsFor({ on: true, spacing: 'xwide', font: 'legible', tint: 'cream', syllables: true });
  assert.deepEqual(on, { 'data-reading-comfort': 'on', 'data-rc-spacing': 'xwide', 'data-rc-font': 'legible', 'data-rc-tint': 'cream', 'data-rc-syllables': 'on' });
  assert.equal(RC.attrsFor({ on: true })['data-rc-syllables'], null);
  assert.equal(RC.attrsFor(undefined)['data-reading-comfort'], null);
});
test('should_store_and_load_the_device_setting_and_survive_blocked_or_corrupt_storage', () => {
  const st = store();
  assert.equal(RC.save(st, { on: true, tint: 'gray' }), true);
  assert.equal(JSON.parse(st.m[RC.KEY]).tint, 'gray');
  assert.deepEqual(RC.load(st), RC.normalize({ on: true, tint: 'gray' }));
  assert.deepEqual(RC.load(store({ [RC.KEY]: '{bad' })), RC.normalize(null));
  assert.deepEqual(RC.load(store()), RC.normalize(null));
  assert.deepEqual(RC.load(brokenStore()), RC.normalize(null));
  assert.equal(RC.save(brokenStore(), { on: true }), false);
  assert.equal(RC.loadPlayerFlag(brokenStore()), false);
  RC.savePlayerFlag(brokenStore(), true);
  const s2 = store();
  RC.savePlayerFlag(s2, true);
  assert.equal(RC.loadPlayerFlag(s2), true);
  RC.savePlayerFlag(s2, false);
  assert.equal(RC.loadPlayerFlag(s2), false);
  assert.equal(RC.PLAYER_KEY in s2.m, false);
});
test('should_pick_the_syllable_language_from_a_locale_only_for_es_and_eu', () => {
  assert.equal(RC.syllableLang('es-ES'), 'es');
  assert.equal(RC.syllableLang('eu-ES'), 'eu');
  assert.equal(RC.syllableLang('EU'), 'eu');
  for (const l of ['en-US', 'fr-FR', 'gl-ES', 'ca-ES', '', null, undefined]) assert.equal(RC.syllableLang(l), '', String(l));
});
test('should_apply_and_remove_the_html_attributes_when_refreshing', () => {
  const doc = makeDoc(), st = store();
  assert.equal(RC.refresh(doc, st).on, false);
  assert.equal(doc.documentElement.getAttribute('data-reading-comfort'), null);
  RC.update(doc, st, { on: true, spacing: 'xwide', font: 'legible', tint: 'cream' });
  const h = doc.documentElement;
  assert.equal(h.getAttribute('data-reading-comfort'), 'on');
  assert.equal(h.getAttribute('data-rc-spacing'), 'xwide');
  assert.equal(h.getAttribute('data-rc-font'), 'legible');
  assert.equal(h.getAttribute('data-rc-tint'), 'cream');
  assert.equal(h.getAttribute('data-rc-syllables'), null);
  RC.update(doc, st, { on: false });
  assert.equal(h.getAttribute('data-reading-comfort'), null);
  assert.equal(h.getAttribute('data-rc-spacing'), null);
  assert.equal(h.getAttribute('lang'), 'es-ES');
});
test('should_turn_the_comfort_on_for_the_active_child_and_off_again_when_the_flag_goes', () => {
  const doc = makeDoc(), st = store();
  RC.setPlayerFlag(doc, st, true);
  assert.equal(doc.documentElement.getAttribute('data-reading-comfort'), 'on');
  assert.equal(doc.ids['rc-player-note'].hidden, false);
  assert.equal(doc.ids['rc-options'].hidden, false);
  assert.equal(doc.ids['platform-reading-btn'].getAttribute('aria-pressed'), 'false', 'the device switch stays off');
  RC.setPlayerFlag(doc, st, false);
  assert.equal(doc.documentElement.getAttribute('data-reading-comfort'), null);
  assert.equal(doc.ids['rc-player-note'].hidden, true);
  assert.equal(doc.ids['rc-options'].hidden, true);
  RC.setPlayerFlag(doc, st, 'true');
  assert.equal(doc.documentElement.getAttribute('data-reading-comfort'), null);
});
test('should_bind_the_panel_controls_once_and_store_their_changes', () => {
  const doc = makeDoc(), st = store();
  RC.bindPanel(doc, st);
  RC.bindPanel(doc, st);
  assert.equal(doc.ids['platform-reading-btn'].listeners.click.length, 1);
  assert.equal(doc.ids['rc-spacing'].listeners.change.length, 1);
  doc.ids['platform-reading-btn'].fire('click');
  assert.equal(RC.load(st).on, true);
  assert.equal(doc.ids['platform-reading-btn'].getAttribute('aria-pressed'), 'true');
  assert.equal(doc.ids['rc-options'].hidden, false);
  assert.equal(doc.ids['rc-spacing'].value, 'wide');
  doc.ids['rc-spacing'].value = 'xwide'; doc.ids['rc-spacing'].fire('change');
  doc.ids['rc-font'].value = 'legible'; doc.ids['rc-font'].fire('change');
  doc.ids['rc-tint'].value = 'gray'; doc.ids['rc-tint'].fire('change');
  doc.ids['rc-syllables'].checked = true; doc.ids['rc-syllables'].fire('change');
  assert.deepEqual(RC.load(st), { on: true, spacing: 'xwide', font: 'legible', tint: 'gray', syllables: true });
  assert.equal(doc.ids['rc-tint'].value, 'gray');
  assert.equal(doc.ids['rc-syllables'].checked, true);
  doc.ids['platform-reading-btn'].fire('click');
  assert.equal(RC.load(st).on, false);
  assert.equal(doc.ids['rc-options'].hidden, true);
  assert.doesNotThrow(() => RC.bindPanel({ getElementById: () => null }, st));
  assert.doesNotThrow(() => RC.syncPanel({ getElementById: () => null }));
});
test('should_split_marked_elements_into_syllable_spans_when_on_and_restore_the_text_when_off', () => {
  const doc = makeDoc('es-ES'), st = store();
  const node = new El('p'); node.textContent = 'la patata'; doc.nodes = [node];
  RC.update(doc, st, { on: true, syllables: true });
  const words = node.children.filter(c => c.className === 'rc-word');
  assert.equal(words.length, 2);
  assert.deepEqual(words[1].children.map(s => s.textContent), ['pa', 'ta', 'ta']);
  assert.equal(words[1].children[0].className, 'rc-syl');
  assert.equal(node.textContent, 'la patata');
  assert.equal(node.getAttribute('data-rc-orig'), 'la patata');
  RC.update(doc, st, { tint: 'cream' }); // re-applied from the saved original, never from the spans
  assert.deepEqual(node.children.filter(c => c.className === 'rc-word')[1].children.map(s => s.textContent), ['pa', 'ta', 'ta']);
  RC.update(doc, st, { syllables: false });
  assert.equal(node.children.length, 0);
  assert.equal(node.textContent, 'la patata');
  assert.equal(node.getAttribute('data-rc-orig'), null);
  RC.applySyllables(doc, { on: false });
  assert.equal(node.textContent, 'la patata');
});
test('should_not_mark_syllables_when_the_language_is_not_spanish_or_basque', () => {
  const doc = makeDoc('en-US'), st = store();
  const node = new El('p'); node.textContent = 'the cat'; doc.nodes = [node];
  RC.update(doc, st, { on: true, syllables: true });
  assert.equal(node.getAttribute('data-rc-orig'), null);
  assert.equal(node.children.length, 0);
  const noLang = makeDoc(''); noLang.documentElement.setAttribute('lang', ''); noLang.nodes = [node];
  RC.applySyllables(noLang, { on: true, syllables: true });
  assert.equal(node.children.length, 0);
  const noQuery = { documentElement: new El('html'), querySelectorAll: undefined };
  assert.doesNotThrow(() => RC.applySyllables(noQuery, { on: true, syllables: true }));
});
test('should_speak_with_the_on_device_voice_only_and_report_when_it_is_missing', () => {
  const calls = [];
  const win = {
    SpeechSynthesisUtterance: function (t) { this.text = t; },
    speechSynthesis: { cancel: () => calls.push('cancel'), speak: u => calls.push(u) },
  };
  assert.equal(RC.speak('casa', 'es-ES', win), true);
  assert.equal(calls[0], 'cancel');
  assert.equal(calls[1].text, 'casa');
  assert.equal(calls[1].lang, 'es-ES');
  assert.equal(calls[1].rate, 0.85);
  assert.equal(RC.speak('etxea', undefined, win), true);
  assert.equal(calls[3].lang, 'es-ES');
  assert.equal(RC.speak('  ', 'es', win), false);
  assert.equal(RC.speak(null, 'es', win), false);
  assert.equal(RC.speak('casa', 'es', {}), false);
  assert.equal(RC.speak('casa', 'es', { speechSynthesis: {} }), false);
  assert.equal(RC.speak('casa', 'es', null), false);
  assert.equal(RC.speakText('casa', 'es'), false); // no window in Node
  assert.doesNotThrow(() => RC.markSyllables());
});
test('should_follow_the_active_profile_and_language_events_when_initialised', () => {
  const doc = makeDoc('es-ES'), st = store();
  const node = new El('p'); node.textContent = 'casa'; doc.nodes = [node];
  RC.save(st, { on: true, syllables: true });
  RC.init(doc, st);
  assert.equal(node.getAttribute('data-rc-orig'), 'casa');
  doc.fire('platformProfileReady', { detail: { readingSupport: true } });
  assert.equal(RC.loadPlayerFlag(st), true);
  doc.fire('platformProfileReady', { detail: { username: 'Ana' } });
  assert.equal(RC.loadPlayerFlag(st), false);
  doc.fire('platformProfileReady', {});
  doc.fire('platformProfileReady', { detail: null });
  assert.equal(RC.loadPlayerFlag(st), false);
  doc.documentElement.setAttribute('lang', 'en-US');
  doc.fire('platformLanguageChanged');
  assert.equal(node.textContent, 'casa');
  assert.equal(node.getAttribute('data-rc-orig'), null);
});
test('should_ship_the_files_in_the_precache_and_use_no_network_api', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /'\/platform\/reading-comfort\.js'/);
  assert.match(sw, /'\/platform\/kit\/syllables\.js'/);
  const src = fs.readFileSync(path.join(root, 'platform/reading-comfort.js'), 'utf8');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
});

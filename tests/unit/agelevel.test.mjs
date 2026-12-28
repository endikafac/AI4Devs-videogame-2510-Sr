import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const FILE = path.join(root, 'platform/agelevel.js');
const SUDOKU_LEVELS = 20;

// Loads the UMD file as a browser would: `module` undefined, `self` = a fake window.
function load(win) {
  const code = fs.readFileSync(FILE, 'utf8');
  return new Function('self', 'module', code + '\nreturn self.AgeLevel;')(win, undefined);
}
const store = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

test('U-AGELEVEL: API shape, bands and start levels that never go down with age', () => {
  const A = createRequire(import.meta.url)(FILE);
  assert.deepEqual(A.BANDS, ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult']);
  for (const f of ['get', 'set', 'ask', 'ensure', 'startLevel']) assert.equal(typeof A[f], 'function', f);
  for (const game of ['sudoku', 'nonogram', 'crossword', 'wordsearch']) {
    const t = A._start[game];
    assert.equal(t.length, 6, game);
    assert.equal(t[0], 0);
    for (let i = 1; i < 6; i++) assert.ok(t[i] >= t[i - 1], game + ' monotonic');
  }
  assert.ok(A._start.sudoku.every(i => i < SUDOKU_LEVELS));
  assert.ok(A._start.sudoku[2] >= 6 && A._start.sudoku[2] < 12, '6x6 from 9-10');
  assert.ok(A._start.sudoku[4] >= 12 && A._start.sudoku[5] >= 12, '9x9 only for the oldest bands');
  // no window: harmless
  assert.equal(A.get(), null);
  assert.equal(A.set('b78'), false);
  assert.equal(A.startLevel('sudoku'), 0);
  assert.equal(A.startLevel('nobody'), 0);
  assert.doesNotThrow(() => A.ask(() => {}));
});

test('U-AGELEVEL-STORE: set/get per owner, rejects bad bands, reuses the Lectura band, no leaks between profiles', () => {
  const ls = store(), win = { localStorage: ls, PlatformAuth: { currentUser: null } };
  const A = load(win);
  assert.equal(A.get(), null);
  assert.equal(A.set('nope'), false);
  assert.equal(A.set('b910'), true);
  assert.equal(ls.m.gh_age_guest, 'b910');
  assert.equal(A.get(), 'b910');
  assert.equal(A.startLevel('sudoku'), A._start.sudoku[2]);
  let got = null; A.ensure(b => { got = b; });
  assert.equal(got, 'b910', 'known band: ensure answers at once, no modal');

  win.PlatformAuth.currentUser = { uid: 'u1' }; win.PlatformFirestore = { _pid: () => 'p9' };
  assert.equal(A.get(), null, 'another profile starts unknown');
  ls.m.reading_u1_p9 = JSON.stringify({ band: 'b1112' });
  assert.equal(A.get(), 'b1112', 'band already stored by Lectura is reused');
  assert.equal(A.set('b13'), true);
  assert.equal(ls.m.gh_age_u1_p9, 'b13');
  assert.equal(A.get(), 'b13', 'own key wins over Lectura');
  win.PlatformFirestore = { _pid: () => 'p2' };
  assert.equal(A.get(), null);
  win.PlatformFirestore = { _pid: () => { throw new Error('no player'); } };
  assert.equal(A.set('adult'), true); assert.equal(ls.m.gh_age_u1, 'adult');
});

test('U-AGELEVEL-TEXT: the question exists in six languages, short and clean', () => {
  const A = createRequire(import.meta.url)(FILE);
  for (const l of ['es', 'en', 'eu', 'gl', 'ca', 'fr']) {
    const t = A.TXT[l]; assert.ok(t && t.q.length > 8 && t.s.length > 20 && t.yrs, l);
    assert.ok(!/undefined|—/.test(t.q + t.s), l);
  }
  assert.match(A.TXT.es.q, /Cuántos años tienes/);
});

// Minimal DOM: enough for AgeLevel.ask (createElement, getElementById, appendChild, events, focus).
function fakeDom() {
  const byId = {};
  function el(tag) {
    const e = {
      tag, children: [], attrs: {}, listeners: {}, className: '', id: '', textContent: '', type: '', focused: false, removed: false,
      setAttribute(k, v) { this.attrs[k] = v; },
      appendChild(c) { this.children.push(c); if (c.id) byId[c.id] = c; return c; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      click() { this.listeners.click(); },
      focus() { this.focused = true; },
      remove() { this.removed = true; if (this.id && byId[this.id] === this) delete byId[this.id]; },
      get firstChild() { return this.children[0]; },
    };
    return e;
  }
  const doc = {
    head: el('head'), body: el('body'), activeElement: null,
    getElementById: id => byId[id] || null,
    createElement: el,
    createTextNode: t => ({ tag: '#text', textContent: t }),
  };
  doc.head.appendChild = c => { doc.head.children.push(c); if (c.id) byId[c.id] = c; return c; };
  doc.body.appendChild = c => { doc.body.children.push(c); if (c.id) byId[c.id] = c; return c; };
  return doc;
}
const labelOf = btn => btn.children.find(c => c.tag === '#text').textContent;

test('U-AGELEVEL-ASK: modal shows six accessible tiles, stores the chosen band and answers the callback', () => {
  const doc = fakeDom(), ls = store();
  const win = { localStorage: ls, document: doc, PlatformI18n: { currentLanguage: 'en-GB' } };
  const A = load(win);
  const opener = { focus() { this.focused = true; } };
  doc.activeElement = opener;
  let got = 'unset', calls = 0;
  A.ask(b => { got = b; calls++; });

  const css = doc.getElementById('agl-css');
  assert.ok(css && /\.agl-tile/.test(css.textContent) && /prefers-reduced-motion/.test(css.textContent));
  const modal = doc.getElementById('agl-modal');
  assert.equal(modal.className, 'agl-back');
  const box = modal.children[0];
  assert.equal(box.className, 'agl-box');
  assert.equal(box.attrs.role, 'dialog');
  assert.equal(box.attrs['aria-modal'], 'true');
  assert.equal(box.attrs['aria-labelledby'], 'agl-q');
  const [h, p, grid] = box.children;
  assert.equal(h.id, 'agl-q'); assert.equal(h.tag, 'h2'); assert.equal(h.textContent, A.TXT.en.q, 'language from PlatformI18n (first 2 letters)');
  assert.equal(p.textContent, A.TXT.en.s);
  assert.equal(grid.className, 'agl-grid');
  assert.equal(grid.children.length, 6);
  const labels = grid.children.map(labelOf);
  assert.deepEqual(labels, ['5-6', '7-8', '9-10', '11-12', '13-17', '18+']);
  grid.children.forEach((btn, i) => {
    assert.equal(btn.type, 'button'); assert.equal(btn.className, 'agl-tile');
    assert.equal(btn.attrs['data-band'], A.BANDS[i]);
    const em = btn.children[0]; assert.equal(em.attrs['aria-hidden'], 'true'); assert.ok(em.textContent.length > 0);
    const small = btn.children.find(c => c.tag === 'small');
    if (i < 5) assert.equal(small.textContent, 'years', 'age bands show the unit'); else assert.equal(small, undefined, 'adult has no unit');
  });
  assert.equal(grid.children[0].focused, true, 'first tile gets focus');
  assert.equal(doc.body.children.includes(modal), true);

  grid.children[3].click();
  assert.equal(got, 'b1112'); assert.equal(calls, 1);
  assert.equal(ls.m.gh_age_guest, 'b1112');
  assert.equal(modal.removed, true);
  assert.equal(opener.focused, true, 'focus returns to the opener');
});

test('U-AGELEVEL-ASK: re-asking replaces the old modal, css is added once, unknown language falls back to Spanish, no opener is fine', () => {
  const doc = fakeDom(), ls = store();
  const win = { localStorage: ls, document: doc, PlatformI18n: { currentLanguage: 'zz' } };
  const A = load(win);
  A.ask(); const first = doc.getElementById('agl-modal');
  A.ask(); const second = doc.getElementById('agl-modal');
  assert.equal(first.removed, true); assert.notEqual(first, second);
  assert.equal(doc.head.children.filter(c => c.id === 'agl-css').length, 1);
  assert.equal(second.children[0].children[0].textContent, A.TXT.es.q);
  assert.doesNotThrow(() => second.children[0].children[2].children[5].click());
  assert.equal(ls.m.gh_age_guest, 'adult');
  // focus() that throws must not break the flow
  const doc2 = fakeDom(); doc2.activeElement = { focus() { throw new Error('x'); } };
  const A2 = load({ localStorage: store(), document: doc2 });
  let got; A2.ask(b => { got = b; });
  doc2.getElementById('agl-modal').children[0].children[2].children[0].click();
  assert.equal(got, 'b56');
});

test('U-AGELEVEL-ENSURE: unknown band opens the modal first, known band never does; no document answers with current value', () => {
  const doc = fakeDom(), ls = store();
  const A = load({ localStorage: ls, document: doc });
  let got = 'unset';
  A.ensure(b => { got = b; });
  assert.equal(got, 'unset', 'waits for the child');
  assert.ok(doc.getElementById('agl-modal'));
  doc.getElementById('agl-modal').children[0].children[2].children[1].click();
  assert.equal(got, 'b78');
  doc.getElementById('agl-modal') && assert.fail('modal closed');
  let again; A.ensure(b => { again = b; }); assert.equal(again, 'b78');
  assert.doesNotThrow(() => A.ensure());
  assert.equal(doc.getElementById('agl-modal'), null, 'known band: no modal');

  const A2 = load({ localStorage: store() });
  let r = 'unset'; A2.ask(b => { r = b; }); assert.equal(r, null);
  A2.set('b56'); A2.ask(b => { r = b; }); assert.equal(r, 'b56');
});

test('U-AGELEVEL-ROBUST: broken storage, corrupt Lectura data and throwing auth never crash', () => {
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const A = load({ localStorage: throwing });
  assert.equal(A.get(), null); assert.equal(A.set('b56'), false); assert.equal(A.startLevel('sudoku'), 0);
  const ls = store(); ls.m.reading_guest = '{not json';
  assert.equal(load({ localStorage: ls }).get(), null);
  ls.m.reading_guest = JSON.stringify({ band: 'martian' });
  assert.equal(load({ localStorage: ls }).get(), null, 'unknown Lectura band ignored');
  ls.m.gh_age_guest = 'martian';
  assert.equal(load({ localStorage: ls }).get(), null);
  const bad = { get localStorage() { throw new Error('sandboxed'); } };
  assert.equal(load(bad).get(), null);
  const authBoom = { localStorage: store(), get PlatformAuth() { throw new Error('x'); } };
  assert.equal(load(authBoom).set('b78'), true, 'owner falls back to guest');
  const i18nBoom = { localStorage: store(), document: fakeDom(), get PlatformI18n() { throw new Error('x'); } };
  const A3 = load(i18nBoom); assert.doesNotThrow(() => A3.ask());
});

test('U-AGELEVEL-START: every band maps to its table value and startLevel is per game', () => {
  const ls = store(), A = load({ localStorage: ls });
  A.BANDS.forEach((b, i) => {
    A.set(b);
    for (const g of ['sudoku', 'nonogram', 'crossword', 'wordsearch']) assert.equal(A.startLevel(g), A._start[g][i], g + b);
  });
  assert.deepEqual(A._start.sudoku, [0, 2, 6, 9, 12, 14]);
  assert.deepEqual(A._start.nonogram, [0, 2, 5, 8, 11, 14]);
  assert.deepEqual(A._start.crossword, [0, 1, 3, 5, 7, 9]);
  assert.deepEqual(A._start.wordsearch, [0, 1, 3, 5, 7, 9]);
  const uid = load({ localStorage: store(), PlatformAuth: { currentUser: { uid: 'abc' } } });
  uid.set('b13'); assert.equal(uid.get(), 'b13');
  for (const l of ['es', 'en', 'eu', 'gl', 'ca', 'fr']) assert.equal(load({ localStorage: store(), document: fakeDom(), PlatformI18n: { currentLanguage: l } }).TXT[l].yrs.length > 0, true);
});

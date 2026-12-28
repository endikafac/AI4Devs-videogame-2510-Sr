// Browser tests for the crossword and word search ladders: start level from the age band (AgeLevel stub injected with
// addInitScript), visible path with stars and locks, unlock after finishing, replay always possible, no repeated puzzle,
// theme packs, word length window. Mobile and wide screens, no console errors, no horizontal scroll, tap targets and text size.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let server, base, browser;

before(async () => {
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, r));
  base = 'http://localhost:' + server.address().port;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => { await browser?.close(); server?.close(); });

const IGNORE = /favicon|Missing or insufficient permissions|unauthorized-domain|net::ERR|Failed to load resource|firestore\.googleapis|identitytoolkit|offline|WebChannel|manifest/i;
const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
const STUB = { crossword: [0, 1, 3, 5, 7, 9], wordsearch: [0, 1, 3, 5, 7, 9] }; // what AgeLevel answers (a ladder of 10)
const START = { crossword: STUB.crossword.map(v => v * 3), wordsearch: STUB.wordsearch.map(v => v * 3) }; // the games scale it to 30 levels
const B13_LEVEL = { crossword: START.crossword[4] + 1, wordsearch: START.wordsearch[4] + 1 }; // 1-based level the b13 band starts at

/** age: band id (stub installed), false (no AgeLevel at all) or undefined (stub with an unknown age). seed: [localStorageKey, value]. */
async function open(game, { width = 390, height = 844, age, seed = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', locale: 'es-ES' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }); try { localStorage.setItem('gh_sound', '0'); } catch (e) { /* ok */ } });
  if (seed) await page.addInitScript(s => localStorage.setItem(s[0], JSON.stringify(s[1])), seed);
  if (age === false) await page.route('**/platform/agelevel.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  else {
    await page.addInitScript(a => {
      let band = a.band; const table = a.table;
      const stub = { BANDS: a.bands, get: () => band, set: b => { band = b; return true; }, ensure: cb => { if (!band) band = 'b78'; cb(band); },
        startLevel: g => { const i = a.bands.indexOf(band); return i < 0 || !table[g] ? 0 : table[g][i]; }, _stub: true };
      Object.defineProperty(window, 'AgeLevel', { get: () => stub, set() { /* the real file must not replace the stub */ }, configurable: true });
    }, { band: age || null, table: STUB, bands: BANDS });
  }
  await page.goto(base + '/' + game + '-EFC/index.html', { waitUntil: 'load' });
  return { ctx, page, errors };
}
const noHScroll = async (page, what) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, what + ': no horizontal scroll');
async function tapTargets(page, sel, what, min = 48) {
  const boxes = await page.locator(sel).evaluateAll(els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  assert.ok(boxes.length > 0, what + ': found');
  for (const [w, h] of boxes) assert.ok(w >= min - 1 && h >= min - 1, `${what}: ${w}x${h} is under ${min}px`);
}
async function textSizes(page, scope, what) {
  const small = await page.evaluate(s => {
    const out = [];
    document.querySelectorAll(s + ' *').forEach(e => {
      if (!e.offsetParent || e.closest('.cw-cell, .ws-cell, #cw-grid, #ws-grid, .cw-num')) return;
      if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) { const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 13.9) out.push(e.className + ' ' + fs + 'px'); }
    });
    return out;
  }, scope);
  assert.deepEqual(small, [], what + ': text under 14px');
}
const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), key);

// ───────────────────────────── crossword ─────────────────────────────
const cwFinish = async page => {
  await page.evaluate(() => { const g = CrosswordGame; g._placed.forEach(p => { g._selectWord(p); for (let i = 0; i < p.word.length; i++) { g._selR = p.r0 + (p.dir === 'DOWN' ? i : 0); g._selC = p.c0 + (p.dir === 'ACROSS' ? i : 0); g._handleInput(p.word[i]); } }); });
  await page.waitForSelector('#cw-screen-results.active', { timeout: 8000 });
};

test('PROG-CW-AGE 390px: the crossword starts at the level of the age band and opens only those levels', async () => {
  for (let i = 0; i < BANDS.length; i++) {
    const { ctx, page, errors } = await open('crossword', { age: BANDS[i] });
    try {
      await page.waitForSelector('#cw-level-grid .cw-level-btn');
      const start = START.crossword[i];
      assert.equal(await page.locator('.cw-level-btn').count(), 30);
      assert.equal(await page.locator('.cw-level-btn.selected').getAttribute('data-level'), String(start + 1), BANDS[i] + ' selected level');
      assert.equal(await page.locator('.cw-level-btn:not(.locked)').count(), start + 1, BANDS[i] + ' open levels');
      assert.equal(await page.locator('.cw-level-btn.rec').getAttribute('data-level'), String(start + 1));
      assert.match(await page.textContent('#cw-level-info'), /Cuadrícula \d+×\d+ · \d+ palabras · palabras de \d+ a \d+ letras/);
      assert.match(await page.textContent('#cw-level-meta .gl-sum'), /Nivel recomendado: \d+/);
      assert.match(await page.textContent('#cw-level-meta .gl-age'), /Mi edad/);
      await page.click('#cw-start-btn');
      await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 8000 });
      assert.equal(await page.evaluate(() => CrosswordGame._level), start + 1);
      assert.deepEqual(errors, [], BANDS[i]);
    } finally { await ctx.close(); }
  }
  // unknown age, or no AgeLevel at all: the easiest level
  for (const age of [undefined, false]) {
    const { ctx, page, errors } = await open('crossword', { age });
    try {
      await page.waitForSelector('#cw-level-grid .cw-level-btn');
      assert.equal(await page.locator('.cw-level-btn.selected').getAttribute('data-level'), '1');
      assert.equal(await page.locator('.cw-level-btn:not(.locked)').count(), 1);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }
});

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`PROG-CW-PATH ${w}px: locked levels explain themselves, finishing opens the next, stars show, replay and packs work`, async () => {
    const { ctx, page, errors } = await open('crossword', { width: w, height: h, age: 'b56' });
    try {
      await page.waitForSelector('#cw-level-grid .cw-level-btn');
      assert.equal(await page.locator('.cw-level-btn.locked').count(), 29);
      assert.equal(await page.locator('.cw-level-btn[data-level="2"]').getAttribute('aria-disabled'), 'true');
      await tapTargets(page, '.cw-level-btn, #cw-start-btn, .gl-age', 'crossword home');
      await textSizes(page, '#cw-screen-home', 'crossword home'); await noHScroll(page, 'crossword home');
      // a locked level does not get selected
      // the grid can be rebuilt right after load (age/profile sync) and drop an early tap: retry until the message shows
      for (let i = 0; i < 4 && !(await page.locator('.jx-float').count()); i++) {
        await page.locator('.cw-level-btn[data-level="2"]').click({ force: true });
        await page.waitForSelector('.jx-float', { state: 'attached', timeout: 800 }).catch(() => {});
      }
      assert.equal(await page.locator('.cw-level-btn.selected').getAttribute('data-level'), '1');
      assert.ok(await page.locator('.jx-float').count() >= 1 || await page.evaluate(() => typeof Juice === 'undefined'), 'the locked message floats up');
      // young band: theme pack suggested
      assert.equal(await page.inputValue('#cw-category-select'), 'pack:kids');
      assert.ok(await page.locator('#cw-category-select optgroup option').count() >= 7, 'theme packs are offered');
      // play level 1 with the suggested pack: only kids categories
      await page.click('#cw-start-btn');
      await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 8000 });
      const cats = await page.evaluate(() => [...new Set(CrosswordGame._placed.map(p => p.entry.category))]);
      const kids = await page.evaluate(() => GameLadder.PACKS.kids);
      for (const c of cats) assert.ok(kids.includes(c), 'category ' + c + ' belongs to the kids pack');
      await cwFinish(page);
      assert.match(await page.textContent('#cw-unlock-note'), /Nivel 2 desbloqueado/);
      assert.equal(await page.locator('#cw-next-btn').isEnabled(), true);
      const saved = await stored(page, 'games_hub_cw_progress');
      assert.deepEqual(saved.completedLevels, [1]); assert.ok(saved.stars[1] >= 1, 'stars saved'); assert.equal(saved.seen[1].length, 1);
      await noHScroll(page, 'crossword results'); await textSizes(page, '#cw-screen-results', 'crossword results');
      await page.click('#cw-menu-btn');
      assert.equal(await page.locator('.cw-level-btn[data-level="2"]').evaluate(e => e.classList.contains('locked')), false);
      assert.equal(await page.locator('.cw-level-btn[data-level="3"]').evaluate(e => e.classList.contains('locked')), true);
      assert.match(await page.textContent('.cw-level-btn[data-level="1"] .gl-st'), /★/);
      assert.match(await page.textContent('#cw-level-meta .gl-sum'), /Estrellas: [1-3] de 90\. Nivel recomendado: 2/);
      // replay level 1 any time, and the next level starts
      await page.locator('.cw-level-btn[data-level="1"]').click(); assert.equal(await page.evaluate(() => CrosswordGame._level), 1);
      await page.locator('.cw-level-btn[data-level="2"]').click(); assert.equal(await page.evaluate(() => CrosswordGame._level), 2);
      await page.click('#cw-start-btn'); await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 8000 });
      assert.equal(await page.evaluate(() => CrosswordGame._N), await page.evaluate(() => CW_LEVELS[1].size));
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('PROG-CW-NOREPEAT: the same level never deals the same puzzle twice to a profile', async () => {
  const { ctx, page, errors } = await open('crossword', { age: 'b13' });
  try {
    await page.waitForSelector('#cw-level-grid .cw-level-btn');
    const sets = [];
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => CrosswordGame._startGame(1, 'all'));
      await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 8000 });
      sets.push(await page.evaluate(() => CrosswordGame._placed.map(p => p.word).sort().join('|')));
      await page.evaluate(() => CrosswordGame._doQuit && CrosswordGame._showScreen('home'));
    }
    assert.equal(new Set(sets).size, 4, 'four different puzzles');
    const seen = await page.evaluate(() => CrosswordGame._seen[1]); assert.equal(new Set(seen).size, 4);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('PROG-CW-LEGACY: progress saved before the ladder (finished levels, no stars) keeps its open levels', async () => {
  const { ctx, page, errors } = await open('crossword', { age: false, seed: ['games_hub_cw_progress', { completedLevels: [1, 2, 3], bestTimes: { lv1: 90 }, lastLevel: 4 }] });
  try {
    await page.waitForSelector('#cw-level-grid .cw-level-btn');
    assert.equal(await page.locator('.cw-level-btn:not(.locked)').count(), 4);
    assert.equal(await page.locator('.cw-level-btn.selected').getAttribute('data-level'), '4');
    assert.equal(await page.locator('.cw-level-btn.completed').count(), 3);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// ───────────────────────────── word search ─────────────────────────────
async function wsDragWord(page, idx) {
  const p = await page.evaluate(i => { const x = WordSearchGame._placed[i]; return { r: x.row, c: x.col, dr: x.dir[0], dc: x.dir[1], len: x.len }; }, idx);
  const pt = async (r, c) => { const b = await page.locator(`.ws-cell[data-r="${r}"][data-c="${c}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [x0, y0] = await pt(p.r, p.c);
  await page.mouse.move(x0, y0); await page.mouse.down();
  for (let k = 1; k < p.len; k++) { const [x, y] = await pt(p.r + p.dr * k, p.c + p.dc * k); await page.mouse.move(x, y, { steps: 3 }); }
  await page.mouse.up();
}

test('PROG-WS-AGE 390px: the word search starts at the level of the age band and opens only those levels', async () => {
  for (let i = 0; i < BANDS.length; i++) {
    const { ctx, page, errors } = await open('wordSearch', { age: BANDS[i] });
    try {
      await page.waitForSelector('#ws-level-grid .ws-level-btn');
      const start = START.wordsearch[i];
      assert.equal(await page.locator('.ws-level-btn').count(), 30);
      assert.equal(await page.locator('.ws-level-btn.selected').getAttribute('data-level'), String(start + 1), BANDS[i]);
      assert.equal(await page.locator('.ws-level-btn:not(.locked)').count(), start + 1, BANDS[i] + ' open levels');
      assert.match(await page.textContent('#ws-level-desc'), /palabras de \d+ a \d+ letras/);
      assert.match(await page.textContent('#ws-level-desc'), /Recomendado/);
      await page.click('#ws-start-btn');
      await page.waitForSelector('#ws-screen-game.active .ws-cell');
      assert.equal(await page.evaluate(() => WordSearchGame._level), start + 1);
      assert.deepEqual(errors, [], BANDS[i]);
    } finally { await ctx.close(); }
  }
  for (const age of [undefined, false]) {
    const { ctx, page, errors } = await open('wordSearch', { age });
    try {
      await page.waitForSelector('#ws-level-grid .ws-level-btn');
      assert.equal(await page.locator('.ws-level-btn.selected').getAttribute('data-level'), '1');
      assert.equal(await page.locator('.ws-level-btn:not(.locked)').count(), 1);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }
});

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`PROG-WS-PATH ${w}px: locks, unlock after finishing, stars, replay, word length window, packs`, async () => {
    const { ctx, page, errors } = await open('wordSearch', { width: w, height: h, age: 'b56' });
    try {
      await page.waitForSelector('#ws-level-grid .ws-level-btn');
      assert.equal(await page.locator('.ws-level-btn.locked').count(), 29);
      await tapTargets(page, '.ws-level-btn, #ws-start-btn, .gl-age', 'wordsearch home');
      await textSizes(page, '#ws-screen-home', 'wordsearch home'); await noHScroll(page, 'wordsearch home');
      await page.locator('.ws-level-btn[data-level="2"]').click({ force: true });
      assert.equal(await page.locator('.ws-level-btn.selected').getAttribute('data-level'), '1');
      assert.equal(await page.inputValue('#ws-cat-select'), 'pack:kids');
      assert.ok(await page.locator('#ws-cat-select optgroup option').count() >= 7);
      await page.click('#ws-start-btn');
      await page.waitForSelector('#ws-screen-game.active .ws-cell');
      const info = await page.evaluate(() => ({ lens: WordSearchGame._placed.map(p => p.len), cats: [...new Set(WordSearchGame._placed.map(p => p.entry.category))], kids: GameLadder.PACKS.kids }));
      assert.ok(info.lens.every(n => n >= 3 && n <= 5), 'level 1 words have 3 to 5 letters, got ' + info.lens);
      for (const c of info.cats) assert.ok(info.kids.includes(c), 'category ' + c + ' is in the kids pack');
      const total = info.lens.length;
      for (let i = 0; i < total; i++) { await wsDragWord(page, i); await page.waitForSelector('#ws-popup-dismiss', { timeout: 3000 }); await page.click('#ws-popup-dismiss'); }
      await page.waitForSelector('#ws-screen-results.active', { timeout: 6000 });
      assert.match(await page.textContent('#ws-unlock-note'), /Nivel 2 desbloqueado/);
      const saved = await stored(page, 'games_hub_ws_progress');
      assert.deepEqual(saved.completedLevels, [1]); assert.ok(saved.stars[1] >= 1); assert.equal(saved.seen[1].length, 1);
      await noHScroll(page, 'wordsearch results'); await textSizes(page, '#ws-screen-results', 'wordsearch results');
      await page.click('#ws-menu-btn');
      assert.equal(await page.locator('.ws-level-btn[data-level="2"]').evaluate(e => e.classList.contains('locked')), false);
      assert.equal(await page.locator('.ws-level-btn[data-level="3"]').evaluate(e => e.classList.contains('locked')), true);
      assert.match(await page.textContent('.ws-level-btn[data-level="1"] .gl-st'), /★/);
      await page.locator('.ws-level-btn[data-level="1"]').click(); assert.equal(await page.evaluate(() => WordSearchGame._level), 1, 'replay level 1');
      await page.locator('.ws-level-btn[data-level="2"]').click(); assert.equal(await page.evaluate(() => WordSearchGame._level), 2);
      await page.click('#ws-start-btn'); await page.waitForSelector('#ws-screen-game.active .ws-cell');
      assert.equal(await page.locator('.ws-cell').count(), await page.evaluate(() => WS_LEVELS[2].size ** 2), 'level 2 has its own grid size');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('PROG-WS-NOREPEAT: the same level never deals the same puzzle twice and longer words come with the level', async () => {
  const { ctx, page, errors } = await open('wordSearch', { age: 'b13' });
  try {
    await page.waitForSelector('#ws-level-grid .ws-level-btn');
    const sets = [];
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => { WordSearchGame._cat = 'all'; WordSearchGame._level = 1; WordSearchGame.startGame(); });
      await page.waitForSelector('#ws-screen-game.active .ws-cell');
      sets.push(await page.evaluate(() => WordSearchGame._placed.map(p => p.entry.word).sort().join('|')));
    }
    assert.equal(new Set(sets).size, 4, 'four different puzzles');
    assert.equal(new Set(await page.evaluate(() => WordSearchGame._seen[1])).size, 4);
    const avg = async lv => page.evaluate(l => { WordSearchGame._cat = 'all'; WordSearchGame._level = l; WordSearchGame.startGame(); const x = WordSearchGame._placed.map(p => p.len); return x.reduce((a, b) => a + b, 0) / x.length; }, lv);
    const a1 = await avg(1), a10 = await avg(30);
    assert.ok(a10 > a1 + 1.5, `average word length grows with the level (${a1.toFixed(1)} -> ${a10.toFixed(1)})`);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('PROG-WS-LEGACY: progress saved before the ladder keeps its open levels', async () => {
  const { ctx, page, errors } = await open('wordSearch', { age: false, seed: ['games_hub_ws_progress', { completedLevels: [1, 2], bestTimes: {}, totalWordsFound: 11, lastLevel: 3 }] });
  try {
    await page.waitForSelector('#ws-level-grid .ws-level-btn');
    assert.equal(await page.locator('.ws-level-btn:not(.locked)').count(), 3);
    assert.equal(await page.locator('.ws-level-btn.selected').getAttribute('data-level'), '3');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// ───────────────────────────── endless free mode ─────────────────────────────
const pick = async (page, prefix, diff, size) => {
  await page.click(`#${prefix}-free .gl-opt[data-v="${diff}"]`); await page.click(`#${prefix}-free .gl-opt[data-v="${size}"]`);
};

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`PROG-CW-FREE ${w}px: endless crossword is always reachable, respects difficulty and size, never repeats, keeps the ladder untouched`, async () => {
    const { ctx, page, errors } = await open('crossword', { width: w, height: h, age: 'b13' });
    try {
      await page.waitForSelector('#cw-free .gl-go');
      await tapTargets(page, '#cw-free .gl-opt, #cw-free .gl-go', 'free controls'); await textSizes(page, '#cw-free', 'free block'); await noHScroll(page, 'crossword home');
      await page.selectOption('#cw-category-select', 'all');
      const seenSets = [], sizes = {};
      for (const [diff, size] of [['easy', 13], ['expert', 13], ['medium', 9]]) {
        await pick(page, 'cw', diff, size);
        await page.click('#cw-free .gl-go'); await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 10000 });
        const g = await page.evaluate(() => ({ n: CrosswordGame._N, free: CrosswordGame._free, lens: CrosswordGame._placed.map(p => p.word.length), words: CrosswordGame._placed.map(p => p.word).sort().join('|') }));
        assert.equal(g.n, size); assert.equal(g.free.size, size); assert.equal(g.free.diff, diff);
        assert.ok(g.lens.length <= g.free.words && g.lens.length >= 3, 'words placed ' + g.lens.length + ' of ' + g.free.words);
        assert.ok(g.lens.every(n => n <= g.free.lenMax && n >= 3), diff + ' word lengths ' + g.lens);
        sizes[diff] = g.lens.length; seenSets.push(g.words);
        await page.evaluate(() => CrosswordGame._showScreen('home'));
      }
      assert.ok(sizes.easy < sizes.expert, 'easy has fewer words than expert (' + sizes.easy + ' < ' + sizes.expert + ')');
      // a series of puzzles with the same settings never repeats
      await pick(page, 'cw', 'easy', 9);
      for (let i = 0; i < 5; i++) {
        await page.click('#cw-free .gl-go'); await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 10000 });
        seenSets.push(await page.evaluate(() => CrosswordGame._placed.map(p => p.word).sort().join('|')));
        await page.evaluate(() => CrosswordGame._showScreen('home'));
      }
      assert.equal(new Set(seenSets).size, seenSets.length, 'every puzzle is new');
      assert.equal(new Set(await page.evaluate(() => CrosswordGame._seen.free)).size, seenSets.length);
      // finish one: results offer another new puzzle, the ladder and the stars stay as they were
      await page.click('#cw-free .gl-go'); await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 10000 });
      await cwFinish(page);
      assert.match(await page.textContent('#cw-next-btn'), /Otro puzzle nuevo/); assert.equal(await page.locator('#cw-next-btn').isEnabled(), true);
      assert.equal(await page.locator('#cw-unlock-note').isHidden(), true);
      assert.equal(await page.textContent('#cw-result-level'), '∞');
      const saved = await stored(page, 'games_hub_cw_progress');
      assert.deepEqual(saved.completedLevels, []); assert.deepEqual(saved.stars, {}); assert.equal(saved.lastLevel, B13_LEVEL.crossword, 'the level of the path is kept (age start)');
      const before = await page.evaluate(() => CrosswordGame._placed.map(p => p.word).sort().join('|'));
      await page.click('#cw-next-btn'); await page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 10000 });
      assert.notEqual(await page.evaluate(() => CrosswordGame._placed.map(p => p.word).sort().join('|')), before);
      assert.ok(await page.evaluate(() => !!CrosswordGame._free));
      await page.evaluate(() => CrosswordGame._showScreen('home'));
      assert.equal(await page.locator('.cw-level-btn.selected').getAttribute('data-level'), String(B13_LEVEL.crossword), 'back on the path');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });

  test(`PROG-WS-FREE ${w}px: endless word search is always reachable, respects difficulty and size, never repeats, keeps the ladder untouched`, async () => {
    const { ctx, page, errors } = await open('wordSearch', { width: w, height: h, age: 'b13' });
    try {
      await page.waitForSelector('#ws-free .gl-go');
      await tapTargets(page, '#ws-free .gl-opt, #ws-free .gl-go', 'free controls'); await textSizes(page, '#ws-free', 'free block'); await noHScroll(page, 'wordsearch home');
      await page.selectOption('#ws-cat-select', 'all');
      const counts = {}, sets = [];
      for (const [diff, size] of [['easy', 12], ['expert', 12], ['medium', 8]]) {
        await pick(page, 'ws', diff, size);
        await page.click('#ws-free .gl-go'); await page.waitForSelector('#ws-screen-game.active .ws-cell');
        const g = await page.evaluate(() => ({ cells: document.querySelectorAll('.ws-cell').length, free: WordSearchGame._free, lens: WordSearchGame._placed.map(p => p.len), dirs: [...new Set(WordSearchGame._placed.map(p => p.dir.join()))].length, words: WordSearchGame._placed.map(p => p.entry.word).sort().join('|') }));
        assert.equal(g.cells, size * size); assert.equal(g.free.diff, diff);
        assert.ok(g.lens.length <= g.free.words && g.lens.length >= g.free.words - 1, 'word count ' + g.lens.length + ' of ' + g.free.words);
        assert.ok(g.lens.every(n => n >= g.free.lenMin && n <= g.free.lenMax), diff + ' word lengths ' + g.lens + ' in ' + g.free.lenMin + '-' + g.free.lenMax);
        if (diff === 'easy') assert.ok(g.dirs <= 2, 'easy hides words only across and down, got ' + g.dirs + ' directions');
        counts[diff] = g.lens.length; sets.push(g.words);
        await page.evaluate(() => WordSearchGame._showScreen('home'));
      }
      assert.ok(counts.easy < counts.expert, 'easy has fewer words than expert');
      await pick(page, 'ws', 'easy', 10);
      for (let i = 0; i < 5; i++) {
        await page.click('#ws-free .gl-go'); await page.waitForSelector('#ws-screen-game.active .ws-cell');
        sets.push(await page.evaluate(() => WordSearchGame._placed.map(p => p.entry.word).sort().join('|')));
        await page.evaluate(() => WordSearchGame._showScreen('home'));
      }
      assert.equal(new Set(sets).size, sets.length, 'every puzzle is new');
      assert.equal(new Set(await page.evaluate(() => WordSearchGame._seen.free)).size, sets.length);
      // finish a small one with real drags
      await pick(page, 'ws', 'easy', 8);
      await page.click('#ws-free .gl-go'); await page.waitForSelector('#ws-screen-game.active .ws-cell');
      const total = await page.evaluate(() => WordSearchGame._placed.length);
      for (let i = 0; i < total; i++) { await wsDragWord(page, i); await page.waitForSelector('#ws-popup-dismiss', { timeout: 3000 }); await page.click('#ws-popup-dismiss'); }
      await page.waitForSelector('#ws-screen-results.active', { timeout: 6000 });
      assert.match(await page.textContent('#ws-next-btn'), /Otro puzzle nuevo/); assert.equal(await page.locator('#ws-next-btn').isEnabled(), true);
      const saved = await stored(page, 'games_hub_ws_progress');
      assert.deepEqual(saved.completedLevels, []); assert.deepEqual(saved.stars, {}); assert.equal(saved.lastLevel, B13_LEVEL.wordsearch);
      await page.click('#ws-next-btn'); await page.waitForSelector('#ws-screen-game.active .ws-cell');
      assert.ok(await page.evaluate(() => !!WordSearchGame._free));
      await page.evaluate(() => WordSearchGame._showScreen('home'));
      assert.equal(await page.locator('.ws-level-btn.selected').getAttribute('data-level'), String(B13_LEVEL.wordsearch));
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('PROG-FREE-AFTER-LAST: after level 30 the free mode is the natural next step (crossword and word search)', async () => {
  const all = Array.from({ length: 30 }, (_, i) => i + 1);
  let o = await open('crossword', { age: false, seed: ['games_hub_cw_progress', { completedLevels: all.slice(0, 29), bestTimes: {}, stars: {}, lastLevel: 30 }] });
  try {
    await o.page.waitForSelector('#cw-level-grid .cw-level-btn');
    assert.equal(await o.page.locator('.cw-level-btn:not(.locked)').count(), 30);
    await o.page.evaluate(() => CrosswordGame._startGame(30, 'all')); await o.page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 15000 });
    await cwFinish(o.page);
    assert.match(await o.page.textContent('#cw-next-btn'), /∞ Modo libre/); assert.equal(await o.page.locator('#cw-next-btn').isEnabled(), true);
    await o.page.click('#cw-next-btn'); await o.page.waitForSelector('#cw-screen-game.active .cw-cell', { timeout: 15000 });
    assert.ok(await o.page.evaluate(() => !!CrosswordGame._free));
    await o.page.evaluate(() => CrosswordGame._showScreen('home'));
    assert.equal(await o.page.locator('#cw-free.glow').count(), 1); assert.match(await o.page.textContent('#cw-free'), /terminado todos los niveles/);
    assert.deepEqual(o.errors, []);
  } finally { await o.ctx.close(); }
  o = await open('wordSearch', { age: false, seed: ['games_hub_ws_progress', { completedLevels: all, bestTimes: {}, stars: {}, lastLevel: 30 }] });
  try {
    await o.page.waitForSelector('#ws-level-grid .ws-level-btn');
    assert.equal(await o.page.locator('#ws-free.glow').count(), 1);
    await o.page.evaluate(() => { WordSearchGame._level = 30; WordSearchGame._free = null; WordSearchGame._renderResults({ found: 1, total: 1, elapsed: 5, score: 1, stars: 3, newRecord: false, newAchievements: [] }); });
    assert.match(await o.page.textContent('#ws-next-btn'), /∞ Modo libre/); assert.equal(await o.page.locator('#ws-next-btn').isEnabled(), true);
    await o.page.click('#ws-next-btn'); await o.page.waitForSelector('#ws-screen-game.active .ws-cell');
    assert.ok(await o.page.evaluate(() => !!WordSearchGame._free));
    assert.deepEqual(o.errors, []);
  } finally { await o.ctx.close(); }
});

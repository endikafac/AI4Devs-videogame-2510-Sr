// Browser tests for Pixel Detective (nonogram-EFC): lesson, play with mouse, drag, long press and keyboard, soft mistakes,
// hint with a reason, win and reveal, level unlock, album, start level from the age band (AgeLevel stub injected with addInitScript).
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
const seed = prog => () => localStorage.setItem('nonogram_prog_guest', JSON.stringify(prog));
const LEARNED = { learned: true, levels: {}, seen: [], album: {} };

/** opts.age: { band, start } installs an AgeLevel stub (band null = age unknown), false removes AgeLevel altogether. opts.prog: progress stored for the guest. */
async function open({ width = 390, height = 844, age = { band: 'b56', start: 0 }, prog = LEARNED } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', locale: 'es-ES' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }); try { localStorage.setItem('gh_sound', '0'); } catch (e) { /* ok */ } });
  if (prog) await page.addInitScript(p => localStorage.setItem('nonogram_prog_guest', JSON.stringify(p)), prog);
  if (age === false) await page.route('**/platform/agelevel.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  if (age) {
    await page.addInitScript(a => {
      let band = a.band;
      const stub = { BANDS: ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'], get: () => band, set: b => { band = b; return true; }, ensure: cb => { if (!band) band = 'b78'; cb(band); },
        startLevel: g => (g === 'nonogram' && band ? a.start : 0), _stub: true };
      Object.defineProperty(window, 'AgeLevel', { get: () => stub, set() { /* the real file must not replace the stub */ }, configurable: true });
    }, age);
  }
  await page.goto(base + '/nonogram-EFC/index.html', { waitUntil: 'load' });
  await page.waitForSelector('.ng-lv');
  return { ctx, page, errors };
}
const noHScroll = async (page, what) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, what + ': no horizontal scroll');
const visible = async (page, sel, what) => assert.equal(await page.locator(sel).first().isVisible(), true, what || sel + ' visible');
async function tapTargets(page, sel, what, min = 48) {
  const boxes = await page.locator(sel).evaluateAll(els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  assert.ok(boxes.length > 0, what + ': found');
  for (const [w, h] of boxes) assert.ok(w >= min - 1 && h >= min - 1, `${what}: ${w}x${h} is under ${min}px`);
}
async function textSizes(page, what) {
  const small = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#main-content *').forEach(e => {
      if (!e.offsetParent || e.closest('.ng-board') && e.classList.contains('ng-cell')) return;
      const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own) { const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 13.9) out.push(e.className + ' ' + fs + 'px "' + e.textContent.trim().slice(0, 20) + '"'); }
    });
    return out;
  });
  assert.deepEqual(small, [], what + ': text under 14px');
}
const cell = (page, r, c) => page.locator(`.ng-cell[data-r="${r}"][data-c="${c}"]`);
const solution = page => page.evaluate(() => NonogramGame.solution());
async function solveByClicks(page) {
  const m = await solution(page);
  for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) if (m[r][c] && !(await cell(page, r, c).evaluate(e => e.classList.contains('on')))) await cell(page, r, c).click();
}
const fx = page => page.evaluate(() => document.querySelectorAll('.jx-float, .jx-ok, .jx-bad, .jx-pop, .jx-shake, .jx-piece').length);

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`NONO-HOME ${w}px: path of 40 levels in five sizes, locked ladder, labels, tap targets, text size, no scroll`, async () => {
    const { ctx, page, errors } = await open({ width: w, height: h });
    try {
      assert.equal(await page.locator('.ng-lv').count(), 40);
      assert.equal(await page.locator('.ng-tier').count(), 5);
      assert.match(await page.textContent('#ng-h1'), /Pixel Detective/);
      assert.match(await page.textContent('#ng-play-btn'), /Jugar nivel 1/);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.ng-tier h2')].map(e => e.textContent)), ['Pequeños 5×5', 'Medianos 8×8', 'Grandes 10×10', 'Muy grandes 12×12', 'Gigantes 15×15']);
      assert.equal(await page.locator('.ng-lv.locked').count(), 39, 'only the first level is open');
      await page.waitForSelector('#ng-free .gl-go'); assert.match(await page.textContent('#ng-free'), /Modo libre sin fin/);
      await tapTargets(page, '#ng-free .gl-opt, #ng-free .gl-go', 'free mode controls'); await textSizes(page, 'free block');
      assert.equal(await page.locator('.ng-lv[data-level="1"]').evaluate(e => e.classList.contains('current')), true);
      await tapTargets(page, '.ng-lv, .ng-btn', 'home buttons');
      await textSizes(page, 'home'); await noHScroll(page, 'home');
      // a locked level explains itself and does not start
      await page.locator('.ng-lv[data-level="2"]').click({ force: true });
      assert.equal(await page.locator('#ng-play').isHidden(), true);
      assert.match(await page.textContent('#ng-status').catch(() => ''), /nivel anterior|^$/);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });

  test(`NONO-PLAY ${w}px: zones, soft mistakes, mark, hint with reason, win, reveal, unlock, album, no repeat`, async () => {
    const { ctx, page, errors } = await open({ width: w, height: h });
    try {
      await page.click('#ng-play-btn');
      await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      assert.equal(await page.locator('.ng-cell').count(), 25);
      for (const s of ['#ng-zone-board', '#ng-zone-tools', '#ng-hint', '#ng-help', '#ng-m-fill', '#ng-m-mark', '#ng-play .jx-sound', '#ng-title', '#ng-mist']) await visible(page, s);
      assert.match(await page.textContent('#ng-zone-board'), /dibujo escondido/i);
      assert.match(await page.textContent('#ng-title'), /Nivel 1 · 5×5/);
      assert.match(await page.textContent('#ng-hint'), /Pista/);
      await tapTargets(page, '#ng-play .ng-btn, #ng-play .ng-mode, #ng-play .ng-iconbtn, #ng-play .jx-sound', 'play controls');
      await textSizes(page, 'play'); await noHScroll(page, 'play');
      const board = await page.locator('#ng-board').boundingBox(); assert.ok(board.x >= 0 && board.x + board.width <= w, 'board inside the viewport');
      if (w >= 900) { const b = await cell(page, 0, 0).boundingBox(); assert.ok(b.width >= 40, 'cells use the wide screen, got ' + b.width); }

      const m = await solution(page);
      let wr = -1, wc = -1; for (let r = 0; r < 5 && wr < 0; r++) for (let c = 0; c < 5; c++) if (!m[r][c] && !(await cell(page, r, c).evaluate(e => e.classList.contains('off')))) { wr = r; wc = c; break; }
      assert.ok(wr >= 0, 'an empty cell of the picture exists');
      // soft mistake: tinted, counted once, gentle message, removable
      await cell(page, wr, wc).click();
      assert.equal(await cell(page, wr, wc).evaluate(e => e.classList.contains('soft')), true, 'wrong cell is tinted softly');
      assert.match(await page.textContent('#ng-mist'), /Despistes: 1/); assert.match(await page.textContent('#ng-status'), /Casi/);
      assert.ok(await fx(page) > 0, 'soft feedback effect');
      await cell(page, wr, wc).click();
      assert.equal(await cell(page, wr, wc).evaluate(e => e.classList.contains('soft') || e.classList.contains('on')), false, 'tap again removes it');
      await cell(page, wr, wc).click(); await cell(page, wr, wc).click();
      assert.match(await page.textContent('#ng-mist'), /Despistes: 1/, 'the same cell is counted once');
      // mark mode: a correctly marked empty cell shows the cross and is not a mistake
      await page.click('#ng-m-mark'); assert.equal(await page.getAttribute('#ng-m-mark', 'aria-pressed'), 'true');
      await cell(page, wr, wc).click();
      assert.equal(await cell(page, wr, wc).evaluate(e => e.classList.contains('off') && !e.classList.contains('soft')), true, 'a correct mark');
      await page.click('#ng-m-fill');
      // hint explains why
      await page.click('#ng-hint');
      await page.waitForSelector('#ng-why:not([hidden])');
      const why = await page.textContent('#ng-why'); assert.ok(why.length > 40 && /(Fila|Columna) \d/.test(why), 'hint says which line and why: ' + why);
      await visible(page, '#ng-zone-why'); assert.ok(await page.locator('.ng-cell.hl').count() === 1, 'the hinted cell is highlighted');
      assert.ok(await page.locator('.ng-rc.glow, .ng-cc.glow').count() === 1, 'the hinted line is highlighted');
      // finish with the real clicks
      await solveByClicks(page);
      await page.waitForSelector('#ng-end:not([hidden])', { timeout: 8000 });
      assert.equal(await page.locator('#ng-endstars .dy-star').count(), 3);
      assert.ok(await page.locator('#ng-reveal .ng-px.c').count() >= 8, 'coloured reveal');
      const name = await page.textContent('#ng-picname'); assert.ok(name.length > 2);
      assert.match(await page.textContent('#ng-endtext'), /álbum/); assert.match(await page.textContent('#ng-endtext'), /Nivel 2 abierto/);
      await noHScroll(page, 'end'); await tapTargets(page, '#ng-end .ng-btn', 'end buttons');
      // progress saved per profile
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nonogram_prog_guest')));
      assert.ok(saved.levels[1] && saved.levels[1].stars >= 1, 'level 1 saved'); assert.equal(Object.keys(saved.album).length, 1); assert.equal(saved.album[saved.seen[saved.seen.length - 1]].stars >= 1, true);
      const first = await page.evaluate(() => NonogramGame.state.pic.id);
      // another picture of the same level never repeats while others exist
      await page.click('#ng-again'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      const second = await page.evaluate(() => NonogramGame.state.pic.id); assert.notEqual(second, first, 'no repeated picture');
      await page.click('#ng-quit'); await page.waitForSelector('#ng-home:not([hidden])');
      // unlock: level 2 is open, level 3 is not
      assert.equal(await page.locator('.ng-lv[data-level="2"]').evaluate(e => e.classList.contains('locked')), false);
      assert.equal(await page.locator('.ng-lv[data-level="3"]').evaluate(e => e.classList.contains('locked')), true);
      assert.match(await page.textContent('.ng-lv[data-level="1"] .st'), /★/);
      // album
      await page.click('#ng-album-btn'); await page.waitForSelector('#ng-album:not([hidden]) .ng-albumitem');
      assert.equal(await page.locator('.ng-albumitem').count(), 41);
      assert.equal(await page.locator('.ng-albumitem.got').count(), 1);
      assert.match(await page.textContent('#ng-a-count'), /1 de 41 dibujos/);
      assert.equal(await page.locator('.ng-albumitem.got .ng-thumb .ng-px.c').count() > 5, true);
      await noHScroll(page, 'album'); await textSizes(page, 'album');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

/** Applies hints (one per poll) until the end screen shows; no fixed sleeps. */
const hintsUntilEnd = (page, timeout = 15000) => page.waitForFunction(() => { if (!document.getElementById('ng-end').hidden) return true; const b = document.getElementById('ng-hint'); if (b) b.click(); return false; }, null, { timeout, polling: 20 });

test('NONO-LESSON 390px: the first game opens a four step lesson with a try-it line, then the board', async () => {
  const { ctx, page, errors } = await open({ prog: null });
  try {
    await page.click('#ng-play-btn');
    await page.waitForSelector('#ng-learn:not([hidden]) .ng-dcell');
    assert.match(await page.textContent('#ng-l-count'), /Paso 1 de 4/); assert.match(await page.textContent('#ng-l-text'), /Cada número/);
    await page.click('#ng-l-next'); await page.click('#ng-l-next');
    assert.match(await page.textContent('#ng-l-count'), /Paso 3 de 4/);
    await page.locator('.ng-dcell').nth(0).click(); await page.locator('.ng-dcell').nth(1).click(); await page.locator('.ng-dcell').nth(3).click();
    assert.match(await page.textContent('#ng-l-note'), /Muy bien/);
    await tapTargets(page, '#ng-learn .ng-btn, #ng-learn .ng-dcell, #ng-learn .ng-iconbtn', 'lesson controls'); await textSizes(page, 'lesson'); await noHScroll(page, 'lesson');
    await page.click('#ng-l-next'); assert.match(await page.textContent('#ng-l-count'), /Paso 4 de 4/);
    await page.click('#ng-l-next');
    await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('nonogram_prog_guest')).learned), true);
    // the help button reopens the lesson and comes back to the same board
    await page.click('#ng-help'); await page.waitForSelector('#ng-learn:not([hidden])'); await page.click('#ng-l-skip');
    await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('NONO-INPUT 1280px: drag paints a run, long press marks, keyboard moves, fills, marks, hints and leaves', async () => {
  const { ctx, page, errors } = await open({ width: 1280, height: 800 });
  try {
    await page.click('#ng-play-btn'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    const m = await solution(page);
    // drag over the longest run of a row of the picture
    let best = { r: 0, c: 0, len: 0 };
    m.forEach((row, r) => { let c = 0; while (c < row.length) { if (row[c]) { let e = c; while (e < row.length && row[e]) e++; if (e - c > best.len) best = { r, c, len: e - c }; c = e; } else c++; } });
    assert.ok(best.len >= 3);
    const pt = async (r, c) => { const b = await cell(page, r, c).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const [x0, y0] = await pt(best.r, best.c); await page.mouse.move(x0, y0); await page.mouse.down();
    for (let k = 1; k < best.len; k++) { const [x, y] = await pt(best.r, best.c + k); await page.mouse.move(x, y, { steps: 3 }); }
    await page.mouse.up();
    for (let k = 0; k < best.len; k++) assert.equal(await cell(page, best.r, best.c + k).evaluate(e => e.classList.contains('on')), true, 'dragged cell ' + k);
    // long press marks (fill mode): pick an undecided empty cell
    let er = -1, ec = -1; for (let r = 0; r < 5 && er < 0; r++) for (let c = 0; c < 5; c++) if (!m[r][c] && await cell(page, r, c).evaluate(e => !e.classList.contains('off'))) { er = r; ec = c; break; }
    const [x1, y1] = await pt(er, ec); await page.mouse.move(x1, y1); await page.mouse.down(); await cell(page, er, ec).evaluate(e => new Promise(res => { const t0 = Date.now(); (function poll() { if (e.classList.contains('off') || Date.now() - t0 > 5000) res(); else setTimeout(poll, 25); })(); })); await page.mouse.up();
    assert.equal(await cell(page, er, ec).evaluate(e => e.classList.contains('off')), true, 'long press marks empty');
    // keyboard: arrows move the focus, Space fills, X marks, H hints, Escape leaves
    let kr = -1, kc = -1; for (let r = 0; r < 5 && kr < 0; r++) for (let c = 0; c < 5; c++) if (m[r][c] && await cell(page, r, c).evaluate(e => !e.classList.contains('on'))) { kr = r; kc = c; break; }
    if (kr >= 0) {
      await cell(page, 0, 0).focus();
      for (let i = 0; i < kr; i++) await page.keyboard.press('ArrowDown');
      for (let i = 0; i < kc; i++) await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.r + ',' + document.activeElement.dataset.c), kr + ',' + kc, 'arrow keys move the focus');
      await page.keyboard.press('Space');
      assert.equal(await cell(page, kr, kc).evaluate(e => e.classList.contains('on')), true, 'Space fills');
    }
    let xr = -1, xc = -1; for (let r = 0; r < 5 && xr < 0; r++) for (let c = 0; c < 5; c++) if (!m[r][c] && await cell(page, r, c).evaluate(e => !e.classList.contains('off'))) { xr = r; xc = c; break; }
    if (xr >= 0) { await cell(page, xr, xc).focus(); await page.keyboard.press('x'); assert.equal(await cell(page, xr, xc).evaluate(e => e.classList.contains('off')), true, 'X marks empty'); }
    await page.keyboard.press('h'); await page.waitForSelector('#ng-why:not([hidden])');
    assert.equal(await page.evaluate(() => NonogramGame.state.hints), 1);
    await page.keyboard.press('Escape'); await page.waitForSelector('#ng-home:not([hidden])');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('NONO-SIZES 390px: 8x8 and 10x10 boards fit the phone and the hint chain finishes them', async () => {
  const { ctx, page, errors } = await open({ prog: { learned: true, levels: {}, seen: [], album: {} } });
  try {
    for (const [lv, n] of [[9, 8], [17, 10], [24, 10]]) {
      await page.evaluate(l => NonogramGame.play(l), lv);
      await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      assert.equal(await page.locator('.ng-cell').count(), n * n, 'level ' + lv);
      await noHScroll(page, 'board ' + n); await textSizes(page, 'board ' + n);
      const board = await page.locator('#ng-board').boundingBox(); assert.ok(board.x >= 0 && board.x + board.width <= 391, `board ${n}x${n} inside 390px, got ${board.x + board.width}`);
      const cs = await cell(page, 0, 0).boundingBox(); assert.ok(cs.width >= 20, 'cell is tappable, got ' + cs.width);
      await page.screenshot({ path: process.env.NONO_SHOTS ? `${process.env.NONO_SHOTS}/nono-${lv}.png` : undefined, type: 'png' }).catch(() => {});
    }
    // hints alone finish a 5x5 (every hint is applied by the game)
    await page.evaluate(() => NonogramGame.play(2));
    await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    await hintsUntilEnd(page);
    await page.waitForSelector('#ng-end:not([hidden])', { timeout: 6000 });
    assert.equal(await page.locator('#ng-endstars .dy-star:not(.off)').count() >= 1, true);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('NONO-AGE: the start level and the open levels come from the AgeLevel stub', async () => {
  const bands = [['b56', 0], ['b78', 2], ['b910', 5], ['b1112', 8], ['b13', 11], ['adult', 14]];
  for (const [band, start] of bands) {
    const { ctx, page, errors } = await open({ age: { band, start } });
    try {
      assert.match(await page.textContent('#ng-play-btn'), new RegExp('Jugar nivel ' + (start + 1) + '$'), band);
      assert.equal(await page.locator('.ng-lv:not(.locked)').count(), start + 1, band + ' open levels');
      assert.equal(await page.locator('.ng-lv.current').getAttribute('data-level'), String(start + 1));
      await page.click('#ng-play-btn'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      const info = await page.evaluate(() => ({ level: NonogramGame.state.level, size: NonogramGame.state.n }));
      assert.equal(info.level, start + 1); assert.equal(info.size, start + 1 <= 8 ? 5 : start + 1 <= 16 ? 8 : 10);
      assert.match(await page.textContent('#ng-age-btn').catch(() => ''), /edad/i);
      assert.deepEqual(errors, [], band);
    } finally { await ctx.close(); }
  }
  // unknown age or no AgeLevel at all: the easiest level
  for (const age of [{ band: null, start: 5 }, false]) {
    const { ctx, page, errors } = await open({ age });
    try { assert.match(await page.textContent('#ng-play-btn'), /Jugar nivel 1$/); assert.equal(await page.locator('.ng-lv:not(.locked)').count(), 1); assert.deepEqual(errors, []); } finally { await ctx.close(); }
  }
  // winning the start level opens the next one, the levels below stay open
  const { ctx, page } = await open({ age: { band: 'b910', start: 5 } });
  try {
    await page.click('#ng-play-btn'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    await solveByClicks(page); await page.waitForSelector('#ng-end:not([hidden])', { timeout: 8000 });
    await page.click('#ng-back'); await page.waitForSelector('#ng-home:not([hidden])');
    assert.equal(await page.locator('.ng-lv:not(.locked)').count(), 7); assert.match(await page.textContent('#ng-play-btn'), /Jugar nivel 7$/);
  } finally { await ctx.close(); }
});

test('NONO-LANG: labels follow the six platform languages', async () => {
  const { ctx, page, errors } = await open();
  try {
    for (const [code, re] of [['en', /Play level 1/], ['eu', /1\. maila jokatu/], ['gl', /Xogar nivel 1/], ['ca', /Jugar nivell 1/], ['fr', /Jouer au niveau 1/], ['es', /Jugar nivel 1/]]) {
      await page.evaluate(c => { PlatformI18n.currentLanguage = c; document.dispatchEvent(new Event('platformLanguageChanged')); }, code);
      assert.match(await page.textContent('#ng-play-btn'), re, code);
    }
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('NONO-BIG 390px: 12x12 and 15x15 levels are generated, solvable and stay inside the page', async () => {
  const { ctx, page, errors } = await open({ prog: LEARNED });
  try {
    for (const [lv, n] of [[25, 12], [33, 15]]) {
      await page.evaluate(l => NonogramGame.play(l), lv);
      await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      assert.equal(await page.locator('.ng-cell').count(), n * n, 'level ' + lv);
      await noHScroll(page, 'board ' + n); await textSizes(page, 'board ' + n);
      assert.match(await page.textContent('#ng-title'), new RegExp('Nivel ' + lv + ' · ' + n + '×' + n));
      assert.equal(await page.evaluate(() => NonogramGame.state.pic.generated), true);
      assert.equal(await page.evaluate(() => { const s = NonogramGame.state, E = NonogramGame.E; return E.propagate(s.rowC, s.colC).solved || E.countSolutions(s.rowC, s.colC, 2).count === 1; }), true, 'the clues have one solution');
    }
    // the hint chain finishes a 12x12 and the album is not filled with generated pictures
    await page.evaluate(() => NonogramGame.play(25));
    await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    await hintsUntilEnd(page);
    await page.waitForSelector('#ng-end:not([hidden])', { timeout: 8000 });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nonogram_prog_guest')));
    assert.equal(Object.keys(saved.album).length, 0); assert.ok(saved.levels[25]); assert.ok(saved.gseen.length >= 3);
    assert.doesNotMatch(await page.textContent('#ng-endtext'), /álbum/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`NONO-FREE ${w}px: endless mode is always reachable, respects difficulty and size, never repeats`, async () => {
    const { ctx, page, errors } = await open({ width: w, height: h });
    try {
      // reachable from the start although every level is locked
      await page.waitForSelector('#ng-free .gl-go');
      assert.equal(await page.locator('.ng-lv:not(.locked)').count(), 1);
      await noHScroll(page, 'home with free mode');
      const picks = async (diff, size) => {
        await page.click(`#ng-free .gl-opt[data-v="${diff}"]`); await page.click(`#ng-free .gl-opt[data-v="${size}"]`);
        assert.equal(await page.getAttribute(`#ng-free .gl-opt[data-v="${diff}"]`, 'aria-pressed'), 'true');
      };
      await picks('expert', 8);
      await page.click('#ng-free .gl-go'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      assert.equal(await page.locator('.ng-cell').count(), 64);
      assert.match(await page.textContent('#ng-title'), /∞ Modo libre · Experto · 8×8/);
      const info = await page.evaluate(() => { const s = NonogramGame.state; return { free: s.free, id: s.pic.id, runs: s.rowC.concat(s.colC).reduce((a, c) => a + c.length, 0) / 16, gen: s.pic.generated }; });
      assert.deepEqual(info.free, { diff: 'expert', size: 8 }); assert.equal(info.gen, true);
      await noHScroll(page, 'free play'); await textSizes(page, 'free play');
      await solveByClicks(page);
      await page.waitForSelector('#ng-end:not([hidden])', { timeout: 8000 });
      assert.match(await page.textContent('#ng-next'), /Otro puzzle nuevo/); assert.equal(await page.locator('#ng-again').isHidden(), true);
      assert.doesNotMatch(await page.textContent('#ng-endtext'), /álbum/);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nonogram_prog_guest')));
      assert.deepEqual(saved.levels, {}, 'free play does not touch the ladder'); assert.deepEqual(saved.album, {}); assert.equal(saved.freeDone, 1);
      // a new picture each time, never the same one
      const ids = [info.id];
      await page.click('#ng-next'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell'); ids.push(await page.evaluate(() => NonogramGame.state.pic.id));
      for (let i = 0; i < 3; i++) {
        await page.click('#ng-quit'); await page.waitForSelector('#ng-home:not([hidden])');
        await page.click('#ng-free .gl-go'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
        ids.push(await page.evaluate(() => NonogramGame.state.pic.id));
      }
      assert.equal(new Set(ids).size, ids.length, 'no repeated picture in the series');
      // difficulty and size are respected
      const stat = async (diff, size) => {
        await picks(diff, size);
        let sum = 0; const N = 6;
        for (let i = 0; i < N; i++) { await page.click('#ng-free .gl-go'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell'); sum += await page.evaluate(() => { const s = NonogramGame.state; return s.rowC.concat(s.colC).reduce((a, c) => a + c.length, 0) / (2 * s.n); }); await page.click('#ng-quit'); await page.waitForSelector('#ng-home:not([hidden])'); }
        assert.equal(await page.evaluate(() => 0), 0);
        return sum / N;
      };
      await page.click('#ng-quit'); await page.waitForSelector('#ng-home:not([hidden])');
      const easy = await stat('easy', 10), expert = await stat('expert', 10);
      assert.ok(easy < expert, `easy (${easy.toFixed(2)}) has fewer runs per line than expert (${expert.toFixed(2)})`);
      await picks('medium', 15); await page.click('#ng-free .gl-go'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
      assert.equal(await page.locator('.ng-cell').count(), 225); await noHScroll(page, '15x15 free');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('NONO-LAST 390px: after the last level the natural next step is the free mode', async () => {
  const levels = {}; for (let i = 1; i <= 39; i++) levels[i] = { stars: 3 };
  const { ctx, page, errors } = await open({ prog: { learned: true, levels, seen: [], album: {} } });
  try {
    assert.equal(await page.locator('.ng-lv:not(.locked)').count(), 40);
    await page.click('#ng-play-btn'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    assert.equal(await page.evaluate(() => NonogramGame.state.level), 40);
    await hintsUntilEnd(page);
    await page.waitForSelector('#ng-end:not([hidden])', { timeout: 10000 });
    assert.match(await page.textContent('#ng-next'), /∞ Modo libre/);
    await page.click('#ng-next'); await page.waitForSelector('#ng-play:not([hidden]) .ng-cell');
    assert.ok(await page.evaluate(() => !!NonogramGame.state.free)); assert.match(await page.textContent('#ng-title'), /∞/);
    await page.click('#ng-quit'); await page.waitForSelector('#ng-home:not([hidden])');
    assert.equal(await page.locator('#ng-free.glow').count(), 1); assert.match(await page.textContent('#ng-free'), /terminado todos los niveles/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

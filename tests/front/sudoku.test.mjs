// Browser tests for Sudoku Infantil: lesson, solving with the test hook, hint, undo, notes, unlock, age question, layout rules.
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
async function open({ width = 390, height = 844, init = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', locale: 'es-ES' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }));
  if (init) await page.addInitScript({ content: init });
  await page.goto(base + '/sudokuKids-EFC/index.html', { waitUntil: 'load' });
  await page.waitForSelector('.sk-dot');
  return { ctx, page, errors };
}
const withAge = band => `localStorage.setItem('gh_age_guest', '${band}')`;
const withProg = prog => `localStorage.setItem('gh_age_guest', 'b78'); if (!localStorage.getItem('sudoku_prog_guest')) localStorage.setItem('sudoku_prog_guest', '${JSON.stringify(prog)}');`;
const noHScroll = async (page, what) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, what + ': no horizontal scroll');
const boxes = (page, sel) => page.locator(sel).evaluateAll(els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
const tall = async (page, sel, what, min = 48) => {
  const b = await boxes(page, sel); assert.ok(b.length > 0, what + ': found');
  for (const [w, h] of b) assert.ok(w >= min - 1 && h >= min - 1, `${what}: ${w}x${h} is under ${min}px`);
};
const smallText = async (page, root, min = 14) => {
  const bad = await page.evaluate(([r, min]) => {
    const out = [];
    document.querySelectorAll(r + ' *').forEach(e => {
      if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return;
      const own = Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(getComputedStyle(e).fontSize) < min) out.push(e.tagName + '.' + e.className + ':' + getComputedStyle(e).fontSize);
    });
    return out;
  }, [root, min]);
  assert.deepEqual(bad, [], 'text under ' + min + 'px');
};
// Reads the solution through the test hook and types the missing symbols with the palette.
async function solveAll(page, { via = 'palette' } = {}) {
  const todo = await page.evaluate(() => { const g = SudokuKids.state.g; return g.val.map((v, i) => (v ? null : [i, g.sol[i]])).filter(Boolean); });
  for (const [i, d] of todo) {
    await page.locator(`#sk-board .sk-cell[data-i="${i}"]`).click();
    if (via === 'keyboard') await page.keyboard.press(String(d)); else await page.locator(`#sk-pal .sk-sym[data-d="${d}"]`).click();
  }
  return todo.length;
}
async function passLesson(page) {
  await page.click('.sk-dot[data-level="1"]');
  await page.waitForSelector('#sk-learn:not([hidden])');
  for (let i = 0; i < 3; i++) await page.click('#sk-l-next');
  await page.locator('#sk-l-board .sk-cell.target').click();
  await page.locator('#sk-l-pal .sk-sym[data-d="1"]').click(); // wrong on purpose
  assert.match(await page.textContent('#sk-l-text'), /Casi/);
  await page.locator('#sk-l-pal .sk-sym[data-d="3"]').click();
  assert.match(await page.textContent('#sk-l-text'), /Muy bien/);
  await page.click('#sk-l-next');
  await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
}

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`SUDOKU ${w}px: first visit shows the lesson, then a 4x4 can be solved, stars and unlock`, async () => {
    const { ctx, page, errors } = await open({ width: w, height: h, init: withAge('b56') });
    try {
      assert.equal(await page.locator('.sk-dot').count(), 40);
      assert.equal(await page.locator('.sk-dot:not(.locked)').count(), 1, 'only level 1 open for the youngest band');
      await noHScroll(page, 'home');
      await passLesson(page);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sudoku_prog_guest')).lessonDone), true);
      // zones, symbols and sizes
      assert.match(await page.textContent('#sk-zone-level'), /Nivel 1 de 40/);
      assert.match(await page.textContent('#sk-zone-pick'), /Elige/);
      assert.equal(await page.locator('#sk-board .sk-cell').count(), 16);
      assert.equal(await page.locator('#sk-pal .sk-sym').count(), 4);
      assert.match(await page.textContent('#sk-pal'), /🐶/);
      await noHScroll(page, '4x4 play');
      await tall(page, '#sk-board .sk-cell', '4x4 cells'); await tall(page, '#sk-pal .sk-sym', 'palette');
      await tall(page, '.sk-tools .sk-btn', 'tools'); await tall(page, '#sk-quit', 'quit');
      await smallText(page, '#sk-play');
      // the page never asks for the age again
      assert.equal(await page.locator('#agl-modal').count(), 0);
      // solve with the palette
      const n = await solveAll(page);
      assert.ok(n >= 4);
      await page.waitForSelector('#sk-end:not([hidden])', { timeout: 5000 });
      assert.equal(await page.locator('#sk-endstars .sk-star.on').count() >= 1, true);
      const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('sudoku_prog_guest')));
      assert.ok(prog.levels[0].stars >= 1 && prog.max === 1, 'level 1 done, level 2 unlocked');
      await noHScroll(page, 'end');
      await page.click('#sk-back');
      assert.equal(await page.locator('.sk-dot.done').count(), 1);
      assert.equal(await page.locator('.sk-dot:not(.locked)').count(), 2);
      await page.click('.sk-dot[data-level="2"]');
      await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
      assert.match(await page.textContent('#sk-zone-level'), /Nivel 2 de 40/);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('SUDOKU: hint explains and highlights, wrong cell is flagged, undo, erase, notes, keyboard, mistakes toggle', async () => {
  const { ctx, page, errors } = await open({ init: withProg({ max: 0, levels: {}, played: {}, seen: {}, lessonDone: true }) });
  try {
    await page.click('.sk-dot[data-level="1"]');
    await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
    assert.match(await page.textContent('#sk-msg'), /Toca una casilla/);
    // hint: sentence + highlighted cell + counter
    await page.click('#sk-hintbtn');
    assert.match(await page.textContent('#sk-msg'), /solo cabe|solo puede ir/);
    assert.equal(await page.locator('#sk-board .sk-cell.hint').count(), 1);
    assert.match(await page.textContent('#sk-hints'), /1/);
    const target = await page.evaluate(() => SudokuKids.state.hint);
    // undo: place the right symbol, undo returns it empty
    assert.equal(await page.isDisabled('#sk-undobtn'), true);
    await page.locator(`#sk-pal .sk-sym[data-d="${target.digit}"]`).click();
    assert.equal(await page.evaluate(i => SudokuKids.state.g.val[i], target.cell), target.digit);
    await page.click('#sk-undobtn');
    assert.equal(await page.evaluate(i => SudokuKids.state.g.val[i], target.cell), 0);
    // notes: a note is stored instead of a value
    await page.click('#sk-notesbtn');
    assert.equal(await page.getAttribute('#sk-notesbtn', 'aria-pressed'), 'true');
    await page.locator(`#sk-pal .sk-sym[data-d="2"]`).click(); await page.locator(`#sk-pal .sk-sym[data-d="3"]`).click();
    assert.equal(await page.evaluate(i => SudokuKids.state.g.notes[i], target.cell), 0b110);
    assert.equal(await page.evaluate(i => SudokuKids.state.g.val[i], target.cell), 0);
    assert.equal(await page.locator('#sk-board .sk-cell.sel .sk-notes i').count() > 0, true);
    const nsz = await page.locator('#sk-board .sk-cell.sel .sk-notes').evaluate(e => parseFloat(getComputedStyle(e).fontSize));
    assert.ok(nsz >= 14, 'notes are readable on a 4x4');
    await page.keyboard.press('n'); // back to values
    assert.equal(await page.getAttribute('#sk-notesbtn', 'aria-pressed'), 'false');
    // a wrong symbol shows softly a conflict when the toggle is on and hides it when off
    const wrong = await page.evaluate(() => {
      const g = SudokuKids.state.g, T = SudokuKids.topo(g.n);
      for (let i = 0; i < g.val.length; i++) if (!g.val[i]) { const peers = T.peers[i].filter(p => g.val[p] && g.val[p] !== g.sol[i]); if (peers.length) return { i, d: g.val[peers[0]] }; }
      return null;
    });
    assert.ok(wrong, 'a conflicting symbol exists');
    await page.locator(`#sk-board .sk-cell[data-i="${wrong.i}"]`).click();
    await page.keyboard.press(String(wrong.d));
    assert.equal(await page.locator('#sk-board .sk-cell.bad').count() >= 1, true, 'conflict shown softly');
    await page.click('#sk-errbtn');
    assert.equal(await page.locator('#sk-board .sk-cell.bad').count(), 0, 'toggle off hides it');
    await page.click('#sk-errbtn');
    // hint now points at the wrong cell
    await page.click('#sk-hintbtn');
    assert.match(await page.textContent('#sk-msg'), /no está bien/);
    assert.equal(await page.evaluate(() => SudokuKids.state.hint.kind), 'wrong');
    // erase with Backspace, arrows move the selection
    await page.keyboard.press('Backspace');
    assert.equal(await page.evaluate(i => SudokuKids.state.g.val[i], wrong.i), 0);
    const before = await page.evaluate(() => SudokuKids.state.sel);
    await page.keyboard.press('ArrowRight');
    const after = await page.evaluate(() => SudokuKids.state.sel);
    assert.ok(after === before + 1 || (before % 4 === 3 && after === before));
    // finish with the keyboard: win without a single error on the console
    await solveAll(page, { via: 'keyboard' });
    await page.waitForSelector('#sk-end:not([hidden])', { timeout: 5000 });
    // 2 hints used: at most 2 stars, never zero
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('sudoku_prog_guest')).levels[0].stars);
    assert.ok(st >= 1 && st <= 2, 'hints cost a star but never all of them: ' + st);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('SUDOKU: 6x6 and 9x9 layout, tap targets on 6x6, no horizontal scroll, never the same puzzle twice, 9x9 closed for beginners', async () => {
  const prog = { max: 20, levels: {}, played: {}, seen: {}, lessonDone: true };
  const { ctx, page, errors } = await open({ init: withProg(prog) });
  try {
    await page.click('.sk-dot[data-level="9"]');
    await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
    assert.equal(await page.locator('#sk-board .sk-cell').count(), 36);
    await tall(page, '#sk-board .sk-cell', '6x6 cells'); await tall(page, '#sk-pal .sk-sym', '6x6 palette');
    await noHScroll(page, '6x6'); await smallText(page, '#sk-play');
    const sig1 = await page.evaluate(() => SudokuKids.state.g.val.join(''));
    await page.click('#sk-quit');
    await page.click('.sk-dot[data-level="9"]');
    await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
    const sig2 = await page.evaluate(() => SudokuKids.state.g.val.join(''));
    assert.notEqual(sig1, sig2, 'a second visit gives a new puzzle');
    await page.click('#sk-quit');
    await page.click('.sk-dot[data-level="21"]');
    await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
    assert.equal(await page.locator('#sk-board .sk-cell').count(), 81);
    assert.equal(await page.locator('#sk-pal .sk-sym').count(), 9);
    await noHScroll(page, '9x9');
    await tall(page, '#sk-pal .sk-sym', '9x9 palette');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
  const b = await open({ init: withAge('b56') });
  try {
    assert.equal(await b.page.locator('.sk-dot[data-level="21"]').isDisabled(), true, '9x9 is locked for a 5-6 year old');
    assert.equal(await b.page.locator('.sk-dot[data-level="21"]').count(), 1);
  } finally { await b.ctx.close(); }
});

test('SUDOKU: asks the age once, suggests the starting level, and the choice is kept', async () => {
  const { ctx, page, errors } = await open({});
  try {
    await page.waitForSelector('#agl-modal');
    assert.match(await page.textContent('#agl-q'), /Cuántos años tienes/);
    await tall(page, '#agl-modal .agl-tile', 'age tiles', 60);
    assert.equal(await page.locator('#agl-modal .agl-tile').count(), 6);
    await noHScroll(page, 'age modal');
    await page.click('#agl-modal .agl-tile[data-band="b13"]');
    assert.equal(await page.locator('#agl-modal').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('gh_age_guest')), 'b13');
    assert.equal(await page.evaluate(() => AgeLevel.startLevel('sudoku')), 12);
    assert.equal(await page.locator('.sk-dot:not(.locked)').count(), 13, 'levels 1 to 13 open');
    assert.equal(await page.locator('.sk-dot.current').getAttribute('data-level'), '13', 'the suggested level is highlighted');
    await page.reload(); await page.waitForSelector('.sk-dot');
    assert.equal(await page.locator('#agl-modal').count(), 0, 'not asked again');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('SUDOKU: the Lectura age band is reused and a new puzzle is never repeated across a reload', async () => {
  const { ctx, page, errors } = await open({ init: `localStorage.setItem('reading_guest', '{"band":"b910"}'); if (!localStorage.getItem('sudoku_prog_guest')) localStorage.setItem('sudoku_prog_guest', '{"max":0,"levels":{},"played":{},"seen":{},"lessonDone":true}');` });
  try {
    assert.equal(await page.locator('#agl-modal').count(), 0, 'no question: the band is already known');
    assert.equal(await page.locator('.sk-dot.current').getAttribute('data-level'), '7', 'b910 starts on level 7');
    await page.click('.sk-dot[data-level="7"]');
    await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
    const a = await page.evaluate(() => SudokuKids.state.g.val.join(''));
    await page.reload(); await page.waitForSelector('.sk-dot');
    await page.click('.sk-dot[data-level="7"]');
    await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
    const b = await page.evaluate(() => SudokuKids.state.g.val.join(''));
    assert.notEqual(a, b);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

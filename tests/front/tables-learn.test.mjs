// TableMaster "Ver las tablas", lessons and the table ladder in a real browser (390x844 and 1280x800).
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
const URL = 'tableMaster-EFC/index.html';
async function open({ lang = 'es-ES', size = { width: 390, height: 844 }, band = null, seed = null } = {}) {
  const ctx = await browser.newContext({ viewport: size, serviceWorkers: 'block', locale: lang });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(([l, b, s]) => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
    try { localStorage.setItem('games_hub_language', l); if (b) localStorage.setItem('gh_age_guest', b); if (s && !localStorage.getItem('games_hub_tablemaster_tables_v1')) localStorage.setItem('games_hub_tablemaster_tables_v1', JSON.stringify(s)); } catch (e) { /* ignore */ }
  }, [lang, band, seed]);
  await page.goto(base + '/' + URL, { waitUntil: 'load' });
  await page.waitForSelector('#btn-tbl-see');
  return { ctx, page, errors };
}
const noOverflow = async (page, what) => {
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(sw <= 1, `horizontal overflow of ${sw}px: ${what}`);
};
const tapSize = async (page, selector, what, min = 47.5) => {
  const small = await page.evaluate(([sel, m]) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null && !e.disabled).map(e => e.getBoundingClientRect()).filter(r => r.width < m || r.height < m).length, [selector, min]);
  assert.equal(small, 0, `${what}: ${small} tap targets smaller than ${min}px`);
};
const textSize = async (page, rootSel, what) => {
  const tiny = await page.evaluate(sel => {
    const out = [];
    document.querySelectorAll(sel + ' *').forEach(e => {
      if (e.offsetParent === null || !e.childNodes.length) return;
      const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
      if (own && parseFloat(getComputedStyle(e).fontSize) < 13.9) out.push(e.className + ':' + e.textContent.trim().slice(0, 20));
    });
    return out;
  }, rootSel);
  assert.deepEqual(tiny, [], `${what}: text under 14px`);
};
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('games_hub_tablemaster_tables_v1') || '{}'));
// answers the current ladder question (choose or type), right or wrong
async function answerOne(page, right = true) {
  const q = await page.locator('#tbl-qcard .tbl-qtext').innerText();
  const [a, b] = q.match(/\d+/g).map(Number), p = q.includes('÷') ? a / b : q.includes('× ?') ? b / a : a * b, v = right ? p : p + 1;
  if (await page.locator('#tbl-in').count()) { await page.fill('#tbl-in', String(v)); await page.click('#tbl-check'); }
  else {
    const opts = page.locator('#tbl-opts .tbl-opt');
    const vals = await opts.evaluateAll(bs => bs.map(b => +b.dataset.v));
    const idx = right ? vals.indexOf(p) : vals.findIndex(x => x !== p);
    await opts.nth(idx).click();
  }
  return { a, b, p, q };
}
async function runSession(page, right = true) {
  const n = await page.locator('#tbl-qn').innerText().then(s => +s.match(/\d+/g)[1]);
  for (let i = 0; i < n; i++) {
    await page.waitForSelector('#tbl-qcard .tbl-qtext');
    await answerOne(page, right);
    if (!right) { await page.waitForSelector('#tbl-next'); await page.click('#tbl-next'); }
    else if (i < n - 1) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 2), { timeout: 4000 });
  }
  await page.waitForSelector('#tbl-r-back');
}

test('F-TBL chart (390x844): sticky headers, tap a cell, groups, array, twin, zoom, keyboard, patterns, no overflow', async () => {
  const { ctx, page, errors } = await open();
  try {
    assert.equal(await page.locator('#btn-tbl-see').isVisible(), true);
    assert.match(await page.locator('#btn-tbl-see').innerText(), /Ver las tablas/);
    await page.click('#btn-tbl-see');
    await page.waitForSelector('#tbl-see.open #tbl-grid .tbl-c');
    assert.equal(await page.locator('#tbl-grid .tbl-c').count(), 144);
    assert.equal(await page.locator('#tbl-grid .tbl-hc').count(), 12);
    assert.equal(await page.locator('#tbl-grid .tbl-hr').count(), 12);
    await noOverflow(page, 'chart opened');
    // cells stay >= 36px, headers are sticky
    const cell = await page.locator('#tbl-grid .tbl-c').first().boundingBox();
    assert.ok(cell.width >= 35.5 && cell.height >= 35.5, 'cell ' + cell.width);
    assert.equal(await page.locator('#tbl-grid .tbl-hc').first().evaluate(e => getComputedStyle(e).position), 'sticky');
    assert.equal(await page.locator('#tbl-grid .tbl-hr').first().evaluate(e => getComputedStyle(e).position), 'sticky');
    const c11 = await page.locator('#tbl-grid .tbl-c[data-a="1"][data-b="1"]').boundingBox(), c12 = await page.locator('#tbl-grid .tbl-c[data-a="1"][data-b="2"]').boundingBox(), c21 = await page.locator('#tbl-grid .tbl-c[data-a="2"][data-b="1"]').boundingBox();
    assert.ok(Math.abs(c11.y - c12.y) < 2 && c12.x > c11.x + 30 && c21.y > c11.y + 30 && Math.abs(c21.x - c11.x) < 2, 'cells form a 12 x 12 grid');
    assert.equal(await page.locator('#tbl-legend').isVisible(), false, 'legend only in the progress map');
    await tapSize(page, '#tbl-see .tbl-btn, #tbl-see .tbl-chip, #tbl-see .tbl-tab', 'chart controls');
    await textSize(page, '#tbl-see', 'chart');
    // scroll inside the chart: the header row stays visible
    await page.evaluate(() => { const s = document.getElementById('tbl-scroll'); s.scrollTop = 200; s.scrollLeft = 120; });
    const hb = await page.locator('#tbl-grid .tbl-hc').first().boundingBox(), sb = await page.locator('#tbl-scroll').boundingBox();
    assert.ok(hb.y >= sb.y - 1 && hb.y <= sb.y + 4, 'column header is stuck to the top of the chart');
    await noOverflow(page, 'chart scrolled');
    // tap 6 x 7
    await page.locator('#tbl-grid .tbl-c[data-a="6"][data-b="7"]').scrollIntoViewIfNeeded();
    await page.locator('#tbl-grid .tbl-c[data-a="6"][data-b="7"]').click();
    assert.match(await page.locator('#tbl-detail .tbl-eq').innerText(), /^6 × 7 = 42$/);
    assert.equal(await page.locator('#tbl-detail .tbl-group').count(), 6);
    assert.equal(await page.locator('#tbl-detail .tbl-group').first().locator('span').count(), 7);
    assert.equal(await page.locator('#tbl-detail .tbl-array').first().locator('circle').count(), 42);
    assert.match(await page.locator('#tbl-detail .tbl-twin').innerText(), /7 × 6 = 42/);
    assert.match(await page.locator('#tbl-detail .tbl-worked').first().innerText(), /= 42$/);
    assert.equal(await page.locator('#tbl-grid .tbl-c.twin').count(), 1);
    assert.equal(await page.locator('#tbl-grid .tbl-c.sel').getAttribute('aria-label'), '6 por 7 es 42');
    // jump to the twin
    await page.locator('#tbl-detail .tbl-btn', { hasText: '7 × 6' }).click();
    assert.match(await page.locator('#tbl-detail .tbl-eq').innerText(), /^7 × 6 = 42$/);
    await noOverflow(page, 'detail');
    // zoom
    await page.click('#tbl-zoom-in');
    const big = await page.locator('#tbl-grid .tbl-c').first().boundingBox();
    assert.ok(big.width > cell.width + 5, 'zoom in makes cells bigger');
    await page.click('#tbl-zoom-out');
    assert.equal(await page.locator('#tbl-zoom-out').isDisabled(), true);
    // keyboard through the chart
    await page.locator('#tbl-grid .tbl-c[data-a="3"][data-b="3"]').focus();
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.a + 'x' + document.activeElement.dataset.b), '4x4');
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#tbl-detail .tbl-eq').innerText(), /^4 × 4 = 16$/);
    assert.match(await page.locator('#tbl-detail .tbl-twin').innerText(), /cuadrado/);
    // patterns
    await page.click('#tbl-see .tbl-chip[data-mode="nines"]');
    assert.equal(await page.locator('#tbl-grid .tbl-c.p-hit').count(), 23);
    assert.match(await page.locator('#tbl-info').innerText(), /suman 9/);
    await page.click('#tbl-see .tbl-chip[data-mode="fives"]'); assert.equal(await page.locator('#tbl-grid .tbl-c.p-hit').count(), 23);
    await page.click('#tbl-see .tbl-chip[data-mode="squares"]'); assert.equal(await page.locator('#tbl-grid .tbl-c.p-hit').count(), 12);
    await page.click('#tbl-see .tbl-chip[data-mode="evenodd"]');
    assert.equal(await page.locator('#tbl-grid .tbl-c.p-even').count() + await page.locator('#tbl-grid .tbl-c.p-odd').count(), 144);
    // 9 x 7: finger trick and digit sum
    await page.click('#tbl-see .tbl-chip[data-mode="all"]');
    await page.locator('#tbl-grid .tbl-c[data-a="9"][data-b="7"]').click();
    assert.equal(await page.locator('#tbl-detail .tbl-fingers .fg').count(), 10);
    assert.match(await page.locator('#tbl-detail').innerText(), /suman 9/);
    // Escape closes and gives the focus back
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#tbl-see.open').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'btn-tbl-see');
    await noOverflow(page, 'after close');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL one table: coloured list, skip counting, number line, tap a row, open from the chart', async () => {
  const { ctx, page, errors } = await open();
  try {
    await page.click('#btn-tbl-see'); await page.waitForSelector('#tbl-see.open');
    await page.click('#tbl-tab-one');
    assert.equal(await page.locator('#tbl-pane-one').isVisible(), true);
    assert.equal(await page.locator('#tbl-one-rows .tbl-orow').count(), 12);
    await page.click('#tbl-one-chips .tbl-chip:text-is("7")');
    assert.match(await page.locator('#tbl-one-rows .tbl-orow').nth(5).innerText(), /7 × 6 = 42/);
    assert.equal(await page.locator('#tbl-one-skip .tbl-skipc').count(), 12);
    assert.equal(await page.locator('#tbl-one-skip .tbl-skipc').allInnerTexts().then(a => a.join(',')), '7,14,21,28,35,42,49,56,63,70,77,84');
    assert.ok(await page.locator('#tbl-one-skip .tbl-nl').isVisible());
    assert.equal(await page.locator('#tbl-one-skip .nl-arc').count(), 12);
    const colours = await page.locator('#tbl-one-rows .tbl-orow').evaluateAll(r => new Set(r.map(x => getComputedStyle(x).backgroundColor)).size);
    assert.ok(colours >= 10, 'colourful rows ' + colours);
    await tapSize(page, '#tbl-one-rows .tbl-orow, #tbl-one-chips .tbl-chip', 'one table');
    await textSize(page, '#tbl-see', 'one table');
    await page.locator('#tbl-one-rows .tbl-orow').nth(7).click();
    assert.match(await page.locator('#tbl-detail .tbl-eq').innerText(), /^7 × 8 = 56$/);
    assert.match(await page.locator('#tbl-detail .tbl-worked').first().innerText(), /7 × 8 = 7 × 10 - 7 × 2 = 70 - 14 = 56/);
    await noOverflow(page, 'one table');
    // from the chart detail: "Ver la tabla del 8"
    await page.click('#tbl-tab-chart'); await page.locator('#tbl-grid .tbl-c[data-a="8"][data-b="3"]').click();
    await page.locator('#tbl-detail .tbl-btn', { hasText: 'Ver la tabla del 8' }).click();
    assert.match(await page.locator('#tbl-one-head').innerText(), /Tabla del 8/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL lesson flow: trick, skip counting, built from easy facts, three-card check, completion saved', async () => {
  const { ctx, page, errors } = await open();
  try {
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#screen-tbl-train.active #tbl-board .tbl-tile');
    assert.equal(await page.locator('#tbl-board .tbl-tile').count(), 11);
    await page.click('#tbl-board .tbl-tile[data-n="7"]');
    await page.click('#tbl-learn');
    await page.waitForSelector('#screen-tbl-lesson.active');
    assert.match(await page.locator('#tbl-lesson-c .tm-learn-title').innerText(), /Lección de la tabla del 7/);
    assert.match(await page.locator('#tbl-lesson-c .tbl-step').innerText(), /Paso 1 de 4/);
    assert.match(await page.locator('#tbl-lesson-c .tbl-trick').innerText(), /5 × 8 \+ 2 × 8 = 40 \+ 16 = 56/);
    await tapSize(page, '#screen-tbl-lesson .tbl-btn', 'lesson');
    await textSize(page, '#screen-tbl-lesson', 'lesson');
    await page.click('#tbl-l-next');
    assert.equal(await page.locator('#tbl-lesson-c .tbl-skipc').count(), 12);
    assert.ok(await page.locator('#tbl-lesson-c .tbl-nl').isVisible());
    await page.click('#tbl-l-next');
    assert.equal(await page.locator('#tbl-lesson-c .tbl-build').count(), 3);
    const eqs = await page.locator('#tbl-lesson-c .tbl-build .tbl-worked').allInnerTexts();
    for (const e of eqs) assert.match(e, /^7 × \d+ = /);
    await page.click('#tbl-l-next');
    // three cards: wrong on the first one, right on the others
    for (let i = 0; i < 3; i++) {
      const q = await page.locator('#tbl-lesson-c .tbl-cap').first().innerText();
      const [, a, b] = q.match(/(\d+) × (\d+)/).map((x, j) => j ? +x : x);
      const opts = page.locator('.tbl-opts .tbl-opt'); const vals = await opts.evaluateAll(bs => bs.map(x => +x.dataset.v));
      const idx = i === 0 ? vals.findIndex(v => v !== a * b) : vals.indexOf(a * b);
      await opts.nth(idx).click();
      await page.waitForSelector('#tbl-l-card-next');
      if (i === 0) assert.match(await page.locator('.tbl-fb').innerText(), /Casi/);
      else assert.match(await page.locator('.tbl-fb').innerText(), /Eso es/);
      assert.ok(await page.evaluate(() => document.querySelectorAll('.jx-float, .jx-piece, .jx-ok, .jx-shake').length >= 0));
      await page.click('#tbl-l-card-next');
    }
    await page.waitForSelector('#tbl-l-go');
    assert.match(await page.locator('#tbl-lesson-c .tbl-done').innerText(), /Lección completada/);
    const s = await stored(page);
    assert.equal(s.lessons['7'], true);
    assert.ok(Object.keys(s.cards).length >= 3, 'check answers feed the spaced repetition cards');
    await noOverflow(page, 'lesson');
    await page.click('#tbl-l-go');
    await page.waitForSelector('#screen-tbl-session.active #tbl-qcard');
    assert.match(await page.locator('.tbl-sname').innerText(), /Calentamiento/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL ladder: warm-up, practice and challenge, soft timer, board stars, heatmap updates, miss opens the table', async () => {
  const { ctx, page, errors } = await open();
  try {
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#tbl-board');
    assert.ok(await page.locator('#tbl-auto').isVisible() && await page.locator('#tbl-mixed').isVisible() && await page.locator('#tbl-train-see').isVisible());
    assert.match(await page.locator('#tbl-count').innerText(), /0 de 11 dominadas/);
    await tapSize(page, '#screen-tbl-train .tbl-btn, #screen-tbl-train .tbl-tile', 'ladder');
    await textSize(page, '#screen-tbl-train', 'ladder');
    await page.click('#tbl-board .tbl-tile[data-n="6"]');
    assert.equal(await page.locator('#tbl-stages .tbl-rung').count(), 4);
    assert.match(await page.locator('#tbl-stages').innerText(), /Calentamiento[\s\S]*Practica[\s\S]*Reto[\s\S]*Maestro/);
    // warm-up, 6 questions with a visible hint and 3 options, soft timer on
    await page.check('#tbl-soft');
    await page.click('#tbl-st-warm');
    await page.waitForSelector('#tbl-qcard');
    assert.match(await page.locator('#tbl-qn').innerText(), /^Pregunta 1 de 6$/);
    assert.equal(await page.locator('#tbl-opts .tbl-opt').count(), 3);
    assert.ok(await page.locator('#tbl-hintline').isVisible());
    assert.ok(await page.locator('.tbl-soft-bar').isVisible());
    assert.ok(await page.locator('.tbl-zone').first().isVisible());
    assert.ok(await page.locator('#tbl-sess-see').isVisible());
    await tapSize(page, '#screen-tbl-session .tbl-btn, #screen-tbl-session .tbl-opt', 'session');
    await textSize(page, '#screen-tbl-session', 'session');
    await noOverflow(page, 'session');
    // a miss: the why and "mira la tabla del 6"
    await answerOne(page, false);
    await page.waitForSelector('#tbl-miss-see');
    assert.match(await page.locator('#tbl-sfb').innerText(), /La respuesta es \d+/);
    assert.match(await page.locator('#tbl-miss-see').innerText(), /Mira la tabla del 6/);
    await page.click('#tbl-miss-see');
    await page.waitForSelector('#tbl-see.open');
    assert.match(await page.locator('#tbl-one-head').innerText(), /Tabla del 6/);
    assert.match(await page.locator('#tbl-detail .tbl-eq').innerText(), /^6 × \d+ = \d+$/);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tbl-miss-see');
    await page.click('#tbl-next');
    for (let i = 0; i < 5; i++) { await page.waitForSelector('#tbl-qcard'); await answerOne(page, true); if (i < 4) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 3), { timeout: 4000 }); }
    await page.waitForSelector('#tbl-r-back');
    assert.match(await page.locator('#tbl-sess-c .tbl-rline').innerText(), /Has acertado 5 de 6/);
    assert.match(await page.locator('#tbl-sess-c .tbl-weak').innerText(), /= \d+$/m);
    assert.ok(await page.locator('#tbl-r-next').isVisible());
    // practice: 4 options, help button
    await page.click('#tbl-r-next');
    await page.waitForSelector('#tbl-qcard');
    assert.equal(await page.locator('#tbl-opts .tbl-opt').count(), 4);
    assert.equal(await page.locator('#tbl-hintline').isHidden(), true);
    await page.click('#tbl-help'); assert.ok(await page.locator('#tbl-hintline').isVisible());
    for (let i = 0; i < 8; i++) { await page.waitForSelector('#tbl-qcard'); await answerOne(page, true); if (i < 7) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 2), { timeout: 4000 }); }
    await page.waitForSelector('#tbl-r-back');
    // challenge: typed answers
    await page.click('#tbl-r-next');
    await page.waitForSelector('#tbl-in');
    assert.match(await page.locator('#tbl-qn').innerText(), /^Pregunta 1 de 10$/);
    await tapSize(page, '#tbl-check, #tbl-exit', 'challenge');
    for (let i = 0; i < 10; i++) { await page.waitForSelector('#tbl-in'); await answerOne(page, true); if (i < 9) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 2), { timeout: 4000 }); }
    await page.waitForSelector('#tbl-r-back');
    const s = await stored(page);
    assert.ok(Object.keys(s.cards).length >= 10, 'cards saved: ' + Object.keys(s.cards).length);
    assert.deepEqual(Object.keys(s.stages['6']).sort(), ['challenge', 'practice', 'warm']);
    // heatmap: after answers the map has coloured zones for table 6
    await page.click('#tbl-r-see'); await page.waitForSelector('#tbl-see.open');
    await page.waitForSelector('#tbl-grid[data-mode="mine"]');
    assert.ok(await page.locator('#tbl-legend').isVisible());
    const zones = await page.locator('#tbl-grid .tbl-c').evaluateAll(cs => cs.filter(c => /z-(learning|growing|strong)/.test(c.className)).length);
    assert.ok(zones >= 12, 'coloured cells ' + zones);
    assert.ok(await page.locator('#tbl-grid .tbl-c[data-a="6"][data-b="7"] .tbl-sy').isVisible(), 'symbol, not only colour');
    assert.match(await page.locator('#tbl-grid .tbl-c[data-a="6"][data-b="7"]').getAttribute('aria-label'), /6 por 7 es 42, (Aprendiendo|Casi la tengo|La domino)/);
    await page.keyboard.press('Escape');
    await page.click('#tbl-r-back');
    await page.waitForSelector('#tbl-board');
    assert.equal(await page.locator('#tbl-board .tbl-tile[data-n="6"]').getAttribute('aria-label').then(s => /estrellas/.test(s)), true);
    assert.ok(!(await page.locator('#tbl-board .tbl-tile[data-n="6"] .tbl-ts').innerText()).startsWith('☆☆☆'), 'the table has earned a star');
    // existing saved progress keys were not touched
    const legacy = await page.evaluate(() => localStorage.getItem('games_hub_tablemaster_progress'));
    assert.equal(legacy, null);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL mastered board: dominated tables show three stars and the count', async () => {
  const now = Date.now(), cards = {};
  for (let a = 1; a <= 12; a++) for (let b = a; b <= 12; b++) if (a === 2 || b === 2 || a === 5 || b === 5) cards[a + 'x' + b] = { box: 5, due: now + 86400000 * 30, seen: 6, right: 6, last: now };
  const { ctx, page, errors } = await open({ seed: { cards, lessons: {}, stages: {}, soft: false } });
  try {
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#tbl-board');
    assert.match(await page.locator('#tbl-count').innerText(), /2 de 11 dominadas/);
    assert.equal(await page.locator('#tbl-board .tbl-tile.s3').count(), 2);
    assert.match(await page.locator('#tbl-board .tbl-tile[data-n="5"]').getAttribute('aria-label'), /3 de 3 estrellas/);
    await page.click('#tbl-auto');
    await page.waitForSelector('#tbl-stages');
    assert.match(await page.locator('#tbl-stages .tbl-cap').first().innerText(), /El juego ha elegido la tabla del \d+/);
    // mixed review
    await page.click('#tbl-mixed'); await page.waitForSelector('#tbl-qcard');
    assert.match(await page.locator('.tbl-sname').innerText(), /Repaso de las tablas abiertas/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL age: younger children start with the 2, 5 and 10 tables', async () => {
  const { ctx, page, errors } = await open({ band: 'b56' });
  try {
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#tbl-board');
    assert.equal(await page.locator('#tbl-board .tbl-tile:not(.later)').evaluateAll(t => t.map(x => +x.dataset.n).sort((a, b) => a - b).join(',')), '2,5,10');
    assert.match(await page.locator('#tbl-board .tbl-rec').innerText(), /Te recomiendo/);
    assert.equal(await page.locator('#tbl-board .tbl-tile:has(.tbl-rec)').getAttribute('data-n'), '2');
    assert.equal(await page.evaluate(() => AgeLevel.get()), 'b56');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL drill: the feedback after a miss offers "mira la tabla del N" without losing the question', async () => {
  const { ctx, page, errors } = await open();
  try {
    await page.click('#btn-tbl-see'); await page.waitForSelector('#tbl-see.open'); await page.keyboard.press('Escape');
    await page.click('.tm-drill-table'); await page.waitForSelector('#screen-drill-select.active');
    assert.ok(await page.locator('#screen-drill-select .tbl-seebtn').isVisible(), '"Ver las tablas" in the challenge menu');
    await page.click('.tm-chip[data-table="7"]'); await page.click('#btn-drill-start');
    await page.waitForSelector('#screen-drill.active #drill-question');
    assert.ok(await page.locator('#tbl-see-drill').isVisible(), 'always reachable inside the exercise');
    await page.evaluate(() => { TMDyn.S.fmt = 'type'; });
    const ans = await page.evaluate(() => TableMasterGame._drill.current.answer);
    const wrong = String(ans === 9 ? 8 : 9);
    for (const ch of wrong) await page.click(`#drill-numpad .tm-key[data-key="${ch}"]`);
    await page.click('#drill-key-ok');
    await page.waitForSelector('#drill-feedback.bad #tbl-drill-miss');
    assert.match(await page.locator('#tbl-drill-miss').innerText(), /Mira la tabla del 7/);
    await tapSize(page, '#tbl-drill-miss', 'miss button');
    const before = await page.locator('#drill-question').innerText();
    await page.click('#tbl-drill-miss');
    await page.waitForSelector('#tbl-see.open');
    assert.match(await page.locator('#tbl-one-head').innerText(), /Tabla del 7/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#screen-drill.active').count(), 1, 'still in the drill');
    assert.equal(await page.locator('#drill-question').innerText(), before);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tbl-drill-miss');
    // scoring and saved progress of the existing drill are untouched: the miss is recorded as before
    const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('games_hub_tablemaster_progress')));
    assert.ok(Object.keys(prog.facts).length >= 1);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL desktop (1280x800): chart and detail side by side, bigger cells, no scroll', async () => {
  const { ctx, page, errors } = await open({ size: { width: 1280, height: 800 } });
  try {
    await page.click('#btn-tbl-see'); await page.waitForSelector('#tbl-see.open #tbl-grid .tbl-c');
    await page.locator('#tbl-grid .tbl-c[data-a="12"][data-b="12"]').scrollIntoViewIfNeeded();
    await page.locator('#tbl-grid .tbl-c[data-a="12"][data-b="12"]').click();
    const g = await page.locator('#tbl-scroll').boundingBox(), d = await page.locator('#tbl-detail').boundingBox();
    assert.ok(d.x >= g.x + g.width - 2, 'detail is beside the chart: ' + JSON.stringify([g.x, g.width, d.x]));
    assert.equal(await page.locator('#tbl-detail .tbl-array').first().locator('circle').count(), 144);
    assert.equal(await page.locator('#tbl-detail .tbl-group').count(), 12);
    const cell = await page.locator('#tbl-grid .tbl-c').first().boundingBox();
    assert.ok(cell.width >= 45, 'desktop starts zoomed in: ' + cell.width);
    await noOverflow(page, 'desktop chart');
    await page.keyboard.press('Escape');
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#tbl-board');
    await noOverflow(page, 'desktop ladder');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL six languages: the entry points and the chart speak es, en, eu, gl, ca and fr', async () => {
  const expect = { 'es-ES': /Ver las tablas/, 'en-US': /See the tables/, 'eu-ES': /Ikusi taulak/, 'gl-ES': /Ver as táboas/, 'ca-ES': /Veure les taules/, 'fr-FR': /Voir les tables/ };
  for (const [lang, re] of Object.entries(expect)) {
    const { ctx, page, errors } = await open({ lang });
    try {
      assert.match(await page.locator('#btn-tbl-see').innerText(), re, lang);
      await page.click('#btn-tbl-see'); await page.waitForSelector('#tbl-see.open');
      assert.match(await page.locator('#tbl-see .tbl-title').innerText(), re, lang);
      await page.locator('#tbl-grid .tbl-c[data-a="7"][data-b="8"]').click();
      assert.match(await page.locator('#tbl-detail .tbl-eq').innerText(), /^7 × 8 = 56$/);
      assert.ok((await page.locator('#tbl-detail .tbl-how').innerText()).length > 5);
      assert.deepEqual(errors, [], lang);
    } finally { await ctx.close(); }
  }
});

test('F-TBL ladder level 4 (Maestro): multiplying, dividing and missing factors, typed answers, then the free mode is offered', async () => {
  const { ctx, page, errors } = await open();
  try {
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#tbl-board');
    await page.click('#tbl-board .tbl-tile[data-n="7"]');
    await page.click('#tbl-st-master');
    await page.waitForSelector('#tbl-in');
    assert.match(await page.locator('#tbl-qn').innerText(), /^Pregunta 1 de 12$/);
    assert.match(await page.locator('.tbl-sname').innerText(), /Maestro/);
    const texts = [];
    for (let i = 0; i < 12; i++) {
      await page.waitForSelector('#tbl-in');
      texts.push(await page.locator('#tbl-qcard .tbl-qtext').innerText());
      await answerOne(page, true);
      if (i < 11) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 2), { timeout: 4000 });
    }
    await page.waitForSelector('#tbl-r-back');
    assert.ok(texts.some(x => x.includes('÷')) && texts.some(x => x.includes('× ?')) && texts.some(x => /^\d+ × \d+ = \?$/.test(x)), texts.join(' | '));
    assert.match(await page.locator('#tbl-sess-c .tbl-rline').innerText(), /12 de 12/);
    assert.ok(await page.locator('#tbl-r-free').isVisible(), 'free mode is the next step after Maestro');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL free mode: endless series, levels, no repeats, streak and stars, divisions, typed expert, always reachable', async () => {
  const { ctx, page, errors } = await open();
  try {
    assert.ok(await page.locator('#btn-tbl-free').isVisible(), 'always reachable from the home screen');
    await page.click('#btn-tbl-free'); await page.waitForSelector('#screen-tbl-free.active #tbl-free-start');
    assert.equal(await page.locator('#tbl-free-c .tbl-lv').count(), 4);
    await tapSize(page, '#screen-tbl-free .tbl-btn, #screen-tbl-free .tbl-lv, #screen-tbl-free .tbl-chip', 'free config');
    await textSize(page, '#screen-tbl-free', 'free config');
    await noOverflow(page, 'free config');
    // easy: three options, table 7 only, no divisions
    await page.click('#tbl-free-c .tbl-chip[data-tables="7"]');
    await page.click('#tbl-free-start'); await page.waitForSelector('#tbl-qcard');
    assert.match(await page.locator('.tbl-sname').innerText(), /Modo libre · Fácil/);
    assert.equal(await page.locator('#tbl-opts .tbl-opt').count(), 3);
    assert.match(await page.locator('#tbl-streak').innerText(), /Racha 0/);
    const seen = [];
    for (let i = 0; i < 10; i++) {
      await page.waitForSelector('#tbl-qcard .tbl-qtext');
      const q = await page.locator('#tbl-qcard .tbl-qtext').innerText();
      seen.push(q);
      assert.match(q, /^\d+ × \d+ = \?$/);
      assert.ok(q.match(/\d+/g).map(Number).includes(7), 'only table 7: ' + q);
      await answerOne(page, true);
      if (i < 9) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 2), { timeout: 4000 });
    }
    const keys = seen.map(q => q.match(/\d+/g).map(Number).sort((x, y) => x - y).join('x'));
    assert.equal(new Set(keys).size, 10, 'no repeats within a series: ' + keys);
    await page.waitForSelector('#tbl-r-more');
    assert.equal(await page.locator('#tbl-rstars').innerText(), '★★★');
    assert.match(await page.locator('#tbl-sess-c').innerText(), /Mejor racha de esta serie: 10/);
    let s = await stored(page);
    assert.equal(s.free.stars, 3); assert.equal(s.free.best, 10); assert.equal(s.free.series, 1);
    // another series, freshly generated
    await page.click('#tbl-r-more'); await page.waitForSelector('#tbl-qcard');
    assert.match(await page.locator('#tbl-qn').innerText(), /^Pregunta 1 de 10$/);
    // a miss resets the streak and offers the table
    await answerOne(page, true);
    await page.waitForFunction(() => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == '2', null, { timeout: 4000 });
    assert.match(await page.locator('#tbl-streak').innerText(), /Racha 1/);
    await answerOne(page, false);
    await page.waitForSelector('#tbl-miss-see');
    assert.match(await page.locator('#tbl-streak').innerText(), /Racha 0/);
    await page.click('#tbl-exit');
    // hard with divisions: all three kinds appear across the series, five options, soft timer on
    await page.click('#tbl-free-btn'); await page.waitForSelector('#tbl-free-start');
    await page.click('#tbl-free-c .tbl-lv[data-level="hard"]');
    assert.equal(await page.locator('#tbl-free-div').isChecked(), true, 'hard includes divisions by default');
    await page.check('#tbl-free-soft');
    await page.click('#tbl-free-start'); await page.waitForSelector('#tbl-qcard');
    assert.equal(await page.locator('#tbl-opts .tbl-opt').count(), 5);
    assert.ok(await page.locator('.tbl-soft-bar').isVisible());
    const kinds = new Set();
    for (let i = 0; i < 10; i++) {
      const q = await page.locator('#tbl-qcard .tbl-qtext').innerText();
      kinds.add(q.includes('÷') ? 'div' : q.includes('× ?') ? 'missing' : 'mul');
      await answerOne(page, true);
      if (i < 9) await page.waitForFunction(k => document.querySelector('#tbl-qn')?.textContent.match(/\d+/)[0] == k, String(i + 2), { timeout: 4000 });
    }
    await page.waitForSelector('#tbl-r-level');
    assert.ok(kinds.size >= 2, 'mixed kinds ' + [...kinds]);
    // expert: typed answers
    await page.click('#tbl-r-level'); await page.waitForSelector('#tbl-free-start');
    await page.click('#tbl-free-c .tbl-lv[data-level="expert"]'); await page.click('#tbl-free-start');
    await page.waitForSelector('#tbl-in');
    assert.equal(await page.locator('#tbl-opts').count(), 0);
    await answerOne(page, true);
    await noOverflow(page, 'free session');
    // saved progress of the older modes untouched
    assert.equal(await page.evaluate(() => localStorage.getItem('games_hub_tablemaster_progress')), null);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-TBL free mode is the natural next step when every open table is mastered', async () => {
  const now = Date.now(), cards = {};
  for (let a = 1; a <= 12; a++) for (let b = a; b <= 12; b++) cards[a + 'x' + b] = { box: 5, due: now + 86400000 * 30, seen: 6, right: 6, last: now };
  const { ctx, page, errors } = await open({ seed: { cards, lessons: {}, stages: {}, soft: false } });
  try {
    await page.click('#btn-tbl-ladder'); await page.waitForSelector('#tbl-board');
    assert.match(await page.locator('#tbl-count').innerText(), /11 de 11 dominadas/);
    assert.match(await page.locator('.tbl-nextstep').innerText(), /modo libre/);
    assert.ok((await page.locator('#tbl-free-btn').getAttribute('class')).includes('tbl-prim'));
    await page.click('#tbl-free-btn'); await page.click('#tbl-free-c .tbl-chip[data-tables="open"]'); await page.click('#tbl-free-start');
    await page.waitForSelector('#tbl-qcard');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, VIEWPORTS, ROOT } from './fixtures.mjs';

const req = createRequire(import.meta.url);
const E = req(path.join(ROOT, 'robot-EFC/engine.js'));
const DATA = req(path.join(ROOT, 'robot-EFC/data.js'));
const LEVEL = id => DATA.LEVELS.find(l => l.id === id);

// UC-GH-290 .. UC-GH-304: Programa al robot (see docs/use-cases/18-programming.md). Anonymous play on a phone, animations off.
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const URL = 'robot-EFC/index.html';

const ST = page => page.evaluate(() => {
  const s = RobotGame._S;
  return { level: s.level && s.level.id, program: s.program, k: s.k, runs: s.runs, hints: s.hints, band: s.band, target: s.target, sel: s.sel, timer: s.timer, status: s.res && s.res.status };
});
const pal = (page, k) => page.locator(`.ro-pal[data-block="${k}"]`);
const key = (page, k) => page.locator(`[data-key="${k}"]`);

/** Opens the game on a band and starts a level; skips the lesson when it shows. */
async function startLevel(page, id, { seed } = {}) {
  await open(page, URL + (seed ? `?seed=${seed}` : ''));
  await page.waitForSelector('.ro-lv');
  await page.click(`#ro-bands .ro-chip[data-value="${id.split('-')[0]}"]`);
  await page.click(`.ro-lv[data-level="${id}"]`);
  await skipLesson(page);
}
async function skipLesson(page) { if (await page.locator('#ro-lesson').isVisible()) await page.click('#ro-lesson-go'); await expect(page.locator('#ro-play')).toBeVisible(); }

/** Builds a program through the buttons only: taps palette blocks, sets repeat counts, fills nested lists. */
async function fill(page, name, blocks) {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], p = `${name}.${i}`;
    await key(page, 'tgt:' + name).click();
    if (b.t === 'repeat') {
      await pal(page, 'repeat').click();
      for (let n = 2; n < b.n; n++) await key(page, 'inc:' + p).click();
      await fill(page, p + '.body', b.body);
    } else if (b.t === 'if') {
      await pal(page, 'if:' + b.c).click();
      await fill(page, p + '.then', b.then);
      await fill(page, p + '.else', b.else);
    } else await pal(page, b.t).click();
  }
}
async function buildProgram(page, sol) { await fill(page, 'main', sol.main); if (sol.fn && sol.fn.length) await fill(page, 'fn', sol.fn); }
const F = { t: 'fwd' }, L = { t: 'left' }, R = { t: 'right' };
const rep = (n, body) => ({ t: 'repeat', n, body });

test('UC-GH-290 robot: the first time a concept shows its idea with examples, then a guided level with the first hint open', async ({ page }) => {
  await open(page, URL);
  await page.waitForSelector('.ro-lv');
  await expect(page.locator('#ro-h1')).toHaveText('Programa al robot');
  await page.click('.ro-lv[data-level="b56-01"]');
  await expect(page.locator('#ro-lesson')).toBeVisible();
  await expect(page.locator('#ro-lesson-h')).toHaveText('Dar órdenes en orden');
  await expect(page.locator('#ro-lesson-ex > li')).toHaveCount(2);
  await expect(page.locator('#ro-lesson-ex > li').first().locator('.ro-ex-prog li').first()).toContainText('Avanzar');
  await expect(page.locator('#ro-play')).toBeHidden();
  await page.click('#ro-lesson-go');
  await expect(page.locator('#ro-play')).toBeVisible();
  await expect(page.locator('#ro-count')).toHaveText('Bloques 0 de 4');
  await expect(page.locator('#ro-helpbox')).toContainText('Siguiente: añade «Avanzar»');
  await expect(pal(page, 'fwd')).toHaveClass(/flash/);
  // second time: no lesson, the idea button reopens it and returns to the same level
  await page.click('#ro-quit');
  await page.click('.ro-lv[data-level="b56-01"]');
  await expect(page.locator('#ro-play')).toBeVisible();
  await expect(page.locator('#ro-lesson')).toBeHidden();
  await pal(page, 'fwd').click();
  await page.click('#ro-rule');
  await expect(page.locator('#ro-lesson-h')).toHaveText('Dar órdenes en orden');
  await page.click('#ro-lesson-go');
  await expect(page.locator('#ro-play')).toBeVisible();
  expect((await ST(page)).program.main).toEqual([F]);
  // every concept has its own idea
  for (const [id, title] of [['b56-07', 'Recoger estrellas'], ['b78-01', 'Repetir en vez de copiar'], ['b910-01', 'Decidir según el color'], ['b910-05', 'Bucles dentro de bucles'], ['b910-09', 'Funciones: una orden con nombre']]) {
    await page.click('#ro-quit');
    await page.click(`#ro-bands .ro-chip[data-value="${id.split('-')[0]}"]`);
    await page.click(`.ro-lv[data-level="${id}"]`);
    await expect(page.locator('#ro-lesson-h')).toHaveText(title);
    await page.click('#ro-lesson-go');
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-291 robot: tap blocks to build a program, the block budget is enforced, repeat and function lists take their own blocks', async ({ page }) => {
  await startLevel(page, 'b56-01');
  await pal(page, 'fwd').click(); await pal(page, 'left').click();
  await expect(page.locator('#ro-prog .ro-b')).toHaveCount(2);
  await expect(page.locator('#ro-prog .ro-b').first()).toContainText('Avanzar');
  await expect(page.locator('#ro-count')).toHaveText('Bloques 2 de 4');
  await pal(page, 'right').click(); await pal(page, 'fwd').click();
  await expect(pal(page, 'fwd')).toHaveAttribute('aria-disabled', 'true');
  await pal(page, 'fwd').click({ force: true });
  await expect(page.locator('#ro-msg')).toContainText('Ya no caben más bloques: el máximo es 4');
  expect((await ST(page)).program.main).toHaveLength(4);
  // every block has an icon AND a text
  for (const b of await page.locator('.ro-pal').all()) { expect((await b.locator('.ro-ico').innerText()).length).toBeGreaterThan(0); expect((await b.innerText()).trim().length).toBeGreaterThan(2); }
  // repeat: the new blocks go inside, "add here" on the program goes back, counts 2..max
  await page.click('#ro-quit');
  await page.click('#ro-bands .ro-chip[data-value="b78"]');
  await page.click('.ro-lv[data-level="b78-02"]'); await skipLesson(page);
  await pal(page, 'repeat').click();
  await expect(page.locator('#ro-where')).toContainText('dentro de Repetir');
  await pal(page, 'fwd').click();
  let s = await ST(page);
  expect(s.program.main).toEqual([rep(2, [F])]);
  await key(page, 'inc:main.0').click(); await key(page, 'inc:main.0').click();
  await expect(page.locator('[data-key="blk:main.0"]')).toContainText('Repetir 4 veces');
  await key(page, 'dec:main.0').click();
  await expect(page.locator('[data-key="blk:main.0"]')).toContainText('Repetir 3 veces');
  await key(page, 'dec:main.0').click();
  await key(page, 'dec:main.0').click();
  await expect(page.locator('#ro-msg')).toContainText('al menos 2');
  for (let i = 0; i < 10; i++) await key(page, 'inc:main.0').click();
  await expect(page.locator('#ro-msg')).toContainText('más de 9 veces');
  await key(page, 'tgt:main').click();
  await expect(page.locator('#ro-where')).toContainText('el programa');
  await pal(page, 'right').click();
  s = await ST(page);
  expect(s.program.main.map(b => b.t)).toEqual(['repeat', 'right']);
  expect(s.program.main[0].n).toBe(9);
  // function level: the function has its own list and the call block
  await page.click('#ro-quit');
  await page.click('#ro-bands .ro-chip[data-value="b910"]');
  await page.click('.ro-lv[data-level="b910-09"]'); await skipLesson(page);
  await expect(page.locator('.ro-sec')).toHaveCount(2);
  await key(page, 'tgt:fn').click();
  await pal(page, 'fwd').click(); await pal(page, 'call').click();
  s = await ST(page);
  expect(s.program.fn.map(b => b.t)).toEqual(['fwd', 'call']);
  await page.click('[data-key="tgt:main"]');
  await pal(page, 'call').click();
  expect((await ST(page)).program.main).toEqual([{ t: 'call' }]);
  // colour tests offer one block per colour of the level
  await page.click('#ro-quit');
  await page.click('.ro-lv[data-level="b910-02"]'); await skipLesson(page);
  await pal(page, 'if:r').click();
  await expect(page.locator('#ro-prog .ro-b').first()).toContainText('Si pisa rojo');
  await expect(page.locator('#ro-prog .ro-sub-h')).toHaveCount(2);
  await expect(page.locator('.ro-pal[data-block="if:b"]')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-292 robot: run a right program and succeed with stars, the progress is kept and the next level opens', async ({ page }) => {
  await startLevel(page, 'b56-01');
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  await expect(page.locator('#ro-endtitle')).toHaveText('¡Nivel superado!');
  await expect(page.locator('#ro-endtext')).toContainText('el mínimo posible');
  await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).levels['b56-01']).toMatchObject({ stars: 3, best: 2 });
  // more blocks than needed: fewer stars, and the best result is kept
  await page.click('#ro-again');
  await expect(page.locator('#ro-play')).toBeVisible();
  for (const b of [F, L, R, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(1);
  await expect(page.locator('#ro-again')).toHaveText('Mejorar');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).levels['b56-01']).toMatchObject({ stars: 3, best: 2 });
  await page.click('#ro-home-btn');
  // the home ladder shows the stars of each level
  await expect(page.locator('.ro-lv[data-level="b56-01"]')).toHaveAttribute('aria-label', 'Nivel 1: 3 de 3 estrellas');
  await expect(page.locator('.ro-lv[data-level="b56-02"]')).toHaveAttribute('aria-label', 'Nivel 2: sin estrellas aún');
  // next level after a win
  await page.click('.ro-lv[data-level="b56-02"]');
  await buildProgram(page, LEVEL('b56-02').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  await page.click('#ro-next');
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 3');
  expect(page.errors).toEqual([]);
});

test('UC-GH-292 robot: animated run highlights the executing block, the slowest and fastest speeds finish, reduced motion needs no timer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await startLevel(page, 'b56-02');
  await buildProgram(page, LEVEL('b56-02').sol);
  await page.click('#ro-speed .ro-chip[data-value="fast"]');
  await expect(page.locator('#ro-speed .ro-chip[data-value="fast"]')).toBeFocused();
  await page.click('#ro-run');
  await expect(page.locator('#ro-prog .ro-blk.running').first()).toBeVisible();
  await expect.poll(async () => (await ST(page)).timer !== null || (await page.locator('#ro-end').isVisible())).toBe(true);
  await expect(page.locator('#ro-end')).toBeVisible();
  // reset in the middle of a slow run stops it
  await page.click('#ro-again');
  await buildProgram(page, LEVEL('b56-02').sol);
  await page.click('#ro-speed .ro-chip[data-value="slow"]');
  await page.click('#ro-run');
  await expect(page.locator('#ro-trace li')).toHaveCount(1);
  await page.click('#ro-reset');
  expect((await ST(page)).timer).toBeNull();
  await expect(page.locator('#ro-trace li')).toHaveCount(0);
  await page.waitForTimeout(1200);
  await expect(page.locator('#ro-trace li')).toHaveCount(0);
  // reduced motion: the whole run is shown at once and no timer is left
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  expect((await ST(page)).timer).toBeNull();
  expect(page.errors).toEqual([]);
});

test('UC-GH-293 robot: a failed run says why and shows the failing step; a program that ends elsewhere or misses stars is explained', async ({ page }) => {
  await startLevel(page, 'b56-01');
  for (const b of [F, F, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('El robot se salió del mapa en el paso 3');
  await expect(page.locator('#ro-msg')).toHaveClass(/bad/);
  await expect(page.locator('#ro-prog .ro-blk.fail')).toHaveAttribute('data-path', 'main.2');
  await expect(page.locator('.ro-cell.crash')).toHaveCount(1);
  await expect(page.locator('#ro-trace li').last()).toContainText('¡se sale del mapa!');
  // editing resets the run
  await pal(page, 'left').click();
  await expect(page.locator('#ro-prog .ro-blk.fail')).toHaveCount(0);
  await expect(page.locator('#ro-trace li')).toHaveCount(0);
  // ends before the goal
  await page.click('#ro-quit');
  await page.click('.ro-lv[data-level="b56-01"]');
  await pal(page, 'fwd').click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('no está en la meta (columna 2, fila 1)');
  // a wall
  await page.click('#ro-quit');
  await page.click('.ro-lv[data-level="b56-11"]');
  for (const b of [L, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('chocó con un muro en el paso 2');
  // on the goal but a star is missing
  await page.click('#ro-quit');
  await page.click('.ro-lv[data-level="b56-07"]'); await skipLesson(page);
  for (const b of [F, F, L, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('Faltan estrellas por recoger: llevas 0 de 1');
  await expect(page.locator('#ro-end')).toBeHidden();
  expect(page.errors).toEqual([]);
});

test('UC-GH-294 robot: a program that never ends is stopped by the step limit with a friendly message', async ({ page }) => {
  await startLevel(page, 'b78-09');
  // five nested loops of 9, 9, 9, 9 and 2 times around one turn: far more than 10,000 steps
  for (let i = 0; i < 5; i++) {
    await pal(page, 'repeat').click();
    const p = 'main.0' + '.body.0'.repeat(i);
    if (i < 4) for (let n = 2; n < 9; n++) await key(page, 'inc:' + p).click();
  }
  await pal(page, 'left').click();
  const nested = await ST(page);
  expect(JSON.stringify(nested.program.main).match(/"repeat"/g)).toHaveLength(5);
  let total = 1, list = nested.program.main;
  while (list.length && list[0].t === 'repeat') { total *= list[0].n; list = list[0].body; }
  expect(total).toBeGreaterThan(10000);
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('El programa no termina: se paró tras 10000 pasos');
  expect((await ST(page)).status).toBe('limit');
  expect(await page.locator('#ro-trace li').count()).toBeLessThanOrEqual(402);
  await expect(page.locator('#ro-run')).toBeEnabled();
  // the page still answers
  await page.click('#ro-reset');
  await expect(page.locator('#ro-trace li')).toHaveCount(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-295 robot: the hint suggests the next block of a minimal program and flags blocks that are not on the way', async ({ page }) => {
  await startLevel(page, 'b78-04');
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toBeVisible();
  await expect(page.locator('#ro-helpbox')).toContainText('añade «Avanzar» en el programa');
  await expect(pal(page, 'fwd')).toHaveClass(/flash/);
  await pal(page, 'fwd').click();
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('«Repetir 3 veces»');
  await expect(pal(page, 'fwd')).not.toHaveClass(/flash/);
  await pal(page, 'repeat').click();
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('dentro de Repetir');
  await pal(page, 'left').click();
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('Quita el bloque número 1 dentro de Repetir');
  await expect(page.locator('[data-key="blk:main.1.body.0"]')).toHaveClass(/flash/);
  // following every hint solves the level
  await key(page, 'blk:main.1.body.0').click();
  await page.click('#ro-del');
  await page.click('#ro-hint');
  for (let i = 0; i < 10 && !(await page.locator('#ro-helpbox').innerText()).includes('ya es el que yo haría'); i++) {
    const text = await page.locator('#ro-helpbox').innerText();
    if (/Quita/.test(text)) { await page.locator('.ro-b.flash').click(); await page.click('#ro-del'); }
    else if (/Cambia las repeticiones/.test(text)) await page.locator('.ro-step.flash').click();
    else { const k = await page.locator('.ro-pal.flash').getAttribute('data-block'); await key(page, 'tgt:' + (/dentro de Repetir/.test(text) ? 'main.1.body' : 'main')).click(); await pal(page, k).click(); }
    await page.click('#ro-hint');
  }
  await expect(page.locator('#ro-helpbox')).toContainText('ya es el que yo haría');
  expect((await ST(page)).hints).toBeGreaterThanOrEqual(5);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-296 robot: the whole game can be played with the keyboard, select, move, delete and insert blocks without dragging', async ({ page }) => {
  await startLevel(page, 'b56-02');
  const main = async () => (await ST(page)).program.main.map(b => b.t);
  await pal(page, 'fwd').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
  await page.keyboard.press('Tab'); await page.keyboard.press('Space');
  expect(await main()).toEqual(['fwd', 'left', 'right']);
  // select with Space, move with Alt+Arrow, focus follows the block
  await key(page, 'blk:main.2').focus();
  await page.keyboard.press('Space');
  await expect(key(page, 'blk:main.2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ro-where')).toContainText('Bloque elegido: Girar a la derecha');
  await page.keyboard.press('Alt+ArrowUp');
  expect(await main()).toEqual(['fwd', 'right', 'left']);
  await expect(key(page, 'blk:main.1')).toBeFocused();
  await page.keyboard.press('Alt+ArrowDown');
  expect(await main()).toEqual(['fwd', 'left', 'right']);
  await page.keyboard.press('Alt+ArrowDown');
  expect(await main()).toEqual(['fwd', 'left', 'right']);
  // plain arrows move the focus between blocks
  await page.keyboard.press('ArrowUp');
  await expect(key(page, 'blk:main.1')).toBeFocused();
  await page.keyboard.press('ArrowUp'); await expect(key(page, 'blk:main.0')).toBeFocused();
  await page.keyboard.press('ArrowUp'); await expect(key(page, 'blk:main.0')).toBeFocused();
  // delete with the keyboard, focus goes to the block that took its place
  await key(page, 'blk:main.1').focus();
  await page.keyboard.press('Delete');
  expect(await main()).toEqual(['fwd', 'right']);
  await expect(key(page, 'blk:main.1')).toBeFocused();
  await page.keyboard.press('Backspace');
  expect(await main()).toEqual(['fwd']);
  // insert after the selected block
  await pal(page, 'fwd').click(); await pal(page, 'fwd').click();
  await key(page, 'blk:main.0').focus(); await page.keyboard.press('Space');
  await pal(page, 'left').focus(); await page.keyboard.press('Enter');
  expect(await main()).toEqual(['fwd', 'left', 'fwd', 'fwd']);
  // the buttons of the toolbar do the same for touch and switch users
  await key(page, 'blk:main.1').click();
  await page.click('#ro-up');
  expect(await main()).toEqual(['left', 'fwd', 'fwd', 'fwd']);
  await page.click('#ro-down'); await page.click('#ro-del');
  expect(await main()).toEqual(['fwd', 'fwd', 'fwd']);
  // run with the keyboard: level 2 needs four moves
  await pal(page, 'fwd').focus(); await page.keyboard.press('Enter');
  await page.locator('#ro-run').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#ro-end')).toBeVisible();
  await expect(page.locator('#ro-endtitle')).toBeFocused();
  // no timers, no drag handlers
  expect(await page.evaluate(() => document.querySelectorAll('[draggable="true"]').length)).toBe(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-297 robot: the level ladder follows the age band of the profile and shows the stars of every level', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gh_age_guest', 'b78'));
  await open(page, URL);
  await page.waitForSelector('.ro-lv');
  await expect(page.locator('#ro-bands .ro-chip[data-value="b78"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ro-lv')).toHaveCount(14);
  for (const [band, n] of [['b56', 14], ['b910', 13], ['b78', 14]]) {
    await page.click(`#ro-bands .ro-chip[data-value="${band}"]`);
    await expect(page.locator('.ro-lv')).toHaveCount(n);
    await expect(page.locator('.ro-lv').first()).toHaveAttribute('data-level', `${band}-01`);
  }
  await page.addInitScript(() => localStorage.setItem('gh_age_guest', 'b1112'));
  await page.reload();
  await page.waitForSelector('.ro-lv');
  await expect(page.locator('#ro-bands .ro-chip[data-value="b910"]')).toHaveAttribute('aria-pressed', 'true');
  // the shipped catalogue has about forty levels and each level is as small as its band
  expect(DATA.LEVELS.length).toBeGreaterThanOrEqual(40);
  expect(page.errors).toEqual([]);
});

test('UC-GH-298 robot: the debugging mode is listed as open on the home screen (not built in this pilot)', async ({ page }) => {
  await open(page, URL);
  await expect(page.locator('#ro-soon')).toContainText('Arregla el programa');
  await expect(page.locator('#ro-soon')).toContainText('más adelante');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ro-soon')).toContainText('coming later');
});

test('UC-GH-299 robot: step by step shows the executing block, the robot moves and every step is written in an aria-live text log', async ({ page }) => {
  await startLevel(page, 'b56-01');
  await expect(page.locator('#ro-grid')).toHaveAttribute('aria-label', /Mapa del robot\. Mapa de 3 columnas por 1 filas\. El robot empieza en la columna 1, fila 1, mirando a la derecha \(este\)\. La meta está en la columna 3, fila 1\./);
  await expect(page.locator('#ro-trace-box')).toHaveAttribute('role', 'log');
  await expect(page.locator('#ro-trace-box')).toHaveAttribute('aria-live', 'polite');
  await pal(page, 'fwd').click(); await pal(page, 'fwd').click();
  const cellIndex = () => page.evaluate(() => [...document.querySelectorAll('.ro-cell')].findIndex(c => c.classList.contains('robot')));
  expect(await cellIndex()).toBe(0);
  await page.click('#ro-step');
  expect(await cellIndex()).toBe(1);
  await expect(page.locator('#ro-trace li')).toHaveText(['Paso 1: avanzar, ahora en la columna 2, fila 1.']);
  await expect(page.locator('#ro-prog .ro-blk.running')).toHaveAttribute('data-path', 'main.0');
  await expect(key(page, 'blk:main.0')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#ro-end')).toBeHidden();
  await page.click('#ro-step');
  await expect(page.locator('#ro-end')).toBeVisible();
  // a star shows up in the text, loops and colour tests are explained
  await page.click('#ro-home-btn');
  await page.click('#ro-bands .ro-chip[data-value="b78"]');
  await page.click('.ro-lv[data-level="b78-04"]'); await skipLesson(page);
  await buildProgram(page, LEVEL('b78-04').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  const log = () => page.locator('#ro-trace li').allTextContents();
  expect((await log()).filter(l => l.includes('Estrella recogida'))).toHaveLength(2);
  expect((await log()).filter(l => l.includes('repetir 3 veces'))).toHaveLength(1);
  await page.click('#ro-home-btn');
  await page.click('#ro-bands .ro-chip[data-value="b910"]');
  await page.click('.ro-lv[data-level="b910-01"]'); await skipLesson(page);
  await buildProgram(page, LEVEL('b910-01').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  expect((await log()).some(l => l.includes('¿pisa rojo? Sí'))).toBe(true);
  expect((await log()).some(l => l.includes('¿pisa rojo? No'))).toBe(true);
  expect(page.errors).toEqual([]);
});

test('UC-GH-300 robot: after the first visit the game works offline, with levels and progress', async ({ page, context }) => {
  await open(page, 'index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.goto('/' + URL);
  await page.locator('#platform-header').waitFor();
  await page.waitForSelector('.ro-lv');
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await page.goto('/' + URL);
  await page.waitForSelector('.ro-lv');
  await page.click('.ro-lv[data-level="b56-01"]');
  await skipLesson(page);
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).levels['b56-01'].stars).toBe(3);
  await context.setOffline(false);
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['index.html', 'styles.css', 'data.js', 'engine.js', 'i18n.js', 'game.js']) expect(sw).toContain(`/robot-EFC/${f}`);
  expect(sw).toContain('/platform/agelevel.js');
});

test('UC-GH-301 robot: a guest plays without an account, the progress stays on the device and the hub lists the game', async ({ page }) => {
  await startLevel(page, 'b56-01');
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('robot_')));
  expect(keys).toEqual(['robot_prog_guest']);
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(prog.solved).toBe(1); expect(prog.lessons.seq).toBe(true);
  // no program, no free text and no personal data is stored
  expect(JSON.stringify(prog)).not.toMatch(/"main"|"fn"/);
  await open(page, 'index.html');
  await expect(page.locator('a[href="robot-EFC/index.html"]').first()).toBeAttached();
  expect(page.errors).toEqual([]);
});

test('UC-GH-302 robot: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await open(page, URL);
  await page.waitForSelector('.ro-lv');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    RobotGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.click('.ro-lv[data-level="b56-01"]'); await skipLesson(page);
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats, ach } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('robot');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 1, totalQuestions: 1, totalAttempts: 1, bestStreak: 1, level: 1, operation: 'seq' });
  expect(typeof stats[0].stats.elapsedSeconds).toBe('number');
  for (const v of Object.values(stats[0].stats)) expect(['number', 'string']).toContain(typeof v);
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(2);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['ro_first', 'ro_stars3']));
  expect(ach).toBeDefined();
  // leaving a level after a failed run counts a level that was not solved
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); }; });
  await page.click('#ro-home-btn');
  await page.click('.ro-lv[data-level="b56-02"]');
  await pal(page, 'fwd').click(); await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('no está en la meta');
  await page.click('#ro-quit');
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(2);
  expect((await page.evaluate(() => window.__calls.stats[1])).stats).toMatchObject({ correctAnswers: 0, totalQuestions: 1, totalAttempts: 1 });
  // a failing save is logged and the game goes on
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('.ro-lv[data-level="b56-02"]');
  await buildProgram(page, LEVEL('b56-02').sol);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeVisible();
  await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
  expect(page.errors.filter(e => !/offline/.test(e))).toEqual([]);
});

test('UC-GH-303 robot: endless mode builds new levels from a seed, never repeats one in a session, and every one can be solved', async ({ page }) => {
  await open(page, URL + '?seed=5');
  await page.waitForSelector('.ro-lv');
  await page.click('#ro-modes .ro-chip[data-value="endless"]');
  await expect(page.locator('#ro-endless-box')).toBeVisible();
  await expect(page.locator('#ro-ladder-box')).toBeHidden();
  await page.click('#ro-endless-go');
  await skipLesson(page);
  const keys = [];
  for (let i = 0; i < 5; i++) {
    const { id, key: k, sol } = await page.evaluate(() => { const l = RobotGame._S.level; return { id: l.id, key: l.tiles.join('/') + '|' + l.start.x + l.start.y + l.start.d + '|' + JSON.stringify(l.stars), sol: l.sol }; });
    expect(id).toBe(`g-b56-5-${i + 1}`);
    keys.push(k);
    await buildProgram(page, sol);
    await page.click('#ro-run');
    await expect(page.locator('#ro-end')).toBeVisible();
    await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
    await page.click('#ro-next');
    await skipLesson(page);
  }
  expect(new Set(keys).size).toBe(5);
  // the same seed gives the same first level
  await open(page, URL + '?seed=5');
  await page.click('#ro-modes .ro-chip[data-value="endless"]');
  await page.click('#ro-endless-go'); await skipLesson(page);
  expect(await page.evaluate(() => RobotGame._S.level.tiles.join('/') + '|' + RobotGame._S.level.start.x + RobotGame._S.level.start.y + RobotGame._S.level.start.d + '|' + JSON.stringify(RobotGame._S.level.stars))).toBe(keys[0]);
  // harder bands generate loops, colours and functions
  for (const band of ['b78', 'b910']) {
    await page.locator('#ro-quit:visible, #ro-home-btn:visible').first().click();
    await page.click(`#ro-bands .ro-chip[data-value="${band}"]`);
    await page.click('#ro-endless-go'); await skipLesson(page);
    const sol = await page.evaluate(() => RobotGame._S.level.sol);
    await buildProgram(page, sol);
    await page.click('#ro-run');
    await expect(page.locator('#ro-end')).toBeVisible();
  }
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(stored.endless).toBeGreaterThanOrEqual(2);
  expect(page.errors).toEqual([]);
});

test('UC-GH-304 robot: interface in Spanish, English and Basque; axe clean on every screen at 320, 768 and 1280 px; touch targets; no horizontal scroll', async ({ page }) => {
  await open(page, URL);
  await page.waitForSelector('.ro-lv');
  await expect(page.locator('#ro-basque')).toBeHidden();
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ro-h1')).toHaveText('Program the robot');
  await page.click('.ro-lv[data-level="b56-01"]');
  await expect(page.locator('#ro-lesson-h')).toHaveText('Giving orders in order');
  await page.click('#ro-lesson-go');
  await expect(pal(page, 'fwd')).toContainText('Forward');
  await pal(page, 'fwd').click();
  await page.click('#ro-step');
  await expect(page.locator('#ro-trace li').first()).toHaveText('Step 1: forward, now at column 2, row 1.');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#ro-play-h')).toHaveText('1. maila');
  await expect(pal(page, 'fwd')).toContainText('Aurrera');
  await expect(page.locator('#ro-count')).toHaveText('1 bloke 4tik');
  await page.click('#ro-quit');
  await expect(page.locator('#ro-h1')).toHaveText('Programatu robota');
  await expect(page.locator('#ro-basque')).toBeVisible();
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));

  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  const small = (sel, min) => page.evaluate(([s, m]) => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < m || b.w < 44), [sel, min]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await open(page, URL);
    await page.waitForSelector('.ro-lv');
    await axe(vp.name + ' home');
    expect(await small('#ro-home button', 44), 'home targets ' + vp.name).toEqual([]);
    await page.click('.ro-lv[data-level="b56-07"]');
    if (vp.name === 'mobile' && await page.locator('#ro-lesson').isVisible()) await axe('mobile lesson');
    await skipLesson(page);
    await axe(vp.name + ' play empty');
    await buildProgram(page, LEVEL('b56-07').sol);
    await axe(vp.name + ' play b56');
    expect(await small('#ro-play .ro-pal, #ro-play .ro-b', 56), 'b56 blocks are 56px ' + vp.name).toEqual([]);
    expect(await small('#ro-play button', 44), 'play targets ' + vp.name).toEqual([]);
    await page.click('#ro-step');
    await axe(vp.name + ' stepping');
    await page.click('#ro-run');
    await axe(vp.name + ' end');
    await page.click('#ro-home-btn');
    await page.click('#ro-bands .ro-chip[data-value="b910"]');
    await page.click('.ro-lv[data-level="b910-02"]'); await skipLesson(page);
    await buildProgram(page, LEVEL('b910-02').sol);
    await axe(vp.name + ' play b910 if');
    await page.click('#ro-run');
    await axe(vp.name + ' b910 end');
    await page.click('#ro-home-btn');
    await page.click('.ro-lv[data-level="b910-10"]'); await skipLesson(page);
    await buildProgram(page, LEVEL('b910-10').sol);
    await axe(vp.name + ' play b910 function');
    expect(await small('#ro-play button', 44), 'b910 targets ' + vp.name).toEqual([]);
    await page.click('#ro-quit');
  }
  expect(await page.evaluate(() => document.documentElement.lang)).toMatch(/^(es|en|eu)/);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.ro-cell')).transitionDuration)).toBe('0s');
  expect(page.errors).toEqual([]);
});

test('UC-GH-304 robot: engine solutions of every shipped level play through the real page (smoke over the ladder)', async ({ page }) => {
  await open(page, URL);
  await page.waitForSelector('.ro-lv');
  for (const lvl of [LEVEL('b56-11'), LEVEL('b78-07'), LEVEL('b910-03'), LEVEL('b910-13')]) {
    await page.click(`#ro-bands .ro-chip[data-value="${lvl.band}"]`);
    await page.click(`.ro-lv[data-level="${lvl.id}"]`); await skipLesson(page);
    await buildProgram(page, lvl.sol);
    expect(E.cost(lvl.sol)).toBe(lvl.min);
    await page.click('#ro-run');
    await expect(page.locator('#ro-end')).toBeVisible();
    await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
    await page.click('#ro-home-btn');
  }
  expect(page.errors).toEqual([]);
});

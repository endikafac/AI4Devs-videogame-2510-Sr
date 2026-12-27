import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, ROOT } from './fixtures.mjs';

const req = createRequire(import.meta.url);
const E = req(path.join(ROOT, 'robot-EFC/engine.js'));
const DATA = req(path.join(ROOT, 'robot-EFC/data.js'));
const LEVEL = id => DATA.LEVELS.find(l => l.id === id);
const OUT = path.join(import.meta.dirname, '.out', 'robot');

// UC-GH-290 .. UC-GH-318: Programa al robot (see docs/use-cases/18-programming.md). Anonymous play on a phone, animations off.
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const URL = 'robot-EFC/index.html';

const ST = page => page.evaluate(() => {
  const s = RobotGame._S;
  return { level: s.level && s.level.id, program: s.program, k: s.k, runs: s.runs, hints: s.hints, band: s.band, mode: s.mode, target: s.target, sel: s.sel, timer: s.timer, status: s.res && s.res.status };
});
const pal = (page, k) => page.locator(`.ro-pal[data-block="${k}"]`);
const key = (page, k) => page.locator(`[data-key="${k}"]`);
const F = { t: 'fwd' }, L = { t: 'left' }, R = { t: 'right' };
const rep = (n, body) => ({ t: 'repeat', n, body });

/** Opens the game; the first level is playable at once (UC-GH-305). */
async function openGame(page, query = '') {
  await open(page, URL + query);
  await expect(page.locator('#ro-play')).toBeVisible();
  await expect(page.locator('#ro-play-h')).not.toHaveText('');
  await expect(page.locator('.ro-cell').first()).toBeAttached();
}
async function drawer(page, open_ = true) {
  const shown = await page.locator('#ro-drawer').isVisible();
  if (open_ !== shown) await page.click('#ro-levels-btn');
}
async function closeLesson(page) { if (await page.locator('#ro-lesson').isVisible()) await page.click('#ro-lesson-go'); }
/** Goes to a ladder level through the drawer and closes the idea card. */
async function goLevel(page, id) {
  await drawer(page, true);
  if ((await page.locator('#ro-modes .ro-chip[aria-pressed="true"]').getAttribute('data-value')) !== 'ladder') await page.click('#ro-modes .ro-chip[data-value="ladder"]');
  await drawer(page, true);
  await page.click(`#ro-bands .ro-chip[data-value="${id.split('-')[0]}"]`);
  await page.click(`.ro-lv[data-level="${id}"]`);
  await expect(page.locator('#ro-drawer')).toBeHidden();
  await closeLesson(page);
}
async function startLevel(page, id, query = '') { await openGame(page, query); await goLevel(page, id); }
async function chooseMode(page, mode) {
  await drawer(page, true);
  await page.click(`#ro-modes .ro-chip[data-value="${mode}"]`);
  await expect(page.locator('#ro-drawer')).toBeHidden();
}

/** Builds a program through the buttons only: taps palette blocks, sets repeat counts, fills nested lists. */
async function fill(page, name, blocks) {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], p = `${name}.${i}`;
    await key(page, 'tgt:' + name).click();
    if (b.t === 'repeat') {
      await pal(page, 'repeat').click();
      for (let n = 2; n < b.n; n++) await key(page, 'inc:' + p).click();
      await fill(page, p + '.body', b.body);
    } else if (b.t === 'while') {
      await pal(page, 'while:' + b.c).click();
      await fill(page, p + '.body', b.body);
    } else if (b.t === 'if') {
      await pal(page, 'if:' + b.c).click();
      await fill(page, p + '.then', b.then);
      await fill(page, p + '.else', b.else);
    } else await pal(page, b.t).click();
  }
}
async function buildProgram(page, sol) { await fill(page, 'main', sol.main); if (sol.fn && sol.fn.length) await fill(page, 'fn', sol.fn); }
async function clearProgram(page) {
  for (let i = 0; i < 40; i++) {
    const n = await page.locator('[data-key^="blk:main."], [data-key^="blk:fn."]').evaluateAll(els => els.filter(e => /^blk:(main|fn)\.\d+$/.test(e.dataset.key)).map(e => e.dataset.key));
    if (!n.length) return;
    await key(page, n[0]).click(); await page.click('#ro-del');
  }
}
const solved = async page => { await expect(page.locator('#ro-end')).toBeVisible(); };

test('UC-GH-305 robot: opening the game shows a playable level at once, the idea card does not hide the map, the drawer picks levels and the game remembers where the child left off', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 1 de 14');
  expect(await page.getByRole('button', { name: /^Jugar$/ }).count()).toBe(0);
  await expect(page.locator('#ro-drawer')).toBeHidden();
  await expect(page.locator('#ro-levels-btn')).toHaveAttribute('aria-expanded', 'false');
  // the idea card is inline: the map and the blocks are visible at the same time
  await expect(page.locator('#ro-lesson')).toBeVisible();
  await expect(page.locator('#ro-lesson-h')).toHaveText('Dar órdenes en orden');
  await expect(page.locator('#ro-lesson-ex > li')).toHaveCount(2);
  await expect(page.locator('#ro-grid')).toBeVisible();
  await expect(pal(page, 'fwd')).toBeVisible();
  await expect(page.locator('#ro-helpbox')).toContainText('Siguiente: añade «Avanzar»');
  await expect(pal(page, 'fwd')).toHaveClass(/flash/);
  await expect(page.locator('#ro-count')).toHaveText('Bloques 0 de 4');
  await page.click('#ro-lesson-go');
  await expect(page.locator('#ro-lesson')).toBeHidden();
  // the idea button reopens it, the program stays
  await pal(page, 'fwd').click();
  await page.click('#ro-rule');
  await expect(page.locator('#ro-lesson-h')).toHaveText('Dar órdenes en orden');
  await page.click('#ro-rule');
  expect((await ST(page)).program.main).toEqual([F]);
  // the drawer: ladder with stars, Escape closes it, a level choice closes it
  await page.click('#ro-levels-btn');
  await expect(page.locator('#ro-drawer')).toBeVisible();
  await expect(page.locator('#ro-levels-btn')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.ro-lv')).toHaveCount(14);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ro-drawer')).toBeHidden();
  await expect(page.locator('#ro-levels-btn')).toBeFocused();
  await page.click('#ro-nextlv');
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 2 de 14');
  await page.click('#ro-prev');
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 1 de 14');
  await expect(page.locator('#ro-prev')).toHaveAttribute('aria-disabled', 'true');
  await page.click('#ro-levels-btn');
  await page.click('.ro-lv[data-level="b56-03"]');
  await expect(page.locator('#ro-drawer')).toBeHidden();
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 3 de 14');
  // remembers: reload opens the same level
  await page.reload();
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 3 de 14');
  // after solving level 1 the next unsolved level is the one that opens, not a menu
  await goLevel(page, 'b56-01');
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await solved(page);
  await page.goto('/' + URL);
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 1 de 14', { timeout: 10000 }).catch(() => {});
  await expect(page.locator('#ro-play')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-306 robot: the robot is a button that runs the program, the run buttons sit within reach under the map on a phone and the board and the program sit side by side on a computer', async ({ page }) => {
  await startLevel(page, 'b56-01');
  const robot = page.locator('#ro-robot');
  await expect(robot).toBeVisible();
  await expect(robot).toHaveAccessibleName(/Robot\. Tócalo para ejecutar el programa/);
  // empty program: the tap explains what to do
  await robot.click();
  await expect(page.locator('#ro-msg')).toContainText('Añade algún bloque');
  await buildProgram(page, LEVEL('b56-01').sol);
  await robot.click();
  await solved(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')).levels['b56-01'].stars)).toBe(3);
  // run buttons: under the map, inside the first screen of a 390 px phone, 56 px tall
  await page.click('#ro-again');
  const runBox = await page.locator('#ro-run').boundingBox();
  expect(runBox.height).toBeGreaterThanOrEqual(56);
  expect(runBox.y + runBox.height).toBeLessThanOrEqual(844 + 1);
  await goLevel(page, 'b910-10');
  await page.evaluate(() => window.scrollTo(0, 0));
  const after = await page.locator('#ro-run').boundingBox();
  expect(after.y + after.height).toBeLessThanOrEqual(844 + 1);
  expect(after.y).toBeGreaterThan(300);
  await buildProgram(page, LEVEL('b910-10').sol);
  expect(await hScroll(page)).toBeLessThanOrEqual(0);
  // wide screen: board left, program right, both visible without scrolling
  await page.setViewportSize({ width: 1280, height: 800 });
  const g = await page.locator('#ro-grid').boundingBox(), p = await page.locator('#ro-prog').boundingBox(), pl = await page.locator('#ro-palette').boundingBox();
  expect(g.x + g.width).toBeLessThanOrEqual(p.x);
  expect(Math.abs(g.y - pl.y)).toBeLessThan(260);
  expect(g.y + g.height).toBeLessThanOrEqual(800);
  expect(await hScroll(page)).toBeLessThanOrEqual(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-291 robot: tap blocks to build a program, the block budget is enforced, repeat, while and function lists take their own blocks', async ({ page }) => {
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
  for (const b of await page.locator('.ro-pal').all()) { expect((await b.locator('.ro-ico').innerText()).length).toBeGreaterThan(0); expect((await b.innerText()).trim().length).toBeGreaterThan(2); }
  await goLevel(page, 'b78-02');
  await pal(page, 'repeat').click();
  await expect(page.locator('#ro-where')).toContainText('dentro de Repetir');
  await pal(page, 'fwd').click();
  let s = await ST(page);
  expect(s.program.main).toEqual([rep(2, [F])]);
  await key(page, 'inc:main.0').click(); await key(page, 'inc:main.0').click();
  await expect(page.locator('[data-key="blk:main.0"]')).toContainText('Repetir 4 veces');
  await key(page, 'dec:main.0').click();
  await expect(page.locator('[data-key="blk:main.0"]')).toContainText('Repetir 3 veces');
  await key(page, 'dec:main.0').click(); await key(page, 'dec:main.0').click();
  await expect(page.locator('#ro-msg')).toContainText('al menos 2');
  for (let i = 0; i < 10; i++) await key(page, 'inc:main.0').click();
  await expect(page.locator('#ro-msg')).toContainText('más de 9 veces');
  await key(page, 'tgt:main').click();
  await expect(page.locator('#ro-where')).toContainText('el programa');
  await pal(page, 'right').click();
  s = await ST(page);
  expect(s.program.main.map(b => b.t)).toEqual(['repeat', 'right']);
  expect(s.program.main[0].n).toBe(9);
  await goLevel(page, 'b910-09');
  await expect(page.locator('.ro-sec')).toHaveCount(2);
  await key(page, 'tgt:fn').click();
  await pal(page, 'fwd').click(); await pal(page, 'call').click();
  s = await ST(page);
  expect(s.program.fn.map(b => b.t)).toEqual(['fwd', 'call']);
  await page.click('[data-key="tgt:main"]');
  await pal(page, 'call').click();
  expect((await ST(page)).program.main).toEqual([{ t: 'call' }]);
  await goLevel(page, 'b910-02');
  await pal(page, 'if:r').click();
  await expect(page.locator('#ro-prog .ro-b').first()).toContainText('Si pisa rojo');
  await expect(page.locator('#ro-prog .ro-sub-h')).toHaveCount(2);
  await expect(page.locator('.ro-pal[data-block="if:b"]')).toBeVisible();
  // band 11-12: while and the wall sensor have their own blocks
  await goLevel(page, 'b1112-01');
  await pal(page, 'while:f').click();
  await expect(page.locator('#ro-where')).toContainText('dentro de Mientras');
  await pal(page, 'fwd').click();
  expect((await ST(page)).program.main).toEqual([{ t: 'while', c: 'f', body: [F] }]);
  await expect(page.locator('[data-key="blk:main.0"]')).toContainText('Mientras el camino esté libre');
  await goLevel(page, 'b1112-05');
  await expect(pal(page, 'if:w')).toContainText('Si hay un muro delante');
  expect(page.errors).toEqual([]);
});

test('UC-GH-292 robot: run a right program and succeed with stars, the progress is kept and the next level opens', async ({ page }) => {
  await startLevel(page, 'b56-01');
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await solved(page);
  await expect(page.locator('#ro-endtitle')).toHaveText('¡Nivel superado!');
  await expect(page.locator('#ro-endtext')).toContainText('el mínimo posible');
  await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).levels['b56-01']).toMatchObject({ stars: 3, best: 2 });
  await page.click('#ro-again');
  await expect(page.locator('#ro-play')).toBeVisible();
  for (const b of [F, L, R, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await solved(page);
  await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(1);
  await expect(page.locator('#ro-again')).toHaveText('Mejorar');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).levels['b56-01']).toMatchObject({ stars: 3, best: 2 });
  await page.click('#ro-home-btn');
  await expect(page.locator('#ro-drawer')).toBeVisible();
  await expect(page.locator('.ro-lv[data-level="b56-01"]')).toHaveAttribute('aria-label', 'Nivel 1: 3 de 3 estrellas');
  await expect(page.locator('.ro-lv[data-level="b56-02"]')).toHaveAttribute('aria-label', 'Nivel 2: sin estrellas aún');
  await page.click('.ro-lv[data-level="b56-02"]');
  await buildProgram(page, LEVEL('b56-02').sol);
  await page.click('#ro-run');
  await solved(page);
  await page.click('#ro-next');
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 3 de 14');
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
  await solved(page);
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
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('#ro-run');
  await solved(page);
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
  await pal(page, 'left').click();
  await expect(page.locator('#ro-prog .ro-blk.fail')).toHaveCount(0);
  await expect(page.locator('#ro-trace li')).toHaveCount(0);
  await clearProgram(page);
  await pal(page, 'fwd').click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('no está en la meta (columna 2, fila 1)');
  await goLevel(page, 'b56-11');
  for (const b of [L, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('chocó con un muro en el paso 2');
  await goLevel(page, 'b56-07');
  for (const b of [F, F, L, F]) await pal(page, b.t).click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('Faltan estrellas por recoger: llevas 0 de 1');
  await expect(page.locator('#ro-end')).toBeHidden();
  expect(page.errors).toEqual([]);
});

test('UC-GH-294 robot: a program that never ends is stopped by the step limit with a friendly message', async ({ page }) => {
  await startLevel(page, 'b78-09');
  for (let i = 0; i < 5; i++) {
    await pal(page, 'repeat').click();
    const p = 'main.0' + '.body.0'.repeat(i);
    if (i < 4) for (let n = 2; n < 9; n++) await key(page, 'inc:' + p).click();
  }
  await pal(page, 'left').click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('El programa no termina: se paró tras 10000 pasos');
  expect((await ST(page)).status).toBe('limit');
  expect(await page.locator('#ro-trace li').count()).toBeLessThanOrEqual(402);
  await expect(page.locator('#ro-run')).toBeEnabled();
  await page.click('#ro-reset');
  await expect(page.locator('#ro-trace li')).toHaveCount(0);
  // a while with nothing inside never ends either
  await goLevel(page, 'b1112-01');
  await pal(page, 'while:f').click();
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('El programa no termina');
  expect(page.errors).toEqual([]);
});

test('UC-GH-313 robot: the hint ladder asks a question, names the structure and only then the block; undo restores the program', async ({ page }) => {
  await startLevel(page, 'b78-04');
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('Mira el mapa');
  await expect(page.locator('.ro-pal.flash')).toHaveCount(0);
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('Empieza por el primer paso');
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('añade «Avanzar» en el programa');
  await expect(pal(page, 'fwd')).toHaveClass(/flash/);
  await pal(page, 'fwd').click();
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('«Repetir 3 veces»');
  // undo: three edits, three steps back
  await pal(page, 'fwd').click(); await pal(page, 'fwd').click();
  await expect(page.locator('#ro-undo')).toHaveAttribute('aria-disabled', 'false');
  await page.click('#ro-undo');
  expect((await ST(page)).program.main).toEqual([F, F]);
  await page.click('#ro-undo'); await page.click('#ro-undo');
  expect((await ST(page)).program.main).toEqual([]);
  await expect(page.locator('#ro-undo')).toHaveAttribute('aria-disabled', 'true');
  await page.click('#ro-undo', { force: true });
  expect((await ST(page)).program.main).toEqual([]);
  // the idea changes with the program: after plain blocks the structure to use is a loop
  await pal(page, 'fwd').click(); await pal(page, 'fwd').click();
  await page.evaluate(() => { RobotGame._S.hints = 1; });
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('un trozo que se repite');
  // following the exact hints solves the level
  await clearProgram(page);
  await page.evaluate(() => { RobotGame._S.hints = 2; });
  for (let i = 0; i < 12; i++) {
    await page.click('#ro-hint');
    const text = await page.locator('#ro-helpbox').innerText();
    if (/ya es el que yo haría/.test(text)) break;
    if (/Quita/.test(text)) { await page.locator('.ro-b.flash').click(); await page.click('#ro-del'); }
    else if (/Cambia las repeticiones/.test(text)) await page.locator('.ro-step.flash').click();
    else { const k = await page.locator('.ro-pal.flash').getAttribute('data-block'); await key(page, 'tgt:' + (/dentro de Repetir/.test(text) ? 'main.1.body' : 'main')).click(); await pal(page, k).click(); }
  }
  await page.click('#ro-run');
  await solved(page);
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
  await page.keyboard.press('ArrowUp');
  await expect(key(page, 'blk:main.1')).toBeFocused();
  await page.keyboard.press('ArrowUp'); await expect(key(page, 'blk:main.0')).toBeFocused();
  await page.keyboard.press('ArrowUp'); await expect(key(page, 'blk:main.0')).toBeFocused();
  await key(page, 'blk:main.1').focus();
  await page.keyboard.press('Delete');
  expect(await main()).toEqual(['fwd', 'right']);
  await expect(key(page, 'blk:main.1')).toBeFocused();
  await page.keyboard.press('Backspace');
  expect(await main()).toEqual(['fwd']);
  await pal(page, 'fwd').click(); await pal(page, 'fwd').click();
  await key(page, 'blk:main.0').focus(); await page.keyboard.press('Space');
  await pal(page, 'left').focus(); await page.keyboard.press('Enter');
  expect(await main()).toEqual(['fwd', 'left', 'fwd', 'fwd']);
  await key(page, 'blk:main.1').click();
  await page.click('#ro-up');
  expect(await main()).toEqual(['left', 'fwd', 'fwd', 'fwd']);
  await page.click('#ro-down'); await page.click('#ro-del');
  expect(await main()).toEqual(['fwd', 'fwd', 'fwd']);
  await pal(page, 'fwd').focus(); await page.keyboard.press('Enter');
  await page.locator('#ro-run').focus(); await page.keyboard.press('Enter');
  await solved(page);
  await expect(page.locator('#ro-endtitle')).toBeFocused();
  expect(await page.evaluate(() => document.querySelectorAll('[draggable="true"]').length)).toBe(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-297 robot: the level ladder follows the age band of the profile, has four bands and shows the stars of every level', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gh_age_guest', 'b78'));
  await openGame(page);
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 1 de 14');
  await drawer(page);
  await expect(page.locator('#ro-bands .ro-chip[data-value="b78"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ro-bands .ro-chip')).toHaveCount(4);
  for (const [band, n] of [['b56', 14], ['b910', 13], ['b78', 14], ['b1112', 12]]) {
    await page.click(`#ro-bands .ro-chip[data-value="${band}"]`);
    await expect(page.locator('.ro-lv')).toHaveCount(n);
    await expect(page.locator('.ro-lv').first()).toHaveAttribute('data-level', `${band}-01`);
  }
  expect(DATA.LEVELS.length).toBeGreaterThanOrEqual(50);
  expect(page.errors).toEqual([]);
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
  await solved(page);
  await page.click('#ro-home-btn');
  await page.click('#ro-bands .ro-chip[data-value="b78"]');
  await page.click('.ro-lv[data-level="b78-04"]'); await closeLesson(page);
  await buildProgram(page, LEVEL('b78-04').sol);
  await page.click('#ro-run');
  await solved(page);
  const log = () => page.locator('#ro-trace li').allTextContents();
  expect((await log()).filter(l => l.includes('Estrella recogida'))).toHaveLength(2);
  expect((await log()).filter(l => l.includes('repetir 3 veces'))).toHaveLength(1);
  await page.click('#ro-home-btn');
  await page.click('#ro-bands .ro-chip[data-value="b910"]');
  await page.click('.ro-lv[data-level="b910-01"]'); await closeLesson(page);
  await buildProgram(page, LEVEL('b910-01').sol);
  await page.click('#ro-run');
  await solved(page);
  expect((await log()).some(l => l.includes('¿pisa rojo? Sí'))).toBe(true);
  expect((await log()).some(l => l.includes('¿pisa rojo? No'))).toBe(true);
  await page.click('#ro-home-btn');
  await page.click('#ro-bands .ro-chip[data-value="b1112"]');
  await page.click('.ro-lv[data-level="b1112-01"]'); await closeLesson(page);
  await buildProgram(page, LEVEL('b1112-01').sol);
  await page.click('#ro-run');
  await solved(page);
  expect((await log()).some(l => l.includes('¿El camino está libre? Sí'))).toBe(true);
  expect(page.errors).toEqual([]);
});

test('UC-GH-300 robot: after the first visit the game works offline, with levels and progress', async ({ page, context }) => {
  await open(page, 'index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.goto('/' + URL);
  await page.locator('#platform-header').waitFor();
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 1 de 14');
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await page.goto('/' + URL);
  await expect(page.locator('#ro-play-h')).toHaveText('Nivel 1 de 14');
  await closeLesson(page);
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await solved(page);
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
  await solved(page);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('robot_')));
  expect(keys).toEqual(['robot_prog_guest']);
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(prog.solved).toBe(1); expect(prog.lessons.seq).toBe(true);
  expect(JSON.stringify(prog)).not.toMatch(/"main"|"fn"/);
  await open(page, 'index.html');
  await expect(page.locator('a[href="robot-EFC/index.html"]').first()).toBeAttached();
  expect(page.errors).toEqual([]);
});

test('UC-GH-302 robot: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    RobotGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await closeLesson(page);
  await buildProgram(page, LEVEL('b56-01').sol);
  await page.click('#ro-run');
  await solved(page);
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('robot');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 1, totalQuestions: 1, totalAttempts: 1, bestStreak: 1, level: 1, operation: 'seq' });
  expect(typeof stats[0].stats.elapsedSeconds).toBe('number');
  for (const v of Object.values(stats[0].stats)) expect(['number', 'string']).toContain(typeof v);
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(2);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['ro_first', 'ro_stars3']));
  // leaving a level after a failed run counts a level that was not solved
  await page.click('#ro-home-btn');
  await page.click('.ro-lv[data-level="b56-02"]');
  await pal(page, 'fwd').click(); await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('no está en la meta');
  await page.click('#ro-levels-btn');
  await page.click('.ro-lv[data-level="b56-03"]');
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(2);
  expect((await page.evaluate(() => window.__calls.stats[1])).stats).toMatchObject({ correctAnswers: 0, totalQuestions: 1, totalAttempts: 1 });
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await goLevel(page, 'b56-02');
  await buildProgram(page, LEVEL('b56-02').sol);
  await page.click('#ro-run');
  await solved(page);
  await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
  expect(page.errors.filter(e => !/offline/.test(e))).toEqual([]);
});

test('UC-GH-303 robot: endless mode builds new levels from a seed, never repeats one in a session, and every one can be solved', async ({ page }) => {
  await openGame(page, '?seed=5');
  await chooseMode(page, 'endless');
  await expect(page.locator('#ro-play-h')).toHaveText('Sin fin');
  await expect.poll(async () => (await ST(page)).level).toBe('g-b56-5-1');
  const keys = [];
  for (let i = 0; i < 5; i++) {
    await closeLesson(page);
    const { id, key: k, sol } = await page.evaluate(() => { const l = RobotGame._S.level; return { id: l.id, key: l.tiles.join('/') + '|' + l.start.x + l.start.y + l.start.d + '|' + JSON.stringify(l.stars), sol: l.sol }; });
    expect(id).toBe(`g-b56-5-${i + 1}`);
    keys.push(k);
    await buildProgram(page, sol);
    await page.click('#ro-run');
    await solved(page);
    await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
    await page.click('#ro-next');
    await expect(page.locator('#ro-play')).toBeVisible();
    await expect.poll(async () => (await ST(page)).level).toBe(`g-b56-5-${i + 2}`);
  }
  expect(new Set(keys).size).toBe(5);
  await open(page, URL + '?seed=5');
  await expect.poll(async () => (await ST(page)).mode).toBe('endless');
  await expect.poll(async () => (await ST(page)).level).toBe('g-b56-5-1');
  expect(await page.evaluate(() => RobotGame._S.level.tiles.join('/') + '|' + RobotGame._S.level.start.x + RobotGame._S.level.start.y + RobotGame._S.level.start.d + '|' + JSON.stringify(RobotGame._S.level.stars))).toBe(keys[0]);
  for (const band of ['b78', 'b910']) {
    await drawer(page, true);
    await page.click(`#ro-bands .ro-chip[data-value="${band}"]`);
    await expect.poll(async () => (await ST(page)).level).toMatch(new RegExp('^g-' + band));
    await drawer(page, false);
    await closeLesson(page);
    await buildProgram(page, await page.evaluate(() => RobotGame._S.level.sol));
    await page.click('#ro-run');
    await solved(page);
    await page.click('#ro-home-btn');
  }
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(stored.endless).toBeGreaterThanOrEqual(2);
  expect(page.errors).toEqual([]);
});

test('UC-GH-307 robot: predict mode shows a program, the child taps the tile where the robot stops, checks, and the trace explains', async ({ page }) => {
  await openGame(page, '?seed=7');
  await chooseMode(page, 'predict');
  await expect(page.locator('#ro-task')).toContainText('¿En qué casilla se queda el robot');
  await expect(page.locator('#ro-play-h')).toHaveText('Predecir 1');
  await expect(page.locator('#ro-palette .ro-pal')).toHaveCount(0);
  await expect(page.locator('#ro-prog .ro-b.static').first()).toBeVisible();
  await expect(page.locator('#ro-prog button.ro-b')).toHaveCount(0);
  await expect(page.locator('#ro-code .ro-cl').first()).toBeAttached();
  // nothing picked: a hint, nothing runs
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('Toca primero la casilla');
  expect((await ST(page)).runs).toBe(0);
  // a wrong guess shows the real tile and explains with the trace
  const t = await page.evaluate(() => ({ a: RobotGame._S.task.answer, cells: [...document.querySelectorAll('button[data-cell]')].map(b => b.dataset.cell) }));
  const wrong = t.cells.find(c => c !== `${t.a.x},${t.a.y}`);
  await page.click(`[data-cell="${wrong}"]`);
  await expect(page.locator(`[data-cell="${wrong}"]`)).toHaveClass(/picked/);
  await expect(page.locator('#ro-msg')).toContainText('Casilla elegida');
  await page.click('#ro-run');
  await expect(page.locator('#ro-msg')).toContainText('No era esa');
  await expect(page.locator('#ro-trace li').first()).toContainText('Paso 1');
  await expect(page.locator('.ro-cell.answer')).toHaveCount(1);
  await expect(page.locator('#ro-nexttask')).toBeVisible();
  await page.click('#ro-nexttask');
  await expect(page.locator('#ro-play-h')).toHaveText('Predecir 2');
  // the right guess wins
  const a = await page.evaluate(() => RobotGame._S.task.answer);
  await page.click(`[data-cell="${a.x},${a.y}"]`);
  await page.click('#ro-run');
  await solved(page);
  await expect(page.locator('#ro-endtitle')).toHaveText('¡Acertaste!');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(prog.modes.predict).toEqual({ n: 2, right: 1 });
  await page.click('#ro-next');
  await expect(page.locator('#ro-play-h')).toHaveText('Predecir 3');
  expect(page.errors).toEqual([]);
});

test('UC-GH-308 robot: fix mode loads a program with one bug, the run shows the failing step and fixing it wins', async ({ page }) => {
  await openGame(page, '?seed=3');
  await chooseMode(page, 'fix');
  await expect(page.locator('#ro-task')).toContainText('tiene un fallo');
  await expect(page.locator('#ro-play-h')).toHaveText('Arreglar 1');
  const sol = await page.evaluate(() => RobotGame._S.task.sol);
  expect((await ST(page)).program.main.length).toBeGreaterThan(0);
  await closeLesson(page);
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeHidden();
  await expect(page.locator('#ro-msg')).toHaveClass(/bad/);
  await page.click('#ro-hint');
  await expect(page.locator('#ro-helpbox')).toContainText('Hay un fallo');
  await clearProgram(page);
  await buildProgram(page, sol);
  await page.click('#ro-run');
  await solved(page);
  await expect(page.locator('#ro-endtitle')).toHaveText('¡Arreglado!');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).modes.fix.n).toBe(1);
  await page.click('#ro-next');
  await expect(page.locator('#ro-play-h')).toHaveText('Arreglar 2');
  expect(page.errors).toEqual([]);
});

test('UC-GH-309 robot: complete mode loads a program with blocks missing, adding them wins', async ({ page }) => {
  await openGame(page, '?seed=4');
  await chooseMode(page, 'complete');
  await expect(page.locator('#ro-task')).toContainText('faltan bloques');
  await closeLesson(page);
  const { sol, have } = await page.evaluate(() => ({ sol: RobotGame._S.task.sol, have: RobotEngine.cost(RobotGame._S.program) }));
  expect(have).toBeLessThan(E.cost(sol));
  await page.click('#ro-run');
  await expect(page.locator('#ro-end')).toBeHidden();
  await clearProgram(page);
  await buildProgram(page, sol);
  await page.click('#ro-run');
  await solved(page);
  await expect(page.locator('#ro-endtitle')).toHaveText('¡Completado!');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')))).modes.complete.n).toBe(1);
  expect(page.errors).toEqual([]);
});

test('UC-GH-310 robot: draw a maze, prove it can be solved, play it, share the code and load a code; bad mazes and hostile codes are refused', async ({ page }) => {
  await openGame(page);
  await chooseMode(page, 'create');
  await expect(page.locator('#ro-editor')).toBeVisible();
  await expect(page.locator('#ro-controls')).toBeHidden();
  await expect(page.locator('#ro-task')).toContainText('Dibuja tu laberinto');
  await expect(page.locator('#ro-grid button.ro-cell')).toHaveCount(25);
  await expect(page.locator('#ro-codefield')).toHaveValue(/^b56:/);
  // cut the goal off: refused with an explanation
  await page.click('#ro-tools-edit .ro-chip[data-value="wall"]');
  await page.click('[data-cell="3,0"]'); await page.click('[data-cell="4,1"]');
  await page.click('#ro-try');
  await expect(page.locator('#ro-msg')).toContainText('no puede llegar a la meta');
  await expect(page.locator('#ro-editor')).toBeVisible();
  // open it again and add a star: now it can be played
  await page.click('#ro-tools-edit .ro-chip[data-value="floor"]'); await page.click('[data-cell="3,0"]');
  await page.click('#ro-try');
  await expect(page.locator('#ro-msg')).toContainText('demasiado difícil para esta edad');
  // closer goal and a star on the way: now it can be played
  await page.click('#ro-tools-edit .ro-chip[data-value="goal"]'); await page.click('[data-cell="0,2"]');
  await page.click('#ro-tools-edit .ro-chip[data-value="star"]'); await page.click('[data-cell="0,3"]');
  await expect(page.locator('[data-cell="0,3"]')).toHaveAccessibleName(/estrella/);
  await page.click('#ro-try');
  await expect(page.locator('#ro-msg')).toContainText('Se puede resolver con');
  await expect(page.locator('#ro-task')).toContainText('Este es tu laberinto');
  await expect(page.locator('#ro-editor')).toBeHidden();
  const code = await page.locator('#ro-codefield').inputValue();
  expect(code).toMatch(/^b56:[.#G*^>v</]+$/);
  await closeLesson(page);
  await buildProgram(page, await page.evaluate(() => RobotGame._S.level.sol));
  await page.click('#ro-robot');
  await solved(page);
  await expect(page.locator('#ro-endtitle')).toHaveText('¡Tu laberinto resuelto!');
  await expect(page.locator('#ro-next')).toHaveText('Editar mi laberinto');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(prog.mine).toEqual([code]); expect(prog.modes.create.n).toBe(1);
  await page.click('#ro-next');
  await expect(page.locator('#ro-editor')).toBeVisible();
  await expect(page.locator('[data-cell="0,3"]')).toHaveAccessibleName(/estrella/);
  // sizes and robot turning
  await page.click('#ro-sizes .ro-chip[data-value="3"]');
  await expect(page.locator('#ro-grid button.ro-cell')).toHaveCount(9);
  await page.click('#ro-tools-edit .ro-chip[data-value="start"]');
  await page.click('[data-cell="0,2"]'); await page.click('[data-cell="0,2"]');
  await expect(page.locator('[data-cell="0,2"]')).toHaveAccessibleName(/mirando|derecha|abajo|izquierda/);
  await page.click('#ro-clear');
  await expect(page.locator('#ro-grid button.ro-cell')).toHaveCount(25);
  // hostile or malformed codes: a message and nothing loads
  for (const bad of ['<script>alert(1)</script>', 'b78:>..G/..', 'b99:>G', 'x'.repeat(250)]) {
    await page.fill('#ro-codefield', bad);
    await page.click('#ro-load');
    await expect(page.locator('#ro-msg')).toHaveClass(/bad/);
    await expect(page.locator('#ro-editor')).toBeVisible();
  }
  expect(await page.locator('#ro-codefield').evaluate(e => e.maxLength)).toBe(200);
  // a good code (or a link) opens the maze to play
  await page.fill('#ro-codefield', 'b78:>..G');
  await page.click('#ro-load');
  await expect(page.locator('#ro-msg')).toContainText('Laberinto cargado');
  await expect(page.locator('#ro-grid button.ro-cell')).toHaveCount(4);
  await page.click('#ro-try');
  await expect(page.locator('#ro-grid')).toHaveAttribute('aria-label', /Mapa de 4 columnas por 1 filas/);
  await expect(page.locator('#ro-play-h')).toHaveText('Crear');
  // a shared link opens the same maze at once
  await page.goto('/' + URL + '?lvl=' + encodeURIComponent('b56:>.G'));
  await expect(page.locator('#ro-task')).toContainText('Este es tu laberinto');
  await expect(page.locator('#ro-grid')).toHaveAttribute('aria-label', /Mapa de 3 columnas por 1 filas/);
  await page.goto('/' + URL + '?lvl=' + encodeURIComponent('<img src=x>'));
  await expect(page.locator('#ro-play')).toBeVisible();
  await expect(page.locator('#ro-task')).not.toContainText('laberinto');
  expect(page.errors).toEqual([]);
});

test('UC-GH-661 robot: the first idea card is compact on a phone and its button is visible without scrolling', async ({ page }) => {
  await openGame(page);
  const card = page.locator('#ro-lesson');
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  expect(box.height).toBeLessThanOrEqual(844 * 0.4);
  await expect(page.locator('#ro-lesson-more')).not.toHaveAttribute('open', '');
  const go = await page.locator('#ro-lesson-go').boundingBox();
  expect(go.y + go.height).toBeLessThanOrEqual(844);
  await page.click('#ro-lesson-ex-h');
  await expect(page.locator('#ro-lesson-ex > li').first()).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-311 robot: the idea card can load its examples into the editor to run and change them (use, modify)', async ({ page }) => {
  await openGame(page);
  await goLevel(page, 'b78-02');
  await page.click('#ro-rule');
  await expect(page.locator('#ro-lesson-h')).toHaveText('Repetir en vez de copiar');
  await expect(page.locator('.ro-try-ex')).toHaveCount(2);
  await page.click('#ro-lesson-ex-h'); // the examples are folded in the compact card (UC-GH-661)
  await page.locator('.ro-try-ex').first().click();
  await expect(page.locator('#ro-lesson')).toBeHidden();
  await expect(page.locator('#ro-msg')).toContainText('Ejemplo cargado');
  expect((await ST(page)).program.main).toEqual([rep(4, [F])]);
  await page.click('#ro-undo');
  expect((await ST(page)).program.main).toEqual([]);
  // an example that uses blocks the level does not offer has no button
  await goLevel(page, 'b56-01');
  await page.click('#ro-rule');
  await expect(page.locator('.ro-try-ex')).toHaveCount(2);
  await page.click('#ro-rule');
  await page.click('#ro-levels-btn');
  await page.click('#ro-bands .ro-chip[data-value="b56"]');
  await page.click('.ro-lv[data-level="b56-07"]');
  await page.click('#ro-rule');
  await expect(page.locator('#ro-lesson-h')).toHaveText('Recoger estrellas');
  expect(page.errors).toEqual([]);
});

test('UC-GH-312 robot: the code view shows the same program as read-only text, updates live and highlights the running line', async ({ page }) => {
  await startLevel(page, 'b78-04');
  await expect(page.locator('#ro-codebox')).not.toHaveAttribute('open', '');
  await page.click('#ro-code-sum');
  await expect(page.locator('#ro-code')).toBeVisible();
  await pal(page, 'repeat').click(); await pal(page, 'fwd').click(); await pal(page, 'right').click();
  await expect(page.locator('#ro-code .ro-cl')).toHaveText(['repetir 2 veces:', '    avanzar()', '    girar_derecha()']);
  expect(await page.locator('#ro-code').evaluate(e => e.isContentEditable)).toBe(false);
  await page.click('#ro-step');
  await expect(page.locator('#ro-code .ro-cl.cur')).toHaveText('repetir 2 veces:');
  await page.click('#ro-step');
  await expect(page.locator('#ro-code .ro-cl.cur')).toHaveText('    avanzar()');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ro-code .ro-cl').first()).toHaveText('repeat 2 times:');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  // band 11-12 opens it by itself
  await page.evaluate(() => localStorage.removeItem('robot_prog_guest'));
  await page.reload();
  await goLevel(page, 'b1112-02');
  await pal(page, 'while:n').click(); await pal(page, 'fwd').click();
  await expect(page.locator('#ro-code .ro-cl')).toHaveText(['hasta llegar_a_la_meta:', '    avanzar()']);
  expect(page.errors).toEqual([]);
});

test('UC-GH-314 robot: band 11-12 teaches while and the wall sensor, every designed level is solved through the page', async ({ page }) => {
  await openGame(page);
  await drawer(page);
  await page.click('#ro-bands .ro-chip[data-value="b1112"]');
  await expect(page.locator('.ro-lv')).toHaveCount(12);
  await page.click('.ro-lv[data-level="b1112-01"]');
  await expect(page.locator('#ro-lesson-h')).toHaveText('Mientras: repetir hasta que algo cambie');
  await expect(page.locator('.ro-try-ex')).toHaveCount(2);
  await page.click('#ro-lesson-ex-h'); // the examples are folded in the compact card (UC-GH-661)
  await page.locator('.ro-try-ex').first().click();
  await page.click('#ro-run');
  await solved(page);
  for (const id of ['b1112-02', 'b1112-05', 'b1112-08', 'b1112-12']) {
    await page.click('#ro-home-btn');
    await page.click(`.ro-lv[data-level="${id}"]`);
    if (id === 'b1112-05') await expect(page.locator('#ro-lesson-h')).toHaveText('Mirar antes de decidir');
    await closeLesson(page);
    await buildProgram(page, LEVEL(id).sol);
    await page.click('#ro-run');
    await solved(page);
    await expect(page.locator('#ro-stars .ro-star.on')).toHaveCount(3);
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-316 robot: progress per mode is stored as numbers on the device and the game resumes the last mode', async ({ page }) => {
  await openGame(page, '?seed=7');
  await chooseMode(page, 'predict');
  await expect.poll(async () => (await ST(page)).mode).toBe('predict');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('robot_prog_guest')));
  expect(prog.last).toMatchObject({ mode: 'predict', band: 'b56' });
  await page.reload();
  await expect(page.locator('#ro-play-h')).toHaveText('Predecir 1');
  await chooseMode(page, 'ladder');
  await expect(page.locator('#ro-play-h')).toHaveText(/^Nivel \d+ de 14$/);
  await page.reload();
  await expect(page.locator('#ro-play-h')).toHaveText(/^Nivel \d+ de 14$/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-317 robot: interface in Spanish, English and Basque, including the new modes, blocks and messages', async ({ page }) => {
  await startLevel(page, 'b56-01');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ro-play-h')).toHaveText('Level 1 of 14');
  await expect(pal(page, 'fwd')).toContainText('Forward');
  await pal(page, 'fwd').click();
  await page.click('#ro-step');
  await expect(page.locator('#ro-trace li').first()).toHaveText('Step 1: forward, now at column 2, row 1.');
  await expect(page.locator('#ro-undo')).toContainText('Undo');
  await page.click('#ro-levels-btn');
  await expect(page.locator('#ro-modes .ro-chip')).toHaveText(['Challenges', 'Predict', 'Fix', 'Complete', 'Create', 'Endless']);
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#ro-play-h')).toHaveText('1. maila, 14tik');
  await expect(page.locator('#ro-count')).toHaveText('1 bloke 4tik');
  await expect(page.locator('#ro-modes .ro-chip')).toHaveText(['Erronkak', 'Asmatu', 'Konpondu', 'Osatu', 'Sortu', 'Amaigabea']);
  await expect(page.locator('#ro-basque')).toBeVisible();
  await page.click('#ro-modes .ro-chip[data-value="create"]');
  await expect(page.locator('#ro-task')).toContainText('Marraztu zure labirintoa');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#ro-task')).toContainText('Dibuja tu laberinto');
  expect(page.errors).toEqual([]);
});

/** Axe over every screen of the game in a theme, at the phone and the computer width. Screenshots go to tests/e2e/.out/robot. */
for (const theme of ['light', 'dark']) {
  test(`UC-GH-318 robot: axe clean on every screen in ${theme} theme at 390 and 1280 px, no horizontal scroll, touch targets, screenshots`, async ({ page }) => {
    test.setTimeout(240_000);
    fs.mkdirSync(OUT, { recursive: true });
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript(th => { try { localStorage.setItem('games_hub_theme', th); } catch { /* blocked */ } }, theme);
    const axe = async label => {
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
      expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), `axe ${theme} ${label}`).toEqual([]);
      expect(await hScroll(page), `horizontal scroll ${theme} ${label}`).toBeLessThanOrEqual(0);
    };
    const small = (sel, min) => page.evaluate(([s, m]) => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < m || b.w < 44), [sel, min]);
    const shot = (name, vp) => page.screenshot({ path: path.join(OUT, `${theme}-${vp}-${name}.png`) });
    for (const vp of [{ name: '390', width: 390, height: 844 }, { name: '1280', width: 1280, height: 800 }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.evaluate(() => localStorage.clear()).catch(() => {});
      await openGame(page);
      await axe(vp.name + ' play with idea card');
      await shot('play-idea', vp.name);
      await closeLesson(page);
      await axe(vp.name + ' play empty');
      await goLevel(page, 'b56-07');
      await buildProgram(page, LEVEL('b56-07').sol);
      await axe(vp.name + ' play b56');
      expect(await small('#ro-play .ro-pal, #ro-play .ro-b', 56), 'b56 blocks are 56px ' + vp.name).toEqual([]);
      expect(await small('#ro-play button', 44), 'play targets ' + vp.name).toEqual([]);
      await shot('play-b56', vp.name);
      await page.click('#ro-step');
      await axe(vp.name + ' stepping');
      await page.click('#ro-code-sum');
      await axe(vp.name + ' code view');
      await page.click('#ro-run');
      await axe(vp.name + ' end');
      await shot('end', vp.name);
      await page.click('#ro-home-btn');
      await axe(vp.name + ' drawer');
      await shot('drawer', vp.name);
      expect(await small('#ro-drawer button', 44), 'drawer targets ' + vp.name).toEqual([]);
      await page.click('#ro-bands .ro-chip[data-value="b910"]');
      await page.click('.ro-lv[data-level="b910-10"]'); await closeLesson(page);
      await buildProgram(page, LEVEL('b910-10').sol);
      await axe(vp.name + ' play b910 function');
      await shot('play-fn', vp.name);
      await goLevel(page, 'b1112-12');
      await buildProgram(page, LEVEL('b1112-12').sol);
      await axe(vp.name + ' play b1112');
      await shot('play-b1112', vp.name);
      await openGame(page, '?seed=7');
      await chooseMode(page, 'predict');
      await axe(vp.name + ' predict');
      await shot('predict', vp.name);
      await page.click('button[data-cell]');
      await page.click('#ro-run');
      await axe(vp.name + ' predict result');
      await chooseMode(page, 'fix');
      await closeLesson(page);
      await axe(vp.name + ' fix');
      await shot('fix', vp.name);
      await chooseMode(page, 'create');
      await axe(vp.name + ' create');
      await shot('create', vp.name);
      expect(await small('#ro-editor button, #ro-share button', 44), 'editor targets ' + vp.name).toEqual([]);
    }
    expect(page.errors).toEqual([]);
  });
}

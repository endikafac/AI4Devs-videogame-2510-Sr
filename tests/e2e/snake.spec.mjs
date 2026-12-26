import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test, expect, open, hScroll, ROOT } from './fixtures.mjs';

const req = createRequire(import.meta.url);
const E = req(path.join(ROOT, 'snake-EHS/engine.js'));
const SHOTS = path.join(import.meta.dirname, '.out', 'snake-shots');

// UC-GH-600 .. UC-GH-620: Snake (see docs/use-cases/24-snake.md). The clock is stopped with ?manual=1 where a test needs exact moves
// (SnakeGame._step(n) advances n ticks); the real clock is used by the pause test.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'snake-EHS/index.html';
const KEY = 'snake_prog_guest';
const ST = page => page.evaluate(() => {
  const s = SnakeGame._S, g = s.g;
  return { status: g.status, score: g.score, lives: g.lives, level: g.level, dir: g.dir, head: g.snake[0], len: g.snake.length, items: g.items, obstacles: g.obstacles, total: g.total, grow: g.grow,
    effects: g.effects, queue: g.queue, mode: g.mode, variant: g.variant, question: g.question, word: g.word, paused: s.paused, ended: s.ended, elapsed: g.elapsedMs, ticks: g.ticks, cols: g.cols, wrong: g.wrong, reason: g.reason };
});
/** Runs `fn(g, arg)` against the live game state (a plain object) and redraws. */
const mut = (page, fn, arg) => page.evaluate(([src, a]) => { const g = SnakeGame._S.g; (new Function('g', 'a', `return (${src})(g, a)`))(g, a); SnakeGame._render(); }, [fn.toString(), arg]);
const step = (page, n = 1) => page.evaluate(k => SnakeGame._step(k), n);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const live = page => page.locator('#sn-live');
async function start(page, { seed = 5, mode, variant, manual = true } = {}) {
  await open(page, `${URL}?seed=${seed}${manual ? '&manual=1' : ''}`);
  await page.waitForSelector('#sn-c');
  if (mode) await page.click(`#sn-modes .sn-chip[data-value="${mode}"]`);
  if (variant) await page.click(`#sn-variants .sn-chip[data-value="${variant}"]`);
}
/** A clean board: snake of three cells heading `dir` with the head at (x, y), the given items and rocks, playing. */
const clean = (page, { x = 5, y = 5, dir = 'right', items = [], obstacles = [] } = {}) => mut(page, (g, a) => {
  const d = { right: [-1, 0], left: [1, 0], up: [0, 1], down: [0, -1] }[a.dir];
  g.snake = [0, 1, 2].map(i => ({ x: a.x + d[0] * i, y: a.y + d[1] * i })); g.dir = a.dir; g.queue = []; g.items = a.items; g.obstacles = a.obstacles; g.status = 'playing';
}, { x, y, dir, items, obstacles });
const apple = (x, y) => ({ kind: 'apple', x, y });
const sizes = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }), sel);
const swipe = async (page, from, to) => {
  const cdp = await page.context().newCDPSession(page), send = k => cdp.send('Input.dispatchTouchEvent', k);
  await send({ type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= 4; i++) await send({ type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * i / 4, y: from[1] + (to[1] - from[1]) * i / 4 }] });
  await send({ type: 'touchEnd', touchPoints: [] }); await cdp.detach();
};
const boardBox = page => page.locator('#sn-c').boundingBox();

test.describe('touch', () => {
  test.use({ hasTouch: true });
  test('UC-GH-602 swipes on the board turn the snake, a small move is a tap, a tap starts a ready game', async ({ page }) => {
    await start(page);
    const b = await boardBox(page), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    expect((await ST(page)).status).toBe('ready');
    await swipe(page, [cx, cy], [cx + 8, cy]); // a tiny move is a tap: it starts without turning
    expect((await ST(page)).status).toBe('playing'); await expect(page.locator('#sn-ready')).toBeEmpty();
    expect((await ST(page)).dir).toBe('right');
    await clean(page, { x: 8, y: 8 });
    await swipe(page, [cx, cy], [cx, cy - 80]); await step(page, 1); expect((await ST(page)).dir).toBe('up');
    await swipe(page, [cx, cy], [cx + 90, cy]); await step(page, 1); expect((await ST(page)).dir).toBe('right');
    await swipe(page, [cx, cy], [cx, cy + 90]); await step(page, 1); expect((await ST(page)).dir).toBe('down');
    await swipe(page, [cx, cy], [cx - 90, cy]); await step(page, 1); expect((await ST(page)).dir).toBe('left');
    await swipe(page, [cx, cy], [cx + 8, cy]); await step(page, 1); expect((await ST(page)).dir).toBe('left');
  });
});

test('UC-GH-600 the page opens on a playable board, no Jugar wall, the first input starts the move', async ({ page }) => {
  await start(page);
  await expect(page.locator('#sn-c')).toBeVisible();
  await expect(page.getByRole('button', { name: /^jugar$/i })).toHaveCount(0);
  await expect(page.locator('#sn-ready')).toContainText('Toca el tablero');
  await expect(page.locator('#sn-modes .sn-chip[aria-pressed="true"]')).toHaveText(/Clásico/);
  await expect(page.locator('#sn-variants .sn-chip[aria-pressed="true"]')).toHaveText(/Niveles/);
  expect((await ST(page)).status).toBe('ready');
  await page.keyboard.press('ArrowDown');
  expect((await ST(page)).status).toBe('playing'); expect((await ST(page)).dir).toBe('down');
  expect(await hScroll(page)).toBe(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-601 keyboard: arrows and WASD turn, no instant reversal, two quick turns are both kept', async ({ page }) => {
  await start(page);
  await page.keyboard.press('ArrowLeft'); // behind the head: ignored
  expect((await ST(page)).status).toBe('ready');
  await clean(page, { x: 8, y: 8 });
  await page.keyboard.press('ArrowLeft'); expect((await ST(page)).queue).toEqual([]); // reverse of the heading
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowLeft'); // two turns before one tick
  expect((await ST(page)).queue).toEqual(['up', 'left']);
  await step(page, 1); let s = await ST(page); expect(s.head).toEqual({ x: 8, y: 7 });
  await step(page, 1); s = await ST(page); expect(s.head).toEqual({ x: 7, y: 7 }); expect(s.dir).toBe('left');
  for (const [k, d] of [['s', 'down'], ['d', 'right'], ['w', 'up'], ['a', 'left']]) { await page.keyboard.press(k); await step(page, 1); expect((await ST(page)).dir).toBe(d); }
  await page.keyboard.press('Control+ArrowRight'); expect((await ST(page)).queue).toEqual([]);
});

test('UC-GH-603 the pad: four directions of 56 px or more, turns on touch down and from the keyboard', async ({ page }) => {
  await start(page);
  const sz = await sizes(page, '.sn-key');
  expect(sz.length).toBe(5); sz.forEach(k => { expect(k.w, k.id).toBeGreaterThanOrEqual(56); expect(k.h, k.id).toBeGreaterThanOrEqual(56); });
  await clean(page, { x: 8, y: 8 });
  await page.click('#sn-up'); await step(page, 1); expect((await ST(page)).dir).toBe('up');
  await page.click('#sn-left'); await step(page, 1); expect((await ST(page)).dir).toBe('left');
  await page.click('#sn-down'); await step(page, 1); expect((await ST(page)).dir).toBe('down');
  await page.click('#sn-right'); await step(page, 1); expect((await ST(page)).dir).toBe('right');
  await page.locator('#sn-up').focus(); await page.keyboard.press('Enter'); await step(page, 1); expect((await ST(page)).dir).toBe('up');
  const pad = await page.locator('#sn-pad').boundingBox();
  expect(pad.x).toBeGreaterThanOrEqual(0); expect(pad.x + pad.width).toBeLessThanOrEqual(390);
  expect(await hScroll(page)).toBe(0);
  await expect(page.locator('#sn-up')).toHaveAttribute('aria-label', 'Arriba');
});

test('UC-GH-604 apples: 10 points, growth on the next tick, a new apple, faster ticks, never under the snake', async ({ page }) => {
  await start(page);
  await clean(page, { x: 5, y: 5, items: [apple(7, 5)] });
  const t0 = await page.evaluate(() => SnakeEngine.tickMs(SnakeGame._S.g));
  await step(page, 2);
  let s = await ST(page);
  expect(s.score).toBe(10); expect(s.total).toBe(1); expect(s.len).toBe(3); expect(s.grow).toBe(1);
  await expect(page.locator('#sn-score')).toHaveText('10');
  await step(page, 1); expect((await ST(page)).len).toBe(4);
  s = await ST(page);
  expect(s.items.filter(i => i.kind === 'apple').length).toBe(1);
  const t1 = await page.evaluate(() => SnakeEngine.tickMs(SnakeGame._S.g)); expect(t1).toBeLessThan(t0);
  const free = await page.evaluate(() => { const g = SnakeGame._S.g; const bad = new Set(g.snake.map(c => c.x + ',' + c.y)); return !g.items.some(i => bad.has(i.x + ',' + i.y)); });
  expect(free).toBe(true);
});

test('UC-GH-605 a wall costs a life and restarts shorter; the third crash is game over; walls off wrap around', async ({ page }) => {
  await start(page);
  await clean(page, { x: 15, y: 5 });
  await step(page, 1);
  let s = await ST(page);
  expect(s.lives).toBe(2); expect(s.status).toBe('ready'); expect(s.len).toBe(3);
  await expect(page.locator('#sn-lives')).toContainText('2'); await expect(page.locator('#sn-ready')).toContainText('Otra vez');
  await expect(live(page)).toContainText('Choque');
  await clean(page, { x: 15, y: 5 }); await step(page, 1); await clean(page, { x: 15, y: 5 }); await step(page, 1);
  s = await ST(page); expect(s.status).toBe('over'); expect(s.lives).toBe(0);
  await expect(page.locator('#sn-end')).toBeVisible();
  await page.click('#sn-again');
  await page.click('#sn-settings > summary'); await page.selectOption('#sn-walls', 'off');
  await clean(page, { x: 15, y: 5 }); await step(page, 1);
  s = await ST(page); expect(s.lives).toBe(3); expect(s.head).toEqual({ x: 0, y: 5 });
});

test('UC-GH-606 levels: rocks grow with the level, a rock costs a life, level 8 finished wins', async ({ page }) => {
  await start(page);
  await clean(page, { x: 5, y: 5, items: [apple(7, 5)] });
  await mut(page, g => { g.eaten = 4; });
  await step(page, 2);
  let s = await ST(page);
  expect(s.level).toBe(2); expect(s.obstacles.length).toBe(3); expect(s.status).toBe('ready');
  await expect(page.locator('#sn-level')).toHaveText('2'); await expect(live(page)).toContainText('Nivel 2');
  await expect(page.locator('#sn-ask')).toContainText('3 rocas');
  await clean(page, { x: 5, y: 5, obstacles: [{ x: 6, y: 5 }] }); await step(page, 1);
  expect((await ST(page)).lives).toBe(2);
  await clean(page, { x: 5, y: 5, items: [apple(6, 5)] });
  await mut(page, g => { g.level = 8; g.eaten = 4; });
  await step(page, 1);
  s = await ST(page); expect(s.status).toBe('won');
  await expect(page.locator('#sn-end-t')).toHaveText('¡Lo has conseguido!');
  expect((await stored(page)).levels.classic).toBe(8);
});

test('UC-GH-607 power-ups: effects show as chips, the shield saves a crash, slow lengthens the tick, a legend explains the four shapes', async ({ page }) => {
  await start(page);
  await clean(page, { x: 5, y: 5, items: [{ kind: 'power', power: 'bonus', x: 6, y: 5, ttl: 50 }, apple(8, 5)] });
  await step(page, 1);
  await expect(page.locator('#sn-effects')).toContainText('Doble');
  await step(page, 2); expect((await ST(page)).score).toBe(5 + 20);
  await clean(page, { x: 14, y: 5, items: [{ kind: 'power', power: 'shield', x: 15, y: 5, ttl: 50 }] });
  await step(page, 1); await expect(page.locator('#sn-effects')).toContainText('Escudo');
  await step(page, 1);
  const s = await ST(page); expect(s.lives).toBe(3); expect(s.head).toEqual({ x: 0, y: 5 });
  await expect(live(page)).toContainText('escudo');
  await clean(page, { x: 5, y: 5, items: [{ kind: 'power', power: 'slow', x: 6, y: 5, ttl: 50 }] });
  const before = await page.evaluate(() => SnakeEngine.tickMs(SnakeGame._S.g)); await step(page, 1);
  expect(await page.evaluate(() => SnakeEngine.tickMs(SnakeGame._S.g))).toBeGreaterThan(before);
  await page.click('#sn-help > summary');
  await expect(page.locator('#sn-legend li')).toHaveCount(4);
  await expect(page.locator('#sn-legend')).toContainText('Escudo');
});

test('UC-GH-608 game over: summary, play again with a new board (button and Enter), best score is kept', async ({ page }) => {
  await start(page);
  await clean(page, { x: 5, y: 5, items: [apple(6, 5)] }); await step(page, 1);
  await mut(page, g => { g.lives = 1; g.score = 70; });
  await clean(page, { x: 15, y: 5 }); await step(page, 1);
  await expect(page.locator('#sn-end')).toBeVisible();
  await expect(page.locator('#sn-end-t')).toHaveText('Fin de la partida');
  await expect(page.locator('#sn-endlist')).toContainText('Nuevo récord: 70');
  await expect(page.locator('#sn-endlist')).toContainText('Manzanas: 1');
  expect((await stored(page)).best['classic:levels']).toBe(70); expect((await stored(page)).games).toBe(1);
  const seedBefore = await page.evaluate(() => SnakeGame._S.g.seed);
  await page.click('#sn-again');
  await expect(page.locator('#sn-end')).toBeHidden();
  const s = await ST(page); expect(s.score).toBe(0); expect(s.lives).toBe(3); expect(s.status).toBe('ready');
  expect(await page.evaluate(() => SnakeGame._S.g.seed)).not.toBe(seedBefore);
  await expect(page.locator('#sn-best')).toHaveText('70');
  await mut(page, g => { g.lives = 1; }); await clean(page, { x: 15, y: 5 }); await step(page, 1);
  await expect(page.locator('#sn-end')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sn-end')).toBeHidden();
  await page.reload(); await page.waitForSelector('#sn-c');
  await expect(page.locator('#sn-best')).toHaveText('70');
});

test('UC-GH-609 calc: a sum, four numbered apples, the right one scores and grows, a wrong one costs a life', async ({ page }) => {
  await start(page, { mode: 'calc' });
  await expect(page.locator('#sn-ask')).toContainText('= ?');
  let s = await ST(page);
  expect(s.items.length).toBe(4); expect(s.items.filter(i => String(i.label) === String(s.question.answer)).length).toBe(1);
  const shown = (await page.locator('.sn-ask-big').innerText()).replace(' = ?', '');
  expect(E.solve(s.question.spec)).toBe(s.question.answer); expect(shown).toBe(s.question.text);
  const right = s.items.find(i => i.ok), wrong = s.items.find(i => !i.ok);
  await clean(page, { x: 5, y: 5, items: [{ ...wrong, x: 7, y: 5 }, { ...right, x: 10, y: 10 }] });
  await mut(page, g => { g.snake = [0, 1, 2, 3, 4].map(i => ({ x: 5 - i, y: 5 })); });
  await step(page, 2);
  s = await ST(page);
  expect(s.lives).toBe(2); expect(s.len).toBe(3); expect(s.wrong).toBe(1); expect(s.items.length).toBe(1);
  await expect(live(page)).toContainText(`La respuesta era ${s.question.answer}`);
  await clean(page, { x: 8, y: 10, items: [{ ...right, x: 9, y: 10 }] });
  await step(page, 1);
  s = await ST(page); expect(s.score).toBeGreaterThanOrEqual(12); expect(s.total).toBe(1); expect(s.items.length).toBe(4);
  await expect(page.locator('#sn-score')).toHaveText(String(s.score));
  expect(page.errors).toEqual([]);
});

test('UC-GH-610 calc follows the age band: b56 stays within 10, adults get bigger numbers', async ({ page }) => {
  await start(page, { mode: 'calc' });
  await page.click('#sn-settings > summary');
  await expect(page.locator('#sn-set-band')).toBeVisible();
  await page.selectOption('#sn-band', 'b56');
  for (let i = 0; i < 6; i++) {
    const s = await ST(page);
    expect(s.question.answer).toBeLessThanOrEqual(10); expect(['+', '-']).toContain(s.question.spec.op);
    await page.evaluate(() => SnakeGame._new());
  }
  expect((await stored(page)).band).toBe('b56');
  await page.selectOption('#sn-band', 'adult');
  let big = 0;
  for (let i = 0; i < 40; i++) { const s = await ST(page); expect(E.solve(s.question.spec)).toBe(s.question.answer); if (s.question.answer > 40) big++; await page.evaluate(() => SnakeGame._new()); }
  expect(big).toBeGreaterThan(5);
});

test('UC-GH-611 words: a clue, empty boxes, eat the letters in order, a finished word scores, a wrong letter shrinks', async ({ page }) => {
  await start(page, { mode: 'words', seed: 8 });
  await page.click('#sn-settings > summary');
  await expect(page.locator('#sn-set-wl')).toBeVisible();
  await page.selectOption('#sn-wl', 'en');
  let s = await ST(page);
  await expect(page.locator('.sn-ask-small').first()).toContainText('Pista en Español');
  await expect(page.locator('.sn-ask-big')).toHaveText(s.word.clue);
  await expect(page.locator('.sn-letter')).toHaveCount(s.word.spell.length);
  const wrong = s.items.find(i => !i.ok), right = s.items.find(i => i.ok);
  await clean(page, { x: 5, y: 5, items: [{ ...wrong, x: 7, y: 5 }, { ...right, x: 10, y: 10 }] });
  await mut(page, g => { g.snake = [0, 1, 2, 3].map(i => ({ x: 5 - i, y: 5 })); });
  await step(page, 2);
  s = await ST(page); expect(s.lives).toBe(3); expect(s.len).toBe(3);
  await expect(live(page)).toContainText('No es esa letra');
  const spell = s.word.spell, shown = s.word.shown;
  for (let k = 0; k < spell.length; k++) {
    s = await ST(page); const it = s.items.find(i => i.ok); expect(it.label).toBe(spell[k]);
    await clean(page, { x: 3, y: it.y, items: [{ ...it, x: 4, y: it.y }] });
    await step(page, 1);
    if (k < spell.length - 1) await expect(page.locator('.sn-letter.done')).toHaveCount(k + 1);
  }
  s = await ST(page); expect(s.score).toBeGreaterThanOrEqual(5 * spell.length + 10 * spell.length);
  await expect(live(page)).toContainText('Palabra');
  expect(s.word.shown).not.toBe(shown);
});

test('UC-GH-612 timed rounds end after 60 s of game time; endless has no rocks', async ({ page }) => {
  await start(page, { variant: 'timed' });
  await expect(page.locator('#sn-l-level')).toHaveText('Tiempo'); await expect(page.locator('#sn-level')).toHaveText('60 s');
  await mut(page, g => { g.walls = false; });
  for (let i = 0; i < 40; i++) {
    await mut(page, g => { g.items = []; g.obstacles = []; g.snake = [{ x: 2, y: 2 }, { x: 1, y: 2 }, { x: 0, y: 2 }]; g.dir = 'right'; g.queue = []; g.status = 'playing'; });
    await step(page, 20); if ((await ST(page)).status === 'over') break;
  }
  const s = await ST(page); expect(s.status).toBe('over'); expect(s.reason).toBe('time');
  await expect(page.locator('#sn-end-t')).toHaveText('Se acabó el tiempo');
  await page.click('#sn-again');
  await page.click('#sn-variants .sn-chip[data-value="endless"]');
  await clean(page, { x: 5, y: 5, items: [apple(6, 5)] }); await mut(page, g => { g.eaten = 4; });
  await step(page, 1);
  const e = await ST(page); expect(e.level).toBe(2); expect(e.obstacles.length).toBe(0); expect(e.status).toBe('playing');
  await expect(page.locator('#sn-l-level')).toHaveText('Nivel');
});

test('UC-GH-613 pause: P, Escape and the button; the game stops; a hidden tab pauses; the real clock moves the snake', async ({ page }) => {
  await start(page, { manual: false });
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await ST(page)).ticks).toBeGreaterThan(1);
  await mut(page, g => { g.walls = false; });
  await page.keyboard.press('p');
  await expect(page.locator('#sn-pause')).toBeVisible(); await expect(page.locator('#sn-pause-t')).toHaveText('En pausa');
  expect((await ST(page)).paused).toBe(true);
  const t0 = (await ST(page)).ticks; await page.waitForTimeout(700); expect((await ST(page)).ticks).toBe(t0);
  await page.keyboard.press('Escape'); await expect(page.locator('#sn-pause')).toBeHidden();
  await expect.poll(async () => (await ST(page)).ticks).toBeGreaterThan(t0);
  await page.click('#sn-pausebtn'); await expect(page.locator('#sn-pause')).toBeVisible();
  await page.click('#sn-resume'); await expect(page.locator('#sn-pause')).toBeHidden();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#sn-pause')).toBeVisible();
  const t2 = (await ST(page)).ticks; await page.waitForTimeout(500); expect((await ST(page)).ticks).toBe(t2);
  expect(page.errors).toEqual([]);
});

test('UC-GH-614 the same seed gives the same board, another seed another one; without a seed games differ', async ({ page }) => {
  const board = async url => { await open(page, url); await page.waitForSelector('#sn-c'); return JSON.stringify(await page.evaluate(() => [SnakeGame._S.g.items, SnakeGame._S.g.obstacles, SnakeGame._S.g.seed])); };
  const a = await board(`${URL}?seed=21&manual=1`), b = await board(`${URL}?seed=21&manual=1`), c = await board(`${URL}?seed=22&manual=1`);
  expect(a).toBe(b); expect(a).not.toBe(c);
  const r1 = await board(`${URL}?manual=1`), r2 = await board(`${URL}?manual=1`); expect(r1).not.toBe(r2);
});

test('UC-GH-615 the last mode and type are remembered; best scores are separate per mode; a broken store falls back', async ({ page }) => {
  await start(page, { mode: 'calc', variant: 'timed' });
  expect(await stored(page)).toMatchObject({ mode: 'calc', variant: 'timed' });
  await page.reload(); await page.waitForSelector('#sn-c');
  await expect(page.locator('#sn-modes .sn-chip[aria-pressed="true"]')).toHaveText(/Cálculo/);
  await expect(page.locator('#sn-variants .sn-chip[aria-pressed="true"]')).toHaveText(/60 segundos/);
  await expect(page.getByRole('button', { name: /^jugar$/i })).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('snake_prog_guest', JSON.stringify({ mode: 'words', variant: 'endless', best: { 'words:endless': 99, 'classic:levels': 5 } })));
  await page.reload(); await page.waitForSelector('#sn-c');
  await expect(page.locator('#sn-best')).toHaveText('99');
  await page.click('#sn-modes .sn-chip[data-value="classic"]'); await page.click('#sn-variants .sn-chip[data-value="levels"]');
  await expect(page.locator('#sn-best')).toHaveText('5');
  await page.evaluate(() => localStorage.setItem('snake_prog_guest', '{bad'));
  await page.reload(); await page.waitForSelector('#sn-c');
  await expect(page.locator('#sn-modes .sn-chip[aria-pressed="true"]')).toHaveText(/Clásico/);
});

test('UC-GH-616 the end of a game reports numeric stats and unlocks achievements through the platform', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    window.__rep = null; window.__ach = [];
    SnakeGame._S.user = { uid: 'u1' };
    PlatformFirestore.updateGameStats = async (uid, gid, r) => { r.points = 120; r.xp = 24; window.__rep = { uid, gid, r: { ...r } }; return {}; };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, gid, id) => { window.__ach.push(id); return true; };
  });
  await clean(page, { x: 5, y: 5, items: [apple(6, 5)] }); await step(page, 1);
  await mut(page, g => { g.lives = 1; }); await clean(page, { x: 15, y: 5 }); await step(page, 1);
  await expect(page.locator('#sn-endpts')).toContainText('+120 puntos y +24 XP');
  const rep = await page.evaluate(() => window.__rep);
  expect(rep.gid).toBe('snake'); expect(rep.uid).toBe('u1');
  for (const k of ['correctAnswers', 'totalQuestions', 'totalAttempts', 'bestStreak', 'elapsedSeconds', 'level', 'score', 'snakeLength']) expect(typeof rep.r[k], k).toBe('number');
  expect(rep.r.correctAnswers).toBe(1); expect(rep.r.score).toBe(10);
  await expect.poll(() => page.evaluate(() => window.__ach)).toContain('sn2_first');
});

test('UC-GH-617 es, en and eu follow the platform language; the words clue follows it too', async ({ page }) => {
  await start(page);
  await expect(page.locator('#sn-modes .sn-chip').first()).toHaveText(/Clásico/);
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#sn-modes .sn-chip').first()).toHaveText(/Classic/); await expect(page.locator('#sn-l-score')).toHaveText('Score');
  await expect(page.locator('#sn-ready')).toContainText('Tap the board'); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#sn-modes .sn-chip').first()).toHaveText(/Klasikoa/); await expect(page.locator('#sn-ready')).toContainText('Ukitu taula');
  await page.click('#sn-modes .sn-chip[data-value="words"]');
  await expect(page.locator('.sn-ask-small').first()).toContainText('Pista (Euskara)');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#sn-h1')).toHaveText('Snake'); await expect(page.locator('#sn-modes .sn-chip').nth(2)).toHaveText(/Palabras/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-618 keyboard only play, a text label and a live region, a tick on the chosen chip (not colour alone)', async ({ page }) => {
  await start(page);
  await expect(page.locator('#sn-c')).toHaveAttribute('role', 'img');
  await expect(page.locator('#sn-c')).toHaveAttribute('aria-label', /Puntos: 0\. 3 vidas/);
  await expect(page.locator('#sn-live')).toHaveAttribute('aria-live', 'polite');
  await expect(live(page)).toContainText('Partida nueva');
  await page.keyboard.press('ArrowRight'); expect((await ST(page)).status).toBe('playing');
  await clean(page, { x: 5, y: 5, items: [apple(6, 5)] }); await step(page, 1);
  await expect(page.locator('#sn-c')).toHaveAttribute('aria-label', /Puntos: 10/);
  await page.keyboard.press('p'); await expect(live(page)).toContainText('En pausa'); await page.keyboard.press('p');
  await expect(live(page)).toContainText('Seguimos');
  await expect(page.locator('#sn-modes .sn-chip[aria-pressed="true"]')).toHaveCount(1);
  const mark = await page.evaluate(() => getComputedStyle(document.querySelector('#sn-modes .sn-chip[aria-pressed="true"]'), '::before').content);
  expect(mark).toContain('\u2713');
});

for (const theme of ['light', 'dark']) {
  test(`UC-GH-618 axe clean in the ${theme} theme at 320, 390, 768 and 1280 px, in the three modes and on the end screen`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript(t => { try { localStorage.setItem('games_hub_theme', t); } catch { /* storage blocked */ } }, theme);
    const check = async label => {
      const res = await new AxeBuilder({ page }).exclude('.jx-float').exclude('#platform-header').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      const bad = res.violations.map(v => `${label}: ${v.id} (${v.impact}) ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`);
      expect(bad).toEqual([]);
    };
    for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const mode of ['classic', 'calc', 'words']) {
        await start(page, { mode });
        await page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
        await check(`${theme} ${w} ${mode}`);
        expect(await hScroll(page), `hscroll ${w} ${mode}`).toBe(0);
      }
      await page.keyboard.press('ArrowDown');
      await mut(page, g => { g.lives = 1; g.snake = [{ x: 0, y: 15 }, { x: 0, y: 14 }, { x: 0, y: 13 }]; g.dir = 'down'; g.items = []; g.obstacles = []; g.status = 'playing'; });
      await step(page, 1);
      await expect(page.locator('#sn-end')).toBeVisible(); await check(`${theme} ${w} end`);
    }
  });
}

test('UC-GH-619 the board scales without sideways scroll at 320, 390, 768 and 1280 px, is sharp on a 2x screen, and sits beside the pad on desktop', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ deviceScaleFactor: 2, locale: 'es-ES' });
  const page = await ctx.newPage();
  await page.route('https://www.gstatic.com/**', r => r.abort());
  fs.mkdirSync(SHOTS, { recursive: true });
  for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/${URL}?seed=9&manual=1`); await page.waitForSelector('#sn-c'); await page.waitForTimeout(400);
    expect(await hScroll(page), `hscroll ${w}`).toBe(0);
    const b = await boardBox(page);
    expect(b.width).toBeLessThanOrEqual(w); expect(b.width).toBeGreaterThanOrEqual(Math.min(w - 40, 300));
    const px = await page.evaluate(() => { const c = document.getElementById('sn-c'); return [c.width, Math.round(c.getBoundingClientRect().width)]; });
    expect(px[0]).toBe(px[1] * 2);
    if (w >= 900) { const pad = await page.locator('#sn-pad').boundingBox(); expect(pad.x).toBeGreaterThan(b.x + b.width - 5); }
    if (w === 390 || w === 1280) {
      await page.keyboard.press('ArrowDown'); await page.evaluate(() => SnakeGame._step(3));
      await page.screenshot({ path: path.join(SHOTS, `snake-classic-${w}.png`), fullPage: true });
      await page.click('#sn-modes .sn-chip[data-value="calc"]'); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOTS, `snake-calc-${w}.png`), fullPage: true });
      await page.click('#sn-modes .sn-chip[data-value="words"]'); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SHOTS, `snake-words-${w}.png`), fullPage: true });
      await page.click('#sn-modes .sn-chip[data-value="classic"]');
    }
  }
  await ctx.close();
});

test('UC-GH-620 dark and high contrast palettes differ from the light one; reduced motion plays on without errors', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'es-ES' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route('https://www.gstatic.com/**', r => r.abort());
  await page.goto(`/${URL}?seed=4&manual=1`); await page.waitForSelector('#sn-c');
  const px = () => page.evaluate(() => { const c = document.getElementById('sn-c'); return Array.from(c.getContext('2d').getImageData(2, 2, 1, 1).data).join(','); });
  const light = await px();
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(150);
  const dark = await px(); expect(dark).not.toBe(light);
  await page.evaluate(() => document.documentElement.setAttribute('data-high-contrast', 'true')); await page.waitForTimeout(150);
  expect(await px()).toBe('0,0,0,255');
  await page.keyboard.press('ArrowDown'); await page.evaluate(() => SnakeGame._step(4));
  expect((await ST(page)).ticks).toBeGreaterThan(0);
  expect(errs).toEqual([]);
  await ctx.close();
});

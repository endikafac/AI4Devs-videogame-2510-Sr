import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll } from './fixtures.mjs';

// UC-GH-630 .. UC-GH-650: Arkanoid (see docs/use-cases/25-arkanoid.md). Phone viewport unless a test says otherwise.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 });
const OUT = path.join(import.meta.dirname, '.out', 'arkanoid');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'arkanoid-CSM/index.html';
const G = page => page.evaluate(() => { const g = ArkanoidGame._S.g; return { phase: g.phase, paused: g.paused, score: g.score, lives: g.lives, level: g.level, left: g.left, right: g.right, mistakes: g.mistakes, balls: g.balls.length, timeLeft: g.timeLeft, px: g.paddle.x, pw: g.paddle.w, mode: g.mode, rule: g.rule, q: g.question && g.question.text, timers: g.timers, seed: g.seed }; });
const start = async (page, qs = 'seed=7') => { await open(page, `${URL}?${qs}`); await page.waitForSelector('#ak-canvas'); await page.waitForFunction(() => ArkanoidGame._S.g && ArkanoidGame._S.scale > 0); };
const launch = async page => { await page.evaluate(() => { if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); }); await page.keyboard.press('Space'); await expect.poll(async () => (await G(page)).phase).toBe('playing'); };
/** Moves the ball under the brick matching `pred` (hiding its neighbours for a moment) so the next frames break or hit it. */
const hitBrick = (page, pred) => page.evaluate(async src => {
  const g = ArkanoidGame._S.g, test = new Function('b', 'return (' + src + ')(b)');
  const br = g.bricks.find(b => !b.dead && test(b)); if (!br) return false;
  const b = g.balls[0]; b.stuck = false; b.x = br.x + br.w / 2; b.y = br.y + br.h + 6; b.vx = 0; b.vy = -300;
  const hidden = g.bricks.filter(o => o !== br && !o.dead && Math.abs(o.x + o.w / 2 - b.x) < o.w / 2 + 24 && Math.abs(o.y + o.h / 2 - b.y) < o.h / 2 + 24);
  hidden.forEach(o => { o.dead = true; });
  g.phase = g.phase === 'ready' ? 'playing' : g.phase;
  await new Promise(r => setTimeout(r, 120));
  hidden.forEach(o => { o.dead = false; });
  if (g.phase === 'playing') { b.x = 240; b.y = 520; b.vx = 0; b.vy = 0; }
  return true;
}, pred.toString());
async function touchDrag(page, from, to) {
  const cdp = await page.context().newCDPSession(page);
  const pt = (x, y) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from.x, from.y) });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from.x + (to.x - from.x) * i / 10, from.y + (to.y - from.y) * i / 10) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
const box = page => page.locator('#ak-canvas').boundingBox();

test('UC-GH-630 opens playable at once in Clasico, a key launches the ball, a tap launches it too', async ({ page }) => {
  await start(page);
  await expect(page.locator('#ak-modes .ak-chip[aria-pressed="true"]')).toHaveText(/Clásico/);
  await expect(page.locator('#ak-canvas')).toBeVisible();
  expect((await G(page)).phase).toBe('ready');
  await expect(page.locator('#ak-overlay')).toBeHidden();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await G(page)).phase).toBe('playing');
  await start(page, 'seed=8');
  const b = await box(page);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await expect.poll(async () => (await G(page)).phase).toBe('playing');
  await start(page, 'seed=9&mode=sum');
  await expect(page.locator('#ak-modes .ak-chip[aria-pressed="true"]')).toHaveText(/Cuenta/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-631 keyboard, mouse and a real touch drag move the paddle; dragging does not scroll the page', async ({ page }) => {
  await start(page);
  const x0 = (await G(page)).px;
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(350); await page.keyboard.up('ArrowRight');
  const x1 = (await G(page)).px; expect(x1).toBeGreaterThan(x0 + 40);
  await page.keyboard.down('a'); await page.waitForTimeout(350); await page.keyboard.up('a');
  expect((await G(page)).px).toBeLessThan(x1 - 40);
  // relative touch drag far from the paddle: the paddle moves by about the same amount
  const b = await box(page), scale = 480 / b.width, before = (await G(page)).px;
  await page.evaluate(() => window.scrollTo(0, 0));
  const y0 = await page.evaluate(() => window.scrollY);
  await touchDrag(page, { x: b.x + b.width * 0.3, y: b.y + b.height * 0.3 }, { x: b.x + b.width * 0.3 + 60, y: b.y + b.height * 0.3 + 40 });
  await page.waitForTimeout(250);
  const after = (await G(page)).px;
  expect(after - before).toBeGreaterThan(60 * scale * 0.8);
  expect(await page.evaluate(() => window.scrollY)).toBe(y0);
  expect((await G(page)).phase).toBe('ready'); // a drag is not a tap
  // on-screen buttons are optional
  await expect(page.locator('#ak-pad')).toBeHidden();
  await page.click('#ak-btns'); await expect(page.locator('#ak-pad')).toBeVisible();
  const lb = await page.locator('#ak-pad-l').boundingBox(); expect(lb.height).toBeGreaterThanOrEqual(56); expect(lb.width).toBeGreaterThanOrEqual(56);
  const p0 = (await G(page)).px; await page.locator('#ak-pad-r').dispatchEvent('pointerdown', { pointerId: 5 }); await page.waitForTimeout(300); await page.locator('#ak-pad-r').dispatchEvent('pointerup', { pointerId: 5 });
  expect((await G(page)).px).toBeGreaterThan(p0 + 30);
  expect(page.errors).toEqual([]);
});

test('UC-GH-631 the mouse moves the paddle over the board', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.route('https://www.gstatic.com/**', r => r.abort());
  await start(page);
  const b = await box(page);
  await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * 0.5); await page.waitForTimeout(250);
  const a = (await G(page)).px; await page.mouse.move(b.x + b.width * 0.85, b.y + b.height * 0.5); await page.waitForTimeout(250);
  expect((await G(page)).px).toBeGreaterThan(a + 100);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await expect.poll(async () => (await G(page)).phase).toBe('playing');
  await ctx.close();
});

test('UC-GH-632 the ball moves, bounces inside the board and a brick hit scores', async ({ page }) => {
  await start(page);
  await launch(page);
  const seen = [];
  for (let i = 0; i < 12; i++) { seen.push(await page.evaluate(() => { const b = ArkanoidGame._S.g.balls[0]; return b ? [b.x, b.y] : null; })); await page.waitForTimeout(60); }
  for (const p of seen.filter(Boolean)) { expect(p[0]).toBeGreaterThanOrEqual(0); expect(p[0]).toBeLessThanOrEqual(480); }
  expect(new Set(seen.map(p => p && p[1])).size).toBeGreaterThan(3);
  await hitBrick(page, b => b.type === 'brick');
  expect((await G(page)).score).toBeGreaterThan(0);
});

test('UC-GH-633 losing a ball costs a life, a new ball waits, the last life ends the game with a retry', async ({ page }) => {
  await start(page);
  await launch(page);
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(700); await page.keyboard.up('ArrowLeft');
  await page.evaluate(() => { const b = ArkanoidGame._S.g.balls[0]; b.x = 400; b.y = 560; b.vx = 0; b.vy = 300; });
  await expect.poll(async () => (await G(page)).lives).toBe(2);
  await expect(page.locator('#ak-lives')).toContainText('2');
  expect((await G(page)).phase).toBe('ready');
  await page.evaluate(() => { ArkanoidGame._S.g.lives = 1; ArkanoidGame._S.g.score = 40; });
  await launch(page);
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.paddle.x = 0; g.paddle.target = 0; const b = g.balls[0]; b.x = 400; b.y = 560; b.vx = 0; b.vy = 300; });
  await expect(page.locator('#ak-overlay')).toBeVisible();
  await expect(page.locator('#ak-ov-title')).toHaveText('Fin de la partida');
  await expect(page.locator('#ak-ov-text')).toContainText('40');
  await expect(page.locator('#ak-ov-go')).toBeFocused();
  await page.click('#ak-ov-go');
  await expect(page.locator('#ak-overlay')).toBeHidden();
  expect((await G(page)).lives).toBe(3); expect((await G(page)).score).toBe(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-634 clearing a level shows the banner and the next level starts; the level picker follows progress', async ({ page }) => {
  await start(page);
  await page.evaluate(() => ArkanoidGame._S.g._loadRows(['1.........']));
  await launch(page);
  await hitBrick(page, b => b.type === 'brick');
  await expect(page.locator('#ak-overlay')).toBeVisible();
  await expect(page.locator('#ak-ov-title')).toHaveText('Nivel 1 completado');
  await expect(page.locator('#ak-ov-text')).toContainText('Bonus');
  await page.click('#ak-ov-go');
  expect(await G(page)).toMatchObject({ level: 2, phase: 'ready' });
  await expect(page.locator('#ak-level-v')).toContainText('Nivel 2');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('arkanoid_prog_guest')).maxLevel)).toBe(2);
  await page.reload(); await page.waitForSelector('#ak-canvas');
  await expect(page.locator('#ak-level option')).toHaveCount(2);
  await page.selectOption('#ak-level', '2');
  expect((await G(page)).level).toBe(2);
});

test('UC-GH-635 a capsule caught by the paddle applies its effect and shows its countdown', async ({ page }) => {
  await start(page);
  await launch(page);
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.spawnCapsule('wide', g.paddle.x + g.paddle.w / 2, 540); });
  await expect.poll(async () => (await G(page)).timers.wide).toBeGreaterThan(10);
  await expect(page.locator('#ak-chips')).toContainText('Pala ancha');
  await expect.poll(async () => (await G(page)).pw).toBe(140);
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.spawnCapsule('multi', g.paddle.x + g.paddle.w / 2, 540); });
  await expect.poll(async () => (await G(page)).balls).toBe(3);
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.spawnCapsule('life', g.paddle.x + g.paddle.w / 2, 540); });
  await expect.poll(async () => (await G(page)).lives).toBe(4);
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.spawnCapsule('laser', g.paddle.x + g.paddle.w / 2, 540); });
  await expect.poll(async () => (await G(page)).timers.laser).toBeGreaterThan(5);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => ArkanoidGame._S.g.shots.length + ArkanoidGame._S.g.events.length)).toBeGreaterThan(0);
  await expect(page.locator('#ak-live')).not.toBeEmpty();
});

test('UC-GH-636 brick kinds: steel never breaks, multi-hit bricks take several hits, score follows', async ({ page }) => {
  await start(page);
  await page.evaluate(() => ArkanoidGame._S.g._loadRows(['X2........', '..........', '..........', '..........']));
  await launch(page);
  await hitBrick(page, b => b.type === 'steel');
  expect(await page.evaluate(() => ArkanoidGame._S.g.bricks.filter(b => b.type === 'steel' && !b.dead).length)).toBe(1);
  await hitBrick(page, b => b.type === 'brick');
  expect(await page.evaluate(() => ArkanoidGame._S.g.bricks.find(b => b.type === 'brick').hp)).toBe(1);
  expect((await G(page)).score).toBeGreaterThan(0);
});

test('UC-GH-637 P and Escape pause and resume, the button too, and hiding the tab pauses by itself', async ({ page }) => {
  await start(page);
  await launch(page);
  await page.keyboard.press('p');
  await expect(page.locator('#ak-ov-title')).toHaveText('Juego en pausa');
  expect((await G(page)).paused).toBe(true);
  const y = await page.evaluate(() => ArkanoidGame._S.g.balls[0].y); await page.waitForTimeout(250);
  expect(await page.evaluate(() => ArkanoidGame._S.g.balls[0].y)).toBe(y);
  await page.keyboard.press('Escape'); await expect(page.locator('#ak-overlay')).toBeHidden();
  expect((await G(page)).paused).toBe(false);
  await page.click('#ak-pause'); await expect(page.locator('#ak-overlay')).toBeVisible();
  await expect(page.locator('#ak-ov-go')).toBeFocused(); await page.click('#ak-ov-go'); await expect(page.locator('#ak-overlay')).toBeHidden();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#ak-ov-text')).toContainText('Pausa automática');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  expect((await G(page)).paused).toBe(true);
  await page.click('#ak-ov-go'); expect((await G(page)).paused).toBe(false);
});

test('UC-GH-638 the mode chips start a mode at once and the last mode is remembered per profile', async ({ page }) => {
  await start(page);
  await page.click('#ak-modes .ak-chip[data-value="multiples"]');
  await expect(page.locator('#ak-modes .ak-chip[data-value="multiples"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ak-target')).toBeVisible();
  await expect(page.locator('#ak-level-box')).toBeHidden();
  expect((await G(page)).mode).toBe('multiples');
  await page.reload(); await page.waitForSelector('#ak-canvas');
  expect((await G(page)).mode).toBe('multiples');
  await page.click('#ak-modes .ak-chip[data-value="challenge"]');
  await expect(page.locator('#ak-st-time')).toBeVisible();
  await page.click('#ak-modes .ak-chip[data-value="classic"]');
  await expect(page.locator('#ak-target')).toBeHidden();
  const chips = await page.locator('#ak-modes .ak-chip').evaluateAll(els => els.map(e => e.getBoundingClientRect().height));
  for (const h of chips) expect(h).toBeGreaterThanOrEqual(44);
});

test('UC-GH-639 Multiplos: the target is shown, a right brick scores and clears, a wrong one costs points and shows feedback', async ({ page }) => {
  await start(page, 'seed=7&mode=multiples');
  const s = await G(page);
  await expect(page.locator('#ak-target-v')).toHaveText(/^Rompe /);
  await expect(page.locator('#ak-live')).toContainText('Objetivo');
  await launch(page);
  await hitBrick(page, b => b.type === 'good');
  const g1 = await G(page); expect(g1.right).toBe(1); expect(g1.score).toBe(20 - 10 * g1.mistakes);
  await hitBrick(page, b => b.type === 'bad');
  await expect(page.locator('#ak-flash')).toHaveText('Fallo');
  const g2 = await G(page); expect(g2.mistakes).toBeGreaterThan(g1.mistakes); expect(g2.score).toBe(Math.max(0, 20 - 10 * g2.mistakes));
  // clear the round: banner, then a new round
  await page.evaluate(() => { const g = ArkanoidGame._S.g; for (const b of g.bricks) if (b.type === 'good' && g.left > 1 && !b.dead) { b.dead = true; g.left--; } });
  await hitBrick(page, b => b.type === 'good');
  await expect(page.locator('#ak-ov-title')).toHaveText('Ronda 1 completada');
  await page.click('#ak-ov-go');
  expect((await G(page)).level).toBe(2); expect(s.rule).toBeTruthy();
});

test('UC-GH-640 Cuenta: a sum is shown, hitting the result brings a new sum, a miss shows the answer', async ({ page }) => {
  await start(page, 'seed=7&mode=sum');
  const q0 = (await G(page)).q;
  await expect(page.locator('#ak-target-v')).toHaveText(q0 + ' = ?');
  await launch(page);
  await hitBrick(page, b => b.type === 'bad');
  await expect(page.locator('#ak-flash')).toContainText('La respuesta era');
  await hitBrick(page, b => b.type === 'good');
  expect((await G(page)).right).toBe(1);
  await expect.poll(async () => (await G(page)).q).not.toBe(q0);
  await expect(page.locator('#ak-target-v')).toHaveText((await G(page)).q + ' = ?');
});

test('UC-GH-641 Reto de 60 segundos: the clock runs after launch and zero ends the run', async ({ page }) => {
  await start(page, 'seed=7&mode=challenge');
  await expect(page.locator('#ak-time')).toHaveText('60');
  await launch(page);
  await expect.poll(async () => (await G(page)).timeLeft).toBeLessThan(59.5);
  await page.evaluate(() => { ArkanoidGame._S.g.timeLeft = 0.05; });
  await expect(page.locator('#ak-ov-title')).toHaveText('Se acabó el tiempo');
  await expect(page.locator('#ak-st-lives')).toBeHidden();
});

test('UC-GH-642 the age picker sets the band, scales the ball and is remembered', async ({ page }) => {
  await start(page);
  const speed = () => page.evaluate(() => ArkanoidGame._S.g.speedNow());
  const s78 = await speed();
  await page.selectOption('#ak-age', 'b56');
  expect(await speed()).toBeLessThan(s78);
  await page.reload(); await page.waitForSelector('#ak-canvas');
  await expect(page.locator('#ak-age')).toHaveValue('b56');
  await page.click('#ak-modes .ak-chip[data-value="multiples"]');
  const rule = (await G(page)).rule; expect(['even', 'odd', 'equal', 'greater', 'less']).toContain(rule.kind);
});

test('UC-GH-643 best score per mode and the level reached are stored on the device', async ({ page }) => {
  await start(page);
  await launch(page);
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.score = 120; g.lives = 1; g.paddle.x = 0; g.paddle.target = 0; const b = g.balls[0]; b.x = 400; b.y = 560; b.vx = 0; b.vy = 300; });
  await expect(page.locator('#ak-ov-title')).toHaveText('Fin de la partida');
  await expect(page.locator('#ak-ov-text')).toContainText('Nuevo récord');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('arkanoid_prog_guest')));
  expect(prog.best.classic).toBe(120); expect(prog.mode).toBe('classic');
  await page.reload(); await page.waitForSelector('#ak-canvas');
  await expect(page.locator('#ak-best')).toHaveText('120');
});

test('UC-GH-644 a signed in profile reports numeric stats once per finished run; a guest reports nothing', async ({ page }) => {
  await start(page, 'seed=7&mode=sum');
  await page.selectOption('#ak-age', 'b910');
  await page.evaluate(() => { window.__stats = []; PlatformFirestore.updateGameStats = async (uid, id, r) => { window.__stats.push([uid, id, r]); return {}; }; });
  await launch(page);
  await hitBrick(page, b => b.type === 'good');
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.lives = 1; g.strikes = 2; ArkanoidGame._S.user = null; });
  await hitBrick(page, b => b.type === 'bad');
  await expect(page.locator('#ak-overlay')).toBeVisible();
  expect(await page.evaluate(() => window.__stats.length)).toBe(0);
  await page.click('#ak-ov-go');
  await page.evaluate(() => { ArkanoidGame._S.user = { uid: 'u1' }; });
  await launch(page);
  await hitBrick(page, b => b.type === 'good');
  await page.evaluate(() => { const g = ArkanoidGame._S.g; g.lives = 1; g.strikes = 2; });
  await hitBrick(page, b => b.type === 'bad');
  await expect.poll(() => page.evaluate(() => window.__stats.length)).toBe(1);
  const [uid, id, r] = await page.evaluate(() => window.__stats[0]);
  expect(uid).toBe('u1'); expect(id).toBe('arkanoid');
  expect(r).toMatchObject({ correctAnswers: 1, totalQuestions: 2, totalAttempts: 2 });
  for (const k of ['correctAnswers', 'totalQuestions', 'bestStreak', 'elapsedSeconds', 'level']) expect(Number.isFinite(r[k])).toBe(true);
});

test('UC-GH-645 keyboard only play, live region, reduced motion and axe in light and dark at 320, 390, 768 and 1280', async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await expect(page.locator('#ak-live')).toContainText('Espacio');
  await page.keyboard.press('Space'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(200); await page.keyboard.up('ArrowRight');
  await hitBrick(page, b => b.type === 'brick');
  expect(await page.evaluate(() => ArkanoidGame._S.particles.length)).toBe(0);
  await expect(page.locator('#ak-canvas')).toHaveAttribute('role', 'img');
  await expect(page.locator('#ak-canvas')).toHaveAttribute('aria-label', /Arkanoid/);
  const touchAction = await page.evaluate(() => [getComputedStyle(document.getElementById('ak-canvas')).touchAction, getComputedStyle(document.body).touchAction]);
  expect(touchAction[0]).toBe('none'); expect(touchAction[1]).not.toBe('none');
  for (const theme of ['light', 'dark']) {
    await page.addInitScript(t => { try { localStorage.setItem('games_hub_theme', t); } catch { /* blocked */ } }, theme);
    for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {
      for (const mode of ['classic', 'multiples', 'sum']) {
        await page.setViewportSize({ width: w, height: h });
        await start(page, `seed=7&mode=${mode}`);
        await page.waitForTimeout(300);
        const res = await new AxeBuilder({ page }).exclude('.platform-signin-text').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), `axe ${theme} ${w} ${mode}`).toEqual([]);
        expect(await hScroll(page), `hscroll ${theme} ${w}`).toBeLessThanOrEqual(0);
      }
    }
  }
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(15, 23, 42)');
});

test('UC-GH-646 es, en and eu follow the platform language; Basque shows the review note', async ({ page }) => {
  await start(page, 'seed=7&mode=multiples');
  await expect(page.locator('#ak-modes .ak-chip').first()).toHaveText('Clásico');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ak-modes .ak-chip').first()).toHaveText('Classic');
  await expect(page.locator('#ak-target-v')).toHaveText(/^Break /);
  await expect(page.locator('#ak-pause')).toHaveText('Pause');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#ak-modes .ak-chip').first()).toHaveText('Klasikoa');
  await expect(page.locator('#ak-target-v')).toHaveText(/^Hautsi /);
  await page.click('#ak-more > summary'); await expect(page.locator('#ak-basque')).toBeVisible();
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#ak-target-v')).toHaveText(/^Rompe /);
  expect(page.errors).toEqual([]);
});

test('UC-GH-647 the board scales with no horizontal scroll, is crisp on high DPI and keeps its proportions; screenshots', async ({ page }) => {
  for (const [w, h, name] of [[320, 640, 'm320'], [390, 844, 'm390'], [768, 1024, 't768'], [1280, 800, 'd1280']]) {
    await page.setViewportSize({ width: w, height: h });
    await start(page, 'seed=7');
    await page.keyboard.press('Space'); await page.waitForTimeout(500);
    expect(await hScroll(page), name).toBeLessThanOrEqual(0);
    const m = await page.evaluate(() => { const c = document.getElementById('ak-canvas'), r = c.getBoundingClientRect(); return { cw: r.width, ch: r.height, bw: c.width, bh: c.height, bottom: r.bottom, vh: innerHeight }; });
    expect(Math.abs(m.ch / m.cw - 640 / 480)).toBeLessThan(0.02);
    expect(m.bw).toBeGreaterThanOrEqual(m.cw * 1.9);
    expect(m.cw).toBeLessThanOrEqual(w);
    await page.screenshot({ path: path.join(OUT, `ark-${name}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, 'seed=7&mode=multiples'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'ark-m390-multiples.png'), fullPage: true });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  expect(await hScroll(page)).toBeLessThanOrEqual(0);
  expect((await G(page)).phase).toBe('playing');
});

test('UC-GH-648 the same seed gives the same levels, rules and sums; another seed differs', async ({ page }) => {
  const snap = async qs => { await start(page, qs); return page.evaluate(() => { const g = ArkanoidGame._S.g; return JSON.stringify([g.rule, g.question && g.question.expr, g.bricks.map(b => [b.c, b.r, b.hp, b.label])]); }); };
  for (const mode of ['classic', 'multiples', 'sum']) {
    const a = await snap(`seed=31&mode=${mode}`), b = await snap(`seed=31&mode=${mode}`), c = await snap(`seed=32&mode=${mode}`);
    expect(a).toBe(b); if (mode !== 'classic') expect(a).not.toBe(c);
  }
});

test('UC-GH-649 the sound toggle is a labelled pressed button that the game never needs', async ({ page }) => {
  await start(page);
  const t = page.locator('#ak-snd .jx-sound');
  await expect(t).toBeVisible();
  const before = await t.getAttribute('aria-pressed');
  await t.click(); expect(await t.getAttribute('aria-pressed')).not.toBe(before);
  await launch(page); await hitBrick(page, b => b.type === 'brick');
  expect(page.errors).toEqual([]);
});

test('UC-GH-650 the how to play panel lists the controls and the rules of the chosen mode', async ({ page }) => {
  await start(page);
  await page.click('#ak-more > summary');
  await expect(page.locator('#ak-how-controls')).toContainText('Espacio');
  await expect(page.locator('#ak-how-mode')).toContainText('cápsulas');
  await page.click('#ak-modes .ak-chip[data-value="sum"]');
  await expect(page.locator('#ak-how-mode')).toContainText('cuenta');
  await expect(page.locator('#platform-header')).toBeAttached();
});

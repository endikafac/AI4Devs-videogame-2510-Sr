import AxeBuilder from '@axe-core/playwright';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, VIEWPORTS, ROOT } from './fixtures.mjs';

const E = createRequire(import.meta.url)(path.join(ROOT, 'giraEncaja-EFC/engine.js'));

// UC-GH-210 .. UC-GH-219: Gira y encaja (see docs/use-cases/19-spatial.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'giraEncaja-EFC/index.html';
const ST = page => page.evaluate(() => { const s = GiraEncajaGame._S; return { q: s.q, done: s.done, total: s.total, points: s.points, answered: s.answered, hints: s.hints, streak: s.streak, sel: s.sel, sub: s.session && s.session.sub, crossed: s.crossed, view: s.view }; });
const opt = (page, i) => page.locator(`#ge-options .ge-opt[data-index="${i}"]`);

/** Opens the game, picks the band and the mode, presses Play. */
async function start(page, { seed = 11, band = 'b78', mode = 'round' } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('#ge-bands .ge-chip');
  await page.click(`#ge-bands .ge-chip[data-value="${band}"]`);
  if (mode === 'endless') await page.click('#ge-modes .ge-chip[data-value="endless"]');
  await page.click('#ge-play');
}
async function skipLesson(page) { if (await page.locator('#ge-lesson').isVisible()) await page.click('#ge-lesson-go'); await expect(page.locator('#ge-play-screen')).toBeVisible(); }
/** Answers the current question through the UI: the right option, or a wrong one (the mirror image when there is one). */
async function answer(page, right = true) {
  const { q, crossed } = await ST(page);
  const good = E.solve(q)[0];
  const wrong = q.options.map((o, i) => i).filter(i => i !== good && !crossed.includes(i));
  const bad = wrong.find(i => q.options[i].mirror) ?? wrong[0];
  await opt(page, right ? good : bad).click();
  await page.click('#ge-check');
  await expect(page.locator('#ge-fb')).not.toBeEmpty();
  return { q, good, bad };
}

test('UC-GH-210 giraEncaja: the first time shows the idea and three solved examples before any question', async ({ page }) => {
  await start(page, { band: 'b78' });
  await expect(page.locator('#ge-lesson')).toBeVisible();
  await expect(page.locator('#ge-lesson-h')).toHaveText('Girar figuras planas');
  await expect(page.locator('#ge-lesson-body')).toContainText('espejo');
  await expect(page.locator('#ge-lesson-ex > li')).toHaveCount(3);
  const first = page.locator('#ge-lesson-ex > li').first();
  await expect(first.locator('svg[role="img"]').first()).toBeVisible();
  await expect(first.locator('.ge-ex-opt.right')).toHaveCount(1);
  await expect(first.locator('.ge-ex-a')).toContainText('Es la opción');
  await expect(first.locator('.ge-ex-work')).toContainText('Gira la figura de arriba');
  await expect(page.locator('#ge-play-screen')).toBeHidden();
  await page.click('#ge-lesson-go');
  await expect(page.locator('#ge-play-screen')).toBeVisible();
  await expect(page.locator('#ge-count')).toHaveText('0/10');
  // lesson examples never come back as questions
  const { q } = await ST(page);
  expect(q.id).toBe(4);
  // second time: no lesson; the idea button reopens it and returns to the same exercise
  await page.click('#ge-quit');
  await page.click('#ge-play');
  await expect(page.locator('#ge-play-screen')).toBeVisible();
  await expect(page.locator('#ge-lesson')).toBeHidden();
  const current = (await ST(page)).q.id;
  await page.click('#ge-rule');
  await expect(page.locator('#ge-lesson-h')).toHaveText('Girar figuras planas');
  await page.click('#ge-lesson-go');
  expect((await ST(page)).q.id).toBe(current);
  // cube figures have their own idea
  await page.click('#ge-quit');
  await page.click('#ge-bands .ge-chip[data-value="b1112"]');
  await page.click('#ge-play');
  await expect(page.locator('#ge-lesson-h')).toHaveText('Girar figuras de cubos');
  await expect(page.locator('#ge-lesson-ex > li')).toHaveCount(3);
  expect(page.errors).toEqual([]);
});

test('UC-GH-211 giraEncaja: pick an option and confirm; one option is right at every band; the number of options follows the band', async ({ page }) => {
  const options = { b56: 2, b78: 3, b910: 3, b1112: 3, b13: 4, adult: 4 };
  for (const [band, n] of Object.entries(options)) {
    await start(page, { band, seed: 21 });
    await skipLesson(page);
    await expect(page.locator('#ge-options .ge-opt')).toHaveCount(n);
    await expect(page.locator('#ge-check')).toBeDisabled();
    const { q } = await ST(page);
    expect(E.solve(q)).toHaveLength(1);
    // letters and marks as well as colours
    await expect(page.locator('#ge-options .ge-opt-letter')).toHaveText(['A', 'B', 'C', 'D'].slice(0, n));
    if (n >= 3) expect(await opt(page, 1).locator('svg line, svg circle, svg path[d^="M"]').count()).toBeGreaterThan(0);
    const { good } = await answer(page, true);
    await expect(page.locator('#ge-fb.ok')).toContainText('Correcto');
    await expect(opt(page, good)).toHaveClass(/right/);
    await expect(page.locator('#ge-expl')).toBeHidden();
    expect((await ST(page)).points).toBe(1);
    await page.goto('about:blank');
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-211 giraEncaja: the choice can be changed before confirming, and a confirmed answer cannot be changed', async ({ page }) => {
  await start(page, { band: 'b78', seed: 4 }); await skipLesson(page);
  await opt(page, 0).click(); await opt(page, 2).click();
  await expect(opt(page, 2)).toHaveAttribute('aria-checked', 'true');
  await expect(opt(page, 0)).toHaveAttribute('aria-checked', 'false');
  expect((await ST(page)).sel).toBe(2);
  await page.click('#ge-check');
  await expect(page.locator('#ge-options .ge-opt:not([disabled])')).toHaveCount(0);
  await expect(page.locator('#ge-check')).toBeDisabled();
  expect((await ST(page)).done).toBe(1);
});

test('UC-GH-212 giraEncaja: a wrong answer says why, marks the right option and explains the turns step by step (b910 mirror image)', async ({ page }) => {
  await start(page, { band: 'b910', seed: 6 }); await skipLesson(page);
  const { q } = await ST(page);
  const mirror = q.options.findIndex(o => o.mirror), good = E.solve(q)[0];
  expect(mirror).toBeGreaterThanOrEqual(0);
  await opt(page, mirror).click(); await page.click('#ge-check');
  await expect(page.locator('#ge-fb.bad')).toContainText('espejo');
  await expect(page.locator('#ge-fb')).toContainText(`opción ${'ABCD'[good]}`);
  await expect(opt(page, good)).toHaveClass(/right/); await expect(opt(page, mirror)).toHaveClass(/wrong/);
  await expect(page.locator('#ge-expl')).toBeVisible();
  await expect(page.locator('#ge-expl')).toContainText('Gira la figura de arriba');
  // with motion the turn plays step by step and ends on the matching picture
  await expect(page.locator('#ge-expl .ge-ex-work').last()).toContainText(`ya coincide con la opción ${'ABCD'[good]}`, { timeout: 10_000 });
  await expect(page.locator('#ge-expl button')).toContainText('Ver el giro otra vez');
  // the next one: a different figure (not a mirror) says so
  await page.click('#ge-next');
  const q2 = (await ST(page)).q, other = q2.options.findIndex((o, i) => i !== E.solve(q2)[0] && !o.mirror);
  await opt(page, other).click(); await page.click('#ge-check');
  await expect(page.locator('#ge-fb.bad')).toContainText('otra figura');
  expect(page.errors).toEqual([]);
});

test('UC-GH-212 giraEncaja: with reduced motion the explanation is the final picture at once, no replay button, and cubes name the axes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, { band: 'b1112', seed: 3 }); await skipLesson(page);
  await answer(page, false);
  const { q } = await ST(page);
  await expect(page.locator('#ge-expl')).toBeVisible();
  await expect(page.locator('#ge-expl .ge-ex-work').last()).toContainText(`ya coincide con la opción ${'ABCD'[E.solve(q)[0]]}`);
  await expect(page.locator('#ge-expl button')).toHaveCount(0);
  await expect(page.locator('#ge-expl svg[role="group"], #ge-expl .ge-slot [role="group"]').first()).toBeVisible();
  await expect(page.locator('#ge-expl .ge-ex-work').first()).toContainText(/cuarto de vuelta/);
  // a round of 10 lists the missed exercises at the end
  await page.click('#ge-next');
  for (let i = 1; i < 10; i++) { await answer(page, i % 2 === 0); await page.click('#ge-next'); }
  await expect(page.locator('#ge-end')).toBeVisible();
  expect(await page.locator('#ge-endlist li').count()).toBeGreaterThanOrEqual(5);
  expect(page.errors).toEqual([]);
});

test('UC-GH-213 giraEncaja: hint 1 outlines the longest row of the figure, hint 2 crosses out a wrong option, a right answer after a hint is half a point', async ({ page }) => {
  await start(page, { band: 'b78', seed: 8 }); await skipLesson(page);
  const { q } = await ST(page), good = E.solve(q)[0];
  expect(await page.locator('#ge-target svg [stroke="#dc2626"]').count()).toBe(0);
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText(`fila recta de ${E.longestLine(q.target).len} cuadrados`);
  expect(await page.locator('#ge-target svg [stroke="#dc2626"]').count()).toBe(E.longestLine(q.target).len);
  // the outline follows the figure when it is turned
  await page.click('#ge-rot');
  expect(await page.locator('#ge-target svg [stroke="#dc2626"]').count()).toBe(E.longestLine(q.target).len);
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText('Descarto la opción');
  const crossed = (await ST(page)).crossed;
  expect(crossed).toHaveLength(1); expect(crossed[0]).not.toBe(good);
  await expect(opt(page, crossed[0])).toBeDisabled();
  await expect(opt(page, crossed[0])).toHaveAttribute('aria-label', /descartada/);
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toHaveText('No hay más pistas.');
  expect((await ST(page)).hints).toBe(2);
  await opt(page, good).click(); await page.click('#ge-check');
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
  expect((await ST(page)).points).toBe(0.5);
  expect(page.errors).toEqual([]);
});

test('UC-GH-214 giraEncaja: a whole round with the keyboard only (arrows, R, T, H, Enter), the figure on top and the options have text descriptions', async ({ page }) => {
  await start(page, { band: 'b1112', seed: 12 }); await skipLesson(page);
  for (let n = 0; n < 10; n++) {
    const { q } = await ST(page), good = E.solve(q)[0];
    await expect(page.locator('#ge-target')).toHaveAttribute('aria-label', /^Figura que hay que encontrar\. Figura de \d+ cubos\. Capa 1/);
    await expect(opt(page, 0)).toHaveAttribute('aria-label', /^Opción A\. Figura de \d+ cubos/);
    // R turns the figure on top (it changes the description), T tips it, the picture stays a turned copy of the target
    if (n === 0) {
      const before = await page.locator('#ge-target').getAttribute('aria-label');
      await page.keyboard.press('r'); await page.keyboard.press('t'); await page.keyboard.press('R');
      const { view } = await ST(page);
      expect(E.congruent(view, q.target, 3, false)).toBe(true);
      expect(await page.locator('#ge-target').getAttribute('aria-label')).not.toBe(before);
    }
    // the arrows choose; ArrowDown and ArrowRight go forward, ArrowUp and ArrowLeft back (the group wraps)
    await page.keyboard.press('ArrowRight');
    let sel = (await ST(page)).sel;
    expect(sel).toBe(0);
    while (sel !== good) { await page.keyboard.press('ArrowDown'); sel = (await ST(page)).sel; }
    await page.keyboard.press('Enter');
    await expect(page.locator('#ge-fb.ok')).toBeVisible();
    await page.keyboard.press('Enter'); // the focus is on Next
    if (n < 9) await expect(page.locator('#ge-count')).toHaveText(`${n + 1}/10`);
  }
  await expect(page.locator('#ge-end')).toBeVisible();
  await expect(page.locator('#ge-stars .ge-star.on')).toHaveCount(3);
  // ArrowLeft goes back and wraps, Escape leaves
  await page.click('#ge-again');
  await expect(page.locator('#ge-play-screen')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  expect((await ST(page)).sel).toBe(2);
  await page.keyboard.press('h');
  await expect(page.locator('#ge-helpbox')).toContainText('fila recta');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ge-home')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-214 giraEncaja: axe is clean on every screen at 320, 768 and 1280 px, no horizontal scroll, touch targets, reduced motion', async ({ page }) => {
  test.setTimeout(240_000);
  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  const small = (sel, min) => page.evaluate(([s, m]) => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < m || b.w < m), [sel, min]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const band of vp.name === 'mobile' ? ['b56', 'b910', 'b13'] : ['b56', 'b13']) {
      await start(page, { band, seed: 2 });
      if (vp.name === 'mobile') await axe(`${vp.name} lesson ${band}`);
      await skipLesson(page);
      await axe(`${vp.name} play ${band}`);
      expect(await small('#ge-play-screen button', 44), `targets ${band} ${vp.name}`).toEqual([]);
      expect(await small('#ge-options .ge-opt', 56), `options ${band} ${vp.name}`).toEqual([]);
      await page.click('#ge-hint'); if (band !== 'b56') await page.click('#ge-hint'); // b56 has one wrong option: crossing it out would leave no wrong answer
      if (vp.name === 'mobile') await axe(`${vp.name} hinted ${band}`);
      await answer(page, false);
      await axe(`${vp.name} feedback ${band}`);
      expect(await page.evaluate(() => getComputedStyle(document.getElementById('ge-barfill')).transitionDuration)).toBe('0s');
      await page.click('#ge-quit');
      await page.waitForSelector('#ge-home:not([hidden])');
      await axe(`${vp.name} home`);
      expect(await small('#ge-home button', 44), 'home targets ' + vp.name).toEqual([]);
    }
    await page.click('#ge-modes .ge-chip[data-value="endless"]');
    await page.click('#ge-play');
    await page.click('#ge-finish');
    await expect(page.locator('#ge-end')).toBeVisible();
    await axe(vp.name + ' end');
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-215 giraEncaja: the age band decides the figures, the options and the mirror; the level inside the band follows the answers', async ({ page }) => {
  await start(page, { band: 'b56', seed: 31 }); await skipLesson(page);
  await expect(page.locator('#ge-options .ge-opt')).toHaveCount(2);
  expect((await ST(page)).q.dim).toBe(2);
  expect(await page.locator('#ge-options svg rect').count()).toBeGreaterThan(0);
  await expect(page.locator('#ge-level')).toHaveText('Nivel 1 de 3');
  // three right in a row go up one level, two wrong in a row go down
  for (let i = 0; i < 3; i++) { await answer(page, true); await page.click('#ge-next'); }
  await expect(page.locator('#ge-level')).toHaveText('Nivel 2 de 3');
  await expect(page.locator('#ge-helpbox')).toContainText('Subes al nivel 2');
  expect((await ST(page)).q.sub).toBe(2);
  for (let i = 0; i < 2; i++) { await answer(page, false); await page.click('#ge-next'); }
  await expect(page.locator('#ge-level')).toHaveText('Nivel 1 de 3');
  await expect(page.locator('#ge-helpbox')).toContainText('Bajas al nivel 1');
  // b910 has a mirror image among the options; b1112 draws cubes (polygons)
  await page.click('#ge-quit');
  await page.click('#ge-bands .ge-chip[data-value="b910"]');
  await page.click('#ge-play'); await skipLesson(page);
  expect((await ST(page)).q.options.some(o => o.mirror)).toBe(true);
  await page.click('#ge-quit');
  await page.click('#ge-bands .ge-chip[data-value="b1112"]'); await page.click('#ge-play'); await skipLesson(page);
  expect((await ST(page)).q.dim).toBe(3);
  expect(await page.locator('#ge-options svg polygon').count()).toBeGreaterThan(10);
  // the band is remembered (AgeLevel) after a reload, and the stars are kept per band
  await page.reload();
  await page.waitForSelector('#ge-bands .ge-chip');
  await expect(page.locator('#ge-bands .ge-chip[aria-pressed="true"]')).toHaveAttribute('data-value', 'b1112');
  expect(page.errors).toEqual([]);
});

test('UC-GH-216 giraEncaja: endless play never repeats a question, the same seed gives the same session, a round of ten ends with stars', async ({ page }) => {
  test.setTimeout(180_000); // 35 answers through the UI
  await start(page, { band: 'b78', seed: 17, mode: 'endless' }); await skipLesson(page);
  await expect(page.locator('#ge-count')).toHaveText('0');
  const sigs = [];
  for (let i = 0; i < 25; i++) { sigs.push((await ST(page)).q.sig); await answer(page, true); await page.click('#ge-next'); }
  expect(new Set(sigs).size).toBe(25);
  // same seed, same questions: a clean browser with the same seed starts with the same question
  await page.evaluate(() => localStorage.clear());
  await start(page, { band: 'b78', seed: 17, mode: 'endless' }); await skipLesson(page);
  expect((await ST(page)).q.sig).toBe(sigs[0]);
  await page.click('#ge-finish');
  await expect(page.locator('#ge-end')).toBeVisible();
  await page.click('#ge-home-btn'); await page.click('#ge-play');
  // round: 7 of 10 gives two stars
  await page.click('#ge-quit');
  await page.click('#ge-modes .ge-chip[data-value="round"]'); await page.click('#ge-play');
  for (let i = 0; i < 10; i++) { await answer(page, i < 7); await page.click('#ge-next'); }
  await expect(page.locator('#ge-end')).toBeVisible();
  await expect(page.locator('#ge-stars .ge-star.on')).toHaveCount(2);
  await expect(page.locator('#ge-endtext')).toContainText('7 de 10 puntos');
  await expect(page.locator('#ge-endlist li')).toHaveCount(3);
  expect(page.errors).toEqual([]);
});

test('UC-GH-216 giraEncaja: a level that runs out says so instead of repeating', async ({ page }) => {
  await start(page, { band: 'b56', seed: 5, mode: 'endless' }); await skipLesson(page);
  // empty the pool of the session, then ask for the next question
  await page.evaluate(() => { const S = GiraEncajaGame._S; let nulls = 0, n = 0; while (nulls < 15 && n++ < 3000) nulls = S.session.next() ? 0 : nulls + 1; });
  await answer(page, true); await page.click('#ge-next');
  await expect(page.locator('#ge-end')).toBeVisible();
  await expect(page.locator('#ge-endtitle')).toHaveText('Has visto todo lo de este nivel');
  await expect(page.locator('#ge-endnote')).toBeVisible();
});

test('UC-GH-217 giraEncaja: after the first visit the game opens and plays with no connection', async ({ page, context }) => {
  await open(page, URL + '?seed=3');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForSelector('#ge-bands .ge-chip');
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#ge-h1')).toHaveText('Gira y encaja');
  await page.click('#ge-bands .ge-chip[data-value="b1112"]');
  await page.click('#ge-play'); await skipLesson(page);
  await answer(page, true);
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
  await context.setOffline(false);
});

test('UC-GH-218 giraEncaja: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await open(page, URL + '?seed=9');
  await page.waitForSelector('#ge-bands .ge-chip');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    GiraEncajaGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.click('#ge-bands .ge-chip[data-value="b13"]');
  await page.click('#ge-play'); await skipLesson(page);
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#ge-next'); }
  await expect(page.locator('#ge-end')).toBeVisible();
  await expect(page.locator('#ge-stars .ge-star.on')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('giraEncaja');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 10, totalQuestions: 10, totalAttempts: 10, bestStreak: 10, operation: 'b13' });
  expect(stats[0].stats.level).toBeGreaterThanOrEqual(13);
  expect(typeof stats[0].stats.elapsedSeconds).toBe('number');
  for (const v of Object.values(stats[0].stats)) expect(['number', 'string']).toContain(typeof v);
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(4);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['ge_first', 'ge_perfect', 'ge_streak10', 'ge_explorer']));
  // a failing save is logged and the game goes on
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('#ge-home-btn');
  await page.click('#ge-modes .ge-chip[data-value="endless"]');
  await page.click('#ge-play');
  await answer(page, true);
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
  await page.click('#ge-finish');
  await expect(page.locator('#ge-end')).toBeVisible();
  expect(page.errors.filter(e => !/offline/.test(e))).toEqual([]);
});

test('UC-GH-219 giraEncaja: a guest plays with no account, progress stays in this browser, interface in es, en and eu', async ({ page }) => {
  await open(page, URL + '?seed=5');
  await page.waitForSelector('#ge-bands .ge-chip');
  await page.evaluate(() => { window.__sent = 0; PlatformFirestore.updateGameStats = async () => { window.__sent++; }; });
  await expect(page.locator('#ge-basque')).toBeHidden();
  await page.click('#ge-bands .ge-chip[data-value="b78"]');
  await page.click('#ge-play'); await skipLesson(page);
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#ge-next'); }
  await expect(page.locator('#ge-end')).toBeVisible();
  expect(await page.evaluate(() => window.__sent)).toBe(0);
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('giraEncaja_prog_guest')));
  expect(prog.bands.b78).toMatchObject({ played: 1, stars: 3 }); expect(prog.lessons.turn2d).toBe(1); expect(prog.answered).toBe(10);
  await page.click('#ge-home-btn');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ge-h1')).toHaveText('Turn and fit');
  await expect(page.locator('#ge-play')).toHaveText('Play');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#ge-h1')).toHaveText('Biratu eta doitu');
  await expect(page.locator('#ge-basque')).toBeVisible();
  await page.click('#ge-play');
  await expect(page.locator('#ge-q')).toHaveText('Zein aukera da goiko irudia, biratuta soilik?');
  await expect(opt(page, 0)).toHaveAttribute('aria-label', /^A aukera\. /);
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#ge-q')).toContainText('¿Cuál de las opciones');
  expect(page.errors).toEqual([]);
});

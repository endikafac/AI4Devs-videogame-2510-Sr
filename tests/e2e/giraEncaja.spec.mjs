import AxeBuilder from '@axe-core/playwright';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, ROOT } from './fixtures.mjs';

const require = createRequire(import.meta.url);
const E = require(path.join(ROOT, 'giraEncaja-EFC/engine.js'));
require(path.join(ROOT, 'giraEncaja-EFC/skills.js')); // registers the skills in the engine, so E.solve works for every question

// UC-GH-210 .. UC-GH-233: Gira y encaja (see docs/use-cases/19-spatial.md). Anonymous play on a phone unless a test says otherwise.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'giraEncaja-EFC/index.html';
const ST = page => page.evaluate(() => { const s = GiraEncajaGame._S; return { q: s.q, skill: s.skill, done: s.done, total: s.total, points: s.points, answered: s.answered, hints: s.hints, streak: s.streak, sel: s.sel, sub: s.session && s.session.sub, crossed: s.crossed, view: s.view, taps: s.taps, band: s.band, mode: s.mode }; });
const opt = (page, i) => page.locator(`#ge-options .ge-opt[data-index="${i}"]`);
const tile = (page, id) => page.locator(`.ge-tile[data-skill="${id}"]`);
const dismiss = async page => { if (await page.locator('#ge-intro').isVisible()) await page.click('#ge-intro-ok'); };
const skill = async (page, id) => { await tile(page, id).click(); await expect(page.locator('#ge-card .ge-q')).toBeVisible(); await dismiss(page); };

/** Opens the game (it shows an exercise at once), optionally picks an age band, a skill and the round mode. */
async function start(page, { seed = 11, band = 'b78', skill: sk = null, mode = null } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('#ge-card .ge-q');
  await page.selectOption('#ge-age', band); // the age is remembered between pages, so always choose it
  if (mode === 'round') await page.click('#ge-mode');
  if (sk) await skill(page, sk); else await dismiss(page);
}
/** Answers the current question: the right option (or a wrong one) of a choice, or turns the figure of a hands-on exercise to the model. */
async function answer(page, right = true) {
  const { q, crossed } = await ST(page);
  if (q.kind === 'turn') {
    if (!right) { await page.click('#ge-show'); await expect(page.locator('#ge-fb')).not.toBeEmpty(); return { q }; }
    for (const ax of E.turnsBetween(q.start, q.goal, q.dim)) await page.keyboard.press({ z: 'r', x: 't', y: 'y' }[ax]);
    await expect(page.locator('#ge-fb')).not.toBeEmpty();
    return { q };
  }
  const good = E.solve(q)[0];
  const wrong = q.options.map((o, i) => i).filter(i => i !== good && !crossed.includes(i));
  const bad = wrong.find(i => q.options[i].mirror) ?? wrong[0];
  await opt(page, right ? good : bad).click();
  await page.click('#ge-check');
  await expect(page.locator('#ge-fb')).not.toBeEmpty();
  return { q, good, bad };
}
const next = page => page.click('#ge-next');
/** Picks the wrong option, then the right one of the next question; both must show their feedback. */
async function wrongThenRight(page, bad) {
  const { q } = await ST(page), good = E.solve(q)[0];
  const w = bad ?? [...q.options.keys()].find(i => i !== good);
  await opt(page, w).click(); await page.click('#ge-check');
  await expect(page.locator('#ge-fb.bad')).toBeVisible();
  return { q, good, bad: w };
}
const rightNow = async page => {
  const s = await ST(page);
  await opt(page, E.solve(s.q)[0]).click(); await page.click('#ge-check');
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
};

test('UC-GH-220 giraEncaja: the page opens on a playable exercise at once, with no start menu, and the options are in reach on a phone', async ({ page }) => {
  await open(page, `${URL}?seed=11`);
  await page.waitForSelector('#ge-card .ge-q');
  await expect(page.locator('#ge-play')).toHaveCount(0);
  await expect(page.locator('#ge-h1')).toHaveText('Gira y encaja');
  await expect(page.locator('#ge-card .ge-q')).toContainText('modelo');
  await expect(page.locator('#ge-mine')).toBeVisible();
  const { q, done } = await ST(page);
  expect(done).toBe(0); expect(q.skill).toBe('hands');
  const box = await page.locator('#ge-card .ge-q').boundingBox();
  expect(box.y).toBeLessThan(844);
  for (const w of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width: w, height: w < 700 ? 844 : 800 });
    expect(await hScroll(page), 'no horizontal scroll at ' + w).toBeLessThanOrEqual(0);
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-220 giraEncaja: on a desktop the figure on top sits beside the options, on a phone the options come below', async ({ page }) => {
  await start(page, { band: 'b1112', skill: 'rot3' });
  const geo = () => page.evaluate(() => { const a = document.querySelector('.ge-stage').getBoundingClientRect(), b = document.querySelector('.ge-side').getBoundingClientRect(); return { sy: a.top, sr: a.right, sb: a.bottom, ox: b.left, oy: b.top }; });
  let g = await geo();
  expect(g.oy).toBeGreaterThanOrEqual(g.sb - 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  g = await geo();
  expect(g.ox).toBeGreaterThanOrEqual(g.sr - 1); expect(Math.abs(g.oy - g.sy)).toBeLessThan(40);
});

test('UC-GH-221 giraEncaja: a bar of skill tiles switches skill with one tap, the path lists every skill, skills too advanced for the age are disabled', async ({ page }) => {
  await start(page, { band: 'adult' });
  await expect(page.locator('.ge-tile')).toHaveCount(10);
  await expect(page.locator('.ge-tile:disabled')).toHaveCount(0);
  await expect(page.locator('.ge-tile.rec')).toHaveCount(1);
  for (const [id, name] of [['rot3', 'Girar 3D'], ['views', 'Vistas'], ['nets', 'Redes'], ['fit', 'Encajar']]) {
    await expect(tile(page, id)).toContainText(name);
    await skill(page, id);
    await expect(tile(page, id)).toHaveAttribute('aria-pressed', 'true');
    expect((await ST(page)).skill).toBe(id);
    await expect(page.locator('#ge-card .ge-kind')).toContainText(name);
  }
  await page.click('#ge-map-btn');
  await expect(page.locator('#ge-map')).toBeVisible();
  await expect(page.locator('#ge-maplist > li')).toHaveCount(10);
  await expect(page.locator('#ge-maplist > li').first()).toContainText('Sin empezar');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ge-map')).toBeHidden();
  await page.click('#ge-map-btn');
  await page.locator('#ge-maplist > li').nth(5).getByRole('button').click();
  await expect(page.locator('#ge-map')).toBeHidden();
  expect((await ST(page)).skill).toBe('count');
  await page.selectOption('#ge-age', 'b56');
  await expect(page.locator('.ge-tile:disabled')).toHaveCount(4);
  await expect(tile(page, 'views')).toBeDisabled();
  await expect(tile(page, 'views')).toHaveAttribute('aria-label', /Desde 9-10 años/);
  await expect(tile(page, 'hands')).toBeEnabled();
  expect(page.errors).toEqual([]);
});

test('UC-GH-210 giraEncaja: the first time a skill is used a note gives the idea and why it helps, worked examples are one tap away and the exercise stays the same', async ({ page }) => {
  await open(page, `${URL}?seed=11`);
  await page.waitForSelector('#ge-card .ge-q');
  await expect(page.locator('#ge-intro')).toBeVisible();
  await expect(page.locator('#ge-intro-t')).toContainText('Gira con las manos');
  const id = (await ST(page)).q.id;
  await page.click('#ge-intro-ex');
  await expect(page.locator('#ge-lesson')).toBeVisible();
  await expect(page.locator('#ge-lesson-h')).toContainText('Gira con las manos');
  await expect(page.locator('#ge-lesson-why')).toContainText('Por qué ayuda');
  await expect(page.locator('#ge-lesson-ex > li')).toHaveCount(3);
  await expect(page.locator('#ge-lesson-ex > li').first().locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('#ge-lesson-ex > li').first().locator('.ge-ex-work')).toContainText('Gira la figura');
  await page.click('#ge-lesson-go');
  await expect(page.locator('#ge-play-screen')).toBeVisible();
  expect((await ST(page)).q.id).toBe(id);
  await expect(page.locator('#ge-intro')).toBeHidden();
  const used = await page.evaluate(() => GiraEncajaGame._S.lessonEx.map(e => e.sig));
  expect(used).toHaveLength(3);
  const later = await page.evaluate(() => Array.from({ length: 6 }, () => GiraEncajaGame._S.session.next().sig));
  used.forEach(s => expect(later).not.toContain(s));
  await page.click('#ge-rule');
  await expect(page.locator('#ge-lesson-h')).toBeVisible();
  await page.click('#ge-lesson-back');
  await page.reload();
  await page.waitForSelector('#ge-card .ge-q');
  await expect(page.locator('#ge-intro')).toBeHidden();
  await tile(page, 'rot2').click();
  await expect(page.locator('#ge-intro')).toBeVisible();
  await page.click('#ge-intro-ok');
  await expect(page.locator('#ge-intro')).toBeHidden();
  expect(page.errors).toEqual([]);
});

test('UC-GH-211 giraEncaja: tap an option to choose it, tap it again (or Confirm) to answer; one option is right at every band; the number of options follows the band', async ({ page }) => {
  for (const [band, n] of [['b56', 2], ['b78', 3], ['b13', 4]]) {
    await start(page, { band, skill: 'rot2', seed: 21 });
    await expect(page.locator('#ge-options .ge-opt')).toHaveCount(n);
    await expect(page.locator('#ge-check')).toBeDisabled();
    const { q } = await ST(page), good = E.solve(q)[0];
    expect(E.solve(q)).toHaveLength(1);
    await opt(page, good).click();
    await expect(opt(page, good)).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#ge-check')).toBeEnabled();
    expect((await ST(page)).answered).toBe(false);
    await opt(page, good).click();
    await expect(page.locator('#ge-fb.ok')).toContainText('Correcto');
    const s = await ST(page); expect(s.points).toBe(1); expect(s.answered).toBe(true);
    await expect(opt(page, good)).toHaveClass(/right/);
    await expect(page.locator('#ge-next')).toBeVisible();
  }
  await start(page, { band: 'b78', skill: 'rot2', seed: 22 });
  const { q } = await ST(page), good = E.solve(q)[0], other = [0, 1, 2].find(i => i !== good);
  await opt(page, other).click(); await opt(page, good).click();
  expect((await ST(page)).sel).toBe(good);
  await page.click('#ge-check');
  expect((await ST(page)).sel).toBe(good);
  await expect(opt(page, other)).toBeDisabled();
  expect(page.errors).toEqual([]);
});

test('UC-GH-212 giraEncaja: a wrong answer says why, marks the right option and shows the turns that solve it as pictures, one after the other', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'rot2', seed: 31 });
  const { q, good, bad } = await answer(page, false);
  await expect(page.locator('#ge-fb.bad')).toContainText('Incorrecto');
  await expect(page.locator('#ge-fb')).toContainText(q.options[bad].mirror ? 'espejo' : 'otra figura');
  await expect(page.locator('#ge-fb')).toContainText(`opción ${String.fromCharCode(65 + good)}`);
  await expect(opt(page, good)).toHaveClass(/right/); await expect(opt(page, bad)).toHaveClass(/wrong/);
  await expect(page.locator('#ge-expl')).toBeVisible();
  await expect(page.locator('#ge-expl')).toContainText('Gira la figura de arriba');
  await expect(page.locator('#ge-expl svg[role="img"]')).toHaveCount(1);
  await expect(page.locator('#ge-expl button')).toContainText('Ver otra vez');
  await expect(page.locator('#ge-expl .ge-ex-work').last()).toContainText(`Ya coincide con la opción ${String.fromCharCode(65 + good)}`, { timeout: 6000 });
  await page.click('#ge-finish');
  await expect(page.locator('#ge-endlist li').first()).toContainText('Gira la figura');
  expect(page.errors).toEqual([]);
});

test('UC-GH-232 giraEncaja: with reduced motion the explanation is the final picture at once and there is no replay button; cubes name the axes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, { band: 'b1112', skill: 'rot3', seed: 7 });
  const { good } = await answer(page, false);
  await expect(page.locator('#ge-expl')).toBeVisible();
  await expect(page.locator('#ge-expl button')).toHaveCount(0);
  await expect(page.locator('#ge-expl .ge-ex-work').last()).toContainText(`Ya coincide con la opción ${String.fromCharCode(65 + good)}`);
  await expect(page.locator('#ge-expl')).toContainText('cuarto de vuelta');
});

test('UC-GH-213 giraEncaja: hint 1 outlines the longest row of the figure, hint 2 crosses out a wrong option, a right answer after a hint is half a point', async ({ page }) => {
  await start(page, { band: 'b78', skill: 'rot2', seed: 41 });
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText('fila recta');
  await expect(page.locator('#ge-target svg [stroke="#dc2626"]').first()).toBeVisible();
  await page.click('#ge-hint');
  const s = await ST(page);
  expect(s.crossed).toHaveLength(1); expect(s.crossed[0]).not.toBe(E.solve(s.q)[0]);
  await expect(opt(page, s.crossed[0])).toBeDisabled(); await expect(opt(page, s.crossed[0])).toHaveAttribute('data-crossed', 'descartada');
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText('No hay más pistas');
  await answer(page, true);
  expect((await ST(page)).points).toBe(0.5);
  await skill(page, 'count');
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText('capa de abajo tiene');
  await skill(page, 'fold');
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText('pliegues');
  expect(page.errors).toEqual([]);
});

test('UC-GH-214 giraEncaja: a whole round with the keyboard only (arrows, R, T, Y, H, Enter), the figure on top and the options have text descriptions', async ({ page }) => {
  await start(page, { band: 'b1112', skill: 'rot3', seed: 12, mode: 'round' });
  await expect(page.locator('#ge-count')).toHaveText('0/10');
  for (let n = 0; n < 10; n++) {
    const { q } = await ST(page), good = E.solve(q)[0];
    await expect(page.locator('#ge-target')).toHaveAttribute('aria-label', /^Figura que hay que encontrar\. Figura de \d+ cubos\. Capa 1/);
    await expect(opt(page, 0)).toHaveAttribute('aria-label', /^Opción A\. Figura de \d+ cubos/);
    if (n === 0) {
      const before = await page.locator('#ge-target').getAttribute('aria-label');
      await page.keyboard.press('r'); await page.keyboard.press('t'); await page.keyboard.press('y'); await page.keyboard.press('R');
      const { view } = await ST(page);
      expect(E.congruent(view, q.target, 3, false)).toBe(true);
      expect(await page.locator('#ge-target').getAttribute('aria-label')).not.toBe(before);
    }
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
  await page.click('#ge-again');
  await expect(page.locator('#ge-play-screen')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  expect((await ST(page)).sel).toBe(2);
  await page.keyboard.press('h');
  await expect(page.locator('#ge-helpbox')).toContainText('fila recta');
  expect(page.errors).toEqual([]);
});

test('UC-GH-214 giraEncaja: axe is clean in light and dark at 320, 390, 768 and 1280 px on the exercise, the path, the lesson and the feedback; no horizontal scroll; touch targets', async ({ page }) => {
  test.setTimeout(420_000);
  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  const small = (sel, min) => page.evaluate(([s, m]) => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < m || b.w < m), [sel, min]);
  const sizes = [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }];
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript(t => { try { localStorage.setItem('games_hub_theme', t); localStorage.setItem('mathmaster_theme', t); } catch { /* storage blocked */ } }, theme);
    for (const vp of sizes) {
      await page.setViewportSize(vp);
      const skills = vp.width === 390 || vp.width === 1280 ? ['hands', 'rot3', 'views', 'count', 'fold', 'section', 'nets', 'fit', 'mirror'] : ['rot2', 'fold'];
      await start(page, { band: 'b13', seed: 2 });
      if (vp.width === 390) await axe(`${theme} ${vp.width} first exercise`);
      if (vp.width === 390 || vp.width === 1280) { await page.click('#ge-map-btn'); await axe(`${theme} ${vp.width} path`); await page.keyboard.press('Escape'); }
      for (const sk of skills) {
        await skill(page, sk);
        if (sk === skills[0]) await axe(`${theme} ${vp.width} ${sk}`);
        expect(await small('#ge-play-screen button:not(.ge-opt):not(.ge-figbtn)', 44), `targets ${sk} ${vp.width}`).toEqual([]);
        expect(await small('.ge-tile', 44), `tiles ${sk} ${vp.width}`).toEqual([]);
        expect(await small('#ge-options .ge-opt, .ge-figbtn', 56), `options ${sk} ${vp.width}`).toEqual([]);
        await answer(page, false);
        await axe(`${theme} ${vp.width} ${sk} feedback`);
      }
      if (vp.width === 390) {
        await page.click('#ge-rule'); await axe(`${theme} lesson`); await page.click('#ge-lesson-go');
        await page.click('#ge-finish'); await expect(page.locator('#ge-end')).toBeVisible(); await axe(`${theme} end`);
      }
    }
  }
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('ge-barfill')).transitionDuration)).toBe('0s');
  expect(page.errors).toEqual([]);
});

test('UC-GH-215 giraEncaja: the age decides the skills, the figures, the options and the mirror; the level of a skill follows the answers', async ({ page }) => {
  await start(page, { band: 'b56', skill: 'rot2', seed: 51 });
  let { q } = await ST(page);
  expect(q.options).toHaveLength(2); expect(q.options.every(o => !o.mirror)).toBe(true); expect(q.dim).toBe(2);
  await start(page, { band: 'b910', skill: 'rot2', seed: 51 });
  ({ q } = await ST(page));
  expect(q.options.some(o => o.mirror)).toBe(true);
  await start(page, { band: 'b1112', skill: 'rot3', seed: 51 });
  ({ q } = await ST(page));
  expect(q.dim).toBe(3);
  expect(await page.locator('#ge-options svg').first().innerHTML()).toContain('polygon');
  await start(page, { band: 'b78', skill: 'rot2', seed: 52 });
  await expect(page.locator('#ge-level')).toHaveText('Nivel 1 de 3');
  for (let i = 0; i < 3; i++) { await answer(page, true); await next(page); }
  await expect(page.locator('#ge-level')).toHaveText('Nivel 2 de 3');
  await expect(page.locator('#ge-helpbox')).toContainText('Subes al nivel 2');
  expect((await ST(page)).q.level).toBe(2);
  for (let i = 0; i < 2; i++) { await answer(page, false); await next(page); }
  await expect(page.locator('#ge-level')).toHaveText('Nivel 1 de 3');
  await expect(page.locator('#ge-helpbox')).toContainText('Bajas al nivel 1');
  await page.selectOption('#ge-age', 'b910');
  expect(await page.evaluate(() => AgeLevel.get())).toBe('b910');
  await expect(page.locator('#ge-card .ge-q')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-216 giraEncaja: endless play never repeats a question, the same seed gives the same session, a round of ten ends with stars', async ({ page }) => {
  test.setTimeout(180_000);
  const run = async () => {
    await page.evaluate(() => localStorage.clear()).catch(() => { /* first page */ }); // same progress, same session
    await start(page, { band: 'b78', skill: 'rot2', seed: 61 });
    const seen = [];
    for (let i = 0; i < 25; i++) { seen.push((await ST(page)).q.sig); await answer(page, true); await next(page); }
    return seen;
  };
  const a = await run();
  expect(new Set(a).size).toBe(25);
  expect(await run()).toEqual(a);
  await expect(page.locator('#ge-count')).toHaveText('25');
  await start(page, { band: 'b78', skill: 'rot2', seed: 62, mode: 'round' });
  for (let i = 0; i < 9; i++) { await answer(page, i < 8); await next(page); }
  await answer(page, true);
  await expect(page.locator('#ge-next')).toHaveText('Terminar');
  await next(page);
  await expect(page.locator('#ge-end')).toBeVisible();
  await expect(page.locator('#ge-endtext')).toContainText('9 de 10 puntos');
  await expect(page.locator('#ge-stars .ge-star.on')).toHaveCount(3);
  await expect(page.locator('#ge-endlist li')).toHaveCount(1);
  await page.click('#ge-home-btn');
  await expect(page.locator('#ge-card .ge-q')).toBeVisible();
});

test('UC-GH-216 giraEncaja: when nothing new is left at all the game says so instead of repeating', async ({ page }) => {
  await start(page, { band: 'b56', skill: 'hands', seed: 5 });
  await page.evaluate(() => { const S = GiraEncajaGame._S; let nulls = 0, n = 0; while (nulls < 6 && n++ < 3000) nulls = S.session.next() ? 0 : nulls + 1; });
  await answer(page, true); await next(page);
  await expect(page.locator('#ge-end')).toBeVisible();
  await expect(page.locator('#ge-endtitle')).toHaveText('Has visto todo lo de esta habilidad');
  await expect(page.locator('#ge-endnote')).toBeVisible();
});

test('UC-GH-217 giraEncaja: after the first visit the game opens and plays with no connection', async ({ page, context }) => {
  await open(page, URL + '?seed=3');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForSelector('#ge-card .ge-q');
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#ge-h1')).toHaveText('Gira y encaja');
  await page.waitForSelector('#ge-card .ge-q');
  await page.selectOption('#ge-age', 'b1112');
  for (const sk of ['rot3', 'fold', 'nets']) { await skill(page, sk); await answer(page, true); await expect(page.locator('#ge-fb.ok')).toBeVisible(); }
  await context.setOffline(false);
});

test('UC-GH-218 giraEncaja: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await open(page, URL + '?seed=9');
  await page.waitForSelector('#ge-card .ge-q');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    GiraEncajaGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.selectOption('#ge-age', 'b13');
  await page.click('#ge-mode');
  await skill(page, 'rot3');
  for (let i = 0; i < 10; i++) { await answer(page, true); await next(page); }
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
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('#ge-home-btn');
  await answer(page, true);
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
  await skill(page, 'fold');
  await answer(page, true);
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
  expect(page.errors.filter(e => !/offline/.test(e))).toEqual([]);
});

test('UC-GH-219 giraEncaja: a guest plays with no account, progress stays in this browser, interface in es, en and eu', async ({ page }) => {
  await open(page, URL + '?seed=5');
  await page.waitForSelector('#ge-card .ge-q');
  await page.evaluate(() => { window.__sent = 0; PlatformFirestore.updateGameStats = async () => { window.__sent++; }; });
  await expect(page.locator('#ge-basque')).toBeHidden();
  await page.click('#ge-mode');
  await skill(page, 'rot2');
  for (let i = 0; i < 10; i++) { await answer(page, true); await next(page); }
  await expect(page.locator('#ge-end')).toBeVisible();
  expect(await page.evaluate(() => window.__sent)).toBe(0);
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('giraEncaja_prog_guest')));
  expect(prog.v).toBe(2); expect(prog.m.b78.rot2).toMatchObject({ answered: 10, correct: 10 }); expect(prog.intro.rot2).toBe(1); expect(prog.answered).toBe(10);
  expect(prog.m.b78.rot2.sub).toBeGreaterThanOrEqual(3);
  await page.click('#ge-home-btn');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ge-h1')).toHaveText('Turn and fit');
  await expect(tile(page, 'rot2')).toContainText('Turn 2D');
  await expect(page.locator('#ge-q')).toHaveText('Which option is the figure on top, only turned?');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#ge-h1')).toHaveText('Biratu eta doitu');
  await expect(page.locator('#ge-basque')).toBeVisible();
  await expect(page.locator('#ge-q')).toHaveText('Zein aukera da goiko irudia, biratuta soilik?');
  await expect(opt(page, 0)).toHaveAttribute('aria-label', /^A aukera\. /);
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#ge-q')).toContainText('¿Cuál de las opciones');
  await page.reload(); await page.waitForSelector('#ge-card .ge-q');
  await page.click('#ge-map-btn');
  await expect(page.locator('#ge-maplist > li').nth(1)).toContainText('10 ejercicios');
  expect(page.errors).toEqual([]);
});

test('UC-GH-222 giraEncaja: tap your figure to turn it to the model; aids fade with the level', async ({ page }) => {
  await start(page, { band: 'b78', seed: 71 });
  await expect(page.locator('#ge-mine')).toBeVisible();
  await expect(page.locator('#ge-turns')).toContainText('Giros: 0');
  await expect(page.locator('#ge-turns')).toContainText('Giros que hacen falta: 1');
  let { q } = await ST(page);
  expect(q.kind).toBe('turn'); expect(q.need).toBe(1);
  await page.click('#ge-hint');
  await expect(page.locator('#ge-helpbox')).toContainText('Hacen falta 1 giros');
  await page.click('#ge-mine');
  await expect(page.locator('#ge-fb.ok')).toContainText('¡Igual que el modelo!');
  await expect(page.locator('#ge-fb')).toContainText('1 giros (lo mínimo era 1)');
  expect((await ST(page)).points).toBe(1);
  await expect(page.locator('#ge-mine')).toBeDisabled();
  await next(page);
  for (let i = 0; i < 2; i++) { await answer(page, true); await next(page); }
  await expect(page.locator('#ge-level')).toHaveText('Nivel 2 de 3');
  await expect(page.locator('#ge-turns')).not.toContainText('hacen falta');
  ({ q } = await ST(page)); expect(q.need).toBe(2);
  await page.click('#ge-mine'); await page.click('#ge-mine');
  await expect(page.locator('#ge-fb.ok')).toBeVisible();
  await next(page);
  await page.click('#ge-show');
  await expect(page.locator('#ge-fb.bad')).toBeVisible();
  await expect(page.locator('#ge-expl')).toContainText('Gira la figura de arriba');
  expect(page.errors).toEqual([]);
});

test('UC-GH-222 giraEncaja: cubes turn about three axes with R, T and Y or the buttons', async ({ page }) => {
  await start(page, { band: 'b1112', skill: 'hands', seed: 72 });
  await expect(page.locator('#ge-rot')).toBeVisible(); await expect(page.locator('#ge-tilt')).toBeVisible(); await expect(page.locator('#ge-tilt2')).toBeVisible();
  const { q } = await ST(page);
  expect(q.dim).toBe(3);
  const turns = E.turnsBetween(q.start, q.goal, 3);
  expect(turns.length).toBe(1);
  await page.click({ z: '#ge-rot', x: '#ge-tilt', y: '#ge-tilt2' }[turns[0]]);
  await expect(page.locator('#ge-fb.ok')).toContainText('Igual que el modelo');
});

test('UC-GH-222 giraEncaja: level 3 of flat hands-on asks how many quarter turns before turning', async ({ page }) => {
  await start(page, { band: 'b78', skill: 'hands', seed: 73 });
  for (let i = 0; i < 6; i++) { await answer(page, true); await next(page); }
  await expect(page.locator('#ge-level')).toHaveText('Nivel 3 de 3');
  await expect(page.locator('#ge-card .ge-q')).toContainText('cuartos de vuelta');
  await expect(page.locator('#ge-options .ge-opt')).toHaveCount(3);
  await expect(page.locator('#ge-options .ge-opt').first()).toHaveAttribute('aria-label', /^Opción A\. 1$/);
  await wrongThenRight(page);
  await expect(page.locator('#ge-fb.bad')).toContainText('No son esos cuartos de vuelta');
  await expect(page.locator('#ge-expl svg[role="img"]')).toHaveCount(1);
  await next(page);
  await rightNow(page);
});

test('UC-GH-223 giraEncaja: mirror, the mirror image is right and the turned copy is the trap', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'mirror', seed: 81 });
  await expect(page.locator('#ge-card .ge-q')).toContainText('espejo');
  const { q } = await ST(page), good = E.solve(q)[0];
  const trap = q.options.findIndex((o, i) => i !== good && E.congruent(q.target, o.cells, q.dim, false));
  expect(trap).toBeGreaterThanOrEqual(0);
  await wrongThenRight(page, trap);
  await expect(page.locator('#ge-fb')).toContainText('misma figura, solo girada');
  await expect(page.locator('#ge-expl')).toContainText('Dale la vuelta como en un espejo');
  await expect(page.locator('#ge-expl .ge-ex-work').last()).toContainText('Ya coincide con la opción', { timeout: 8000 });
  await next(page);
  await rightNow(page);
});

test('UC-GH-224 giraEncaja: views, pick the view of a stack and pick the stack of three views', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'views', seed: 91 });
  let { q } = await ST(page);
  expect(q.mode).toBe('view');
  await expect(page.locator('#ge-card .ge-q')).toContainText(q.which === 'front' ? 'de frente' : q.which === 'top' ? 'desde arriba' : 'desde la derecha');
  await expect(page.locator('.ge-stage svg')).toHaveCount(1);
  await wrongThenRight(page);
  await expect(page.locator('#ge-expl .ge-stemitem')).toHaveCount(4);
  await expect(page.locator('#ge-expl')).toContainText('Arriba'); await expect(page.locator('#ge-expl')).toContainText('Frente'); await expect(page.locator('#ge-expl')).toContainText('Derecha');
  await page.selectOption('#ge-age', 'adult'); await skill(page, 'views');
  ({ q } = await ST(page));
  expect(q.mode).toBe('figure');
  await expect(page.locator('#ge-card .ge-q')).toHaveText('¿Qué figura tiene estas tres vistas?');
  await expect(page.locator('.ge-stage .ge-stemitem')).toHaveCount(3);
  await expect(page.locator('.ge-stage')).toContainText('Arriba');
  await expect(page.locator('#ge-options .ge-opt')).toHaveCount(4);
  await rightNow(page);
});

test('UC-GH-225 giraEncaja: count cubes, hidden ones too; the visible count is the trap, the explanation counts layer by layer', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'count', seed: 101 });
  const { q } = await ST(page);
  expect(q.hidden).toBeGreaterThan(0);
  await expect(page.locator('#ge-card .ge-q')).toContainText('Cuántos cubos');
  const trap = q.options.findIndex(o => o.n === q.stack.length - q.hidden);
  expect(trap).toBeGreaterThanOrEqual(0);
  await wrongThenRight(page, trap);
  await expect(page.locator('#ge-fb')).toContainText('solo los cubos que se ven');
  await expect(page.locator('#ge-expl')).toContainText('Cubos por capas, de abajo arriba');
  await expect(page.locator('#ge-expl')).toContainText('Los cubos en rojo estaban tapados');
  expect(await page.locator('#ge-expl .ge-stemitem').count()).toBeGreaterThanOrEqual(3);
  await next(page);
  await rightNow(page);
});

test('UC-GH-226 giraEncaja: fold and punch, the creases are drawn, the explanation opens the folds one at a time', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'fold', seed: 111 });
  const { q } = await ST(page);
  expect(q.ops).toHaveLength(2);
  await expect(page.locator('#ge-card .ge-howto')).toContainText('Dobla');
  await expect(page.locator('.ge-stage .ge-stemitem')).toHaveCount(3);
  await expect(page.locator('.ge-stage svg [stroke-dasharray="5 3"]')).toHaveCount(2);
  await expect(page.locator('#ge-options .ge-opt svg circle').first()).toBeVisible();
  await wrongThenRight(page);
  await expect(page.locator('#ge-expl .ge-stemitem')).toHaveCount(3);
  await expect(page.locator('#ge-expl')).toContainText('Papel abierto');
  await next(page);
  await rightNow(page);
  await page.selectOption('#ge-age', 'adult'); await skill(page, 'fold');
  expect((await ST(page)).q.n).toBe(8);
});

test('UC-GH-227 giraEncaja: cut a stack, the cut face is in red and the silhouette is a trap', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'section', seed: 121 });
  await expect(page.locator('#ge-card .ge-q')).toContainText('Se corta la figura');
  await expect(page.locator('.ge-stage .ge-stemitem')).toHaveCount(2);
  await expect(page.locator('.ge-stage svg [stroke="#dc2626"]').first()).toBeVisible();
  await wrongThenRight(page);
  await expect(page.locator('#ge-expl')).toContainText('tiene esta forma desde arriba');
  await expect(page.locator('#ge-expl svg[role="img"]')).toHaveCount(1);
  await next(page);
  await rightNow(page);
});

test('UC-GH-228 giraEncaja: nets, the explanation numbers the faces and shows which drawings fold', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'nets', seed: 131 });
  await expect(page.locator('#ge-card .ge-q')).toHaveText('¿Cuál de estos dibujos se puede plegar para hacer un cubo?');
  await expect(page.locator('#ge-options .ge-opt')).toHaveCount(3);
  await wrongThenRight(page);
  await expect(page.locator('#ge-fb')).toContainText(/cuatro cuadrados|misma cara/);
  await expect(page.locator('#ge-expl .ge-stemitem')).toHaveCount(3);
  await expect(page.locator('#ge-expl')).toContainText('suman 7');
  await expect(page.locator('#ge-expl svg text').first()).toBeVisible();
  await next(page);
  await rightNow(page);
});

test('UC-GH-229 giraEncaja: fit the piece, turn it but not flip it, the explanation turns it into the hole', async ({ page }) => {
  await start(page, { band: 'b910', skill: 'fit', seed: 141 });
  await expect(page.locator('#ge-card .ge-q')).toContainText('encaja en el hueco');
  await expect(page.locator('.ge-stage svg [stroke-dasharray="4 3"]').first()).toBeVisible();
  await wrongThenRight(page);
  await expect(page.locator('#ge-expl')).toContainText('La pieza encaja', { timeout: 8000 });
  await next(page);
  await rightNow(page);
});

test('UC-GH-230 giraEncaja: mastery and review follow the answers, survive a reload and drive the recommendation', async ({ page }) => {
  await start(page, { band: 'b78', skill: 'rot2', seed: 151 });
  for (let i = 0; i < 3; i++) { await answer(page, true); await next(page); }
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('giraEncaja_prog_guest')));
  expect(prog.m.b78.rot2).toMatchObject({ sub: 2, answered: 3, correct: 3, box: 1 });
  expect(prog.last.b78).toBe('rot2');
  await page.reload(); await page.waitForSelector('#ge-card .ge-q');
  expect((await ST(page)).skill).toBe('rot2');
  await expect(tile(page, 'rot2')).toHaveAttribute('aria-label', /Practicando/);
  expect(await tile(page, 'rot2').locator('.ge-tile-bar i').evaluate(e => e.style.width)).not.toBe('0%');
  expect((await ST(page)).sub).toBe(2);
  await page.evaluate(() => {
    const k = 'giraEncaja_prog_guest', p = JSON.parse(localStorage.getItem(k));
    p.m.b78.hands = { sub: 3, right: 0, wrong: 0, answered: 30, correct: 30, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], box: 1, due: Date.now() - 1000, last: Date.now() - 9e8 };
    Object.assign(p.m.b78.rot2, { recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], sub: 3, answered: 40, due: Date.now() + 1e9 });
    p.last = {};
    localStorage.setItem(k, JSON.stringify(p));
  });
  await page.reload(); await page.waitForSelector('#ge-card .ge-q');
  expect((await ST(page)).skill).toBe('hands');
  await expect(tile(page, 'hands')).toHaveClass(/due/);
  await expect(tile(page, 'hands')).toHaveAttribute('aria-label', /Dominada.*Te recomendamos esta.*Toca repasar/);
  await page.click('#ge-map-btn');
  await expect(page.locator('#ge-maplist > li').first()).toContainText('Dominada');
  expect(page.errors).toEqual([]);
});

test('UC-GH-231 giraEncaja: the figure on top turns when tapped, the options are at least 56 px', async ({ page }) => {
  await start(page, { band: 'b78', skill: 'rot2', seed: 161 });
  const { q } = await ST(page);
  expect(await page.locator('#ge-target').getAttribute('aria-label')).toContain('Toca la figura para girarla');
  const box = await page.locator('#ge-target').boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(56); expect(box.height).toBeGreaterThanOrEqual(56);
  await page.click('#ge-target');
  const { view } = await ST(page);
  expect(E.congruent(view, q.target, 2, false)).toBe(true);
  expect(JSON.stringify(view)).not.toBe(JSON.stringify(q.target));
  await page.click('#ge-reset');
  expect(JSON.stringify((await ST(page)).view)).toBe(JSON.stringify(q.target));
  for (let i = 0; i < 4; i++) await page.click('#ge-target');
  expect(JSON.stringify((await ST(page)).view)).toBe(JSON.stringify(q.target));
});

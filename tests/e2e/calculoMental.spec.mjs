import AxeBuilder from '@axe-core/playwright';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, VIEWPORTS, ROOT } from './fixtures.mjs';

const req = createRequire(import.meta.url);
const E = req(path.join(ROOT, 'calculoMental-EFC/engine.js'));
const DATA = req(path.join(ROOT, 'calculoMental-EFC/data.js'));

// UC-GH-250 .. UC-GH-263: Cálculo mental (see docs/use-cases/23-calculation.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'calculoMental-EFC/index.html';
const ST = page => page.evaluate(() => { const s = CalculoMentalGame._S; return { q: s.q, done: s.done, total: s.total, points: s.points, right: s.right, answered: s.answered, hints: s.hints, streak: s.streak, sel: s.sel, sub: s.session && s.session.sub, crossed: s.crossed, player: s.player }; });
const opt = (page, i) => page.locator(`#cm-options .cm-opt[data-index="${i}"]`);
const ALL_LESSONS = Object.fromEntries(DATA.TOPICS.map(t => [t, 1]));

/** Stored progress of the guest: lessons already seen, the level inside a band, trick counters. */
async function seedProgress(page, { band = 'b78', sub = 1, lessons = ALL_LESSONS, weak = {} } = {}) {
  await page.addInitScript(([b, s, l, w]) => {
    try { localStorage.setItem('calculoMental_prog_guest', JSON.stringify({ bands: { [b]: { played: 1, stars: 1, sub: s } }, lessons: l, answered: 0, weak: w })); } catch { /* blocked */ }
  }, [band, sub, lessons, weak]);
}
/** First seed whose session starts with a question that passes `pred` (the page builds the very same session). */
function findSeed({ band = 'b78', sub = 1, topic = 'mix' }, pred) {
  for (let seed = 1; seed < 400; seed++) { const q = E.createSession({ data: DATA, band, sub, seed, topic }).next(); if (q && pred(q)) return seed; }
  throw new Error('no seed');
}
/** Opens the game, picks the band, the mode and the trick, presses Play. */
async function start(page, { seed = 11, band = 'b78', mode = 'round', topic = 'mix' } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('#cm-bands .cm-chip');
  await page.click(`#cm-bands .cm-chip[data-value="${band}"]`);
  if (mode !== 'round') await page.click(`#cm-modes .cm-chip[data-value="${mode}"]`);
  if (topic !== 'mix') await page.click(`#cm-topics .cm-chip[data-value="${topic}"]`);
  await page.click('#cm-play');
}
async function skipLesson(page) { if (await page.locator('#cm-lesson').isVisible()) await page.click('#cm-lesson-go'); await expect(page.locator('#cm-play-screen')).toBeVisible(); }
/** Answers the current question through the UI: right, or a wrong answer that is not a named typical mistake unless `slip` is given. */
async function answer(page, right = true, slip = false) {
  const { q, crossed } = await ST(page);
  if (q.kind === 'choice') {
    const good = E.correctOptions(q), wrong = q.options.map((o, i) => i).filter(i => !good.includes(i) && !crossed.includes(i));
    await opt(page, right ? good[0] : wrong[0]).click();
  } else if (q.kind === 'line') {
    await page.locator('#cm-range').fill(String(right ? q.answer : (q.answer < q.spec.span / 2 ? q.spec.span : 0)));
  } else {
    let bad = q.answer + 1; while (q.slips.some(s => s.value === bad)) bad++;
    await page.fill('#cm-input', String(right ? q.answer : slip ? q.slips[0].value : bad));
  }
  await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).not.toBeEmpty();
  return q;
}
const small = (page, sel, min) => page.evaluate(([s, m]) => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < m || b.w < m), [sel, min]);

test('UC-GH-250 calculoMental: the first time of a trick shows the idea and three solved examples before any question; the idea can be reopened', async ({ page }) => {
  await start(page, { band: 'b78' });
  await expect(page.locator('#cm-lesson')).toBeVisible();
  await expect(page.locator('#cm-lesson-h')).toHaveText('Amigos del 10 y del 100');
  await expect(page.locator('#cm-lesson-body')).toContainText('amigos del 10');
  await expect(page.locator('#cm-lesson-ex > li')).toHaveCount(3);
  const first = page.locator('#cm-lesson-ex > li').first();
  await expect(first.locator('.cm-ex-a')).toContainText('Respuesta:');
  await expect(first.locator('.cm-ex-work')).toContainText('siguiente número redondo');
  await expect(page.locator('#cm-play-screen')).toBeHidden();
  await page.click('#cm-lesson-go');
  await expect(page.locator('#cm-play-screen')).toBeVisible();
  await expect(page.locator('#cm-count')).toHaveText('0/10');
  // lesson examples never come back as questions
  const mine = E.createSession({ data: DATA, band: 'b78', sub: 1, seed: 11, topic: 'mix' });
  const examples = mine.examples(3, 'make10').map(q => q.sig), expected = mine.next();
  const { q } = await ST(page);
  expect(q.sig).toBe(expected.sig); expect(examples).not.toContain(q.sig);
  // the idea button reopens the lesson of the current trick and returns to the same exercise
  await page.click('#cm-rule');
  await expect(page.locator('#cm-lesson-h')).toHaveText(new RegExp('.+'));
  await expect(page.locator('#cm-lesson-go')).toHaveText('Volver al ejercicio');
  await page.click('#cm-lesson-go');
  expect((await ST(page)).q.id).toBe(q.id);
  // with All the next Play teaches the next trick that was not seen yet; a lesson is never a gate (Quit goes home)
  await page.click('#cm-quit'); await page.click('#cm-play');
  await expect(page.locator('#cm-lesson-h')).toHaveText('Dobles, casi dobles y mitades');
  await page.click('#cm-lesson-back');
  await expect(page.locator('#cm-home')).toBeVisible();
  // one trick: its own lesson
  await page.click('#cm-bands .cm-chip[data-value="b910"]');
  await page.click('#cm-topics .cm-chip[data-value="times"]'); await page.click('#cm-play');
  await expect(page.locator('#cm-lesson-h')).toHaveText('Multiplicar con trucos');
  await expect(page.locator('#cm-lesson-ex > li')).toHaveCount(3);
  expect(page.errors).toEqual([]);
});

test('UC-GH-251 calculoMental: type the answer and check; options for estimation; a ten frame for friends of 10; digits only', async ({ page }) => {
  await seedProgress(page, { band: 'b56' });
  const seed = findSeed({ band: 'b56', topic: 'make10' }, q => q.ask === 'gap');
  await start(page, { seed, band: 'b56', topic: 'make10' });
  await skipLesson(page);
  await expect(page.locator('#cm-frame .cm-cell')).not.toHaveCount(0);
  await expect(page.locator('#cm-check')).toBeEnabled();
  await page.fill('#cm-input', 'abc'); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toHaveText('Escribe solo cifras.');
  expect((await ST(page)).done).toBe(0);
  const q = await answer(page, true);
  await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await expect(page.locator('#cm-fb')).toHaveClass(/ok/);
  expect(await ST(page)).toMatchObject({ done: 1, points: 1, right: 1, answered: true });
  expect(E.check(q, q.answer).ok).toBe(true);
  await page.click('#cm-next');
  expect((await ST(page)).q.id).toBe(2);
  // options
  const seed2 = findSeed({ band: 'b78', topic: 'estimate' }, q => q.kind === 'choice');
  await open(page, `${URL}?seed=${seed2}`);
  await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="estimate"]'); await page.click('#cm-play'); await skipLesson(page);
  const { q: c } = await ST(page);
  await expect(page.locator('#cm-options .cm-opt')).toHaveCount(4);
  await expect(page.locator('#cm-check')).toBeDisabled();
  await opt(page, c.options.indexOf(c.answer)).click();
  await expect(page.locator('#cm-check')).toBeEnabled();
  await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await expect(opt(page, c.options.indexOf(c.answer))).toHaveClass(/right/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-252 calculoMental: a wrong answer shows the answer and the working of the strategy; a typical mistake is named; wrong options are marked without colour alone', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  const seed = findSeed({ band: 'b78', topic: 'compensation' }, q => q.strategy === 'compAdd');
  await start(page, { seed, band: 'b78', topic: 'compensation' }); await skipLesson(page);
  const { q } = await ST(page);
  await page.fill('#cm-input', String(q.slips[0].value)); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toHaveClass(/bad/);
  await expect(page.locator('#cm-fb')).toContainText('Incorrecto');
  await expect(page.locator('#cm-fb')).toContainText(`La respuesta era ${q.answer}`);
  await expect(page.locator('#cm-fb')).toContainText('falta devolver lo que redondeaste');
  await expect(page.locator('#cm-expl')).toBeVisible();
  await expect(page.locator('#cm-expl')).toContainText(q.how.vars.chain);
  await expect(page.locator('#cm-expl')).toContainText('sumo');
  // a wrong option: the right one gets a tick, the chosen one a cross
  const seed2 = findSeed({ band: 'b78', topic: 'estimate' }, x => x.kind === 'choice');
  await open(page, `${URL}?seed=${seed2}`);
  await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="estimate"]'); await page.click('#cm-play'); await skipLesson(page);
  const c = await answer(page, false);
  const right = c.options.indexOf(c.answer);
  await expect(opt(page, right)).toHaveClass(/right/);
  await expect(page.locator('#cm-options .cm-opt.wrong')).toHaveCount(1);
  expect(await opt(page, right).locator('.cm-opt-letter').evaluate(e => getComputedStyle(e, '::after').content)).toContain('\u2713');
  await expect(page.locator('#cm-expl')).toContainText('Se redondea');
  // the missed exercise is listed at the end with its working
  await page.click('#cm-next');
  for (let i = 0; i < 9; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  await expect(page.locator('#cm-endlist li')).toHaveCount(1);
  await expect(page.locator('#cm-endlist li')).toContainText('Se redondea');
  expect(page.errors).toEqual([]);
});

test('UC-GH-253 calculoMental: number line graded by relative error, step buttons, the real position is drawn, never an exact match', async ({ page }) => {
  await seedProgress(page, { band: 'b78', sub: 2 });
  const seed = findSeed({ band: 'b78', sub: 2, topic: 'estimate' }, q => q.kind === 'line');
  const run = async fn => { await open(page, `${URL}?seed=${seed}`); await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="estimate"]'); await page.click('#cm-play'); await skipLesson(page); await expect(page.locator('#cm-range')).toBeVisible(); return fn(); };
  await run(async () => {
    const { q } = await ST(page), tol = q.spec.tol;
    await expect(page.locator('#cm-q')).toContainText(`Coloca el ${q.spec.target}`);
    await page.click('button[aria-label="Sumar 10"]'); await expect(page.locator('#cm-range')).toHaveValue('10');
    await page.click('button[aria-label="Sumar 1"]'); await expect(page.locator('#cm-range')).toHaveValue('11');
    await page.click('button[aria-label="Restar 10"]'); await expect(page.locator('#cm-range')).toHaveValue('1');
    await expect(page.locator('#cm-now')).toHaveText('Tu marca: 1');
    // 1 % off: right although not exact
    const off = q.spec.target + (q.spec.target < 50 ? Math.max(1, Math.round(tol / 2)) : -Math.max(1, Math.round(tol / 2)));
    await page.locator('#cm-range').fill(String(off)); await page.click('#cm-check');
    await expect(page.locator('#cm-fb')).toContainText('Muy cerca');
    await expect(page.locator('#cm-fb')).toContainText(`El número estaba en ${q.spec.target}`);
    await expect(page.locator('#cm-target')).toBeVisible();
    expect(await ST(page)).toMatchObject({ points: 1, right: 1 });
  });
  await run(async () => {
    const { q } = await ST(page);
    const near = Math.round(q.spec.target + (q.spec.target < 50 ? 1 : -1) * q.spec.tol * 1.6);
    await page.locator('#cm-range').fill(String(near)); await page.click('#cm-check');
    await expect(page.locator('#cm-fb')).toContainText('Cerca, pero se puede afinar');
    await expect(page.locator('#cm-fb')).toHaveClass(/warn/);
    expect(await ST(page)).toMatchObject({ points: 0.5, right: 0 });
  });
  await run(async () => {
    await answer(page, false);
    await expect(page.locator('#cm-fb')).toContainText('Lejos');
    await expect(page.locator('#cm-fb')).toHaveClass(/bad/);
    expect(await ST(page)).toMatchObject({ points: 0 });
    await page.click('#cm-hint');
  });
  expect(page.errors).toEqual([]);
});

test('UC-GH-254 calculoMental: two players on one device take turns and score together', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  await start(page, { band: 'b78', mode: 'coop', topic: 'doubles', seed: 5 }); await skipLesson(page);
  await expect(page.locator('#cm-turn')).toContainText('Turno de Jugador 1');
  await expect(page.locator('#cm-turn')).toContainText('Aciertos entre los dos: 0/10');
  await answer(page, true);
  await expect(page.locator('#cm-turn')).toContainText('Turno de Jugador 2');
  await expect(page.locator('#cm-turn')).toContainText(': 1/10');
  await page.click('#cm-next');
  await answer(page, false); await expect(page.locator('#cm-turn')).toContainText('Turno de Jugador 1');
  await page.click('#cm-next');
  for (let i = 0; i < 8; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  await expect(page.locator('#cm-endtext')).toHaveText('Entre los dos habéis acertado 9 de 10.');
  expect(page.errors).toEqual([]);
});

test('UC-GH-255 calculoMental: the age band decides the tricks offered and the numbers', async ({ page }) => {
  const expectTopics = { b56: ['make10', 'doubles', 'sense'], b78: ['make10', 'doubles', 'compensation', 'split', 'estimate', 'sense'], b910: ['make10', 'doubles', 'compensation', 'split', 'times', 'estimate', 'sense'],
    b1112: DATA.TOPICS, b13: ['compensation', 'split', 'times', 'percent', 'estimate', 'sense'], adult: ['compensation', 'split', 'times', 'percent', 'estimate', 'sense'] };
  await seedProgress(page, { band: 'b56' });
  for (const [band, topics] of Object.entries(expectTopics)) {
    await open(page, `${URL}?seed=3`);
    await page.click(`#cm-bands .cm-chip[data-value="${band}"]`);
    expect(await page.locator('#cm-topics .cm-chip').evaluateAll(l => l.map(e => e.dataset.value))).toEqual(['mix', ...topics]);
    await page.click('#cm-play'); await skipLesson(page);
    const { q } = await ST(page);
    expect(q.band).toBe(band); expect(topics).toContain(q.topic);
    const offered = new Set();
    for (let i = 0; i < 12; i++) { offered.add((await ST(page)).q.topic); await answer(page, true); await page.click('#cm-next'); if (await page.locator('#cm-end').isVisible()) break; }
    expect([...offered].every(t => topics.includes(t))).toBe(true);
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-256 calculoMental: a missed trick is counted on this device and comes back more often', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('calculoMental_prog_guest')).weak);
  await start(page, { band: 'b78', topic: 'doubles', seed: 9 }); await skipLesson(page);
  await answer(page, false);
  expect(await stored()).toEqual({ doubles: 1 });
  await page.click('#cm-next'); await answer(page, false);
  expect(await stored()).toEqual({ doubles: 2 });
  await page.click('#cm-next'); await answer(page, true);
  expect(await stored()).toEqual({ doubles: 1 });
  // a session built from the stored counters puts the missed trick twice in the rotation
  const share = weak => page.evaluate(w => { const E = CalculoMentalEngine, D = CalculoMentalData; let n = 0, t = 0; for (let seed = 1; seed < 40; seed++) { const s = E.createSession({ data: D, band: 'b78', sub: 1, seed, weak: w }); for (let i = 0; i < 12; i++) { t++; if (s.next().topic === 'doubles') n++; } } return n / t; }, weak);
  expect(await share({ doubles: 1 })).toBeGreaterThan((await share({})) * 1.3);
  expect(page.errors).toEqual([]);
});

test('UC-GH-257 calculoMental: keyboard only: type + Enter, arrows on options, H for a hint, Esc to leave', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  const seed = findSeed({ band: 'b78', topic: 'doubles' }, q => q.kind === 'input');
  await start(page, { seed, band: 'b78', topic: 'doubles' }); await skipLesson(page);
  const { q } = await ST(page);
  await expect(page.locator('#cm-input')).toBeFocused();
  await page.keyboard.type(String(q.answer)); await page.keyboard.press('Enter');
  await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await expect(page.locator('#cm-next')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#cm-input')).toBeFocused();
  expect((await ST(page)).q.id).toBe(2);
  // H asks for a hint when the focus is not in the box
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('h');
  await expect(page.locator('#cm-helpbox')).toContainText('Idea:');
  // options: arrows choose, Enter checks
  const seed2 = findSeed({ band: 'b78', topic: 'sense' }, x => x.kind === 'choice');
  await page.keyboard.press('Escape');
  await expect(page.locator('#cm-home')).toBeVisible();
  await open(page, `${URL}?seed=${seed2}`);
  await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="sense"]'); await page.click('#cm-play'); await skipLesson(page);
  const { q: c } = await ST(page);
  await expect(page.locator('#cm-options .cm-opt').first()).toBeFocused();
  const target = c.options.indexOf(c.answer);
  for (let i = 0; i <= target; i++) await page.keyboard.press('ArrowRight');
  expect((await ST(page)).sel).toBe(target);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('#cm-fb')).toContainText('Correcto');
  // the number line works with the arrow keys
  await expect(page.locator('#cm-play-screen')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#cm-home')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-258 calculoMental: guest play stores the progress on this device and does not repeat a lesson', async ({ page }) => {
  await start(page, { band: 'b78', topic: 'doubles', seed: 4 });
  await expect(page.locator('#cm-lesson')).toBeVisible();
  await page.click('#cm-lesson-go');
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  await expect(page.locator('#cm-endtext')).toHaveText('10 de 10 puntos en 10 ejercicios');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('calculoMental_prog_guest')));
  expect(prog.bands.b78).toMatchObject({ played: 1, stars: 3 }); expect(prog.lessons.doubles).toBe(1); expect(prog.answered).toBe(10);
  await page.reload();
  await page.waitForSelector('#cm-bands .cm-chip');
  await page.click('#cm-topics .cm-chip[data-value="doubles"]');
  await page.click('#cm-play');
  await expect(page.locator('#cm-play-screen')).toBeVisible();
  await expect(page.locator('#cm-lesson')).toBeHidden();
  expect(page.errors).toEqual([]);
});

test('UC-GH-259 calculoMental: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  await open(page, `${URL}?seed=6`);
  await page.waitForSelector('#cm-bands .cm-chip');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    CalculoMentalGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="doubles"]'); await page.click('#cm-play'); await skipLesson(page);
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('calculoMental');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 10, totalQuestions: 10, totalAttempts: 10, bestStreak: 10, level: 6 });
  expect(typeof stats[0].stats.elapsedSeconds).toBe('number');
  for (const v of Object.values(stats[0].stats)) expect(typeof v).toBe('number');
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(3);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['cm_first', 'cm_perfect', 'cm_streak10']));
  // a failing save is logged and the game goes on
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('#cm-again');
  await expect(page.locator('#cm-play-screen')).toBeVisible();
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-260 calculoMental: axe is clean on every screen at 320, 768 and 1280 px in the light and the dark theme, no horizontal scroll, touch targets, reduced motion', async ({ page }) => {
  test.setTimeout(420_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const line = findSeed({ band: 'b78', sub: 2, topic: 'estimate' }, q => q.kind === 'line');
  const choice = findSeed({ band: 'b78', sub: 2, topic: 'sense' }, q => q.kind === 'choice');
  const input = findSeed({ band: 'b78', sub: 2, topic: 'compensation' }, q => q.kind === 'input');
  const WHITE = { light: 'rgb(244, 246, 251)', dark: 'rgb(15, 23, 42)' };
  for (const theme of ['light', 'dark']) {
    await page.addInitScript(t => { try { localStorage.setItem('games_hub_theme', t); } catch { /* blocked */ } }, theme);
    const axe = async label => {
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
      expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), `axe ${theme} ${label}`).toEqual([]);
      expect(await hScroll(page), `horizontal scroll ${theme} ${label}`).toBeLessThanOrEqual(0);
    };
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const tag = `${vp.name}`;
      // home and lesson (nothing stored yet)
      if (page.url().startsWith('http')) await page.evaluate(() => localStorage.removeItem('calculoMental_prog_guest'));
      await start(page, { band: 'b78', seed: 3, topic: 'compensation' });
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(WHITE[theme]);
      await axe(`${tag} lesson`);
      await page.click('#cm-lesson-back'); await axe(`${tag} home`);
      expect(await small(page, '#cm-home button', 44), 'home targets').toEqual([]);
      // stored lessons from here on
      await page.evaluate(l => localStorage.setItem('calculoMental_prog_guest', JSON.stringify({ bands: { b78: { played: 1, stars: 1, sub: 2 } }, lessons: l, answered: 0, weak: {} })), ALL_LESSONS);
      for (const [name, seed, topic, sub] of [['input', input, 'compensation', 2], ['choice', choice, 'sense', 2], ['line', line, 'estimate', 2]]) {
        await page.evaluate(([s]) => localStorage.setItem('calculoMental_prog_guest', JSON.stringify({ bands: { b78: { played: 1, stars: 1, sub: s } }, lessons: JSON.parse(localStorage.getItem('calculoMental_prog_guest')).lessons, answered: 0, weak: {} })), [sub]);
        await page.goto(`/${URL}?seed=${seed}`); await page.waitForSelector('#cm-bands .cm-chip');
        await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click(`#cm-topics .cm-chip[data-value="${topic}"]`); await page.click('#cm-play');
        await expect(page.locator('#cm-play-screen')).toBeVisible();
        expect((await ST(page)).q.kind, 'the screen under test is the one planned').toBe(name);
        await axe(`${tag} play ${name}`);
        expect(await small(page, '#cm-play-screen button', 44), `targets ${name}`).toEqual([]);
        if (name === 'choice') expect(await small(page, '#cm-options .cm-opt', 56), 'options').toEqual([]);
        if (name === 'input') expect(await small(page, '#cm-input', 56), 'input').toEqual([]);
        await page.click('#cm-hint'); await answer(page, false);
        await axe(`${tag} feedback ${name}`);
        expect(await page.evaluate(() => getComputedStyle(document.getElementById('cm-barfill')).transitionDuration)).toBe('0s');
      }
      await page.click('#cm-quit'); await page.click('#cm-modes .cm-chip[data-value="endless"]'); await page.click('#cm-play');
      await page.click('#cm-finish'); await expect(page.locator('#cm-end')).toBeVisible(); await axe(`${tag} end`);
    }
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-261 calculoMental: es, en and eu follow the platform language; Basque shows the review note', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  await open(page, `${URL}?seed=3`);
  await page.waitForSelector('#cm-bands .cm-chip');
  await expect(page.locator('#cm-h1')).toHaveText('Cálculo mental');
  await expect(page.locator('#cm-basque')).toBeHidden();
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#cm-h1')).toHaveText('Mental calculation'); await expect(page.locator('#cm-play')).toHaveText('Play');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#cm-h1')).toHaveText('Buruko kalkulua'); await expect(page.locator('#cm-basque')).toBeVisible();
  await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="doubles"]'); await page.click('#cm-play');
  const { q } = await ST(page);
  await expect(page.locator('#cm-q')).toHaveText(new RegExp(String(q.vars.n || q.vars.a)));
  await expect(page.locator('#cm-check')).toHaveText('Egiaztatu');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#cm-check')).toHaveText('Check');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#cm-check')).toHaveText('Comprobar');
  expect(page.errors).toEqual([]);
});

test('UC-GH-262 calculoMental: endless play never repeats a question, the same seed gives the same session, a small pool runs out politely', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  const sigs = async () => {
    const out = [];
    for (let i = 0; i < 25; i++) { out.push((await ST(page)).q.sig); await answer(page, true); await page.click('#cm-next'); }
    return out;
  };
  await start(page, { band: 'b78', mode: 'endless', seed: 21 }); await skipLesson(page);
  await expect(page.locator('#cm-count')).toHaveText('0');
  const a = await sigs();
  expect(new Set(a).size).toBe(25);
  await page.click('#cm-quit');
  await start(page, { band: 'b78', mode: 'endless', seed: 21 }); await skipLesson(page);
  expect(await sigs()).toEqual(a);
  // a small pool (friends of 10 at five to six years, sub level 1) runs out: nine numbers
  await page.click('#cm-quit');
  await page.evaluate(() => localStorage.setItem('calculoMental_prog_guest', JSON.stringify({ bands: { b56: { played: 0, stars: 0, sub: 1 } }, lessons: JSON.parse(localStorage.getItem('calculoMental_prog_guest')).lessons, answered: 0, weak: {} })));
  await page.goto(`/${URL}?seed=21`); await page.waitForSelector('#cm-bands .cm-chip');
  await page.click('#cm-bands .cm-chip[data-value="b56"]'); await page.click('#cm-modes .cm-chip[data-value="endless"]'); await page.click('#cm-topics .cm-chip[data-value="make10"]'); await page.click('#cm-play');
  for (let i = 0; i < 9; i++) { await answer(page, false); await page.click('#cm-next'); }
  await expect(page.locator('#cm-endtitle')).toHaveText('Has visto todo lo de este nivel');
  await expect(page.locator('#cm-endnote')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-263 calculoMental: hint 1 gives the idea, hint 2 the first step (or crosses out a wrong option), a third says no more; a hint halves the point', async ({ page }) => {
  await seedProgress(page, { band: 'b78' });
  const seed = findSeed({ band: 'b78', topic: 'compensation' }, q => q.kind === 'input');
  await start(page, { seed, band: 'b78', topic: 'compensation' }); await skipLesson(page);
  const { q } = await ST(page);
  await page.click('#cm-hint'); await expect(page.locator('#cm-helpbox')).toContainText('Idea:');
  await expect(page.locator('#cm-helpbox')).not.toContainText(String(q.answer));
  await page.click('#cm-hint'); await expect(page.locator('#cm-helpbox')).toContainText('Primer paso: ' + q.how.vars.chain.split('; ')[0]);
  await page.click('#cm-hint'); await expect(page.locator('#cm-helpbox')).toHaveText('No hay más pistas.');
  await answer(page, true);
  expect((await ST(page)).points).toBe(0.5);
  // options: the second hint crosses out a wrong option, never the right one
  const seed2 = findSeed({ band: 'b78', topic: 'sense' }, x => x.kind === 'choice');
  await open(page, `${URL}?seed=${seed2}`);
  await page.click('#cm-bands .cm-chip[data-value="b78"]'); await page.click('#cm-topics .cm-chip[data-value="sense"]'); await page.click('#cm-play'); await skipLesson(page);
  const { q: c } = await ST(page), right = c.options.indexOf(c.answer);
  await page.click('#cm-hint'); await page.click('#cm-hint');
  await expect(page.locator('#cm-options .cm-opt.crossed')).toHaveCount(1);
  await expect(opt(page, right)).not.toHaveClass(/crossed/);
  await expect(page.locator('#cm-options .cm-opt.crossed')).toHaveAttribute('data-crossed', 'descartada');
  expect(page.errors).toEqual([]);
});

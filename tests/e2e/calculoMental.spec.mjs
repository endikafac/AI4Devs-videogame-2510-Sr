import AxeBuilder from '@axe-core/playwright';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, VIEWPORTS, ROOT } from './fixtures.mjs';

const req = createRequire(import.meta.url);
const E = req(path.join(ROOT, 'calculoMental-EFC/engine.js'));
const DATA = req(path.join(ROOT, 'calculoMental-EFC/data.js'));
const Rnd = req(path.join(ROOT, 'platform/kit/random.js'));

// UC-GH-250 .. UC-GH-275: Cálculo mental (see docs/use-cases/23-calculation.md). Anonymous play on a phone unless a test says otherwise.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'calculoMental-EFC/index.html';
const ST = page => page.evaluate(() => { const s = CalculoMentalGame._S; return { q: s.q, done: s.done, total: s.total, points: s.points, right: s.right, answered: s.answered, hints: s.hints, streak: s.streak, sel: s.sel, sub: s.session && s.session.sub, crossed: s.crossed, player: s.player, course: s.course, band: s.band }; });
const opt = (page, i) => page.locator(`#cm-options .cm-opt[data-index="${i}"]`);
const ALL_LESSONS = Object.fromEntries(DATA.TOPICS.map(t => [t, 1]));
const PROG = 'calculoMental_prog_guest';
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), PROG);
const blank = (o = {}) => Object.assign({ course: 'p3', bands: {}, skills: {}, lessons: ALL_LESSONS, answered: 0, weak: {}, review: [], daily: { day: 0, stars: 0 } }, o);

/** Stored progress of the guest: the course, lessons already seen, levels per trick, trick counters, reviews. */
async function seedProgress(page, o = {}) {
  // once per tab: a reload or another page of the test keeps whatever the game stored since
  await page.addInitScript(([k, p]) => { try { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); localStorage.setItem(k, JSON.stringify(p)); } } catch { /* blocked */ } }, [PROG, blank(o)]);
}
/** Replaces the stored progress of the page that is already open (no reload). */
const setProgress = (page, o) => page.evaluate(([k, p]) => localStorage.setItem(k, JSON.stringify(p)), [PROG, blank(o)]);
/** The session the page builds for a course, trick and seed (same call as game.js). */
function sessionFor({ course = 'p3', topic = 'mix', seed, subs = {} }) {
  const c = DATA.COURSES[course], own = E.topicsOf(DATA, c.band).filter(t => c.topics.includes(t));
  return E.createSession({ data: DATA, band: c.band, sub: c.sub, subs, seed, topic, topics: own.length ? own : E.topicsOf(DATA, c.band), weak: {}, review: [] });
}
/** First seed whose session starts with a question that passes `pred`. */
function findSeed({ course = 'p3', topic = 'mix', subs = {} }, pred) {
  for (let seed = 1; seed < 800; seed++) { const q = sessionFor({ course, topic, seed, subs }).next(); if (q && pred(q)) return seed; }
  throw new Error('no seed');
}
/** Opens the game (a question is on screen at once), then picks the trick and the mode. */
async function start(page, { seed = 11, topic = 'mix', mode = 'round' } = {}) {
  await page.goto(`/${URL}?seed=${seed}`); await page.waitForSelector('#cm-q');
  if (topic !== 'mix') await page.selectOption('#cm-topic', topic);
  if (mode !== 'round') await page.click(`#cm-modes .cm-chip[data-value="${mode}"]`);
  await expect(page.locator('#cm-q')).toBeVisible();
}
/** Answers the current question through the UI: right, or wrong (a named typical mistake only if `slip` is given). */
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
const dayNow = page => page.evaluate(() => CalculoMentalEngine.dayOf(Date.now(), new Date().getTimezoneOffset()));
const topicName = (page, id) => page.evaluate(i => CalculoMentalI18n.topic('es', i).name, id);

test('UC-GH-264 calculoMental: the page opens on a question at once, no start screen; course, trick and mode are one compact bar that restarts the round', async ({ page }) => {
  await seedProgress(page);
  await open(page, `${URL}?seed=11`);
  await expect(page.locator('#cm-q')).toBeVisible();
  await expect(page.locator('#cm-play')).toHaveCount(0);
  await expect(page.locator('#cm-count')).toHaveText('0/10');
  await expect(page.locator('#cm-course')).toHaveValue('p3');
  expect(await ST(page)).toMatchObject({ course: 'p3', band: 'b78', total: 10 });
  const box = await page.locator('#cm-bar-box').boundingBox(), q = await page.locator('#cm-q').boundingBox();
  expect(box.y + box.height).toBeLessThan(q.y); expect(box.height).toBeLessThan(150);
  await answer(page, true); expect((await ST(page)).done).toBe(1);
  await page.selectOption('#cm-topic', 'split');
  expect((await ST(page)).done).toBe(0); expect((await ST(page)).q.topic).toBe('split');
  await page.click('#cm-modes .cm-chip[data-value="endless"]');
  await expect(page.locator('#cm-count')).toHaveText('0'); await expect(page.locator('#cm-finish')).toBeVisible();
  await expect(page.locator('#cm-modes .cm-chip[aria-pressed="true"]')).toHaveCount(1);
  expect(page.errors).toEqual([]);
});

test('UC-GH-265 calculoMental: courses 1 to 6 of primary, 1 and 2 of ESO and adults pick the band and the tricks of the table D1; the choice is remembered', async ({ page }) => {
  await open(page, `${URL}?seed=3`); await page.waitForSelector('#cm-q');
  await page.evaluate(() => localStorage.removeItem('calculoMental_prog_guest'));
  expect(await page.locator('#cm-course option').evaluateAll(l => l.map(o => o.value))).toEqual(DATA.COURSE_IDS);
  expect(await page.locator('#cm-course option').first().textContent()).toBe('1.º primaria');
  for (const id of DATA.COURSE_IDS) {
    await page.selectOption('#cm-course', id);
    const c = DATA.COURSES[id], own = E.topicsOf(DATA, c.band).filter(t => c.topics.includes(t));
    expect(await page.locator('#cm-topic option').evaluateAll(l => l.map(o => o.value)), id).toEqual(['mix', ...own]);
    expect(await ST(page)).toMatchObject({ course: id, band: c.band });
    expect(own).toContain((await ST(page)).q.topic);
  }
  await page.selectOption('#cm-course', 'p1'); expect(await page.locator('#cm-topic option[value="percent"]').count()).toBe(0);
  await page.selectOption('#cm-course', 'e1'); expect(await page.locator('#cm-topic option[value="percent"]').count()).toBe(1);
  expect((await stored(page)).course).toBe('e1');
  await page.reload(); await page.waitForSelector('#cm-q');
  await expect(page.locator('#cm-course')).toHaveValue('e1'); expect((await ST(page)).band).toBe('b1112');
  expect(page.errors).toEqual([]);
});

test('UC-GH-266 calculoMental: a big number pad in the thumb zone on a phone (digits, delete, check); on a wide screen the keyboard types and the question and the idea sit side by side', async ({ page }) => {
  await seedProgress(page);
  const seed = findSeed({ course: 'p3', topic: 'doubles' }, q => q.kind === 'input');
  await start(page, { seed, topic: 'doubles' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-pad .cm-key')).toHaveCount(11);
  expect(await small(page, '#cm-pad .cm-key', 56), 'pad keys').toEqual([]);
  expect(await small(page, '#cm-check', 56), 'check key').toEqual([]);
  expect(await page.locator('#cm-input').getAttribute('inputmode')).toBe('none');
  const pad = await page.locator('#cm-pad').boundingBox(), vp = page.viewportSize();
  expect(pad.y + pad.height, 'the pad is on the first screen').toBeLessThanOrEqual(vp.height + 4);
  expect(pad.y, 'the pad is in the lower half').toBeGreaterThan(vp.height * 0.4);
  const digits = String(q.answer).split('');
  for (const d of [...digits, '9']) await page.click(`#cm-pad .cm-key[data-key="${d}"]`);
  await expect(page.locator('#cm-input')).toHaveValue(q.answer + '9');
  await page.click('#cm-pad .cm-key[data-key="del"]');
  await expect(page.locator('#cm-input')).toHaveValue(String(q.answer));
  await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await expect(page.locator('#cm-pad')).toBeHidden(); await expect(page.locator('#cm-next')).toBeVisible();
  expect(await small(page, '#cm-next', 56), 'next button').toEqual([]);
  // a wide screen: keyboard typing, two columns
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('#cm-next');
  await expect(page.locator('#cm-input')).toBeFocused();
  expect(await page.locator('#cm-pad .cm-key').first().isVisible()).toBe(false);
  const { q: q2 } = await ST(page);
  await page.keyboard.type(String(q2.answer)); await expect(page.locator('#cm-input')).toHaveValue(String(q2.answer));
  await page.keyboard.press('Backspace'); await page.keyboard.type(String(q2.answer).slice(-1));
  await page.keyboard.press('Enter');
  await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await page.waitForTimeout(1200); // the shared "pop" animation scales the card for a moment; measure after it settles
  const card = await page.locator('#cm-card').boundingBox(), side = await page.locator('#cm-side').boundingBox();
  expect(side.x).toBeGreaterThan(card.x + card.width - 4); expect(card.width).toBeGreaterThan(500);
  expect(await hScroll(page)).toBeLessThanOrEqual(0);
  expect(page.errors).toEqual([]);
});

test('UC-GH-267 calculoMental: a wrong answer shows the idea as a picture (number line, ten frame, dots, area, places) next to the working; each question names its trick', async ({ page }) => {
  await seedProgress(page, { skills: { b78: { make10: { sub: 1 } } } });
  const cases = [['compensation', q => q.strategy === 'compAdd', '.cm-svg'], ['make10', q => q.spec.t === 20, '.cm-frame', { make10: { sub: 1 } }], ['estimate', q => q.kind === 'choice' && q.strategy === 'round', '.cm-svg'], ['doubles', q => q.strategy === 'double' && q.spec.a <= 10, '.cm-dots']];
  for (const [topic, pred, sel, subs] of cases) {
    await start(page, { seed: findSeed({ course: 'p3', topic, subs }, pred), topic });
    const { q } = await ST(page);
    await expect(page.locator('.cm-kind')).toContainText(await topicName(page, topic));
    await expect(page.locator('#cm-expl')).toBeHidden();
    await answer(page, false);
    await expect(page.locator('#cm-expl')).toBeVisible(); await expect(page.locator('#cm-expl strong')).toHaveText('La idea');
    await expect(page.locator(`#cm-expl ${sel}`).first(), topic).toBeVisible();
    if (topic !== 'make10') await expect(page.locator('#cm-expl figcaption')).toHaveText('Míralo así');
    if (topic === 'compensation') {
      await expect(page.locator('#cm-expl .cm-hop').first()).toContainText(/[+\u2212]\d+/);
      await expect(page.locator('#cm-expl .cm-svg')).toHaveAttribute('aria-label', q.how.vars.chain.split('; ').join('. '));
    }
  }
  await setProgress(page, { course: 'p5', skills: { b910: { split: { sub: 3 } } } });
  await page.goto(`/${URL}?seed=${findSeed({ course: 'p5', topic: 'split', subs: { split: { sub: 3 } } }, q => q.strategy === 'splitMul')}`); await page.waitForSelector('#cm-q'); await page.selectOption('#cm-topic', 'split');
  await answer(page, false); await expect(page.locator('#cm-expl .cm-area .cm-part').first()).toBeVisible();
  await page.goto(`/${URL}?seed=${findSeed({ course: 'p5', topic: 'times' }, q => q.strategy === 'x10')}`); await page.waitForSelector('#cm-q'); await page.selectOption('#cm-topic', 'times');
  await answer(page, false); await expect(page.locator('#cm-expl .cm-places')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-250 calculoMental: a new trick shows a banner, never a wall; See the idea opens the lesson with three solved examples and returns to the same exercise; I know it hides it', async ({ page }) => {
  await seedProgress(page, { lessons: {} });
  const seed = findSeed({ course: 'p3', topic: 'compensation' }, q => q.kind === 'input');
  await start(page, { seed, topic: 'compensation' });
  await expect(page.locator('#cm-newtrick')).toBeVisible(); await expect(page.locator('#cm-newtrick-t')).toContainText('Truco nuevo: Compensación');
  await expect(page.locator('#cm-q')).toBeVisible(); await expect(page.locator('#cm-lesson')).toBeHidden();
  const { q } = await ST(page);
  await page.click('#cm-nt-see');
  await expect(page.locator('#cm-lesson-h')).toHaveText('Compensación'); await expect(page.locator('#cm-lesson-body')).toContainText('27 + 19');
  await expect(page.locator('#cm-lesson-ex > li')).toHaveCount(3);
  const first = page.locator('#cm-lesson-ex > li').first();
  await expect(first.locator('.cm-ex-a')).toContainText('Respuesta:'); await expect(first.locator('.cm-ex-work')).toContainText('sumo'); await expect(first.locator('.cm-svg')).toBeVisible();
  await expect(page.locator('#cm-play-screen')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#cm-play-screen')).toBeVisible();
  expect((await ST(page)).q.id).toBe(q.id); await expect(page.locator('#cm-newtrick')).toBeHidden();
  expect((await stored(page)).lessons.compensation).toBe(1);
  const mine = sessionFor({ course: 'p3', topic: 'compensation', seed }), first1 = mine.next(), exSigs = mine.examples(3, 'compensation').map(x => x.sig);
  expect(first1.sig).toBe(q.sig); expect(exSigs).not.toContain(q.sig);
  await setProgress(page, { lessons: {} });
  await page.reload(); await page.waitForSelector('#cm-q');
  await expect(page.locator('#cm-newtrick')).toBeVisible();
  await page.click('#cm-nt-skip'); await expect(page.locator('#cm-newtrick')).toBeHidden();
  expect(Object.keys((await stored(page)).lessons).length).toBe(1);
  await page.click('#cm-rule'); await expect(page.locator('#cm-lesson')).toBeVisible();
  await page.click('#cm-lesson-back'); await expect(page.locator('#cm-play-screen')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-251 calculoMental: type the answer and check; options for estimation; a ten frame for friends of 10; digits only', async ({ page }) => {
  await seedProgress(page, { course: 'p1' });
  const seed = findSeed({ course: 'p1', topic: 'make10' }, q => q.ask === 'gap');
  await start(page, { seed, topic: 'make10' });
  await expect(page.locator('#cm-frame .cm-cell')).not.toHaveCount(0); await expect(page.locator('#cm-check')).toBeEnabled();
  await page.fill('#cm-input', 'abc'); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toHaveText('Escribe solo cifras.'); expect((await ST(page)).done).toBe(0);
  const q = await answer(page, true);
  await expect(page.locator('#cm-fb')).toContainText('Correcto'); await expect(page.locator('#cm-fb')).toHaveClass(/ok/);
  expect(await ST(page)).toMatchObject({ done: 1, points: 1, right: 1, answered: true });
  expect(E.check(q, q.answer).ok).toBe(true);
  await page.click('#cm-next'); expect((await ST(page)).q.id).toBe(2);
  await setProgress(page, { course: 'p3' });
  const seed2 = findSeed({ course: 'p3', topic: 'estimate' }, q2 => q2.kind === 'choice');
  await page.goto(`/${URL}?seed=${seed2}`); await page.waitForSelector('#cm-q'); await page.selectOption('#cm-topic', 'estimate');
  const { q: c } = await ST(page);
  await expect(page.locator('#cm-options .cm-opt')).toHaveCount(4); await expect(page.locator('#cm-check')).toBeDisabled();
  await opt(page, c.options.indexOf(c.answer)).click();
  await expect(page.locator('#cm-check')).toBeEnabled(); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('Correcto'); await expect(opt(page, c.options.indexOf(c.answer))).toHaveClass(/right/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-252 calculoMental: a wrong answer shows the answer and the working; a typical mistake is named; wrong options are marked without colour alone; the end lists the misses', async ({ page }) => {
  await seedProgress(page);
  const seed = findSeed({ course: 'p3', topic: 'compensation' }, q => q.strategy === 'compAdd');
  await start(page, { seed, topic: 'compensation' });
  const { q } = await ST(page);
  await page.fill('#cm-input', String(q.slips[0].value)); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toHaveClass(/bad/); await expect(page.locator('#cm-fb')).toContainText('Incorrecto');
  await expect(page.locator('#cm-fb')).toContainText(`La respuesta era ${q.answer}`); await expect(page.locator('#cm-fb')).toContainText('falta devolver lo que redondeaste');
  await expect(page.locator('#cm-expl')).toBeVisible(); await expect(page.locator('#cm-expl')).toContainText(q.how.vars.chain); await expect(page.locator('#cm-expl')).toContainText('sumo');
  await start(page, { seed: findSeed({ course: 'p3', topic: 'estimate' }, x => x.kind === 'choice'), topic: 'estimate' });
  const c = await answer(page, false), right = c.options.indexOf(c.answer);
  await expect(opt(page, right)).toHaveClass(/right/); await expect(page.locator('#cm-options .cm-opt.wrong')).toHaveCount(1);
  expect(await opt(page, right).locator('.cm-opt-letter').evaluate(e => getComputedStyle(e, '::after').content)).toContain('\u2713');
  await expect(page.locator('#cm-expl')).toContainText(/redond/i);
  await page.click('#cm-next');
  for (let i = 0; i < 9; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible(); await expect(page.locator('#cm-endlist li')).toHaveCount(1);
  expect(page.errors).toEqual([]);
});

test('UC-GH-253 calculoMental: number line graded by relative error, step buttons, the real position is drawn, never an exact match', async ({ page }) => {
  const subs = { estimate: { sub: 2 } };
  await seedProgress(page, { skills: { b78: subs } });
  const seed = findSeed({ course: 'p3', topic: 'estimate', subs }, q => q.kind === 'line');
  const run = async fn => { await start(page, { seed, topic: 'estimate' }); await expect(page.locator('#cm-range')).toBeVisible(); await fn(); };
  await run(async () => {
    const { q } = await ST(page), tol = q.spec.tol;
    await expect(page.locator('#cm-q')).toContainText(`Coloca el ${q.spec.target}`);
    await page.click('button[aria-label="Sumar 10"]'); await expect(page.locator('#cm-range')).toHaveValue('10');
    await page.click('button[aria-label="Sumar 1"]'); await expect(page.locator('#cm-range')).toHaveValue('11');
    await page.click('button[aria-label="Restar 10"]'); await expect(page.locator('#cm-range')).toHaveValue('1');
    await expect(page.locator('#cm-now')).toHaveText('Tu marca: 1');
    const off = q.spec.target + (q.spec.target < 50 ? Math.max(1, Math.round(tol / 2)) : -Math.max(1, Math.round(tol / 2)));
    await page.locator('#cm-range').fill(String(off)); await page.click('#cm-check');
    await expect(page.locator('#cm-fb')).toContainText('Muy cerca'); await expect(page.locator('#cm-fb')).toContainText(`El número estaba en ${q.spec.target}`);
    await expect(page.locator('#cm-target')).toBeVisible(); expect(await ST(page)).toMatchObject({ points: 1, right: 1 });
  });
  await run(async () => {
    const { q } = await ST(page);
    await page.locator('#cm-range').fill(String(Math.round(q.spec.target + (q.spec.target < 50 ? 1 : -1) * q.spec.tol * 1.6))); await page.click('#cm-check');
    await expect(page.locator('#cm-fb')).toContainText('Cerca, pero se puede afinar'); await expect(page.locator('#cm-fb')).toHaveClass(/warn/);
    expect(await ST(page)).toMatchObject({ points: 0.5, right: 0 });
  });
  await run(async () => {
    await answer(page, false);
    await expect(page.locator('#cm-fb')).toContainText('Lejos'); await expect(page.locator('#cm-fb')).toHaveClass(/bad/); expect(await ST(page)).toMatchObject({ points: 0 });
  });
  expect(page.errors).toEqual([]);
});

test('UC-GH-254 calculoMental: two players on one device take turns and score together', async ({ page }) => {
  await seedProgress(page);
  await start(page, { topic: 'doubles', seed: 5, mode: 'coop' });
  await expect(page.locator('#cm-turn')).toContainText('Turno de Jugador 1'); await expect(page.locator('#cm-turn')).toContainText('Aciertos entre los dos: 0/10');
  await answer(page, true);
  await expect(page.locator('#cm-turn')).toContainText('Turno de Jugador 2'); await expect(page.locator('#cm-turn')).toContainText(': 1/10');
  await page.click('#cm-next');
  await answer(page, false); await expect(page.locator('#cm-turn')).toContainText('Turno de Jugador 1');
  await page.click('#cm-next');
  for (let i = 0; i < 8; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible(); await expect(page.locator('#cm-endtext')).toHaveText('Entre los dos habéis acertado 9 de 10.');
  expect(page.errors).toEqual([]);
});

test('UC-GH-255 calculoMental: the course decides the tricks offered and the numbers', async ({ page }) => {
  test.setTimeout(240_000);
  await seedProgress(page, { course: 'p1' });
  await open(page, `${URL}?seed=3`); await page.waitForSelector('#cm-q');
  for (const id of ['p1', 'p4', 'p6', 'e2', 'adult']) {
    await page.selectOption('#cm-course', id);
    const c = DATA.COURSES[id], own = E.topicsOf(DATA, c.band).filter(t => c.topics.includes(t)), offered = new Set();
    for (let i = 0; i < 12; i++) {
      const { q } = await ST(page); offered.add(q.topic); expect(q.band).toBe(c.band);
      await answer(page, true); await page.click('#cm-next'); if (await page.locator('#cm-end').isVisible()) break;
    }
    expect([...offered].every(t => own.includes(t)), `${id}: ${[...offered]}`).toBe(true); expect(offered.size).toBeGreaterThan(2);
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-256 calculoMental: a missed trick is counted on this device and comes back more often', async ({ page }) => {
  await seedProgress(page);
  const weak = () => page.evaluate(() => JSON.parse(localStorage.getItem('calculoMental_prog_guest')).weak);
  await start(page, { topic: 'doubles', seed: 9 });
  await answer(page, false); expect(await weak()).toEqual({ doubles: 1 });
  await page.click('#cm-next'); await answer(page, false); expect(await weak()).toEqual({ doubles: 2 });
  await page.click('#cm-next'); await answer(page, true); expect(await weak()).toEqual({ doubles: 1 });
  const share = w => page.evaluate(wk => { const E = CalculoMentalEngine, D = CalculoMentalData; let n = 0, t = 0; for (let seed = 1; seed < 40; seed++) { const s = E.createSession({ data: D, band: 'b78', sub: 1, seed, weak: wk }); for (let i = 0; i < 12; i++) { t++; if (s.next().topic === 'doubles') n++; } } return n / t; }, w);
  expect(await share({ doubles: 1 })).toBeGreaterThan((await share({})) * 1.3);
  expect(page.errors).toEqual([]);
});

test('UC-GH-257 calculoMental: keyboard only: digits + Enter, Enter for the next one, arrows or 1-4 on options, H for a hint, Esc closes the lesson', async ({ page }) => {
  await seedProgress(page);
  const seed = findSeed({ course: 'p3', topic: 'doubles' }, q => q.kind === 'input');
  await start(page, { seed, topic: 'doubles' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-input')).toBeFocused();
  await page.keyboard.type(String(q.answer)); await page.keyboard.press('Enter');
  await expect(page.locator('#cm-fb')).toContainText('Correcto'); await expect(page.locator('#cm-next')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#cm-input')).toBeFocused(); expect((await ST(page)).q.id).toBe(2);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('h'); await expect(page.locator('#cm-helpbox')).toContainText('Idea:');
  const { q: q3 } = await ST(page);
  await page.keyboard.type(String(q3.answer)); await expect(page.locator('#cm-input')).toHaveValue(String(q3.answer));
  await page.keyboard.press('Enter'); await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await start(page, { seed: findSeed({ course: 'p3', topic: 'sense' }, x => x.kind === 'choice'), topic: 'sense' });
  const { q: c } = await ST(page);
  await expect(page.locator('#cm-options .cm-opt').first()).toBeFocused();
  const target = c.options.indexOf(c.answer);
  for (let i = 0; i <= target; i++) await page.keyboard.press('ArrowRight');
  expect((await ST(page)).sel).toBe(target);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press(String(target + 1)); expect((await ST(page)).sel).toBe(target);
  await page.keyboard.press('Enter'); await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await page.click('#cm-next'); await page.click('#cm-rule'); await expect(page.locator('#cm-lesson')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#cm-play-screen')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-258 calculoMental: guest play stores the progress on this device and does not repeat a lesson', async ({ page }) => {
  await seedProgress(page, { lessons: {} });
  await start(page, { topic: 'doubles', seed: 4 });
  await expect(page.locator('#cm-newtrick')).toBeVisible();
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible(); await expect(page.locator('#cm-endtext')).toHaveText('10 de 10 puntos en 10 ejercicios');
  const prog = await stored(page);
  expect(prog.bands.b78).toMatchObject({ played: 1, stars: 3 }); expect(prog.lessons.doubles).toBe(1); expect(prog.answered).toBe(10); expect(prog.course).toBe('p3');
  await page.reload(); await page.waitForSelector('#cm-q'); await page.selectOption('#cm-topic', 'doubles');
  await expect(page.locator('#cm-newtrick')).toBeHidden(); await expect(page.locator('#cm-lesson')).toBeHidden();
  expect(page.errors).toEqual([]);
});

test('UC-GH-259 calculoMental: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await seedProgress(page);
  await open(page, `${URL}?seed=6`); await page.waitForSelector('#cm-q');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    CalculoMentalGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.selectOption('#cm-topic', 'doubles');
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('calculoMental');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 10, totalQuestions: 10, totalAttempts: 10, bestStreak: 10 });
  for (const v of Object.values(stats[0].stats)) expect(typeof v).toBe('number');
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(3);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['cm_first', 'cm_perfect', 'cm_streak10']));
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('#cm-again'); await expect(page.locator('#cm-play-screen')).toBeVisible();
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-end')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-269 calculoMental: hidden number and hidden step: the opposite operation, typical mistakes named', async ({ page }) => {
  const subs = { missing: { sub: 3 } };
  await seedProgress(page, { course: 'p4', skills: { b910: subs } });
  const seed = findSeed({ course: 'p4', topic: 'missing', subs }, q => q.ask === 'hidden');
  await start(page, { seed, topic: 'missing' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-q')).toContainText('paso escondido'); await expect(page.locator('.cm-expr')).toHaveText(q.expr);
  await page.fill('#cm-input', String(q.slips[0].value)); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('después de quitar hay que dividir'); await expect(page.locator('#cm-expl')).toContainText('Deshago los pasos al revés');
  await page.click('#cm-next');
  for (let i = 0; i < 3; i++) { expect((await ST(page)).q.topic).toBe('missing'); await answer(page, true); await expect(page.locator('#cm-fb')).toContainText('Correcto'); await page.click('#cm-next'); }
  expect(page.errors).toEqual([]);
});

test('UC-GH-270 calculoMental: digit cards: make the greatest, the smallest (zero never first) or the closest number', async ({ page }) => {
  await seedProgress(page, { course: 'p4' });
  await start(page, { seed: findSeed({ course: 'p4', topic: 'puzzle' }, q => q.ask === 'minNum' && q.vars.cards.includes('0')), topic: 'puzzle' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-card .cm-card-d')).toHaveCount(q.vars.cards.split(', ').length);
  await expect(page.locator('#cm-q')).toContainText(`Con las cartas ${q.vars.cards}, forma el número más pequeño`);
  await page.fill('#cm-input', String(q.slips.find(s => s.tag === 'leadingZero').value)); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('El 0 no puede ir el primero');
  await expect(page.locator('#cm-expl .cm-cards .cm-card-d')).toHaveCount(String(q.answer).length);
  const subs = { puzzle: { sub: 2 } };
  await setProgress(page, { course: 'p4', skills: { b910: subs } });
  await start(page, { seed: findSeed({ course: 'p4', topic: 'puzzle', subs }, x => x.ask === 'nearNum'), topic: 'puzzle' });
  const { q: n } = await ST(page);
  await expect(page.locator('#cm-q')).toContainText(`el número más cercano a ${n.vars.t}`);
  await answer(page, true); await expect(page.locator('#cm-fb')).toContainText('Correcto');
  expect(page.errors).toEqual([]);
});

test('UC-GH-271 calculoMental: signs and order of operations: put the signs in, calculate in the right order', async ({ page }) => {
  await seedProgress(page, { course: 'p4' });
  await start(page, { seed: findSeed({ course: 'p4', topic: 'order' }, q => q.ask === 'build'), topic: 'order' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-q')).toContainText(`para llegar a ${q.vars.t}`); await expect(page.locator('.cm-expr')).toHaveText(q.expr);
  await expect(page.locator('#cm-options .cm-opt')).toHaveCount(4);
  await answer(page, true); await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await start(page, { seed: findSeed({ course: 'p4', topic: 'order' }, x => x.ask === 'order'), topic: 'order' });
  const { q: o } = await ST(page);
  await page.fill('#cm-input', String(o.slips[0].value)); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('de izquierda a derecha'); await expect(page.locator('#cm-expl')).toContainText(o.how.vars.chain.split('; ')[0]);
  expect(page.errors).toEqual([]);
});

test('UC-GH-272 calculoMental: compare expressions and true or false equations', async ({ page }) => {
  await seedProgress(page);
  await start(page, { seed: findSeed({ course: 'p3', topic: 'compare' }, q => q.ask === 'cmp'), topic: 'compare' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-options .cm-opt-num')).toHaveText(['>', '=', '<']);
  await expect(opt(page, 0)).toHaveAttribute('aria-label', /La de la izquierda es mayor/);
  await opt(page, E.correctOptions(q)[0]).click(); await page.click('#cm-check'); await expect(page.locator('#cm-fb')).toContainText('Correcto');
  await start(page, { seed: findSeed({ course: 'p3', topic: 'compare' }, x => x.ask === 'tf'), topic: 'compare' });
  const { q: t } = await ST(page);
  await expect(page.locator('#cm-options .cm-opt-num').first()).toHaveText(/Verdadero|Falso/);
  const wrong = t.options.findIndex((v, i) => !E.correctOptions(t).includes(i));
  await opt(page, wrong).click(); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText(/La respuesta era (Verdadero|Falso)/); await expect(page.locator('#cm-expl')).toContainText(t.how.vars.chain);
  expect(page.errors).toEqual([]);
});

test('UC-GH-273 calculoMental: multi-step word problems and "about how much" estimation', async ({ page }) => {
  await seedProgress(page, { course: 'p5' });
  await start(page, { seed: findSeed({ course: 'p5', topic: 'word' }, q => q.ask === 'wGain'), topic: 'word' });
  const { q } = await ST(page);
  await expect(page.locator('#cm-q')).toContainText(`En una caja hay ${q.vars.a} piezas`);
  await page.fill('#cm-input', String(q.slips[0].value)); await page.click('#cm-check');
  await expect(page.locator('#cm-fb')).toContainText('Te has quedado en el primer paso'); await expect(page.locator('#cm-expl')).toContainText(q.how.vars.chain.split('; ')[1]);
  await expect(page.locator('#cm-expl .cm-svg')).toBeVisible();
  await start(page, { seed: findSeed({ course: 'p5', topic: 'estimate' }, x => x.ask.startsWith('apx')), topic: 'estimate' });
  await expect(page.locator('#cm-q')).toContainText('aproximadamente');
  await answer(page, true); await expect(page.locator('#cm-fb')).toContainText('Correcto');
  expect(page.errors).toEqual([]);
});

test('UC-GH-274 calculoMental: every trick has its own level that is remembered; a missed question comes back on later days, in growing steps', async ({ page }) => {
  await seedProgress(page, { skills: { b78: { doubles: { sub: 1 } } } });
  await start(page, { topic: 'doubles', seed: 14 });
  for (let i = 0; i < 3; i++) { await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-helpbox')).toContainText('Subes al nivel 2'); await expect(page.locator('#cm-level')).toHaveText('Nivel de este truco: 2 de 3');
  let prog = await stored(page);
  expect(prog.skills.b78.doubles).toEqual({ sub: 2 }); expect(prog.skills.b78.sense).toBeUndefined();
  await answer(page, false); await page.click('#cm-next'); await answer(page, false);
  expect((await stored(page)).skills.b78.doubles).toEqual({ sub: 1 });
  const day = await dayNow(page);
  prog = await stored(page);
  expect(prog.review.length).toBe(2); expect(prog.review[0]).toMatchObject({ band: 'b78', topic: 'doubles', box: 0, due: day + 1 });
  // the stored level starts the next session
  await setProgress(page, { skills: { b78: { doubles: { sub: 3 } } } });
  await page.reload(); await page.waitForSelector('#cm-q'); await page.selectOption('#cm-topic', 'doubles');
  expect((await ST(page)).q.sub).toBe(3);
  // a due question comes back as the third question, tagged, and moves up a box when right
  const item = { band: 'b78', topic: 'doubles', sub: 1, qs: 12345, box: 0, due: day - 1 };
  const expected = E.makeQuestion(DATA, 'b78', 'doubles', 1, Rnd.seeded(12345));
  await setProgress(page, { review: [item] });
  await page.goto(`/${URL}?seed=21`); await page.waitForSelector('#cm-q');
  await answer(page, true); await page.click('#cm-next'); await answer(page, true); await page.click('#cm-next');
  const third = (await ST(page)).q;
  expect(third.sig).toBe(expected.sig); expect(third.review).toBeTruthy();
  await expect(page.locator('.cm-kind')).toContainText('Repaso'); await expect(page.locator('#cm-review')).toContainText('vuelve para repasar');
  await answer(page, true);
  expect((await stored(page)).review).toEqual([{ ...item, box: 1, due: day + 2 }]);
  await page.click('#cm-next'); await expect(page.locator('#cm-review')).toBeHidden();
  expect(page.errors).toEqual([]);
});

test('UC-GH-275 calculoMental: the daily challenge is the same ten questions all day, can be done again, and is marked done', async ({ page }) => {
  await seedProgress(page);
  await open(page, URL); await page.waitForSelector('#cm-q');
  await page.click('#cm-modes .cm-chip[data-value="daily"]');
  await expect(page.locator('#cm-count')).toHaveText('0/10');
  const day = await dayNow(page), sigs = [];
  const mine = E.createSession({ data: DATA, band: 'b78', sub: 2, seed: E.dailySeed(day, 'p3'), topics: E.topicsOf(DATA, 'b78').filter(t => DATA.COURSES.p3.topics.includes(t)) });
  for (let i = 0; i < 10; i++) { const { q } = await ST(page); sigs.push(q.sig); expect(q.sig).toBe(mine.next().sig); await answer(page, true); await page.click('#cm-next'); }
  await expect(page.locator('#cm-endtitle')).toHaveText('Reto del día completado'); await expect(page.locator('#cm-endnote')).toHaveText('Vuelve mañana para un reto nuevo.');
  expect((await stored(page)).daily).toMatchObject({ day, stars: 3 });
  await expect(page.locator('#cm-modes .cm-chip[data-value="daily"]')).toContainText('✓');
  await page.click('#cm-again');
  expect((await ST(page)).q.sig).toBe(sigs[0]); expect(new Set(sigs).size).toBe(10);
  expect(page.errors).toEqual([]);
});

test('UC-GH-260 calculoMental: axe is clean on every screen at 320, 768 and 1280 px in the light and the dark theme, no horizontal scroll, touch targets, reduced motion', async ({ page }) => {
  test.setTimeout(480_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sd = (topic, pred) => findSeed({ course: 'p3', topic, subs: { [topic]: { sub: 2 } } }, pred);
  const skills = { b78: { compensation: { sub: 2 }, sense: { sub: 2 }, estimate: { sub: 2 } } };
  const cases = [['input', 'compensation', sd('compensation', q => q.kind === 'input')], ['choice', 'sense', sd('sense', q => q.kind === 'choice')], ['line', 'estimate', sd('estimate', q => q.kind === 'line')],
    ['cards', 'puzzle', findSeed({ course: 'p3', topic: 'puzzle' }, q => q.ask === 'maxNum')], ['compare', 'compare', findSeed({ course: 'p3', topic: 'compare' }, q => q.ask === 'cmp')]];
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
      const tag = vp.name;
      await page.goto(`/${URL}?seed=${cases[0][2]}`); await page.waitForSelector('#cm-q');
      await setProgress(page, { skills, lessons: {} });
      await page.reload(); await page.waitForSelector('#cm-q');
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(WHITE[theme]);
      await expect(page.locator('#cm-newtrick')).toBeVisible(); await axe(`${tag} banner`);
      await page.click('#cm-nt-see'); await axe(`${tag} lesson`); expect(await small(page, '#cm-lesson button', 44), 'lesson targets').toEqual([]);
      await page.click('#cm-lesson-back');
      await setProgress(page, { skills });
      for (const [name, topic, seed] of cases) {
        await page.goto(`/${URL}?seed=${seed}`); await page.waitForSelector('#cm-q'); await page.selectOption('#cm-topic', topic);
        const kind = (await ST(page)).q.kind;
        expect(kind, 'the screen under test is the one planned').toBe(name === 'line' ? 'line' : name === 'choice' || name === 'compare' ? 'choice' : 'input');
        await axe(`${tag} play ${name}`);
        expect(await small(page, '#cm-play-screen button:not(.cm-key)', 44), `targets ${name}`).toEqual([]);
        if (kind === 'choice') expect(await small(page, '#cm-options .cm-opt', 56), 'options').toEqual([]);
        if (kind === 'input') { expect(await small(page, '#cm-input', 56), 'input').toEqual([]); if (vp.width < 900) expect(await small(page, '#cm-pad .cm-key', 56), 'keys').toEqual([]); }
        await page.click('#cm-hint'); await answer(page, false);
        await axe(`${tag} feedback ${name}`);
        expect(await page.evaluate(() => getComputedStyle(document.getElementById('cm-barfill')).transitionDuration)).toBe('0s');
      }
      await page.click('#cm-modes .cm-chip[data-value="endless"]'); await page.click('#cm-finish'); await expect(page.locator('#cm-end')).toBeVisible(); await axe(`${tag} end`);
    }
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-261 calculoMental: es, en and eu follow the platform language; Basque shows the review note', async ({ page }) => {
  await seedProgress(page);
  await open(page, `${URL}?seed=3`); await page.waitForSelector('#cm-q');
  await expect(page.locator('#cm-h1')).toHaveText('Cálculo mental'); await expect(page.locator('#cm-basque')).toBeHidden();
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#cm-h1')).toHaveText('Mental calculation'); await expect(page.locator('#cm-course-l')).toHaveText('Course');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#cm-h1')).toHaveText('Buruko kalkulua'); await expect(page.locator('#cm-course option').first()).toHaveText('LH 1');
  await page.click('#cm-more > summary'); await expect(page.locator('#cm-basque')).toBeVisible();
  await page.selectOption('#cm-topic', 'doubles');
  const { q } = await ST(page);
  await expect(page.locator('#cm-q')).toHaveText(new RegExp(String(q.vars.n || q.vars.a)));
  await expect(page.locator('#cm-check')).toHaveText('Egiaztatu');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US')); await expect(page.locator('#cm-check')).toHaveText('Check');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES')); await expect(page.locator('#cm-check')).toHaveText('Comprobar');
  expect(page.errors).toEqual([]);
});

test('UC-GH-262 calculoMental: endless play never repeats a question, the same seed gives the same session, a small pool runs out politely', async ({ page }) => {
  test.setTimeout(240_000);
  await seedProgress(page);
  const sigs = async () => { const out = []; for (let i = 0; i < 25; i++) { out.push((await ST(page)).q.sig); await answer(page, true); await page.click('#cm-next'); } return out; };
  await start(page, { mode: 'endless', seed: 21 });
  await expect(page.locator('#cm-count')).toHaveText('0');
  const a = await sigs(); expect(new Set(a).size).toBe(25);
  await setProgress(page, {}); // the stored levels moved while answering: the same start needs the same levels
  await start(page, { mode: 'endless', seed: 21 }); expect(await sigs()).toEqual(a);
  await setProgress(page, { course: 'p1' });
  await start(page, { mode: 'endless', seed: 21, topic: 'make10' });
  for (let i = 0; i < 9; i++) { await answer(page, false); await page.click('#cm-next'); }
  await expect(page.locator('#cm-endtitle')).toHaveText('Has visto todo lo de este nivel'); await expect(page.locator('#cm-endnote')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-263 calculoMental: hint 1 gives the idea, hint 2 the first step (or crosses out a wrong option), a third says no more; a hint halves the point', async ({ page }) => {
  await seedProgress(page);
  await start(page, { seed: findSeed({ course: 'p3', topic: 'compensation' }, q => q.kind === 'input'), topic: 'compensation' });
  const { q } = await ST(page);
  await page.click('#cm-hint'); await expect(page.locator('#cm-helpbox')).toContainText('Idea:'); await expect(page.locator('#cm-helpbox')).not.toContainText(String(q.answer));
  await page.click('#cm-hint'); await expect(page.locator('#cm-helpbox')).toContainText('Primer paso: ' + q.how.vars.chain.split('; ')[0]);
  await page.click('#cm-hint'); await expect(page.locator('#cm-helpbox')).toHaveText('No hay más pistas.');
  await answer(page, true); expect((await ST(page)).points).toBe(0.5);
  await start(page, { seed: findSeed({ course: 'p3', topic: 'sense' }, x => x.kind === 'choice'), topic: 'sense' });
  const { q: c } = await ST(page), right = c.options.indexOf(c.answer);
  await page.click('#cm-hint'); await page.click('#cm-hint');
  await expect(page.locator('#cm-options .cm-opt.crossed')).toHaveCount(1); await expect(opt(page, right)).not.toHaveClass(/crossed/);
  await expect(page.locator('#cm-options .cm-opt.crossed')).toHaveAttribute('data-crossed', 'descartada');
  expect(page.errors).toEqual([]);
});

test('UC-GH-260 calculoMental: screenshots at 390 and 1280 px for the visual review (question with the pad, feedback with the picture)', async ({ page }, info) => {
  await seedProgress(page);
  const seed = findSeed({ course: 'p3', topic: 'compensation' }, q => q.strategy === 'compAdd');
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await start(page, { seed, topic: 'compensation' });
    await page.screenshot({ path: info.outputPath(`cm-question-${w}.png`) });
    await answer(page, false);
    await page.screenshot({ path: info.outputPath(`cm-feedback-${w}.png`) });
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-276 calculoMental: a link with ?course= opens the game in that course, and a bad value is ignored', async ({ page }) => {
  await page.goto(`/${URL}?course=p5`); await page.waitForSelector('#cm-q');
  await expect(page.locator('#cm-course')).toHaveValue('p5');
  await page.goto(`/${URL}?course=__proto__`); await page.waitForSelector('#cm-q');
  await expect(page.locator('#cm-course')).toHaveValue('p5'); // the earlier valid choice is remembered, the bad value changes nothing
  expect(page.errors).toEqual([]);
});

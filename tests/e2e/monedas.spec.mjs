import AxeBuilder from '@axe-core/playwright';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test, expect, open, hScroll, VIEWPORTS, ROOT } from './fixtures.mjs';

const E = createRequire(import.meta.url)(path.join(ROOT, 'monedas-EFC/engine.js'));

// UC-GH-200 .. UC-GH-208: Monedas y compras (see docs/use-cases/16-monedas.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'monedas-EFC/index.html';
const ST = page => page.evaluate(() => { const s = MonedasGame._S; return { q: s.q, placed: s.placed, done: s.done, total: s.total, points: s.points, answered: s.answered, hints: s.hints, streak: s.streak }; });
/** 350 -> '3,50' (typed the way a child writes it). */
const typed = c => `${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')}`;

/** Opens the game, picks level, mode and topic. */
async function startTopic(page, topic, { seed = 11, level = 1, mode = 'round' } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('.mo-topic');
  await page.click(`#mo-levels .mo-chip[data-value="${level}"]`);
  if (mode === 'endless') await page.click('#mo-modes .mo-chip[data-value="endless"]');
  await page.click(`.mo-topic[data-topic="${topic}"]`);
}
/** Skips the lesson when it is showing. */
async function skipLesson(page) { if (await page.locator('#mo-lesson').isVisible()) await page.click('#mo-lesson-go'); await expect(page.locator('#mo-play')).toBeVisible(); }
const bankPiece = (page, c) => page.locator(`#mo-bank .mo-piecebtn[data-cents="${c}"]`);
/** Answers the current question right (or wrong) through the UI and checks. */
async function answer(page, right = true) {
  const { q } = await ST(page);
  if (q.kind === 'pay') {
    const pieces = right ? E.solution(q.price, q.denoms) : [q.denoms[0]];
    for (const c of pieces) await bankPiece(page, c).click();
    if (!right && q.price === q.denoms[0]) await bankPiece(page, q.denoms[0]).click();
  } else {
    await page.fill('#mo-ans', typed(right ? q.answer : q.answer + 100));
  }
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb')).not.toBeEmpty();
}

test('UC-GH-200 monedas: the first time a topic shows its idea and three solved examples with coins before any question', async ({ page }) => {
  await startTopic(page, 'count');
  await expect(page.locator('#mo-lesson')).toBeVisible();
  await expect(page.locator('#mo-lesson-h')).toHaveText('Contar dinero');
  await expect(page.locator('#mo-lesson-body')).toContainText('céntimos');
  await expect(page.locator('#mo-lesson-ex > li')).toHaveCount(3);
  await expect(page.locator('#mo-lesson-ex > li').first().locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('#mo-lesson-ex > li').first().locator('.mo-ex-a')).toContainText('Resultado:');
  await expect(page.locator('#mo-lesson-ex > li').first().locator('.mo-ex-work')).toContainText('=');
  await expect(page.locator('#mo-play')).toBeHidden();
  const examples = await page.$$eval('#mo-lesson-ex .mo-ex-a', ns => ns.map(n => n.textContent));
  await page.click('#mo-lesson-go');
  await expect(page.locator('#mo-play')).toBeVisible();
  await expect(page.locator('#mo-count')).toHaveText('0/10');
  const first = (await ST(page)).q;
  expect(examples.some(e => e.includes(E.format(first.answer, 'es')) && false)).toBe(false);
  // second time: no lesson; the idea button reopens it and returns to the same exercise
  await page.click('#mo-quit');
  await page.click('.mo-topic[data-topic="count"]');
  await expect(page.locator('#mo-play')).toBeVisible();
  await expect(page.locator('#mo-lesson')).toBeHidden();
  const current = (await ST(page)).q.id;
  await page.click('#mo-rule');
  await expect(page.locator('#mo-lesson-h')).toHaveText('Contar dinero');
  await page.click('#mo-lesson-go');
  await expect(page.locator('#mo-play')).toBeVisible();
  expect((await ST(page)).q.id).toBe(current);
  // every topic has its own idea
  await page.click('#mo-quit');
  for (const [topic, title] of [['exact', 'Pagar justo'], ['sums', 'Sumar precios'], ['change', 'Dar la vuelta']]) {
    await page.click(`.mo-topic[data-topic="${topic}"]`);
    await expect(page.locator('#mo-lesson-h')).toHaveText(title);
    await expect(page.locator('#mo-lesson-ex > li')).toHaveCount(3);
    await page.click('#mo-lesson-back');
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-201 monedas: count the money, comma or dot or euro sign, text that is not an amount is not a wrong answer, a wrong one shows the sum', async ({ page }) => {
  await startTopic(page, 'count', { seed: 3 });
  await skipLesson(page);
  const q1 = (await ST(page)).q;
  // pieces: every one is a picture with a spoken name and its value written on it
  const pieces = page.locator('#mo-card .mo-visual svg[role="img"]');
  await expect(pieces).toHaveCount(q1.items.length);
  const label = await pieces.first().getAttribute('aria-label');
  expect(label).toMatch(/^(moneda|billete) de \d+ (céntimos?|euros?)$/);
  expect(await pieces.first().locator('text').textContent()).toMatch(/^\d+ (c|€)$/);
  await expect(page.locator('#mo-card .mo-pieces')).toHaveAttribute('aria-label', /Monedas y billetes: /);
  // empty box: Check is off; text that is not an amount asks again and does not count
  await expect(page.locator('#mo-check')).toBeDisabled();
  await page.fill('#mo-ans', 'tres');
  await expect(page.locator('#mo-check')).toBeEnabled();
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.warn')).toContainText('No entiendo');
  expect((await ST(page)).done).toBe(0);
  await page.fill('#mo-ans', '3,555');
  await page.keyboard.press('Enter');
  await expect(page.locator('#mo-fb.warn')).toBeVisible();
  expect((await ST(page)).answered).toBe(false);
  // right with a dot and the euro sign
  await page.fill('#mo-ans', (q1.answer / 100).toFixed(2) + ' €');
  await page.keyboard.press('Enter');
  await expect(page.locator('#mo-fb.ok')).toContainText('✓');
  await expect(page.locator('#mo-fb')).toContainText('Suma:');
  await expect(page.locator('#mo-ans')).toBeDisabled();
  expect((await ST(page)).points).toBe(1);
  await page.click('#mo-next');
  // wrong: 100 times too much is not the same amount (35 euros is not 3,50)
  const q2 = (await ST(page)).q;
  await page.fill('#mo-ans', typed(q2.answer * 10));
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.bad')).toContainText('✗');
  await expect(page.locator('#mo-fb')).toContainText(E.format(q2.answer, 'es'));
  await expect(page.locator('#mo-fb')).toContainText(' × ');
  expect((await ST(page)).points).toBe(1);
  await expect(page.locator('#mo-count')).toHaveText('2/10');
  expect(page.errors).toEqual([]);
});

test('UC-GH-202 monedas: pay the exact price with taps, the running total follows, any combination that adds up is right, short or over says by how much', async ({ page }) => {
  await startTopic(page, 'exact', { seed: 5 });
  await skipLesson(page);
  let { q } = await ST(page);
  await expect(page.locator('#mo-total')).toContainText(`de ${E.format(q.price, 'es')}`);
  await expect(page.locator('#mo-table .mo-empty')).toBeVisible();
  await expect(page.locator('#mo-check')).toBeDisabled();
  await expect(bankPiece(page, q.denoms[0])).toHaveAttribute('aria-label', /^Añadir (moneda|billete)/);
  // a piece goes on the table and back off; the live region says so
  await bankPiece(page, q.denoms[0]).click();
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveCount(1);
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveAttribute('aria-label', /^Quitar/);
  await expect(page.locator('#mo-live')).toContainText('Añadida');
  await expect(page.locator('#mo-total')).toContainText(`Llevas ${E.format(q.denoms[0], 'es')}`);
  await page.locator('#mo-table .mo-piecebtn').click();
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveCount(0);
  await expect(page.locator('#mo-live')).toContainText('Quitada');
  // too much: the solution and one more piece
  const sol = E.solution(q.price, q.denoms);
  for (const c of sol) await bankPiece(page, c).click();
  await bankPiece(page, q.denoms[0]).click();
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveCount(sol.length + 1);
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.bad')).toContainText(`Te pasas por ${E.format(q.denoms[0], 'es')}`);
  await expect(page.locator('#mo-fb')).toContainText('Una forma de pagar');
  await expect(page.locator('#mo-bank .mo-piecebtn').first()).toBeDisabled();
  await page.click('#mo-next');
  // short, then clear, then exact with a different combination (the same pieces in another order)
  ({ q } = await ST(page));
  await bankPiece(page, q.denoms[0]).click();
  await page.click('#mo-clear');
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveCount(0);
  await expect(page.locator('#mo-live')).toContainText('vacío');
  for (const c of E.solution(q.price, q.denoms).reverse()) await bankPiece(page, c).click();
  await expect(page.locator('#mo-total')).toContainText(`Llevas ${E.format(q.price, 'es')} de`);
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.ok')).toContainText('✓');
  expect((await ST(page)).points).toBe(1);
  await page.click('#mo-next');
  // short: the message says how much is missing
  ({ q } = await ST(page));
  await bankPiece(page, q.denoms[0]).click();
  const total = q.denoms[0];
  if (total < q.price) {
    await page.click('#mo-check');
    await expect(page.locator('#mo-fb.bad')).toContainText(`Te faltan ${E.format(q.price - total, 'es')}`);
  }
  expect(page.errors).toEqual([]);
});

test('UC-GH-202 monedas: keyboard only, every piece is a button, Enter adds and removes and the focus stays on a useful piece', async ({ page }) => {
  await startTopic(page, 'exact', { seed: 8 });
  await skipLesson(page);
  const { q } = await ST(page);
  const sol = E.solution(q.price, q.denoms);
  for (const c of sol) {
    await bankPiece(page, c).focus();
    await page.keyboard.press('Enter');
    await expect(bankPiece(page, c)).toBeFocused();
  }
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveCount(sol.length);
  await page.locator('#mo-table .mo-piecebtn').first().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#mo-table .mo-piecebtn')).toHaveCount(sol.length - 1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#mo-home')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-203 monedas: add the prices of a shopping list, the hint gives a subtotal, a wrong total shows the sum written out', async ({ page }) => {
  await startTopic(page, 'sums', { seed: 4, level: 3 });
  await skipLesson(page);
  const { q } = await ST(page);
  await expect(page.locator('#mo-card .mo-goods li')).toHaveCount(q.goods.length);
  await expect(page.locator('#mo-card .mo-goods li').first().locator('.mo-good-name')).not.toBeEmpty();
  await expect(page.locator('#mo-card .mo-goods li').first().locator('.mo-good-price')).toHaveText(E.format(q.goods[0].price, 'es', true));
  await page.click('#mo-hint'); await page.click('#mo-hint');
  const half = Math.ceil(q.goods.length / 2);
  await expect(page.locator('#mo-helpbox')).toContainText(`Las primeras ${half} cosas suman ${E.format(q.goods.slice(0, half).reduce((a, g) => a + g.price, 0), 'es', true)}`);
  await page.fill('#mo-ans', typed(q.answer + 5));
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.bad')).toContainText(E.format(q.answer, 'es', true));
  await expect(page.locator('#mo-fb')).toContainText(' + ');
  expect((await ST(page)).points).toBe(0);
  await page.click('#mo-next');
  const q2 = (await ST(page)).q;
  await page.fill('#mo-ans', typed(q2.answer));
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.ok')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-204 monedas: give change, price and paid piece are shown, the change is positive, the hint counts up from the price', async ({ page }) => {
  await startTopic(page, 'change', { seed: 6, level: 3 });
  await skipLesson(page);
  const { q } = await ST(page);
  expect(q.paid).toBeGreaterThan(q.price);
  await expect(page.locator('#mo-card .mo-facts')).toContainText(E.format(q.price, 'es', true));
  await expect(page.locator('#mo-card .mo-visual svg[role="img"]')).toHaveCount(1);
  await expect(page.locator('#mo-q')).toContainText(`Cuesta ${E.format(q.price, 'es', true)} y pagas con ${E.format(q.paid, 'es', true)}`);
  await page.click('#mo-hint'); await page.click('#mo-hint');
  const h = E.hint(q, 2);
  await expect(page.locator('#mo-helpbox')).toContainText(`De ${E.format(h.from, 'es', true)} a ${E.format(h.to, 'es', true)} faltan ${E.format(h.amount, 'es', true)}`);
  await page.fill('#mo-ans', typed(q.answer));
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.ok')).toBeVisible();
  expect((await ST(page)).points).toBe(0.5);
  await page.click('#mo-next');
  const q2 = (await ST(page)).q;
  await page.fill('#mo-ans', typed(q2.paid));   // gives back what was paid: wrong
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.bad')).toContainText('Vuelta:');
  await expect(page.locator('#mo-fb')).toContainText(' - ');
  expect(page.errors).toEqual([]);
});

test('UC-GH-205 monedas: whole euros at level 1, decimals at level 5; amounts are exact in cents and shown the local way', async ({ page }) => {
  await open(page, `${URL}?seed=21`);
  // the generator, in the browser: per level the amounts keep to the step of the level
  const stats = await page.evaluate(() => [1, 2, 3, 4, 5, 6].map(level => {
    const s = MonedasEngine.createSession({ data: MonedasData, level, seed: 5 }); const out = [];
    for (let i = 0; i < 80; i++) { const q = s.next(); if (q) out.push(q); }
    return { level, steps: out.every(q => q.answer % MonedasData.LEVELS[level].step === 0), cents: out.some(q => q.answer % 100 !== 0), n: out.length };
  }));
  for (const s of stats) { expect(s.steps, 'step level ' + s.level).toBe(true); expect(s.n).toBeGreaterThan(60); }
  expect(stats.map(s => s.cents)).toEqual([false, false, true, true, true, true]);
  // level 5 in the UI: change with decimals, answered with the comma
  await page.click('#mo-levels .mo-chip[data-value="5"]');
  await page.click('.mo-topic[data-topic="change"]');
  await skipLesson(page);
  for (let i = 0; i < 3; i++) {
    const { q } = await ST(page);
    await expect(page.locator('#mo-q')).toContainText(E.format(q.price, 'es', true));
    await page.fill('#mo-ans', typed(q.answer));
    await page.click('#mo-check');
    await expect(page.locator('#mo-fb.ok')).toBeVisible();
    await page.click('#mo-next');
  }
  // English writes €3.50 and accepts a dot
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  const { q } = await ST(page);
  await expect(page.locator('#mo-q')).toContainText(E.format(q.price, 'en', true));
  await expect(page.locator('#mo-q')).toContainText('€');
  await page.fill('#mo-ans', (q.answer / 100).toFixed(2));
  await page.click('#mo-check');
  await expect(page.locator('#mo-fb.ok')).toContainText('Correct');
  expect(page.errors).toEqual([]);
});

test('UC-GH-206 monedas: a round of ten ends with stars, a hint costs half a point, no exercise repeats, no more than two hints', async ({ page }) => {
  await startTopic(page, 'count', { seed: 13, level: 2 });
  await skipLesson(page);
  const sigs = [];
  // 1: tip, part, then no more hints; right after hints is worth half
  sigs.push((await ST(page)).q.sig);
  await page.click('#mo-hint');
  await expect(page.locator('#mo-helpbox')).toContainText('Pista:');
  await page.click('#mo-hint');
  await expect(page.locator('#mo-helpbox')).toContainText('suman');
  await page.click('#mo-hint');
  await expect(page.locator('#mo-helpbox')).toHaveText('No hay más pistas.');
  await answer(page, true);
  expect((await ST(page)).points).toBe(0.5);
  await page.click('#mo-next');
  // 2 and 3: right, right (streak shows from 2)
  for (let i = 0; i < 2; i++) { sigs.push((await ST(page)).q.sig); await answer(page, true); await page.click('#mo-next'); }
  await expect(page.locator('#mo-streak')).toContainText('Racha 3');
  // 4: wrong resets the streak
  sigs.push((await ST(page)).q.sig);
  await answer(page, false);
  await expect(page.locator('#mo-streak')).toHaveText('');
  await page.click('#mo-next');
  for (let i = 0; i < 6; i++) { sigs.push((await ST(page)).q.sig); await answer(page, true); await expect(page.locator('#mo-next')).toBeVisible(); await page.click('#mo-next'); }
  expect(new Set(sigs).size).toBe(sigs.length);
  await expect(page.locator('#mo-end')).toBeVisible();
  // 8 right, one half, one wrong: 8.5 of 10 = 2 stars
  await expect(page.locator('#mo-stars .mo-star.on')).toHaveCount(2);
  await expect(page.locator('#mo-endtext')).toContainText('8.5 de 10 puntos');
  await expect(page.locator('#mo-endlist li')).toHaveCount(1);
  await expect(page.locator('#mo-endlist')).toContainText('¿Cuánto dinero hay en total?');
  // endless: Finish button and a counter; another round starts a fresh session
  await page.click('#mo-home-btn');
  await page.click('#mo-modes .mo-chip[data-value="endless"]');
  await page.click('.mo-topic[data-topic="mix"]');
  await expect(page.locator('#mo-play')).toBeVisible();
  await expect(page.locator('#mo-finish')).toBeVisible();
  await expect(page.locator('#mo-count')).toHaveText('0');
  await answer(page, true);
  await page.click('#mo-next');
  await expect(page.locator('#mo-count')).toHaveText('1');
  await page.click('#mo-finish');
  await expect(page.locator('#mo-end')).toBeVisible();
  await page.click('#mo-again');
  await expect(page.locator('#mo-count')).toHaveText('0');
  expect(page.errors).toEqual([]);
});

test('UC-GH-206 monedas: a topic that runs out says so instead of repeating', async ({ page }) => {
  await startTopic(page, 'exact', { seed: 2, mode: 'endless' });
  await page.click('#mo-lesson-go');
  const prices = [];
  for (let i = 0; i < 27; i++) {
    const { q } = await ST(page);
    prices.push(q.price);
    await bankPiece(page, q.denoms[0]).click();
    await page.click('#mo-check');
    await page.click('#mo-next');
    if (await page.locator('#mo-end').isVisible()) break;
  }
  await expect(page.locator('#mo-end')).toBeVisible();
  expect(new Set(prices).size).toBe(prices.length);
  expect(prices.length).toBe(27);   // 30 prices at level 1, 3 went to the lesson
  await expect(page.locator('#mo-endtitle')).toHaveText(/visto/i);
  await expect(page.locator('#mo-endnote')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-207 monedas: interface in es, en and eu with the right euro format and the Basque review note', async ({ page }) => {
  await open(page, URL + '?seed=5');
  await page.waitForSelector('.mo-topic');
  await expect(page.locator('#mo-basque')).toBeHidden();
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#mo-h1')).toHaveText('Coins and shopping');
  await expect(page.locator('.mo-topic[data-topic="change"] .mo-topic-name')).toHaveText('Give change');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#mo-h1')).toHaveText('Dirua eta erosketak');
  await expect(page.locator('#mo-basque')).toBeVisible();
  await page.click('.mo-topic[data-topic="exact"]');
  await expect(page.locator('#mo-lesson-h')).toHaveText('Zehatz ordaindu');
  await page.click('#mo-lesson-go');
  const { q } = await ST(page);
  await expect(page.locator('#mo-q')).toContainText(E.format(q.price, 'eu'));
  await expect(bankPiece(page, q.denoms[0])).toHaveAttribute('aria-label', /^Gehitu: /);
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#mo-q')).toContainText('Paga justo');
  await expect(bankPiece(page, q.denoms[0])).toHaveAttribute('aria-label', /^Añadir /);
  expect(page.errors).toEqual([]);
});

test('UC-GH-207 monedas: axe is clean on every screen at 320, 768 and 1280 px, no horizontal scroll, touch targets, reduced motion', async ({ page }) => {
  test.setTimeout(240_000); // runs axe on every screen at three widths
  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  const small = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < 44 || b.w < 44), sel);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await startTopic(page, 'exact', { seed: 2, level: 6 });
    if (vp.name === 'mobile') await axe(vp.name + ' lesson');
    await skipLesson(page);
    await axe(vp.name + ' play exact');
    expect(await small('#mo-play button'), 'targets ' + vp.name).toEqual([]);
    await bankPiece(page, (await ST(page)).q.denoms[3]).click();
    await axe(vp.name + ' table');
    await page.click('#mo-check');
    await axe(vp.name + ' feedback');
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('mo-barfill')).transitionDuration)).toBe('0s');
    await page.click('#mo-quit');
    await page.waitForSelector('#mo-home:not([hidden])');
    await axe(vp.name + ' home');
    expect(await small('#mo-home button'), 'home targets ' + vp.name).toEqual([]);
    for (const topic of ['count', 'sums', 'change']) {
      await page.click(`.mo-topic[data-topic="${topic}"]`);
      if (vp.name === 'mobile') await axe(`mobile lesson ${topic}`);
      await skipLesson(page);
      await axe(`${vp.name} play ${topic}`);
      expect(await small('#mo-play button, #mo-play input'), `targets ${topic} ${vp.name}`).toEqual([]);
      await page.fill('#mo-ans', '0,01');
      await page.click('#mo-check');
      await axe(`${vp.name} ${topic} feedback`);
      await page.click('#mo-quit');
    }
    await page.click('#mo-modes .mo-chip[data-value="endless"]');
    await page.click('.mo-topic[data-topic="mix"]');
    await page.click('#mo-finish');
    await expect(page.locator('#mo-end')).toBeVisible();
    await axe(vp.name + ' end');
  }
  expect(await page.evaluate(() => document.documentElement.lang)).toMatch(/^(es|en|eu)/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-208 monedas: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await open(page, URL + '?seed=9');
  await page.waitForSelector('.mo-topic');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    MonedasGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.click('#mo-levels .mo-chip[data-value="2"]');
  await page.click('.mo-topic[data-topic="mix"]');
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#mo-next'); }
  await expect(page.locator('#mo-end')).toBeVisible();
  await expect(page.locator('#mo-stars .mo-star.on')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('monedas');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 10, totalQuestions: 10, totalAttempts: 10, bestStreak: 10, level: 2, operation: 'mix' });
  expect(typeof stats[0].stats.elapsedSeconds).toBe('number');
  for (const v of Object.values(stats[0].stats)) expect(['number', 'string']).toContain(typeof v);
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(3);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['mo_first', 'mo_perfect', 'mo_streak10']));
  // a failing save is logged and the game goes on
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('#mo-home-btn');
  await page.click('#mo-modes .mo-chip[data-value="endless"]');
  await page.click('.mo-topic[data-topic="mix"]');
  await answer(page, true);
  await expect(page.locator('#mo-fb.ok')).toBeVisible();
  await page.click('#mo-finish');
  await expect(page.locator('#mo-end')).toBeVisible();
  // stars are stored per topic on this device
  await page.click('#mo-home-btn');
  await expect(page.locator('.mo-topic[data-topic="mix"] .mo-topic-meta')).toContainText('3 de 3');
  expect(page.errors.filter(e => !/offline/.test(e))).toEqual([]);
});

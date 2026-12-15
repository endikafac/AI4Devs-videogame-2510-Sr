import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll, VIEWPORTS } from './fixtures.mjs';

// UC-GH-190 .. UC-GH-197: Ordena la frase (see docs/use-cases/15-ordena-frase.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'ordenaFrase-EFC/index.html';
const ST = page => page.evaluate(() => { const s = OrdenaFraseGame._S; return { q: s.q, placed: s.placed, done: s.done, total: s.total, points: s.points, answered: s.answered, hints: s.hints }; });

/** Opens the game, picks content language, level, mode and topic. */
async function startTopic(page, topic, { seed = 11, level = 6, lang = 'es', mode = 'round' } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('.of-topic');
  await page.click(`#of-langs .of-chip[data-value="${lang}"]`);
  await page.click(`#of-levels .of-chip[data-value="${level}"]`);
  if (mode === 'endless') await page.click('#of-modes .of-chip[data-value="endless"]');
  await page.click(`.of-topic[data-topic="${topic}"]`);
}
const tile = (page, id, zone = 'bank') => page.locator(`#of-${zone} .of-tile[data-id="${id}"]`);
const lineIds = page => page.$$eval('#of-line .of-tile', ns => ns.map(n => Number(n.dataset.id)));

/** Puts the tiles on the line through the UI, in the given id order, and presses Check. */
async function arrange(page, ids) {
  for (const id of ids) await tile(page, id).click();
  await page.click('#of-check');
  await expect(page.locator('#of-fb')).not.toBeEmpty();
}
/** Answers the current question right (or wrong: the right order reversed, rotated when that is also right). */
async function answer(page, right) {
  const { q } = await ST(page);
  let ids = q.valid[0];
  if (!right) {
    ids = ids.slice().reverse();
    const text = id => q.tiles.find(t => t.id === id).text.toLowerCase();
    if (q.valid.some(v => v.map(text).join('|') === ids.map(text).join('|'))) ids = ids.slice(1).concat(ids[0]);
  }
  await arrange(page, ids);
}

test('UC-GH-190 ordena la frase: the first time a topic shows its idea and three ordered examples before any question', async ({ page }) => {
  await startTopic(page, 'svo');
  await expect(page.locator('#of-lesson')).toBeVisible();
  await expect(page.locator('#of-lesson-h')).toHaveText('Quién hace qué');
  await expect(page.locator('#of-lesson-body')).toContainText('verbo');
  await expect(page.locator('#of-lesson-ex li')).toHaveCount(3);
  await expect(page.locator('#of-lesson-ex li').first().locator('.of-ex-word').first()).toBeVisible();
  await expect(page.locator('#of-play')).toBeHidden();
  const examples = await page.$$eval('#of-lesson-ex li', lis => lis.map(li => [...li.querySelectorAll('.of-ex-word')].map(w => w.textContent).join(' ')));
  await page.click('#of-lesson-go');
  await expect(page.locator('#of-play')).toBeVisible();
  const total = (await ST(page)).total;
  expect(total).toBe(6);   // 9 sentences in the topic, 3 went to the lesson
  await expect(page.locator('#of-count')).toHaveText(`0/${total}`);
  expect(examples).not.toContain((await ST(page)).q.answer);
  // second time: no lesson; the idea button reopens it
  await page.click('#of-quit');
  await page.click('.of-topic[data-topic="svo"]');
  await expect(page.locator('#of-play')).toBeVisible();
  await expect(page.locator('#of-lesson')).toBeHidden();
  await page.click('#of-rule');
  await expect(page.locator('#of-lesson-h')).toHaveText('Quién hace qué');
  await page.click('#of-lesson-go');
  await expect(page.locator('#of-play')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-191 ordena la frase: check needs every word, a wrong order is marked with text and explained, hints cost points, the round ends with stars and nothing repeats', async ({ page }) => {
  await startTopic(page, 'mix');
  await expect(page.locator('#of-play')).toBeVisible();   // the mix has no lesson
  const keys = [];
  // 1: Check is disabled until the line is full; then wrong
  const first = (await ST(page)).q;
  keys.push(first.itemKey);
  await expect(page.locator('#of-check')).toBeDisabled();
  await expect(page.locator('#of-line .of-empty')).toBeVisible();
  await tile(page, first.valid[0][0]).click();
  await expect(page.locator('#of-check')).toBeDisabled();
  await page.click('#of-clear');
  expect((await ST(page)).placed).toEqual([]);
  await answer(page, false);
  await expect(page.locator('#of-fb.bad')).toContainText('✗');
  await expect(page.locator('#of-fb')).toContainText(first.answer);
  await expect(page.locator('#of-line .of-tile.wrong').first()).toContainText('✗');
  await expect(page.locator('#of-line .of-tile').first()).toBeDisabled();
  expect((await ST(page)).points).toBe(0);
  await page.click('#of-next');
  // 2: two hints (tip, then the next word), then right: half a point
  const second = (await ST(page)).q;
  keys.push(second.itemKey);
  await page.click('#of-hint');
  await expect(page.locator('#of-helpbox')).toContainText(/Pista/);
  await page.click('#of-hint');
  const firstWord = second.tiles.find(t => t.id === second.valid[0][0]).text;
  await expect(page.locator('#of-helpbox')).toContainText(`«${firstWord}»`);
  await expect(page.locator('#of-helpbox')).not.toContainText('undefined');
  await page.click('#of-hint');
  await expect(page.locator('#of-helpbox')).toContainText('No hay más pistas');
  await answer(page, true);
  await expect(page.locator('#of-fb.ok')).toContainText('✓');
  expect((await ST(page)).points).toBe(0.5);
  await page.click('#of-next');
  for (let i = 3; i <= 10; i++) {
    keys.push((await ST(page)).q.itemKey);
    await answer(page, true);
    await page.click('#of-next');
  }
  await expect(page.locator('#of-end')).toBeVisible();
  expect(new Set(keys).size).toBe(10);
  await expect(page.locator('#of-stars .of-star')).toHaveCount(3);
  await expect(page.locator('#of-stars .of-star.on')).toHaveCount(2);   // 8.5 of 10 points
  await expect(page.locator('#of-endlist li')).toHaveCount(1);           // the one mistake is listed to review
  await page.click('#of-again');
  await expect(page.locator('#of-count')).toHaveText(/^0\/\d+$/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-192 ordena la frase: keyboard play with Enter and the arrow keys, Escape to leave, endless mode with a Finish button', async ({ page }) => {
  await startTopic(page, 'mix', { mode: 'endless' });
  await expect(page.locator('#of-finish')).toBeVisible();
  let q = (await ST(page)).q;
  // Enter on the focused bank word puts it on the line and focus moves to the next bank word
  const n = q.tiles.length;
  await expect(page.locator('#of-bank .of-tile').first()).toBeFocused();
  for (let i = 0; i < n; i++) await page.keyboard.press('Enter');
  expect((await ST(page)).placed.length).toBe(n);
  await expect(page.locator('#of-check')).toBeFocused();
  // arrows move a focused line word one place (the first word to the right, then back)
  const before = await lineIds(page);
  await page.locator('#of-line .of-tile').first().focus();
  await page.keyboard.press('ArrowRight');
  const moved = await lineIds(page);
  expect(moved).toEqual([before[1], before[0], ...before.slice(2)]);
  await expect(tile(page, before[0], 'line')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  expect(await lineIds(page)).toEqual(before);
  await page.keyboard.press('ArrowLeft');   // at the edge nothing changes
  expect(await lineIds(page)).toEqual(before);
  await expect(page.locator('#of-live')).toContainText(/lugar|Movida|pasa/);
  // Enter on a line word takes it back to the bank
  await page.keyboard.press('Enter');
  expect((await ST(page)).placed.length).toBe(n - 1);
  await expect(tile(page, before[0], 'bank')).toBeFocused();
  await page.keyboard.press('Enter');
  // build the right order with the keyboard only, check and go on with Enter
  await page.click('#of-clear');
  q = (await ST(page)).q;
  for (const id of q.valid[0]) { await tile(page, id).focus(); await page.keyboard.press('Enter'); }
  await page.locator('#of-check').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#of-fb.ok')).toBeVisible();
  await expect(page.locator('#of-next')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#of-count')).toHaveText('1');
  await page.click('#of-finish');
  await expect(page.locator('#of-end')).toBeVisible();
  await expect(page.locator('#of-endtitle')).toHaveText(/sin fin/i);
  await page.click('#of-home-btn');
  await page.click('.of-topic[data-topic="mix"]');
  await page.keyboard.press('Escape');
  await expect(page.locator('#of-home')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-193 ordena la frase: drag a word to a place of the line, drag it back out, a tap still toggles and no click follows a drag', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await startTopic(page, 'svo', { seed: 4, lang: 'en' });   // every sentence of this topic has 4 words or more
  await page.click('#of-lesson-go');
  const q = (await ST(page)).q;
  const center = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
  const drag = async (from, to) => {
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    await page.mouse.move(from.x + 12, from.y + 12, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await expect(page.locator('.of-ghost')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator('.of-ghost')).toHaveCount(0);
  };
  const ids = q.tiles.map(t => t.id);
  // 1: the first bank word dropped on the empty line
  await drag(await center(tile(page, ids[0])), await center(page.locator('#of-line')));
  expect(await lineIds(page)).toEqual([ids[0]]);
  // 2: the second one dropped on the left half of the first: it goes to place 1
  const firstOnLine = await center(tile(page, ids[0], 'line'));
  await drag(await center(tile(page, ids[1])), { x: firstOnLine.b.x + 3, y: firstOnLine.y });
  expect(await lineIds(page)).toEqual([ids[1], ids[0]]);
  // 3: a third dropped to the right end goes last
  const lastOnLine = await center(tile(page, ids[0], 'line'));
  await drag(await center(tile(page, ids[2])), { x: lastOnLine.b.x + lastOnLine.b.width - 3, y: lastOnLine.y });
  expect(await lineIds(page)).toEqual([ids[1], ids[0], ids[2]]);
  // 4: a line word dragged to the bank goes back
  await drag(await center(tile(page, ids[1], 'line')), await center(page.locator('#of-bank-label')));
  expect(await lineIds(page)).toEqual([ids[0], ids[2]]);
  await expect(tile(page, ids[1], 'bank')).toBeVisible();
  // 5: a word of the line dragged to another place of the line is moved, not duplicated
  const a = await center(tile(page, ids[0], 'line'));
  const b = await center(tile(page, ids[2], 'line'));
  await drag(a, { x: b.b.x + b.b.width - 3, y: b.y });
  expect(await lineIds(page)).toEqual([ids[2], ids[0]]);
  // 6: a plain tap (no movement) still toggles
  await tile(page, ids[1]).click();
  expect((await lineIds(page)).length).toBe(3);
  // 7: a bank word dropped outside everything changes nothing
  await drag(await center(tile(page, ids[3])), { x: 5, y: 900 });
  expect((await lineIds(page)).length).toBe(3);
  expect(page.errors).toEqual([]);
});

test('UC-GH-194 ordena la frase: every listed order is accepted, case and commas are ignored, and the feedback says another order is valid', async ({ page }) => {
  await startTopic(page, 'mix', { mode: 'endless', level: 3, seed: 2 });
  let found = false;
  for (let i = 0; i < 18 && !found; i++) {
    const { q } = await ST(page);
    if (q.valid.length > 1) {
      await arrange(page, q.valid[1]);
      await expect(page.locator('#of-fb.ok')).toBeVisible();
      await expect(page.locator('#of-fb')).toContainText(/también es válida/);
      await expect(page.locator('#of-fb')).toContainText(q.answer);
      expect((await ST(page)).points).toBe(i + 1);   // every answer so far was right, worth one point
      found = true;
    } else {
      await arrange(page, q.valid[0]);
      await expect(page.locator('#of-fb.ok')).toBeVisible();
      await expect(page.locator('#of-fb')).not.toContainText(/también es válida/);
      await page.click('#of-next');
    }
  }
  expect(found, 'a sentence with another valid order came up').toBe(true);
  expect(page.errors).toEqual([]);
});

test('UC-GH-195 ordena la frase: Basque and English content, interface in es, en and eu, no repeats until the pool is used up', async ({ page }) => {
  await open(page, URL + '?seed=5');
  await page.waitForSelector('.of-topic');
  await page.click('#of-langs .of-chip[data-value="eu"]');
  await expect(page.locator('#of-basque')).toBeVisible();
  await expect(page.locator('.of-topic')).toHaveCount(4);   // 3 topics and the mix
  await expect(page.locator('.of-topic[data-topic="sov"]')).toBeVisible();
  await page.click('#of-langs .of-chip[data-value="en"]');
  await expect(page.locator('#of-basque')).toBeHidden();
  await expect(page.locator('.of-topic[data-topic="svo"]')).toBeVisible();
  await page.click('#of-langs .of-chip[data-value="eu"]');
  await page.click('#of-levels .of-chip[data-value="6"]');
  await page.click('#of-modes .of-chip[data-value="endless"]');
  await page.click('.of-topic[data-topic="q"]');
  await page.click('#of-lesson-go');
  await expect(page.locator('#of-line')).toHaveAttribute('lang', 'eu');
  const pool = await page.evaluate(() => OrdenaFraseGame._S.session.remaining() + 1);   // the lesson examples are out of the pool, the first question is already drawn
  expect(pool).toBe(6);
  const keys = [];
  for (let i = 0; i < pool; i++) {
    keys.push((await ST(page)).q.itemKey);
    await answer(page, true);
    await page.click('#of-next');
  }
  expect(new Set(keys).size).toBe(pool);
  await expect(page.locator('#of-endtitle')).toHaveText(/visto/i);   // the pool is exhausted, not repeated
  await page.click('#of-home-btn');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#of-h1')).toHaveText('Sentence order');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#of-h1')).toHaveText('Ordenatu esaldia');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  await expect(page.locator('#of-h1')).toHaveText('Ordena la frase');
  expect(page.errors).toEqual([]);
});

test('UC-GH-196 ordena la frase: axe is clean on every screen at 320, 768 and 1280 px, no horizontal scroll, touch targets, reduced motion', async ({ page }) => {
  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  const small = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < 44 || b.w < 44), sel);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [i, vp] of VIEWPORTS.entries()) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await startTopic(page, ['adj', 'q', 'svo'][i], { seed: 2, level: 6 });
    await axe(vp.name + ' lesson');
    await page.click('#of-lesson-go');
    await axe(vp.name + ' play');
    expect(await small('#of-play button'), 'targets ' + vp.name).toEqual([]);
    await tile(page, (await ST(page)).q.valid[0][0]).click();
    await axe(vp.name + ' line');
    await page.click('#of-clear');
    await answer(page, false);
    await axe(vp.name + ' feedback');
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('of-barfill')).transitionDuration)).toBe('0s');
    await page.click('#of-quit');
    await page.waitForSelector('#of-home:not([hidden])');
    await axe(vp.name + ' home');
    expect(await small('#of-home button'), 'home targets ' + vp.name).toEqual([]);
    await page.click('#of-modes .of-chip[data-value="endless"]');
    await page.click('.of-topic[data-topic="mix"]');
    await page.click('#of-finish');
    await expect(page.locator('#of-end')).toBeVisible();
    await axe(vp.name + ' end');
  }
  expect(await page.evaluate(() => document.documentElement.lang)).toMatch(/^(es|en|eu)/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-197 ordena la frase: a signed in player gets stats with numeric fields and achievements; a failing save never stops the game', async ({ page }) => {
  await open(page, URL + '?seed=9');
  await page.waitForSelector('.of-topic');
  await page.evaluate(() => {
    window.__calls = { stats: [], ach: [] };
    OrdenaFraseGame._S.user = { uid: 'u-test' };
    PlatformFirestore.updateGameStats = async (uid, game, stats) => { window.__calls.stats.push({ uid, game, stats }); };
    PlatformFirestore.getAchievements = async () => ({ unlockedAchievements: [] });
    PlatformFirestore.unlockAchievement = async (uid, game, id) => { window.__calls.ach.push(id); };
  });
  await page.click('#of-levels .of-chip[data-value="6"]');
  await page.click('.of-topic[data-topic="mix"]');
  for (let i = 0; i < 10; i++) { await answer(page, true); await page.click('#of-next'); }
  await expect(page.locator('#of-end')).toBeVisible();
  await expect(page.locator('#of-stars .of-star.on')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => window.__calls.stats.length)).toBe(1);
  const { stats, ach } = await page.evaluate(() => window.__calls);
  expect(stats[0].uid).toBe('u-test'); expect(stats[0].game).toBe('ordenaFrase');
  expect(stats[0].stats).toMatchObject({ correctAnswers: 10, totalQuestions: 10, totalAttempts: 10, bestStreak: 10, level: 6, operation: 'mix' });
  expect(typeof stats[0].stats.elapsedSeconds).toBe('number');
  for (const v of Object.values(stats[0].stats)) expect(['number', 'string']).toContain(typeof v);
  await expect.poll(() => page.evaluate(() => window.__calls.ach.length)).toBeGreaterThanOrEqual(3);
  expect((await page.evaluate(() => window.__calls)).ach).toEqual(expect.arrayContaining(['of_first', 'of_perfect', 'of_streak10']));
  // a failing save is logged and the game goes on
  await page.evaluate(() => { PlatformFirestore.updateGameStats = async () => { throw new Error('offline'); }; });
  await page.click('#of-home-btn');
  await page.click('#of-modes .of-chip[data-value="endless"]');
  await page.click('.of-topic[data-topic="mix"]');
  await answer(page, true);
  await expect(page.locator('#of-fb.ok')).toBeVisible();
  await page.click('#of-finish');
  await expect(page.locator('#of-end')).toBeVisible();
  // stars are stored per language and topic on this device
  await page.click('#of-home-btn');
  await expect(page.locator('.of-topic[data-topic="mix"] .of-topic-meta')).toContainText('3 de 3');
  expect(page.errors.filter(e => !/offline/.test(e))).toEqual([]);
});

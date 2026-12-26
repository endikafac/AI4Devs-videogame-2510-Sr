import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll } from './fixtures.mjs';

// UC-GH-140 .. UC-GH-145: Ortografia (see docs/use-cases/12-new-games.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'ortografia-EFC/index.html';
const ST = page => page.evaluate(() => { const s = OrtografiaGame._S; return { q: s.q, done: s.done, total: s.total, points: s.points, answered: s.answered, hints: s.hints }; });

/** Answers the current question right (or wrong) through the UI, whatever its type. */
async function answer(page, right) {
  const { q } = await ST(page);
  if (q.type === 'fix') {
    await page.fill('#or-input', right ? q.answer : 'zzzz');
    await page.click('#or-check');
  } else {
    const v = right ? q.answer : q.options.find(o => o !== q.answer);
    await page.locator('#or-opts .or-opt').filter({ has: page.locator('.or-opt-t', { hasText: new RegExp('^' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).first().click();
  }
  await expect(page.locator('#or-fb')).not.toBeEmpty();
}

async function startTopic(page, topic, { seed = 11, level = 6, mode = 'round' } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('.or-topic');
  await page.click(`#or-levels .or-chip[data-value="${level}"]`);
  if (mode === 'endless') await page.click('#or-modes .or-chip[data-value="endless"]');
  await page.click(`.or-topic[data-topic="${topic}"]`);
}

test('UC-GH-140 ortografia: the first time a topic shows its rule and examples before any question', async ({ page }) => {
  await startTopic(page, 'bv');
  await expect(page.locator('#or-lesson')).toBeVisible();
  await expect(page.locator('#or-lesson-h')).toHaveText('B y V');
  await expect(page.locator('#or-lesson-body')).toContainText('-bir');
  const ex = page.locator('#or-lesson-ex li');
  await expect(ex).toHaveCount(3);
  await expect(page.locator('#or-lesson-ex .or-ex-right').first()).toBeVisible();
  await expect(page.locator('#or-lesson-ex .or-ex-wrong').first()).toBeVisible();
  await expect(page.locator('#or-play')).toBeHidden();
  await page.click('#or-lesson-go');
  await expect(page.locator('#or-play')).toBeVisible();
  // the round is 10 questions, or fewer when the topic has fewer items left after the lesson examples
  const total = (await ST(page)).total;
  expect(total).toBeGreaterThanOrEqual(5);
  expect(total).toBeLessThanOrEqual(10);
  await expect(page.locator('#or-count')).toHaveText(`0/${total}`);
  // the lesson examples never come back as questions
  const exWords = await page.$$eval('#or-lesson-ex .or-ex-right', els => els.map(e => e.textContent));
  const first = (await ST(page)).q;
  expect(exWords).not.toContain(first.answer);
  // second time the lesson is skipped for this topic and profile
  await page.click('#or-quit');
  await page.click('.or-topic[data-topic="bv"]');
  await expect(page.locator('#or-play')).toBeVisible();
  await expect(page.locator('#or-lesson')).toBeHidden();
  await page.click('#or-rule');
  await expect(page.locator('#or-lesson-h')).toHaveText('B y V');
  await page.click('#or-lesson-go');
  await expect(page.locator('#or-play')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-141 ortografia: a wrong answer explains with a text marker, a right one scores, hints cost points, the round ends with stars and nothing repeats', async ({ page }) => {
  await startTopic(page, 'mix');
  await expect(page.locator('#or-play')).toBeVisible();   // the mix has no lesson
  const keys = [], types = new Set();
  // 1: wrong first
  keys.push((await ST(page)).q.itemKey); types.add((await ST(page)).q.type);
  await answer(page, false);
  await expect(page.locator('#or-fb.bad')).toContainText('✗');
  await expect(page.locator('#or-fb')).toContainText((await ST(page)).q.answer);
  await expect(page.locator('#or-fb .or-fb-rule')).not.toBeEmpty();
  expect((await ST(page)).points).toBe(0);
  await page.click('#or-next');
  // 2: hint first (tip, then step 2), then right: half a point
  keys.push((await ST(page)).q.itemKey); types.add((await ST(page)).q.type);
  await page.click('#or-hint');
  await expect(page.locator('#or-helpbox')).toBeVisible();
  await expect(page.locator('#or-helpbox')).toContainText(/Pista|Hint/i);
  await page.click('#or-hint');
  await expect(page.locator('#or-helpbox')).not.toContainText('undefined');
  await answer(page, true);
  await expect(page.locator('#or-fb.ok')).toContainText('✓');
  expect((await ST(page)).points).toBe(0.5);
  await page.click('#or-next');
  // 3..10 right
  for (let i = 3; i <= 10; i++) {
    const s = await ST(page);
    keys.push(s.q.itemKey); types.add(s.q.type);
    await answer(page, true);
    await page.click('#or-next');
  }
  await expect(page.locator('#or-end')).toBeVisible();
  expect(new Set(keys).size).toBe(10);
  expect(types.size).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#or-stars .or-star')).toHaveCount(3);
  await expect(page.locator('#or-stars .or-star.on')).toHaveCount(2);   // 8.5 of 10 points
  await expect(page.locator('#or-endlist li')).toHaveCount(1);          // the one mistake is listed to review
  // another round: a fresh session, other items
  await page.click('#or-again');
  await expect(page.locator('#or-count')).toHaveText(/^0\/\d+$/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-142 ortografia: correct the wrong word by typing, accents count, a missing accent is flagged as almost', async ({ page }) => {
  await startTopic(page, 'tilde', { seed: 3 });
  await page.click('#or-lesson-go');
  let q = (await ST(page)).q;
  for (let i = 0; i < 12 && q.type !== 'fix'; i++) { await answer(page, true); await page.click('#or-next'); q = (await ST(page)).q; }
  expect(q.type).toBe('fix');
  await expect(page.locator('#or-shown')).toContainText('✗');
  const noAcc = await page.evaluate(w => OrtografiaEngine.noAccent(w), q.answer);
  if (noAcc !== q.answer) {
    await page.fill('#or-input', noAcc);
    await page.click('#or-check');
    await expect(page.locator('#or-fb.bad')).toContainText(/Casi/);
  } else {
    await page.fill('#or-input', '  ' + q.answer.toUpperCase() + ' ');
    await page.press('#or-input', 'Enter');
    await expect(page.locator('#or-fb.ok')).toBeVisible();
  }
  await expect(page.locator('#or-input')).toHaveJSProperty('readOnly', true);
  expect(page.errors).toEqual([]);
});

test('UC-GH-143 ortografia: keyboard play with number keys, Enter on next, Escape to leave, endless mode with a Finish button', async ({ page }) => {
  await startTopic(page, 'mix', { mode: 'endless' });
  await expect(page.locator('#or-finish')).toBeVisible();
  let seen = 0;
  for (let i = 0; i < 14 && seen < 3; i++) {
    const q = (await ST(page)).q;
    if (q.type === 'fix') { await page.fill('#or-input', q.answer); await page.press('#or-input', 'Enter'); }
    else { await page.keyboard.press(String(q.options.indexOf(q.answer) + 1)); }
    await expect(page.locator('#or-fb.ok')).toBeVisible();
    seen++;
    await expect(page.locator('#or-next')).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#or-count')).toHaveText('3');
  await page.click('#or-finish');
  await expect(page.locator('#or-end')).toBeVisible();
  await expect(page.locator('#or-endtitle')).toHaveText(/sin límite|sin fin/i);
  await page.click('#or-home-btn');
  await page.click('.or-topic[data-topic="mix"]');
  await page.keyboard.press('Escape');
  await expect(page.locator('#or-home')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-144 ortografia: Basque content shows the review note, English and Basque interface, no repeats until the pool is used up', async ({ page }) => {
  await open(page, URL + '?seed=5');
  await page.waitForSelector('.or-topic');
  await page.click('#or-langs .or-chip[data-value="eu"]');
  await expect(page.locator('#or-basque')).toBeVisible();
  await expect(page.locator('.or-topic')).toHaveCount(1);   // one Basque topic, no mix card
  await page.click('#or-levels .or-chip[data-value="6"]');
  await page.click('#or-modes .or-chip[data-value="endless"]');
  await page.click('.or-topic[data-topic="eu"]');
  await page.click('#or-lesson-go');
  const pool = await page.evaluate(() => OrtografiaGame._S.session.remaining() + 1);   // examples are out of the pool, the first question is already drawn
  expect(pool).toBeGreaterThan(10);
  const keys = [];
  for (let i = 0; i < pool; i++) {
    const q = (await ST(page)).q;
    keys.push(q.itemKey);
    if (q.type === 'fix') { await page.fill('#or-input', q.answer); await page.click('#or-check'); }
    else await page.locator('#or-opts .or-opt').nth(q.options.indexOf(q.answer)).click();
    await page.click('#or-next');
  }
  expect(new Set(keys).size).toBe(pool);
  await expect(page.locator('#or-endtitle')).toHaveText(/visto|osorik/i);   // the pool is exhausted, not repeated
  // language switch (platform event) repaints the interface
  await page.click('#or-home-btn');
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#or-h1')).toHaveText('Spelling');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#or-h1')).toHaveText('Ortografia');
  expect(page.errors).toEqual([]);
});

test('UC-GH-145 ortografia: axe is clean on the start and play screens at 320px, no horizontal scroll, touch targets are 44px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startTopic(page, 'bv', { seed: 2 });
  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  await page.goto(`/${URL}?seed=2`);
  await page.waitForSelector('.or-topic');
  await axe('start');
  const small = await page.evaluate(() => [...document.querySelectorAll('#or-home button')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < 44 || b.w < 44));
  expect(small).toEqual([]);
  await page.click('.or-topic[data-topic="bv"]');
  await axe('lesson');
  await page.click('#or-lesson-go');
  await axe('play');
  const q = (await ST(page)).q;
  const targets = await page.evaluate(() => [...document.querySelectorAll('#or-play button, #or-play input')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, h: Math.round(r.height), w: Math.round(r.width) }; }).filter(b => b.h < 44 || b.w < 44));
  expect(targets).toEqual([]);
  await answer(page, false);
  await axe('feedback');
  expect(q).toBeTruthy();
  await page.click('#or-next');
  await page.click('#or-quit');
  await page.waitForSelector('#or-home:not([hidden])');
  expect(page.errors).toEqual([]);
});

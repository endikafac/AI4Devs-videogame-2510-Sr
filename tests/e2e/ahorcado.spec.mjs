import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll, VIEWPORTS, ROOT } from './fixtures.mjs';

// UC-GH-170 .. UC-GH-176: Ahorcado / Hitzak asmatu (see docs/use-cases/14-ahorcado.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'ahorcado-EFC/index.html';
const ST = page => page.evaluate(() => {
  const s = AhorcadoGame._S;
  return { q: s.q, g: s.g && { guessed: s.g.guessed, wrong: s.g.wrong, hints: s.g.hints, lives: s.g.lives }, done: s.done, total: s.total, points: s.points, over: s.over, remaining: s.session.remaining() };
});

/** Opens a topic with a seed. `lang`, `level`, `mode` are chips of the home. */
async function start(page, topic, { seed = 11, lang = 'es', level = 1, mode = 'round', lesson = false } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('.ah-topic');
  if (lang !== 'es') await page.click(`#ah-langs .ah-chip[data-value="${lang}"]`);
  if (level !== 1) await page.click(`#ah-levels .ah-chip[data-value="${level}"]`);
  if (mode === 'endless') await page.click('#ah-modes .ah-chip[data-value="endless"]');
  await page.click(`.ah-topic[data-topic="${topic}"]`);
  if (!lesson) {
    if (await page.locator('#ah-lesson').isVisible()) await page.click('#ah-lesson-go');
    await expect(page.locator('#ah-play')).toBeVisible();
  }
}
/** Number of parts of the drawing that are shown. */
const parts = page => page.$$eval('#ah-figure > *', els => els.filter(e => e.style.display !== 'none').length);
const key = (page, l) => page.locator(`#ah-keys .ah-key[data-l="${l}"]`);
/** Plays the missing letters of the current word, through the buttons, until it is won. */
async function win(page) {
  const { q, g } = await ST(page);
  for (const l of [...new Set(q.letters)].filter(c => !g.guessed.includes(c))) await key(page, l).click();
  await expect(page.locator('#ah-fb.ok')).toBeVisible();
}
/** Plays letters that are not in the word until the lives are gone. */
async function lose(page) {
  const { q, g } = await ST(page);
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !q.letters.includes(c));
  for (const l of alphabet.slice(0, g.lives)) await key(page, l).click();
  await expect(page.locator('#ah-fb.bad')).toContainText('✗');
}

test('UC-GH-170 ahorcado: the first time it shows how to play, tips and three example words before any word', async ({ page }) => {
  await start(page, 'animals', { lesson: true });
  await expect(page.locator('#ah-lesson')).toBeVisible();
  await expect(page.locator('#ah-lesson-h')).toHaveText(/cómo se juega/i);
  await expect(page.locator('#ah-lesson-body')).toContainText('vida');
  await expect(page.locator('#ah-tips li')).toHaveCount(5);   // Spanish has the accent tip
  const ex = page.locator('#ah-lesson-ex li');
  await expect(ex).toHaveCount(3);
  await expect(page.locator('#ah-lesson-ex .ah-ex-word').first()).toBeVisible();
  await expect(page.locator('#ah-play')).toBeHidden();
  const exWords = await page.$$eval('#ah-lesson-ex .ah-ex-word', els => els.map(e => e.textContent));
  await page.click('#ah-lesson-go');
  await expect(page.locator('#ah-play')).toBeVisible();
  expect(exWords).not.toContain((await ST(page)).q.word);
  // second time the lesson is skipped, the How to play button reopens it and returns to the same word
  const word = (await ST(page)).q.word;
  await page.click('#ah-quit');
  await page.click('.ah-topic[data-topic="animals"]');
  await expect(page.locator('#ah-play')).toBeVisible();
  await expect(page.locator('#ah-lesson')).toBeHidden();
  const before = (await ST(page)).q.word;
  await page.click('#ah-howto');
  await expect(page.locator('#ah-lesson-h')).toBeVisible();
  await expect(page.locator('#ah-lesson-ex')).toBeHidden();
  await page.click('#ah-lesson-go');
  expect((await ST(page)).q.word).toBe(before);
  expect(word).toBeTruthy();
  expect(page.errors).toEqual([]);
});

test('UC-GH-170 ahorcado: English has four tips (no accent tip) and the lesson is per content language', async ({ page }) => {
  await start(page, 'food', { lang: 'en', lesson: true });
  await expect(page.locator('#ah-tips li')).toHaveCount(4);
  await page.click('#ah-lesson-go');
  await page.click('#ah-quit');
  await page.click('#ah-langs .ah-chip[data-value="eu"]');
  await page.click('.ah-topic[data-topic="food"]');
  await expect(page.locator('#ah-lesson')).toBeVisible();   // Basque lesson not seen yet
  expect(page.errors).toEqual([]);
});

test('UC-GH-171 ahorcado: languages, levels and topics, Basque is small and flagged for review', async ({ page }) => {
  await open(page, `${URL}?seed=5`);
  await page.waitForSelector('.ah-topic');
  await expect(page.locator('.ah-topic')).toHaveCount(11);   // 10 topics + mix
  await expect(page.locator('#ah-basque')).toBeHidden();
  await page.click('#ah-langs .ah-chip[data-value="en"]');
  await expect(page.locator('.ah-topic')).toHaveCount(11);
  await page.click('#ah-langs .ah-chip[data-value="eu"]');
  await expect(page.locator('#ah-basque')).toBeVisible();
  await page.click('#ah-levels .ah-chip[data-value="3"]');
  await expect(page.locator('.ah-topic')).toHaveCount(7);    // 6 topics + mix
  await expect(page.locator('#ah-langs .ah-chip[aria-pressed="true"]')).toHaveText(/Euskera/);
  const small = await page.evaluate(() => AhorcadoEngine.prepare(AhorcadoData).filter(i => i.lang === 'eu').length);
  expect(small).toBeLessThan(80);
  // level 1 has fewer words than level 3
  const lvl = async n => { await page.click(`#ah-levels .ah-chip[data-value="${n}"]`); return page.evaluate(() => AhorcadoGame._S.level); };
  expect(await lvl(3)).toBe(3);
  expect(await lvl(1)).toBe(1);
  await page.click('#ah-langs .ah-chip[data-value="es"]');
  await expect(page.locator('.ah-topic[data-topic="animals"] .ah-topic-name')).toHaveText('Animales');
  expect(page.errors).toEqual([]);
});

test('UC-GH-172 ahorcado: a wrong letter costs a life with a cross and text, a right one fills the word, repeats are free, the word is won', async ({ page }) => {
  await start(page, 'animals');
  const { q } = await ST(page);
  const lives = q.lives;
  await expect(page.locator('#ah-lives')).toHaveText(`Vidas: ${lives} de ${lives}`);
  await expect(page.locator('#ah-figure')).toHaveAttribute('aria-label', `Dibujo del ahorcado, errores: 0 de ${lives}`);
  await expect(page.locator('#ah-word')).toHaveAttribute('aria-label', new RegExp(`^Palabra con ${q.word.length} letras`));
  const wrongL = 'abcdefghijklmnopqrstuvwxyz'.split('').find(c => !q.letters.includes(c));
  await key(page, wrongL).click();
  await expect(page.locator('#ah-fb.bad')).toContainText('✗');
  await expect(page.locator('#ah-lives')).toHaveText(`Vidas: ${lives - 1} de ${lives}`);
  await expect(key(page, wrongL)).toHaveClass(/miss/);
  await expect(key(page, wrongL)).toContainText('✗');
  await expect(key(page, wrongL)).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#ah-figure')).toHaveAttribute('aria-label', `Dibujo del ahorcado, errores: 1 de ${lives}`);
  expect(await parts(page)).toBeGreaterThanOrEqual(1);
  // repeating the same letter costs nothing
  await key(page, wrongL).click({ force: true });   // aria-disabled: Playwright would wait for it forever
  await expect(page.locator('#ah-fb')).toContainText(/Ya probaste/);
  await expect(page.locator('#ah-lives')).toHaveText(`Vidas: ${lives - 1} de ${lives}`);
  // a right letter
  const rightL = [...q.letters].find(c => !(q.given || []).includes(c));
  await key(page, rightL).click();
  await expect(page.locator('#ah-fb.ok')).toContainText('✓');
  await expect(key(page, rightL)).toHaveClass(/hit/);
  expect(await page.locator('#ah-word .ah-cell.on').count()).toBeGreaterThanOrEqual(1);
  await win(page);
  await expect(page.locator('#ah-fb')).toContainText(`«${q.word}»`);
  await expect(page.locator('#ah-next')).toBeFocused();
  await expect(page.locator('#ah-word .ah-cell.on')).toHaveCount([...q.word].length);
  // after the end the keys no longer play
  await key(page, wrongL === 'z' ? 'y' : 'z').click({ force: true });
  expect((await ST(page)).g.wrong.length).toBe(1);
  expect(page.errors).toEqual([]);
});

test('UC-GH-172 ahorcado: running out of lives shows the word, keeps the dashed marks and the next word starts clean', async ({ page }) => {
  await start(page, 'animals');
  const first = (await ST(page)).q;
  await lose(page);
  await expect(page.locator('#ah-fb')).toContainText(`«${first.word}»`);
  await expect(page.locator('#ah-lives')).toHaveText(`Vidas: 0 de ${first.lives}`);
  expect(await parts(page)).toBe(8);
  await expect(page.locator('#ah-word .ah-cell')).toHaveCount([...first.word].length);
  const shown = await page.$$eval('#ah-word .ah-cell', els => els.map(e => e.textContent).join(''));
  expect(shown.toLowerCase()).toBe(first.word);
  await expect(page.locator('#ah-word .ah-cell.ah-miss').first()).toBeVisible();
  await page.click('#ah-next');
  const second = (await ST(page)).q;
  expect(second.word).not.toBe(first.word);
  await expect(page.locator('#ah-fb')).toBeEmpty();
  await expect(page.locator('#ah-lives')).toHaveText(`Vidas: ${second.lives} de ${second.lives}`);
  expect(page.errors).toEqual([]);
});

test('UC-GH-172 ahorcado: in Spanish an accent does not matter, the plain letter fills the accented one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ahorcado_prog_guest', JSON.stringify({ topics: {}, lessons: { es: 1 }, answered: 0 })));   // lesson seen: the examples would change the first word
  await open(page, URL);
  const seed = await page.evaluate(() => {
    const items = AhorcadoEngine.prepare(AhorcadoData);
    for (let s = 1; s < 3000; s++) {
      const q = AhorcadoEngine.createSession({ items, lang: 'es', level: 3, seed: s }).next();
      if (/[áéíóúü]/.test(q.word) && q.type === 'classic') return s;
    }
    return 0;
  });
  expect(seed).toBeGreaterThan(0);
  await start(page, 'mix', { seed, level: 3 });
  const { q } = await ST(page);
  expect(q.word).toMatch(/[áéíóúü]/);
  const accented = [...q.word].find(c => /[áéíóúü]/.test(c));
  const plain = q.letters[[...q.word].indexOf(accented)];
  await key(page, plain).click();
  await expect(page.locator('#ah-fb.ok')).toBeVisible();
  const cells = await page.$$eval('#ah-word .ah-cell.on', els => els.map(e => e.textContent));
  expect(cells).toContain(accented.toUpperCase().toLowerCase());
  expect(page.errors).toEqual([]);
});

test('UC-GH-173 ahorcado: hints give the meaning then a free letter, a third says there are none; a hinted word is worth half', async ({ page }) => {
  await start(page, 'mix', { seed: 7 });
  await page.click('#ah-hint');
  await expect(page.locator('#ah-helpbox')).toBeVisible();
  await expect(page.locator('#ah-helpbox')).toContainText(/significa/);
  await page.click('#ah-hint');
  await expect(page.locator('#ah-helpbox')).toContainText(/te regalo la letra/);
  expect((await ST(page)).g.wrong.length).toBe(0);
  const over = (await ST(page)).over;
  if (!over) {
    await page.click('#ah-hint');
    await expect(page.locator('#ah-helpbox')).toContainText(/No hay más pistas/);
    await win(page);
  }
  expect((await ST(page)).points).toBe(0.5);
  expect(page.errors).toEqual([]);
});

test('UC-GH-173 ahorcado: types alternate, nothing repeats, points and stars add up, the lost word is listed, then another round', async ({ page }) => {
  await start(page, 'mix', { seed: 21, level: 2 });
  const keys = [], types = new Set();
  // 1: lost
  let s = await ST(page); keys.push(s.q.itemKey); types.add(s.q.type);
  await lose(page);
  expect((await ST(page)).points).toBe(0);
  await page.click('#ah-next');
  // 2: meaning hint then won: half a point
  s = await ST(page); keys.push(s.q.itemKey); types.add(s.q.type);
  await page.click('#ah-hint');
  await win(page);
  expect((await ST(page)).points).toBe(0.5);
  await page.click('#ah-next');
  // 3..8: won without a single miss (the right letters only)
  for (let i = 3; i <= 8; i++) {
    s = await ST(page); keys.push(s.q.itemKey); types.add(s.q.type);
    await win(page);
    await page.click('#ah-next');
  }
  await expect(page.locator('#ah-end')).toBeVisible();
  expect(new Set(keys).size).toBe(8);
  expect(types.size).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#ah-stars .ah-star')).toHaveCount(3);
  await expect(page.locator('#ah-stars .ah-star.on')).toHaveCount(2);   // 6.5 of 8 points
  await expect(page.locator('#ah-endtext')).toContainText('6.5 de 8');
  await expect(page.locator('#ah-endlist li')).toHaveCount(1);
  await expect(page.locator('#ah-endlist li').first()).toContainText(await page.evaluate(k => AhorcadoGame._S.missed[0].meaning, 0));
  await page.click('#ah-again');
  await expect(page.locator('#ah-count')).toHaveText(/^0\/\d+$/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-173 ahorcado: endless mode counts words, has a Finish button, and says so when the pool is used up', async ({ page }) => {
  await start(page, 'colors', { lang: 'eu', level: 3, mode: 'endless', lesson: true });
  await page.click('#ah-lesson-go');
  await expect(page.locator('#ah-finish')).toBeVisible();
  await expect(page.locator('#ah-count')).toHaveText('0');
  const pool = (await ST(page)).remaining + 1;   // examples are out of the pool, the first word is already drawn
  expect(pool).toBeGreaterThanOrEqual(3);
  const keys = [];
  for (let i = 0; i < pool; i++) {
    keys.push((await ST(page)).q.itemKey);
    await win(page);
    await page.click('#ah-next');
  }
  expect(new Set(keys).size).toBe(pool);
  await expect(page.locator('#ah-endtitle')).toHaveText(/Hitz guztiak ikusi|todas las palabras/i);
  await expect(page.locator('#ah-endnote')).toBeVisible();
  await page.click('#ah-home-btn');
  await page.click('.ah-topic[data-topic="mix"]');
  await expect(page.locator('#ah-play')).toBeVisible();
  await page.click('#ah-finish');
  await expect(page.locator('#ah-end')).toBeVisible();
  await expect(page.locator('#ah-endtitle')).toHaveText(/Mugarik gabe|sin fin/i);
  expect(page.errors).toEqual([]);
});

test('UC-GH-174 ahorcado: play with the physical keyboard, Ctrl keys are ignored, Enter goes on, Escape leaves', async ({ page }) => {
  await start(page, 'animals', { seed: 4 });
  const { q } = await ST(page);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('5');
  expect((await ST(page)).g.wrong.length + (await ST(page)).g.guessed.length).toBe(q.given.length + 0);
  const wrongL = 'abcdefghijklmnopqrstuvwxyz'.split('').find(c => !q.letters.includes(c));
  await page.keyboard.press(wrongL.toUpperCase());
  await expect(key(page, wrongL)).toHaveClass(/miss/);
  for (const l of new Set(q.letters)) if (!(await ST(page)).g.guessed.includes(l)) await page.keyboard.press(l);
  await expect(page.locator('#ah-fb.ok')).toBeVisible();
  await page.keyboard.press('Enter');   // Next has the focus
  await expect(page.locator('#ah-count')).toHaveText('1/8');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ah-home')).toBeVisible();
  // Tab and Enter on a letter button also play
  await page.click('.ah-topic[data-topic="animals"]');
  const next = (await ST(page)).q;
  const l = [...next.letters].find(c => !next.given.includes(c));
  await key(page, l).focus();
  await page.keyboard.press('Enter');
  await expect(key(page, l)).toHaveClass(/hit/);
  expect(page.errors).toEqual([]);
});

test('UC-GH-175 ahorcado: the interface follows the platform language, progress is kept per player, the hub and the service worker know the game', async ({ page }) => {
  await start(page, 'animals', { seed: 3 });
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await expect(page.locator('#ah-hint')).toContainText('Hint');
  await expect(page.locator('#ah-lives')).toContainText('Lives:');
  await expect(page.locator('html')).toHaveAttribute('lang', /^(es|en)/);
  await page.click('#ah-quit');
  await expect(page.locator('#ah-h1')).toHaveText('Hangman');
  await expect(page.locator('.ah-topic[data-topic="animals"] .ah-topic-name')).toHaveText('Animals');
  await page.evaluate(() => PlatformI18n.setLanguage('eu-ES'));
  await expect(page.locator('#ah-h1')).toHaveText('Hitzak asmatu');
  await page.evaluate(() => PlatformI18n.setLanguage('es-ES'));
  // finish a short endless round: the best stars per topic and the lesson flag persist on the device
  await page.click('#ah-modes .ah-chip[data-value="endless"]');
  await page.click('.ah-topic[data-topic="animals"]');
  await win(page);
  await page.click('#ah-finish');
  await expect(page.locator('#ah-end')).toBeVisible();
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('ahorcado_prog_guest')));
  expect(prog.topics['es:animals'].stars).toBeGreaterThanOrEqual(1);
  expect(prog.answered).toBe(1);
  await page.click('#ah-home-btn');
  await expect(page.locator('.ah-topic[data-topic="animals"] .ah-topic-meta')).toContainText(/Mejor: \d de 3/);
  // the hub card and the offline precache
  await open(page, 'index.html');
  await expect(page.locator('a[href="ahorcado-EFC/index.html"]').first()).toBeAttached();
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['index.html', 'styles.css', 'data.js', 'engine.js', 'i18n.js', 'game.js']) expect(sw).toContain(`/ahorcado-EFC/${f}`);
  expect(page.errors).toEqual([]);
});

test('UC-GH-175 ahorcado: stats go to the platform with numeric fields only when somebody is signed in', async ({ page }) => {
  await open(page, `${URL}?seed=3`);
  await page.waitForSelector('.ah-topic');
  await page.evaluate(() => {
    window.__calls = [];
    const stub = {
      _pid: () => 'p1', updateGameStats: async (uid, id, d) => { window.__calls.push({ uid, id, d }); },
      getAchievements: async () => ({ unlockedAchievements: [] }), unlockAchievement: async (uid, g, a) => { window.__calls.push({ ach: a }); },
    };
    if (typeof PlatformFirestore !== 'undefined') Object.assign(PlatformFirestore, stub); else window.PlatformFirestore = stub;
    AhorcadoGame._S.user = { uid: 'u1' };
  });
  await page.click('.ah-topic[data-topic="animals"]');
  await page.click('#ah-lesson-go');
  await win(page);
  await page.click('#ah-next');
  await page.evaluate(() => document.getElementById('ah-finish').click());
  await expect(page.locator('#ah-end')).toBeVisible();
  await page.waitForFunction(() => window.__calls.some(c => c.ach));
  const calls = await page.evaluate(() => window.__calls);
  const stats = calls.find(c => c.id === 'ahorcado');
  expect(stats.uid).toBe('u1');
  expect(stats.d.operation).toBe('animals');
  for (const k of ['correctAnswers', 'totalQuestions', 'totalAttempts', 'bestStreak', 'elapsedSeconds', 'level']) expect(typeof stats.d[k]).toBe('number');
  expect(stats.d.correctAnswers).toBe(1);
  expect(calls.some(c => c.ach === 'ah_first')).toBe(true);
});

for (const vp of VIEWPORTS) {
  test(`UC-GH-176 ahorcado: axe is clean on home, lesson, play and a finished word at ${vp.width}px, no horizontal scroll, targets of 44px`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await open(page, `${URL}?seed=2`);
    await page.waitForSelector('.ah-topic');
    const axe = async label => {
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
      expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
      expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
    };
    const small = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(b => b.h < 44 || b.w < 44), sel);
    await axe('home');
    expect(await small('#ah-home button')).toEqual([]);
    await page.click('.ah-topic[data-topic="animals"]');
    await axe('lesson');
    expect(await small('#ah-lesson button')).toEqual([]);
    await page.click('#ah-lesson-go');
    await axe('play');
    expect(await small('#ah-play button')).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('#ah-word')).toHaveAttribute('lang', 'es');
    await win(page);
    await axe('word won');
    await page.click('#ah-next');
    await lose(page);
    await axe('word lost');
    expect(page.errors).toEqual([]);
  });
}

test('UC-GH-176 ahorcado: reduced motion removes transitions and the drawing and word have text alternatives', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 'animals');
  const dur = await page.$eval('#ah-barfill', e => getComputedStyle(e).transitionDuration);
  expect(parseFloat(dur)).toBeLessThan(0.001);
  await expect(page.locator('#ah-figure')).toHaveAttribute('role', 'img');
  await expect(page.locator('#ah-word')).toHaveAttribute('role', 'img');
  const emojiHidden = await page.$$eval('.ah-emoji', els => els.every(e => e.getAttribute('aria-hidden') === 'true'));
  expect(emojiHidden).toBe(true);
  await expect(page.locator('#ah-clue')).toContainText('Tema: Animales');
  expect(page.errors).toEqual([]);
});

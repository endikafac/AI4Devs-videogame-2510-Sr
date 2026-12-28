import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll } from './fixtures.mjs';

// UC-GH-146 .. UC-GH-151: Dictado (see docs/use-cases/12-new-games.md). Anonymous play on a phone.
test.use({ viewport: { width: 390, height: 844 } });
const URL = 'dictado-EFC/index.html';
const ST = page => page.evaluate(() => { const s = DictadoGame._S; return { item: s.item, done: s.done, total: s.total, scores: s.scores, revealed: s.revealed, assisted: s.assisted }; });

/** A fake Web Speech API: records what is spoken. `voices` is the list of voice languages the "device" has. */
const fakeSpeech = voices => page => page.addInitScript(list => {
  window.__spoken = [];
  class Utter { constructor(text) { this.text = text; this.rate = 1; } }
  window.SpeechSynthesisUtterance = Utter;
  const synth = {
    getVoices: () => list.map(l => ({ lang: l, name: 'Fake ' + l })),
    speak(u) { window.__spoken.push({ text: u.text, rate: u.rate, lang: u.lang }); setTimeout(() => u.onend && u.onend(), 5); },
    cancel() {}, addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
}, voices);
const withVoice = fakeSpeech(['es-ES']);
const noVoice = fakeSpeech([]);

async function setup(page, { seed = 4, level = 6, kind = 'sentences', lang = 'es', mode = 'round' } = {}) {
  await open(page, `${URL}?seed=${seed}`);
  await page.waitForSelector('#dc-start');
  await page.click(`#dc-langs .dc-chip[data-value="${lang}"]`);
  await page.click(`#dc-levels .dc-chip[data-value="${level}"]`);
  await page.click(`#dc-kinds .dc-chip[data-value="${kind}"]`);
  await page.click(`#dc-modes .dc-chip[data-value="${mode}"]`);
  await page.click('#dc-start');
}
const skipLesson = async page => { await expect(page.locator('#dc-lesson')).toBeVisible(); await page.click('#dc-lesson-go'); await expect(page.locator('#dc-play')).toBeVisible(); };
const type = async (page, text) => { await page.fill('#dc-input', text); await page.click('#dc-check'); await expect(page.locator('#dc-result')).toBeVisible(); };

test('UC-GH-146 dictado: the first dictation starts with how it works and the tolerance of the level', async ({ page }) => {
  await withVoice(page);
  await setup(page, { level: 1, kind: 'words' });
  await expect(page.locator('#dc-lesson')).toBeVisible();
  await expect(page.locator('#dc-lesson-h')).toHaveText('Cómo es un dictado');
  await expect(page.locator('#dc-lesson-mode')).toContainText('se perdonan');
  await expect(page.locator('#dc-lesson-marks')).toContainText('✓');
  await expect(page.locator('#dc-play')).toBeHidden();
  await page.click('#dc-lesson-go');
  await expect(page.locator('#dc-play')).toBeVisible();
  // the lesson is shown once per profile: the next round goes straight to the dictation
  await page.click('#dc-quit');
  await page.click('#dc-levels .dc-chip[data-value="5"]');
  await page.click('#dc-start');
  await expect(page.locator('#dc-play')).toBeVisible();
  await page.click('#dc-rule');
  await expect(page.locator('#dc-lesson-mode')).toContainText('cuentan las tildes');
  await page.click('#dc-lesson-go');
  await expect(page.locator('#dc-play')).toBeVisible();
  expect(page.errors).toEqual([]);
});

test('UC-GH-147 dictado: with a voice it speaks on its own, replays, goes slower in phrases and keeps the text hidden until asked (half the points)', async ({ page }) => {
  await withVoice(page);
  await setup(page, { kind: 'sentences' });
  await skipLesson(page);
  const { item } = await ST(page);
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
  expect((await page.evaluate(() => window.__spoken))[0]).toMatchObject({ text: item.text, lang: 'es-ES' });
  await expect(page.locator('#dc-revealed')).toBeHidden();
  await page.click('#dc-listen');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(2);
  await page.click('#dc-slow');
  await expect.poll(() => page.evaluate(() => window.__spoken.slice(2).every(s => s.rate === 0.6) && window.__spoken.length >= 3)).toBe(true);
  const slowText = (await page.evaluate(() => window.__spoken.slice(2).map(s => s.text))).join(' ');
  expect(slowText.replace(/\s+/g, ' ')).toBe(item.text.replace(/\s+/g, ' '));
  // reveal: the text shows, the note says it costs half, a perfect copy scores 50
  await page.click('#dc-reveal');
  await expect(page.locator('#dc-revealed')).toContainText(item.text);
  await expect(page.locator('#dc-voice')).toContainText('la mitad');
  await type(page, item.text);
  await expect(page.locator('.dc-resulttitle')).toContainText('50 %');
  expect((await ST(page)).scores).toEqual([0.5]);
  expect(page.errors).toEqual([]);
});

test('UC-GH-148 dictado: without a voice the text is shown (copy mode), listening is disabled and the copy is worth half', async ({ page }) => {
  await noVoice(page);
  await setup(page, { kind: 'words' });
  await skipLesson(page);
  const { item } = await ST(page);
  await expect(page.locator('#dc-revealed')).toBeVisible();
  await expect(page.locator('#dc-revealed')).toContainText(item.text);
  await expect(page.locator('#dc-voice')).toContainText('no tiene voz');
  await expect(page.locator('#dc-listen')).toBeDisabled();
  await expect(page.locator('#dc-reveal')).toBeDisabled();
  await type(page, item.text);
  await expect(page.locator('.dc-resulttitle')).toContainText('50 %');
  await expect(page.locator('#dc-result .dc-w.ok')).toHaveCount(1);
  expect(page.errors).toEqual([]);
});

test('UC-GH-149 dictado: the correction marks wrong, missing, extra and accent words with text markers, not only color', async ({ page }) => {
  await withVoice(page);
  await setup(page, { kind: 'sentences', level: 6 });
  await skipLesson(page);
  let item = (await ST(page)).item;
  // find a sentence with a tilde and at least 5 words so every kind of mark can be produced
  for (let i = 0; i < 8; i++) {
    const words = item.text.match(/[\p{L}]+/gu);
    if (words.length >= 5 && words.some(w => /[áéíóúÁÉÍÓÚ]/.test(w.slice(1)))) break;
    await type(page, item.text); await page.click('#dc-next'); item = (await ST(page)).item;
  }
  const words = item.text.match(/[\p{L}]+/gu);
  const ai = words.findIndex(w => /[áéíóú]/.test(w));
  const typed = words.map((w, i) => i === ai ? w.normalize('NFD').replace(/[̀-ͯ]/g, '') : w);
  const accIdx = ai;
  const other = words.map((_, i) => i).filter(i => i !== accIdx);
  typed[other[0]] = typed[other[0]].slice(0, -1) + 'q';   // a wrong word
  typed.splice(other[1], 1);                                // a missing word
  typed.push('banana');                                     // an extra word
  await type(page, typed.join(' '));
  const ops = page.locator('#dc-result .dc-w');
  await expect(page.locator('#dc-result .dc-w.wrong')).toHaveCount(1);
  await expect(page.locator('#dc-result .dc-w.accent')).toHaveCount(1);
  await expect(page.locator('#dc-result .dc-w.missing')).toHaveCount(1);
  await expect(page.locator('#dc-result .dc-w.extra')).toHaveCount(1);
  await expect(page.locator('#dc-result .dc-w.wrong .dc-mark')).toHaveText('✗');
  await expect(page.locator('#dc-result .dc-w.accent .dc-mark')).toHaveText('≈');
  await expect(page.locator('#dc-result .dc-w.missing .dc-mark')).toHaveText('+');
  await expect(page.locator('#dc-result .dc-w.extra .dc-mark')).toHaveText('−');
  await expect(page.locator('#dc-result .dc-w.wrong .dc-tag')).toContainText('debía ser');
  await expect(page.locator('#dc-result .dc-w.missing .dc-tag')).toContainText('falta');
  await expect(page.locator('#dc-result .dc-w.extra .dc-tag')).toContainText('sobra');
  await expect(page.locator('#dc-result .dc-w.wrong .dc-word ins')).toHaveCount(1);   // the missing letters are bracketed
  await expect(page.locator('#dc-result .dc-w.wrong .dc-word del')).toHaveCount(1);   // the extra letter is struck
  expect(await ops.count()).toBe(words.length + 1);
  await expect(page.locator('.dc-righttext')).toContainText(item.text);
  await expect(page.locator('#dc-result .dc-legend li')).toHaveCount(6);
  await expect(page.locator('#dc-input')).toHaveJSProperty('readOnly', true);
  // the typed text can be replayed after the correction
  const before = await page.evaluate(() => window.__spoken.length);
  await page.click('#dc-listen');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBeGreaterThan(before);
  expect(page.errors).toEqual([]);
});

test('UC-GH-150 dictado: tolerance by level, an easy level forgives the accent but still marks it', async ({ page }) => {
  await withVoice(page);
  await setup(page, { kind: 'words', level: 2, seed: 8 });
  await skipLesson(page);
  let item = (await ST(page)).item;
  for (let i = 0; i < 20 && !/[áéíóú]/.test(item.text); i++) { await type(page, item.text); await page.click('#dc-next'); item = (await ST(page)).item; }
  expect(item.text).toMatch(/[áéíóú]/);
  await type(page, await page.evaluate(t => DictadoEngine.stripAccents(t).toUpperCase(), item.text));
  await expect(page.locator('#dc-result .dc-w.accent .dc-mark')).toHaveText('≈');
  await expect(page.locator('.dc-resulttitle')).toContainText('100 %');
  // the same slip in a strict level (6) loses the word
  await page.click('#dc-quit');
  await page.click('#dc-levels .dc-chip[data-value="6"]');
  await page.click('#dc-start');
  let strict = (await ST(page)).item;
  for (let i = 0; i < 40 && !/[áéíóú]/.test(strict.text); i++) { await type(page, strict.text); await page.click('#dc-next'); strict = (await ST(page)).item; }
  await type(page, await page.evaluate(t => DictadoEngine.stripAccents(t), strict.text));
  await expect(page.locator('.dc-resulttitle')).toContainText('Nota: 0 %');
  expect(page.errors).toEqual([]);
});

test('UC-GH-151 dictado: a round of 8 never repeats, ends with stars and the endless mode finishes on demand; Basque shows the review note', async ({ page }) => {
  await withVoice(page);
  await setup(page, { kind: 'mixed', level: 6, seed: 21 });
  await skipLesson(page);
  const texts = [];
  for (let i = 0; i < 8; i++) {
    const { item } = await ST(page);
    texts.push(item.text.toLowerCase());
    await type(page, item.text);
    await expect(page.locator('#dc-result .dc-w:not(.ok)')).toHaveCount(0);
    await page.click('#dc-next');
  }
  expect(new Set(texts).size).toBe(8);
  await expect(page.locator('#dc-end')).toBeVisible();
  await expect(page.locator('#dc-stars .dc-star.on')).toHaveCount(3);
  await expect(page.locator('#dc-endlist li')).toHaveText('Sin fallos. ¡Perfecto!');
  // endless: finish when you want
  await page.click('#dc-home-btn');
  await page.click('#dc-modes .dc-chip[data-value="endless"]');
  await page.click('#dc-start');
  await expect(page.locator('#dc-finish')).toBeVisible();
  await type(page, '');
  await expect(page.locator('#dc-result')).toContainText('No has escrito nada');
  await page.click('#dc-next');
  await page.click('#dc-finish');
  await expect(page.locator('#dc-end')).toBeVisible();
  await expect(page.locator('#dc-endlist li')).toHaveCount(1);   // the empty dictation is listed to review
  // Basque: no Basque voice on this fake device, so the text fallback shows; the review note is on the start screen
  await page.click('#dc-home-btn');
  await page.click('#dc-langs .dc-chip[data-value="eu"]');
  await expect(page.locator('#dc-basque')).toBeVisible();
  await page.click('#dc-start');
  await expect(page.locator('#dc-voice')).toContainText('no tiene voz');
  await expect(page.locator('#dc-revealed')).toBeVisible();
  await page.evaluate(() => PlatformI18n.setLanguage('en-US'));
  await page.click('#dc-quit');
  await expect(page.locator('#dc-h1')).toHaveText('Dictation');
  expect(page.errors).toEqual([]);
});

test('UC-GH-152 dictado: axe is clean on the start, how-it-works, play and correction screens at 320px, no horizontal scroll, touch targets 44px', async ({ page }) => {
  await withVoice(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, `${URL}?seed=2`);
  await page.waitForSelector('#dc-start');
  const axe = async label => {
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).exclude('#platform-header').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`), 'axe ' + label).toEqual([]);
    expect(await hScroll(page), 'horizontal scroll ' + label).toBeLessThanOrEqual(0);
  };
  const small = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, h: Math.round(r.height), w: Math.round(r.width) }; }).filter(b => b.h < 44 || b.w < 44), sel);
  await axe('start');
  expect(await small('#dc-home button')).toEqual([]);
  await page.click('#dc-start');
  await axe('lesson');
  await page.click('#dc-lesson-go');
  await axe('play');
  expect(await small('#dc-play button, #dc-play input, #dc-play textarea')).toEqual([]);
  const { item } = await ST(page);
  await type(page, item.text.slice(0, Math.ceil(item.text.length / 2)));
  await axe('correction');
  expect(await small('#dc-play button')).toEqual([]);
  await page.click('#dc-next');
  await page.click('#dc-quit');
  await page.waitForSelector('#dc-home:not([hidden])');
  expect(page.errors).toEqual([]);
});

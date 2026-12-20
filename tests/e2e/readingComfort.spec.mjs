// @ts-nocheck
// 
// 
import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll } from './fixtures.mjs';

// UC-GH-330 .. UC-GH-333: reading comfort (docs/use-cases/17-reading-comfort.md). Guests, no backend.
const KEY = 'games_hub_reading_comfort';
const FULL = { on: true, spacing: 'xwide', font: 'legible', tint: 'cream', syllables: true };
const PAGES = ['index.html', 'mathMaster-EFC/index.html', 'ortografia-EFC/index.html', 'ahorcado-EFC/index.html'];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const html = (page, a) => page.evaluate(n => document.documentElement.getAttribute(n), a);
const preset = (page, v) => page.addInitScript(([k, val]) => { try { localStorage.setItem(k, JSON.stringify(val)); } catch { /* storage blocked */ } }, [KEY, v]);

async function openPanel(page) {
  await page.click('#platform-settings-btn');
  await expect(page.locator('#platform-settings-panel')).toBeVisible();
}

test.describe('UC-GH-333 guest switches the comfort setting for the device', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('UC-GH-333 toggle shows the options, applies the attributes and survives a reload', async ({ page }) => {
    await open(page, 'index.html');
    await openPanel(page);
    const btn = page.locator('#platform-reading-btn');
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#rc-options')).toBeHidden();
    expect(await html(page, 'data-reading-comfort')).toBeNull();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#rc-options')).toBeVisible();
    expect(await html(page, 'data-reading-comfort')).toBe('on');
    expect(await html(page, 'data-rc-spacing')).toBe('wide');
    await page.selectOption('#rc-spacing', 'xwide');
    await page.selectOption('#rc-font', 'legible');
    await page.selectOption('#rc-tint', 'gray');
    await page.check('#rc-syllables');
    expect([await html(page, 'data-rc-spacing'), await html(page, 'data-rc-font'), await html(page, 'data-rc-tint'), await html(page, 'data-rc-syllables')])
      .toEqual(['xwide', 'legible', 'gray', 'on']);
    const ls = await page.evaluate(() => getComputedStyle(document.body).letterSpacing);
    expect(parseFloat(ls)).toBeGreaterThan(0);
    await page.reload();
    await page.locator('#platform-header').waitFor({ state: 'attached' });
    expect(await html(page, 'data-reading-comfort')).toBe('on');
    expect(await html(page, 'data-rc-tint')).toBe('gray');
    await openPanel(page);
    await expect(page.locator('#rc-tint')).toHaveValue('gray');
    await page.click('#platform-reading-btn');
    expect(await html(page, 'data-reading-comfort')).toBeNull();
    expect(await html(page, 'data-rc-spacing')).toBeNull();
    await expect(page.locator('#rc-options')).toBeHidden();
    expect(page.errors).toEqual([]);
  });

  test('UC-GH-333 the controls are labelled, keyboard operable and 44 px high', async ({ page }) => {
    await open(page, 'index.html');
    await openPanel(page);
    await page.focus('#platform-reading-btn');
    await page.keyboard.press('Enter');
    await expect(page.locator('#platform-reading-btn')).toHaveAttribute('aria-pressed', 'true');
    for (const sel of ['#platform-reading-btn', '#rc-spacing', '#rc-font', '#rc-tint']) {
      const box = await page.locator(sel).boundingBox();
      expect(box.height, sel).toBeGreaterThanOrEqual(43.5);
    }
    await expect(page.getByLabel('Separar sílabas (es, eu)')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Comodidad de lectura' })).toBeVisible();
  });
});

test.describe('UC-GH-331 a child plays with the setting on', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('UC-GH-331 the active profile flag switches the comfort on and off, whatever the device says', async ({ page }) => {
    await open(page, 'index.html');
    expect(await html(page, 'data-reading-comfort')).toBeNull();
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('platformProfileReady', { detail: { username: 'Sol', readingSupport: true } })));
    expect(await html(page, 'data-reading-comfort')).toBe('on');
    await openPanel(page);
    await expect(page.locator('#rc-player-note')).toBeVisible();
    await expect(page.locator('#platform-reading-btn')).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('platformProfileReady', { detail: { username: 'Sol' } })));
    expect(await html(page, 'data-reading-comfort')).toBeNull();
  });

  test('UC-GH-331 syllable marks split es and eu words and leave other languages alone', async ({ page }) => {
    await preset(page, FULL);
    await open(page, 'index.html');
    const syl = async lang => page.evaluate(l => {
      document.documentElement.lang = l;
      let p = document.getElementById('rc-probe');
      if (!p) { p = document.createElement('p'); p.id = 'rc-probe'; p.className = 'rc-syllables rc-text'; p.textContent = 'patata gizona'; document.body.appendChild(p); }
      window.PlatformReadingComfort.refresh(document, localStorage);
      return [...p.querySelectorAll('.rc-word')].map(w => [...w.querySelectorAll('.rc-syl')].map(s => s.textContent).join('-')).join(' ');
    }, lang);
    expect(await syl('es')).toBe('pa-ta-ta gi-zo-na');
    expect(await syl('eu')).toBe('pa-ta-ta gi-zo-na');
    expect(await syl('en')).toBe('');
    expect(await page.locator('#rc-probe').textContent()).toBe('patata gizona');
    expect(await syl('es')).toBe('pa-ta-ta gi-zo-na');
    await expect(page.locator('#rc-probe .rc-word').first()).toHaveCSS('letter-spacing', /.+/);
  });

  test('UC-GH-331 the font, line length and tint change the computed styles', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('games_hub_theme', 'light'); } catch { /* storage blocked */ } });
    await preset(page, FULL);
    await open(page, 'index.html');
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/Verdana/);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(250, 243, 223)');
    const mw = await page.evaluate(() => { const p = document.createElement('p'); p.className = 'rc-text'; p.textContent = 'x'; document.body.appendChild(p); return getComputedStyle(p).maxWidth; });
    expect(mw).not.toBe('none');
  });

  test('UC-GH-332 read aloud uses the on-device voice and never the network', async ({ page }) => {
    const requests = [];
    page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1')) requests.push(r.url()); });
    await open(page, 'index.html');
    const said = await page.evaluate(() => {
      const log = [];
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { log.push([u.text, u.lang, u.rate]); } } });
      const ok = window.PlatformReadingComfort.speakText('casa', 'es-ES');
      return { ok, log };
    });
    expect(said).toEqual({ ok: true, log: [['casa', 'es-ES', 0.85]] });
    expect(requests.filter(u => !/gstatic|googleapis/.test(u))).toEqual([]);
  });
});

test.describe('accessibility and layout with the setting on', () => {
  for (const url of PAGES) {
    for (const theme of ['light', 'dark']) {
      test(`UC-GH-331 axe all tags in ${theme} theme with reading comfort on, ${url}`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: theme });
        await page.addInitScript(t => { try { localStorage.setItem('games_hub_theme', t); localStorage.setItem('mathmaster_theme', t); } catch { /* storage blocked */ } }, theme);
        await preset(page, FULL);
        await open(page, url);
        await page.waitForTimeout(1200);
        expect(await html(page, 'data-reading-comfort')).toBe('on');
        const res = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        const blocking = res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
        expect(blocking.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
      });
    }
  }

  test('UC-GH-331 axe: the settings panel with the options open is clean', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await preset(page, FULL);
    await open(page, 'index.html');
    await openPanel(page);
    const res = await new AxeBuilder({ page }).include('#rc-options').include('#platform-reading-btn').withTags(TAGS).analyze();
    expect(res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id)).toEqual([]);
  });

  for (const url of PAGES) {
    test(`UC-GH-331 no horizontal scroll at 320 px with extra wide spacing, ${url}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await preset(page, FULL);
      await open(page, url);
      await page.waitForTimeout(800);
      expect(await hScroll(page)).toBeLessThanOrEqual(0);
    });
  }

  test('UC-GH-331 screenshot of the hub with the setting off and on', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The hub's daily challenge depends on the date; pin it so the snapshot does not change every day.
    await page.clock.setFixedTime(new Date('2026-12-19T10:00:00'));
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.addInitScript(() => { try { localStorage.setItem('games_hub_theme', 'light'); } catch { /* storage blocked */ } });
    await open(page, 'index.html');
    await page.waitForTimeout(1000);
    await expect(page).toHaveScreenshot('reading-comfort-off.png', { fullPage: false, mask: [page.locator('#platform-header')] });
    await page.evaluate(v => { localStorage.setItem('games_hub_reading_comfort', JSON.stringify(v)); window.PlatformReadingComfort.refresh(document, localStorage); }, FULL);
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot('reading-comfort-on.png', { fullPage: false, mask: [page.locator('#platform-header')] });
  });
});

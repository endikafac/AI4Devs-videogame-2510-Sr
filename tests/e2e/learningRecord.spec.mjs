import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, hScroll, VIEWPORTS } from './fixtures.mjs';

// UC-GH-371, 372, 374, 381, 382, 383 (docs/use-cases/21-learning-record.md): the device queue and the history screen.
// The server is a stub: GamesHubAttemptsSource (history) and a transport function that dedupes by key like the
// database does (the real SQL is covered by tests/back-pg/learning-record.pg.test.mjs).

const rows = (n, from = 1000) => Array.from({ length: n }, (_, i) => ({
  id: from - i, created_at: `2026-12-18T10:${String(59 - i % 60).padStart(2, '0')}:00.000001+00:00`,
  played_at: new Date(Date.now() - (i < 3 ? 0 : 86400000 * 2) - i * 1000).toISOString(),
  activity: i % 2 ? 'calculo' : 'reading', item_id: i % 2 ? 'gen-' + (from - i) : 'texto-' + (from - i), result: ['correct', 'wrong', 'completed', 'partial'][i % 4], score: i % 2 ? 80 : null,
}));

/** Installs a history source before the page scripts run. mode: 'ok' | 'empty' | 'error' | 'slow' */
async function withSource(page, mode, data = rows(5)) {
  await page.addInitScript(({ mode, data }) => {
    window.__calls = [];
    window.GamesHubAttemptsSource = {
      pageSize: 4,
      fetch: async cursor => {
        window.__calls.push(cursor);
        if (mode === 'error') throw new Error('500');
        if (mode === 'slow') await new Promise(r => setTimeout(r, 1500));
        if (mode === 'empty') return [];
        return cursor ? data.slice(data.findIndex(r => r.id === cursor.id) + 1, data.findIndex(r => r.id === cursor.id) + 1 + 4) : data.slice(0, 4);
      },
    };
  }, { mode, data });
}
const body = page => page.locator('#at-body');

for (const vp of VIEWPORTS) {
  test(`UC-GH-371 history by day and activity at ${vp.width}px: list, repeat buttons, no horizontal scroll, axe clean`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await withSource(page, 'ok');
    await open(page, 'historial.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qué hice');
    await expect(body(page).getByRole('heading', { level: 2 }).first()).toBeVisible();
    await expect(body(page).getByRole('heading', { level: 2 })).toHaveCount(2);                 // today and two days ago
    await expect(body(page).getByRole('button', { name: /^Repetir texto-/ }).first()).toBeVisible();
    expect(await hScroll(page)).toBeLessThanOrEqual(0);
    const small = await page.evaluate(() => [...document.querySelectorAll('#at-body button')].map(b => b.getBoundingClientRect()).filter(r => r.width < 44 || r.height < 44).length);
    expect(small, 'touch targets of 44px').toBe(0);
    // the shared platform header has its own contrast finding at wide sizes (.platform-signin-text, tracked with the hub); this page is checked in full
    const res = await new AxeBuilder({ page }).include('#main-content').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    const bad = res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`);
    expect(bad).toEqual([]);
    expect(page.errors).toEqual([]);
  });
}

test('UC-GH-372 a reading shows its text id, result and score; the interface follows the platform language', async ({ page }) => {
  await withSource(page, 'ok', [{ id: 1, created_at: '2026-12-18T10:00:00.000001+00:00', played_at: new Date().toISOString(), activity: 'reading', item_id: 'el-zorro-curioso', result: 'completed', score: 90 }]);
  await page.addInitScript(() => localStorage.setItem('platformLanguage', 'en'));
  await open(page, 'historial.html');
  await expect(body(page).getByText('el-zorro-curioso')).toBeVisible();
  await expect(body(page).getByText(/Finished|Terminado/)).toBeVisible();
  await expect(body(page).getByText(/90 points|90 puntos/)).toBeVisible();
});

test('UC-GH-371 loading, empty and error states; retry recovers; focus goes to Retry', async ({ page }) => {
  await withSource(page, 'slow');
  await page.goto('/historial.html');
  await expect(body(page).getByRole('status')).toContainText(/Cargando|Loading/);
  await expect(body(page).getByRole('button', { name: /Repetir/ }).first()).toBeVisible({ timeout: 6000 });

  const empty = await page.context().newPage();
  await withSource(empty, 'empty');
  await empty.goto('/historial.html');
  await expect(empty.locator('#at-body').getByRole('status')).toContainText('Todavía no hay nada aquí');
  await empty.close();

  const err = await page.context().newPage();
  await withSource(err, 'error');
  await err.goto('/historial.html');
  const alert = err.locator('#at-body').getByRole('alert');
  await expect(alert).toContainText('No se pudo cargar');
  const retry = err.locator('#at-body').getByRole('button', { name: 'Reintentar' });
  await expect(retry).toBeFocused();
  await err.evaluate(() => { window.GamesHubAttemptsSource.fetch = async () => [{ id: 1, created_at: 'x', played_at: new Date().toISOString(), activity: 'reading', item_id: 'texto-1', result: 'correct' }]; });
  await retry.click();
  await expect(err.locator('#at-body').getByText('texto-1')).toBeVisible();
  await err.close();
});

test('UC-GH-371 "Ver más" asks the next page from the last row (keyset) and adds it without repeats', async ({ page }) => {
  await withSource(page, 'ok', rows(7));
  await open(page, 'historial.html');
  await expect(body(page).getByRole('listitem')).toHaveCount(4);
  await body(page).getByRole('button', { name: 'Ver más' }).click();
  await expect(body(page).getByRole('listitem')).toHaveCount(7);
  const calls = await page.evaluate(() => window.__calls);
  expect(calls[0]).toBeNull();
  expect(calls[1]).toEqual({ ts: rows(7)[3].created_at, id: rows(7)[3].id });
  await expect(body(page).getByRole('button', { name: 'Ver más' })).toHaveCount(0);
});

test('UC-GH-374 repeat is reachable by keyboard, fires an event and opens the game of that activity', async ({ page }) => {
  await withSource(page, 'ok', [{ id: 1, created_at: '2026-12-18T10:00:00.000001+00:00', played_at: new Date().toISOString(), activity: 'reading', item_id: 'texto-9', result: 'correct' }]);
  await open(page, 'historial.html');
  await page.evaluate(() => { window.__repeat = []; document.addEventListener('attempts:repeat', e => window.__repeat.push(e.detail.item_id)); });
  const btn = body(page).getByRole('button', { name: 'Repetir texto-9' });
  await page.keyboard.press('Tab');                       // skip link or header first: tab until the button has focus
  for (let i = 0; i < 40 && !(await btn.evaluate(b => b === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(btn).toBeFocused();
  const outline = await btn.evaluate(b => getComputedStyle(b).outlineStyle);
  expect(outline).not.toBe('none');
  await page.route('**/readingCoach-EFC/index.html?repeat=texto-9', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>game</body></html>' }));
  await Promise.all([page.waitForURL(/readingCoach-EFC\/index\.html\?repeat=texto-9/), page.keyboard.press('Enter')]);
});

test('UC-GH-381 attempts made offline are queued on the device, survive a reload and are sent when back online', async ({ page, context }) => {
  await open(page, 'historial.html');
  await page.evaluate(() => {
    const q = PlatformAttempts.create({ scope: 'e2e/kid123abc' });
    q.record({ product: 'gameshub', activity: 'reading', itemId: 'texto-1', skill: 'comprension', result: 'correct', score: 90 });
    q.record({ product: 'gameshub', activity: 'calculo', itemId: 'gen-77', skill: 'suma', result: 'wrong' });
  });
  await context.setOffline(true);
  const offline = await page.evaluate(async () => {
    const q = PlatformAttempts.create({ scope: 'e2e/kid123abc' });
    window.__server = window.__server || new Set();
    return await q.flush(async items => { await fetch('/index.html', { cache: 'no-store' }); return { ok: true, stored: items.length, duplicates: 0 }; });
  });
  expect(offline.ok).toBe(false); expect(offline.reason).toBe('error'); expect(offline.left).toBe(2);
  await context.setOffline(false);
  await page.reload();
  expect(await page.evaluate(() => PlatformAttempts.create({ scope: 'e2e/kid123abc' }).pending()), 'the queue survives a reload').toBe(2);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gh:attempts:v1:e2e/kid123abc')).items.map(x => x.item_id));
  expect(stored).toEqual(['texto-1', 'gen-77']);
  const online = await page.evaluate(async () => {
    const q = PlatformAttempts.create({ scope: 'e2e/kid123abc' });
    const server = new Set();
    window.__server = server;
    return await q.flush(async items => { let stored = 0; items.forEach(i => { if (!server.has(i.key)) { server.add(i.key); stored++; } }); return { ok: true, stored, duplicates: items.length - stored }; });
  });
  expect(online).toEqual({ ok: true, sent: 2, duplicates: 0, left: 0 });
  expect(await page.evaluate(() => PlatformAttempts.create({ scope: 'e2e/kid123abc' }).pending())).toBe(0);
});

test('UC-GH-382 sending twice (the answer got lost) stores each attempt once', async ({ page }) => {
  await open(page, 'historial.html');
  const out = await page.evaluate(async () => {
    const q = PlatformAttempts.create({ scope: 'e2e/dup' });
    q.record({ product: 'gameshub', activity: 'reading', itemId: 'texto-1', skill: 'c', result: 'correct' });
    const server = new Set();
    const send = async items => { let s = 0; items.forEach(i => { if (!server.has(i.key)) { server.add(i.key); s++; } }); return { ok: true, stored: s, duplicates: items.length - s }; };
    const lost = await q.flush(async items => { await send(items); throw new Error('answer lost'); });
    const retry = await q.flush(send);
    return { lost, retry, stored: server.size };
  });
  expect(out.lost.reason).toBe('error');
  expect(out.retry).toEqual({ ok: true, sent: 0, duplicates: 1, left: 0 });
  expect(out.stored).toBe(1);
});

test('UC-GH-383 when the daily limit is reached the queue is kept and the reason is reported', async ({ page }) => {
  await open(page, 'historial.html');
  const out = await page.evaluate(async () => {
    const q = PlatformAttempts.create({ scope: 'e2e/limit' });
    q.record({ product: 'gameshub', activity: 'reading', itemId: 'texto-1', skill: 'c', result: 'correct' });
    const r = await q.flush(async () => ({ ok: false, reason: 'limit', retry_after: 7200 }));
    return { r, pending: q.pending() };
  });
  expect(out.r).toMatchObject({ ok: false, reason: 'limit', retryAfter: 7200, left: 1 });
  expect(out.pending).toBe(1);
});

test('UC-GH-381 while Firestore is the live backend the screen says the feature is not on yet and nothing is sent', async ({ page }) => {
  await open(page, 'historial.html');
  await expect(body(page).getByRole('status')).toContainText('servidor abierto de Games Hub');
  expect(await page.evaluate(() => PlatformAttempts.pgTransport('kid123abc'))).toBeNull();
  expect(page.errors).toEqual([]);
});

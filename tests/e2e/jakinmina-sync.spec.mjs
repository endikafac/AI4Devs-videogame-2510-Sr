import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';

// UC-GH-150 .. UC-GH-160 (docs/use-cases/13-jakinmina-sync.md): the Jakin-mina popup bridge.
// A test opener page is served on http://localhost:<port> (route fulfilled, no file), the bridge is the real
// jakinmina-sync.html and Firebase is replaced by an in-memory stub backed by localStorage (shared by opener and popup).

const PORT = Number(process.env.E2E_PORT || 4391);
const ORIGIN = `http://localhost:${PORT}`;
const OTHER = `http://127.0.0.1:${PORT}`;
const BRIDGE = `${ORIGIN}/jakinmina-sync.html`;

const OPENER_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Jakin-mina test opener</title></head><body><main>
<button id="open">open</button><script>
window.log = [];
window.gh = '${ORIGIN}';
window.openBridge = (qs) => { window.pop = window.open(window.gh + '/jakinmina-sync.html?v=1' + (qs === undefined ? '&o=' + encodeURIComponent(location.origin) : qs)); return !!window.pop; };
window.addEventListener('message', ev => {
  window.log.push({ origin: ev.origin, data: ev.data });
  if (ev.data && ev.data.type === 'gh-sync:ready' && ev.origin === window.gh && window.autoState) ev.source.postMessage(window.autoState, window.gh);
});
</script></main></body></html>`;

// In-memory Firestore + Auth stub. State lives in localStorage ('__fakedb', '__fakecfg') so the opener, the popup and the test share it.
const STUB = () => {
  const load = () => JSON.parse(localStorage.getItem('__fakedb') || '{}');
  const save = d => localStorage.setItem('__fakedb', JSON.stringify(d));
  const cfg = () => JSON.parse(localStorage.getItem('__fakecfg') || '{}');
  const snapDoc = (path, d) => ({ id: path.split('/').pop(), exists: path in d, data: () => d[path], ref: docRef(path) });
  function colRef(path) {
    return {
      path,
      doc: id => docRef(path + '/' + id),
      get: async () => {
        const d = load();
        const docs = Object.keys(d).filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(k => snapDoc(k, d));
        return { docs, forEach: fn => docs.forEach(fn), size: docs.length };
      }
    };
  }
  function docRef(path) {
    return {
      path, id: path.split('/').pop(),
      collection: n => colRef(path + '/' + n),
      get: async () => snapDoc(path, load()),
      set: async v => { const d = load(); d[path] = v; save(d); },
      update: async v => { const d = load(); d[path] = { ...(d[path] || {}), ...v }; save(d); },
      delete: async () => { const d = load(); delete d[path]; save(d); }
    };
  }
  const db = {
    collection: n => colRef(n),
    batch: () => {
      const ops = [];
      return {
        set: (ref, v) => ops.push([ref.path, v]),
        commit: async () => {
          if (cfg().denyWrite) { const e = new Error('denied'); e.code = 'permission-denied'; throw e; }
          const d = load(); ops.forEach(([p, v]) => { d[p] = JSON.parse(JSON.stringify(v)); }); save(d);
        }
      };
    }
  };
  const user = { uid: 'ownerabc1', displayName: 'Mum', email: 'mum@example.com', metadata: {} };
  let listener = null;
  const auth = {
    currentUser: null,
    getRedirectResult: async () => null,
    onAuthStateChanged: cb => { listener = cb; setTimeout(() => cb(cfg().signedIn === false ? null : user), 30); },
    signInWithPopup: async () => { const c = cfg(); c.signedIn = true; localStorage.setItem('__fakecfg', JSON.stringify(c)); listener && listener(user); return { user }; }
  };
  Object.defineProperty(window, 'GamesHubDB', { get: () => db, set: () => {}, configurable: true });
  Object.defineProperty(window, 'GamesHubAuth', { get: () => auth, set: () => {}, configurable: true });
  Object.defineProperty(window, 'GoogleProvider', { get: () => ({}), set: () => {}, configurable: true });
};

const PROFILE = { username: 'Luna', nicknameKey: 'luna', avatar: '🦊', consent: { version: '2026-11' }, xp: 0, totalPoints: 0 };
const baseSeed = (extra = {}) => ({
  'users/ownerabc1': PROFILE,
  'users/ownerabc1/players/kidaaaa1': { username: 'Pipo', avatar: '🐼', kind: 'child' },
  ...extra
});
const PROF_LOCAL = JSON.stringify({ xp: 120, days: { '2026-12-01': { min: 10, xp: 5 } }, streak: { last: '2026-12-01', n: 2 } });
const PROF_CLOUD = JSON.stringify({ xp: 90, days: { '2026-12-01': { min: 25, xp: 1 }, '2026-12-02': { min: 4, xp: 1 } }, streak: { last: '2026-12-02', n: 3 } });
const STATE = (keys = { 'jm-prof': PROF_LOCAL }) => ({ type: 'jm:state', v: 1, keys });

const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('https://www.gstatic.com/**', r => r.abort());
    await context.route('https://apis.google.com/**', r => r.abort());
    await context.route(`${ORIGIN}/__opener.html`, r => r.fulfill({ contentType: 'text/html', body: OPENER_HTML }));
    await context.route(`${OTHER}/__opener.html`, r => r.fulfill({ contentType: 'text/html', body: OPENER_HTML }));
    await context.addInitScript(`(${STUB.toString()})()`);
    await use(context);
  },
});

async function seed(page, db, cfg = {}) {
  await page.evaluate(([d, c]) => { localStorage.setItem('__fakedb', JSON.stringify(d)); localStorage.setItem('__fakecfg', JSON.stringify(c)); }, [db, cfg]);
}
const dbOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('__fakedb') || '{}'));
const jmDocs = async page => Object.keys(await dbOf(page)).filter(k => k.includes('/jakinmina/'));
const logOf = page => page.evaluate(() => window.log);

/** Opens the test opener, seeds the stub and opens the bridge popup. */
async function launch(page, { db = baseSeed(), cfg = {}, auto, qs, lang } = {}) {
  await page.goto(`${ORIGIN}/__opener.html`);
  await seed(page, db, cfg);
  if (lang) await page.evaluate(l => localStorage.setItem('games_hub_language', l), lang);
  if (auto) await page.evaluate(s => { window.autoState = s; }, auto);
  const [pop] = await Promise.all([page.waitForEvent('popup'), page.evaluate(q => window.openBridge(q), qs)]);
  await pop.waitForLoadState('load');
  return pop;
}

test.describe('UC-GH-150 sync the progress of the adult', () => {
  test('UC-GH-150 ready is sent on load, nothing is stored before "Sync now", then the merge is stored and returned', async ({ page }) => {
    const cloud = { 'users/ownerabc1/jakinmina/jm-prof': { v: PROF_CLOUD, updatedAt: '2026-12-02' } };
    const pop = await launch(page, { db: baseSeed(cloud), auto: STATE() });
    await expect(pop.locator('#jm-sync')).toBeEnabled();
    const early = await logOf(page);
    expect(early.map(m => m.data.type)).toEqual(['gh-sync:ready']);
    expect(early[0].origin).toBe(ORIGIN);
    expect(early[0].data).toEqual({ type: 'gh-sync:ready', v: 1 });
    // the state has been delivered, but nothing is read, merged or written yet
    expect((await dbOf(page))['users/ownerabc1/jakinmina/jm-prof'].v).toBe(PROF_CLOUD);
    await pop.locator('#jm-sync').click();
    await expect.poll(async () => (await logOf(page)).length).toBe(2);
    const merged = (await logOf(page))[1];
    expect(merged.data.type).toBe('gh-sync:merged');
    expect(merged.data.v).toBe(1);
    expect(typeof merged.data.at).toBe('number');
    const m = JSON.parse(merged.data.keys['jm-prof']);
    expect(m.xp).toBe(120);
    expect(m.days['2026-12-01'].min).toBe(25);
    expect(m.days['2026-12-02'].min).toBe(4);
    expect(m.streak).toEqual({ last: '2026-12-02', n: 3 });
    const stored = (await dbOf(page))['users/ownerabc1/jakinmina/jm-prof'];
    expect(Object.keys(stored).sort()).toEqual(['updatedAt', 'v']);
    expect(JSON.parse(stored.v)).toEqual(m);
    await pop.waitForEvent('close', { timeout: 8000 }).catch(() => {});
    expect(pop.isClosed()).toBe(true);
  });

  test('UC-GH-150 when the cloud already has everything nothing is written, the device still gets the merge', async ({ page }) => {
    const cloud = { 'users/ownerabc1/jakinmina/jm-prof': { v: JSON.stringify(JSON.parse(PROF_LOCAL)), updatedAt: 'old' } };
    const pop = await launch(page, { db: baseSeed(cloud), auto: STATE() });
    await pop.locator('#jm-sync').click();
    await expect.poll(async () => (await logOf(page)).length).toBe(2);
    expect((await dbOf(page))['users/ownerabc1/jakinmina/jm-prof'].updatedAt).toBe('old');
  });

  test('UC-GH-150 clicking Sync before the state arrives waits for it', async ({ page }) => {
    const pop = await launch(page);
    await pop.locator('#jm-sync').click();
    await expect(pop.locator('#jm-msg')).not.toBeEmpty();
    await page.evaluate(s => window.pop.postMessage(s, window.gh), STATE());
    await expect.poll(async () => (await logOf(page)).map(m => m.data.type)).toContain('gh-sync:merged');
  });
});

test.describe('UC-GH-151 choose a child and honour the PIN lock', () => {
  test('UC-GH-151 a child profile receives the data under players/{pid}/jakinmina', async ({ page }) => {
    const pop = await launch(page, { auto: STATE({ 'jm-prof': PROF_LOCAL, 'ing-v1': JSON.stringify({ known: { cat: 1 }, weak: {}, box: { cat: { b: 2, due: '2026-12-05' } } }) }) });
    await pop.getByRole('radio', { name: /Pipo/ }).check();
    await pop.locator('#jm-sync').click();
    await expect.poll(async () => (await logOf(page)).map(m => m.data.type)).toContain('gh-sync:merged');
    const d = await dbOf(page);
    expect(Object.keys(d).filter(k => k.includes('jakinmina')).sort()).toEqual([
      'users/ownerabc1/players/kidaaaa1/jakinmina/ing-v1', 'users/ownerabc1/players/kidaaaa1/jakinmina/jm-prof']);
    expect(d['users/ownerabc1/jakinmina/jm-prof']).toBeUndefined();
  });

  test('UC-GH-151 a child with a PIN stays locked until the right PIN is entered; a wrong PIN says how many tries are left', async ({ page }) => {
    const tmp = await launch(page);
    const rec = await tmp.evaluate(() => PlatformFirestore.hashPin('1234'));
    await tmp.close();
    const pop = await launch(page, { db: baseSeed({ 'users/ownerabc1/players/kidaaaa1': { username: 'Pipo', avatar: '🐼', kind: 'child', pin: rec } }), auto: STATE() });
    await pop.getByRole('radio', { name: /Pipo/ }).check();
    await expect(pop.locator('#jm-sync')).toBeDisabled();
    await expect(pop.locator('#jm-pinbox')).toBeVisible();
    await pop.locator('#jm-pin').fill('9999');
    await pop.locator('#jm-pin-go').click();
    await expect(pop.locator('#jm-msg')).toContainText('4');
    await expect(pop.locator('#jm-sync')).toBeDisabled();
    await pop.locator('#jm-pin').fill('1234');
    await pop.locator('#jm-pin-go').click();
    await expect(pop.locator('#jm-sync')).toBeEnabled();
    await pop.locator('#jm-sync').click();
    await expect.poll(async () => (await logOf(page)).map(m => m.data.type)).toContain('gh-sync:merged');
    expect((await dbOf(page))['users/ownerabc1/players/kidaaaa1/jakinmina/jm-prof']).toBeTruthy();
  });
});

test.describe('UC-GH-152 sign in inside the popup', () => {
  test('UC-GH-152 signed out: only the sign in is offered; after signing in the targets appear', async ({ page }) => {
    const pop = await launch(page, { cfg: { signedIn: false }, auto: STATE() });
    await expect(pop.locator('#jm-signin')).toBeVisible();
    await expect(pop.locator('#jm-form')).toBeHidden();
    await expect(pop.locator('#jm-sync')).toBeDisabled();
    await pop.locator('#jm-google').click();
    await expect(pop.locator('#jm-form')).toBeVisible();
    await expect(pop.getByRole('radio')).toHaveCount(2);
    await expect(pop.locator('#jm-sync')).toBeEnabled();
    expect((await dbOf(page))['users/ownerabc1/jakinmina/jm-prof']).toBeUndefined();
  });

  test('UC-GH-152 an account that has not finished its Games Hub profile is asked to finish it first', async ({ page }) => {
    const pop = await launch(page, { db: { 'users/ownerabc1': { username: '' } }, auto: STATE() });
    await expect(pop.locator('#jm-msg')).toContainText(/perfil/i);
    await expect(pop.locator('#jm-sync')).toBeDisabled();
    await expect(pop.getByRole('radio')).toHaveCount(0);
  });
});

test.describe('UC-GH-153 origin and message checks', () => {
  test('UC-GH-153 a state from the wrong origin is ignored: nothing is written and the user keeps waiting', async ({ page }) => {
    // The popup is told its opener lives on 127.0.0.1 but the real opener is on localhost: its messages must be dropped.
    const pop = await launch(page, { qs: '&o=' + encodeURIComponent(OTHER) });
    await page.evaluate(s => window.pop.postMessage(s, window.gh), STATE());
    await pop.locator('#jm-sync').click();
    await pop.waitForTimeout(700);
    expect((await dbOf(page))['users/ownerabc1/jakinmina/jm-prof']).toBeUndefined();
    expect((await logOf(page)).map(m => m.data.type)).not.toContain('gh-sync:merged');
    await expect(pop.locator('#jm-sync')).toBeDisabled();
  });

  test('UC-GH-153 a message from another window (not the opener) is ignored even from the right origin', async ({ page }) => {
    const pop = await launch(page);
    await pop.evaluate(s => window.postMessage(s, '*'), STATE());   // source is the popup itself, not its opener
    await pop.locator('#jm-sync').click();
    await pop.waitForTimeout(500);
    expect((await dbOf(page))['users/ownerabc1/jakinmina/jm-prof']).toBeUndefined();
    expect((await logOf(page)).map(m => m.data.type)).toEqual(['gh-sync:ready']);
  });

  test('UC-GH-153 the production page never trusts a localhost override', async ({ page }) => {
    const pop = await launch(page);
    const res = await pop.evaluate(() => [PlatformJakinmina.resolveOpenerOrigin('gameshub-efc.web.app', location.origin), PlatformJakinmina.isAllowedOpenerOrigin(location.origin, 'gameshub-efc.web.app')]);
    expect(res).toEqual(['https://endikafac.github.io', false]);
  });

  test('UC-GH-153 unrelated messages are ignored and never produce an error reply', async ({ page }) => {
    const pop = await launch(page, { auto: STATE() });
    await page.evaluate(() => { window.pop.postMessage({ type: 'something-else' }, window.gh); window.pop.postMessage('hello', window.gh); window.pop.postMessage(null, window.gh); });
    await pop.waitForTimeout(300);
    expect((await logOf(page)).map(m => m.data.type)).toEqual(['gh-sync:ready']);
    await expect(pop.locator('#jm-sync')).toBeEnabled();
  });
});

test.describe('UC-GH-154 malformed or refused data', () => {
  for (const [name, state, code] of [
    ['a key outside the whitelist', STATE({ evil: '{}' }), 'bad-state'],
    ['a value that is not a string', { type: 'jm:state', v: 1, keys: { 'jm-prof': { xp: 1 } } }, 'bad-state'],
    ['a value over 100000 characters', STATE({ 'jm-prof': 'x'.repeat(100001) }), 'too-large'],
    ['no keys at all', STATE({}), 'no-data'],
    ['an unknown protocol version', { type: 'jm:state', v: 2, keys: { 'jm-prof': '{}' } }, 'bad-state'],
  ]) {
    test(`UC-GH-154 ${name} gives gh-sync:error ${code} and a readable message`, async ({ page }) => {
      const pop = await launch(page, { auto: state });
      await expect.poll(async () => (await logOf(page)).length).toBe(2);
      expect((await logOf(page))[1].data).toEqual({ type: 'gh-sync:error', v: 1, code });
      await expect(pop.locator('#jm-msg')).not.toBeEmpty();
      await expect(pop.locator('#jm-msg')).toHaveAttribute('role', 'alert');
      expect(await jmDocs(page)).toEqual([]);
    });
  }

  test('UC-GH-154 a refused write gives gh-sync:error denied and the opener gets no merged keys', async ({ page }) => {
    const pop = await launch(page, { cfg: { denyWrite: true }, auto: STATE() });
    await pop.locator('#jm-sync').click();
    await expect.poll(async () => (await logOf(page)).map(m => m.data.type)).toContain('gh-sync:error');
    const last = (await logOf(page)).at(-1).data;
    expect(last).toEqual({ type: 'gh-sync:error', v: 1, code: 'denied' });
    await expect(pop.locator('#jm-msg')).toHaveAttribute('role', 'alert');
    await expect(pop.locator('#jm-sync')).toBeEnabled();   // can try again
  });

  test('UC-GH-154 values that are not JSON objects are skipped; if nothing is usable the opener gets bad-state', async ({ page }) => {
    const pop = await launch(page, { auto: STATE({ 'jm-prof': 'not json' }) });
    await pop.locator('#jm-sync').click();
    await expect.poll(async () => (await logOf(page)).map(m => m.data.type)).toContain('gh-sync:error');
    expect((await logOf(page)).at(-1).data.code).toBe('bad-state');
  });
});

test.describe('UC-GH-155 cancel', () => {
  test('UC-GH-155 Cancel tells the opener, stores nothing and closes the window', async ({ page }) => {
    const pop = await launch(page, { auto: STATE() });
    await pop.locator('#jm-cancel').click();
    await expect.poll(async () => (await logOf(page)).map(m => m.data.type)).toContain('gh-sync:error');
    expect((await logOf(page)).at(-1).data).toEqual({ type: 'gh-sync:error', v: 1, code: 'cancelled' });
    expect(await jmDocs(page)).toEqual([]);
    await pop.waitForEvent('close', { timeout: 5000 }).catch(() => {});
    expect(pop.isClosed()).toBe(true);
  });
});

test.describe('UC-GH-156 opened without an opener', () => {
  test('UC-GH-156 opening the page directly explains how to start and offers nothing to sync', async ({ page }) => {
    await page.goto(`${ORIGIN}/jakinmina-sync.html`);
    await expect(page.locator('#jm-msg')).toContainText(/Jakin-mina/);
    await expect(page.locator('#jm-actions')).toBeHidden();
    await expect(page.locator('#jm-form')).toBeHidden();
  });
});

test.describe('UC-GH-157 languages', () => {
  for (const [lang, code, word] of [['es-ES', 'es', 'Sincronizar ahora'], ['en-US', 'en', 'Sync now'], ['eu-ES', 'eu', 'Sinkronizatu orain']]) {
    test(`UC-GH-157 ${code}: texts and <html lang>`, async ({ page }) => {
      const pop = await launch(page, { auto: STATE(), lang });
      await expect(pop.locator('#jm-sync')).toHaveText(word);
      expect(await pop.evaluate(() => document.documentElement.lang)).toBe(code);
      await expect(pop.locator('#jm-share-list li')).toHaveCount(3);
    });
  }
});

test.describe('UC-GH-158 accessibility and small screens', () => {
  for (const [lang, name] of [['es-ES', 'es'], ['en-US', 'en'], ['eu-ES', 'eu']]) {
    test(`UC-GH-158 ${name}: axe has no violations at 320px with the form visible, no horizontal scroll, targets of 44px`, async ({ page }) => {
      const pop = await launch(page, { auto: STATE(), lang });
      await pop.setViewportSize({ width: 320, height: 640 });
      await expect(pop.locator('#jm-form')).toBeVisible();
      const res = await new AxeBuilder({ page: pop }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa', 'wcag21aa', 'best-practice']).analyze();
      expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
      expect(await pop.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const small = await pop.evaluate(() => [...document.querySelectorAll('button, label.jm-opt')].filter(e => e.offsetParent)
        .map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, h: Math.round(r.height), w: Math.round(r.width) }; }).filter(x => x.h < 44 || x.w < 44));
      expect(small.map(x => x.id + ':' + x.w + 'x' + x.h)).toEqual([]);
    });
  }

  test('UC-GH-158 axe is clean when signed out, with a PIN box and with an error', async ({ page }) => {
    const out = await launch(page, { cfg: { signedIn: false }, auto: STATE() });
    await out.setViewportSize({ width: 320, height: 640 });
    await expect(out.locator('#jm-signin')).toBeVisible();
    let res = await new AxeBuilder({ page: out }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa', 'best-practice']).analyze();
    expect(res.violations.map(v => v.id)).toEqual([]);
    await out.close();

    const bad = await launch(page, { auto: STATE({ evil: '{}' }) });
    await bad.setViewportSize({ width: 320, height: 640 });
    await expect(bad.locator('#jm-msg')).not.toBeEmpty();
    res = await new AxeBuilder({ page: bad }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa', 'best-practice']).analyze();
    expect(res.violations.map(v => v.id)).toEqual([]);
  });

  test('UC-GH-158 the radio group has a name and the keyboard can reach every control', async ({ page }) => {
    const pop = await launch(page, { auto: STATE() });
    await expect(pop.getByRole('group', { name: /Qui.n guarda/ })).toBeVisible();
    await pop.getByRole('radio').first().focus();
    await pop.keyboard.press('ArrowDown');
    await expect(pop.getByRole('radio', { name: /Pipo/ })).toBeChecked();
    await pop.keyboard.press('Tab');
    await expect(pop.locator('#jm-sync')).toBeFocused();
  });
});

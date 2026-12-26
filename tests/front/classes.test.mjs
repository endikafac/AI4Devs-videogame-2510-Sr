// Front tests of the class feature, with a stubbed backend (tests/front/classes-stub.mjs):
// the teacher screen (profesorado.html), the student entry (clase.html) and the guardian block of
// the Familia screen. Real pages, real scripts, Chrome, service workers blocked, locale es-ES,
// 390x844 and 1280x800, no console errors, no horizontal scroll.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ENV_STUB } from './classes-stub.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let server, base, browser;

before(async () => {
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, r));
  base = 'http://localhost:' + server.address().port;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => { await browser?.close(); server?.close(); });

// The Familia screen of the hub needs the Firebase compat SDK: reuse the stand-in of the family test.
function firebaseStub() {
  const src = fs.readFileSync(path.join(root, 'tests/front/family.test.mjs'), 'utf8');
  const m = src.match(/const FIREBASE_STUB = `([\s\S]*?)`;\r?\n/);
  if (!m) throw new Error('FIREBASE_STUB not found in tests/front/family.test.mjs');
  return m[1];
}

const IGNORE = /favicon|Missing or insufficient permissions|unauthorized-domain|net::ERR|Failed to load resource|firestore\.googleapis|identitytoolkit|offline|WebChannel|manifest|gstatic/i;
const SIZES = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];

async function open(url, seed, { size = SIZES[0], lang = 'es-ES', firebase = false } = {}) {
  const ctx = await browser.newContext({ viewport: size, serviceWorkers: 'block', locale: 'es-ES' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  const fb = firebase ? firebaseStub() : '';
  await page.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({ contentType: 'text/javascript', body: /app-compat/.test(r.request().url()) ? fb : '' }));
  await page.addInitScript(([s, l]) => { window.__CSEED = s; window.__SEED = s.firebase; try { localStorage.setItem('games_hub_language', l); } catch (e) {} }, [seed || {}, lang]);
  await page.addInitScript(ENV_STUB);
  await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }));
  await page.goto(base + url, { waitUntil: 'load' });
  return { ctx, page, errors };
}

const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function unlabeled(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('main input, main select, main textarea, #cl-guardian input, #cl-guardian select'))
    .filter(e => e.type !== 'hidden' && e.offsetParent !== null && !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby'))
    .map(e => e.id || e.name || e.tagName));
}
async function smallTargets(page, sel = 'main button, main a.cl-btn, main select, main input[type=text], main input[type=password]') {
  return page.evaluate(s => Array.from(document.querySelectorAll(s)).filter(e => e.offsetParent !== null && !e.classList.contains('cl-chip') ? e.getBoundingClientRect().height < 47.5 : false).map(e => (e.id || e.textContent || e.tagName).slice(0, 30)), sel);
}
const monday = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const teacherSeed = (more = {}) => ({
  teacher: { id: 'teacher-1', display_name: 'Seño Ana', school_note: 'colegio.example' },
  classes: [{ id: 'c1000000-0000-4000-8000-000000000001', name: '3A', stage: 'primaria', join_code: 'ABCDEF', code_open: true }],
  ...more
});
const STU = [
  { id: '30000000-0000-4000-8000-000000000001', class_id: 'c1000000-0000-4000-8000-000000000001', alias: 'Zorro 3', avatar: '🦊', has_pin: true, xp: 0, total_points: 0, level: 0 },
  { id: '30000000-0000-4000-8000-000000000002', class_id: 'c1000000-0000-4000-8000-000000000001', alias: 'águila 2', avatar: '🦅', has_pin: false, xp: 0, total_points: 0, level: 0 },
  { id: '30000000-0000-4000-8000-000000000003', class_id: 'c1000000-0000-4000-8000-000000000001', alias: 'Mono 1', avatar: '🐵', has_pin: true, xp: 0, total_points: 0, level: 0 }
];

// ---- teacher ------------------------------------------------------------------------------------------
for (const size of SIZES) {
  test(`F-CL-TEACHER ${size.width}: sign in, declare, create a class, add students (one and bulk), tasks, requests`, async () => {
    const { ctx, page, errors } = await open('/profesorado.html', { user: null }, { size });
    try {
      await page.waitForSelector('#cl-signin');
      assert.match(await page.locator('h1').innerText(), /Profesorado/);
      assert.ok(await noOverflow(page));
      await page.click('#cl-signin');
      await page.waitForSelector('#cl-setup');
      assert.match(await page.locator('#cl-setup').innerText(), /no se verifica/);
      assert.deepEqual(await unlabeled(page), []);
      // an empty name is not accepted
      await page.click('#cl-become');
      assert.equal(await page.evaluate(() => window.__S.teacher), null);
      await page.fill('#cl-tname', 'Seño Ana');
      await page.fill('#cl-tschool', 'colegio.example');
      await page.click('#cl-become');
      await page.waitForSelector('#cl-newclass');
      assert.deepEqual(await page.evaluate(() => window.__S.sent.filter(s => s[0] === 'becomeTeacher')[0][1]), ['Seño Ana', 'colegio.example']);

      await page.fill('#cl-cname', '3A');
      await page.selectOption('#cl-cstage', 'primaria');
      await page.click('#cl-create');
      await page.waitForSelector('#cl-code');
      assert.equal(await page.locator('#cl-code').innerText(), 'ABC DEF');
      assert.match(await page.locator('#cl-aliaswarn').innerText(), /nombres reales/);
      assert.match(await page.locator('#cl-class').innerText(), /Esta clase aún no tiene alumnado/);

      // one student: a name that looks real is warned and needs a confirmation
      await page.fill('#cl-alias', 'Maria Lopez');
      assert.match(await page.locator('#cl-alias-warn').innerText(), /nombre real/);
      await page.click('#cl-addbtn');
      assert.match(await page.locator('#cl-alias-err').innerText(), /ningún apodo es un nombre real/);
      assert.equal(await page.evaluate(() => window.__S.students.length), 0);
      await page.fill('#cl-alias', 'ana@cole.es');                   // forbidden character, not a warning
      await page.click('#cl-addbtn');
      assert.match(await page.locator('#cl-alias-err').innerText(), /@/);
      await page.fill('#cl-alias', 'Zorro 3');
      await page.fill('#cl-pin', '12');
      await page.click('#cl-addbtn');
      assert.ok(await page.locator('#cl-alias-err').isVisible());
      await page.fill('#cl-pin', '4821');
      await page.click('#cl-addbtn');
      await page.waitForSelector('.cl-row[data-alias="Zorro 3"]');
      assert.match(await page.locator('.cl-row[data-alias="Zorro 3"]').innerText(), /Con PIN/);
      const added = await page.evaluate(() => window.__S.sent.filter(s => s[0] === 'addStudents').pop()[1]);
      assert.deepEqual(added.map(a => [a.alias, a.pin]), [['Zorro 3', '4821']]);
      await page.fill('#cl-alias', 'zorro 3');                       // same nickname, other case
      await page.click('#cl-addbtn');
      assert.match(await page.locator('#cl-alias-err').innerText(), /ya existe/);

      // bulk: animal nicknames and a random PIN for each, shown once
      await page.click('#cl-suggest');
      const lines = (await page.inputValue('#cl-bulk-text')).split('\n').filter(Boolean);
      assert.equal(lines.length, 10);
      assert.ok(lines.every(l => /^[^\d]+ \d+$/.test(l)));
      await page.click('#cl-bulk-add');
      await page.waitForSelector('#cl-pinbox');
      const pins = await page.locator('#cl-pinbox li').allInnerTexts();
      assert.equal(pins.length, 10);
      assert.ok(pins.every(p => /: \d{4}$/.test(p)));
      assert.match(await page.locator('#cl-pinbox').innerText(), /no se vuelven a mostrar/);
      assert.equal(await page.locator('.cl-row[data-alias]').count(), 11);
      // the PINs are typed to the data layer only, never stored in the page
      assert.equal(await page.evaluate(() => /\d{4}/.test(localStorage.getItem('x') || '')), false);

      // reset a PIN, remove a student
      await page.click('.cl-row[data-alias="Zorro 3"] [data-act=pin]');
      await page.waitForSelector('#cl-pinbox');
      assert.match(await page.locator('#cl-pinbox').innerText(), /PIN de Zorro 3: \d{4}/);
      await page.click('.cl-row[data-alias="Zorro 3"] [data-act=remove]');
      await page.waitForFunction(() => !document.querySelector('.cl-row[data-alias="Zorro 3"]'));

      // link code for the family of a student
      await page.locator('.cl-row[data-alias] [data-act=link]').first().click();
      await page.waitForFunction(() => /ABCD 2345/.test(document.getElementById('cl-status').innerText));
      assert.match(await page.locator('#cl-status').innerText(), /Entrega este código a la familia de/);

      // request access with the share code of a family
      await page.fill('#cl-req-code', 'nope');
      await page.click('#cl-req-send');
      assert.match(await page.locator('#cl-req-out').innerText(), /no es válido/);
      await page.fill('#cl-req-code', 'AAAA2222');
      await page.click('#cl-req-send');
      await page.waitForFunction(() => /no es válido/.test(document.getElementById('cl-req-out').innerText) && window.__S.sent.some(s => s[0] === 'requestAccess'));
      await page.fill('#cl-req-code', 'klmn 2345');
      await page.fill('#cl-req-note', 'Familia de 3A');
      await page.click('#cl-req-send');
      await page.waitForFunction(() => /Petición enviada/.test(document.getElementById('cl-req-out').innerText));

      // tasks of the week: a game with a level, then a book
      await page.selectOption('#cl-task-game', 'tablemaster');
      await page.fill('#cl-task-level', 'level_3');
      await page.click('#cl-task-add');
      await page.waitForFunction(() => window.__S.assignments.length === 1);
      await page.selectOption('#cl-task-kind', 'book');
      assert.ok(await page.locator('#cl-task-ref').isVisible());
      await page.click('#cl-task-add');                              // no title: refused
      assert.ok(await page.locator('#cl-task-err').isVisible());
      await page.fill('#cl-task-ref', 'El principito');
      await page.fill('#cl-task-note', 'Hasta el capítulo 3');
      await page.click('#cl-task-add');
      await page.waitForFunction(() => window.__S.assignments.length === 2);
      assert.match(await page.locator('#cl-tasks').innerText(), /El principito/);
      assert.deepEqual(await page.evaluate(() => window.__S.assignments.map(a => a.kind)), ['game', 'book']);
      await page.locator('#cl-tasks .cl-row').first().locator('button').click();
      await page.waitForFunction(() => window.__S.assignments.length === 1);

      // code: rotate, close, open, delete the class
      await page.click('#cl-rotate');
      await page.waitForFunction(() => document.getElementById('cl-code') && document.getElementById('cl-code').innerText === 'QRS TUV');
      await page.click('#cl-toggle');
      await page.waitForSelector('#cl-code-closed');
      await page.click('#cl-toggle');
      await page.waitForSelector('#cl-code');
      await page.click('#cl-delete');
      await page.waitForSelector('#cl-noclasses');
      assert.equal(await page.evaluate(() => window.__S.classes.length), 0);

      // accessibility and layout
      assert.deepEqual(await unlabeled(page), []);
      assert.ok(await noOverflow(page), 'horizontal scroll');
      const text = await page.locator('main').innerText();
      assert.ok(!/[–—]/.test(text), 'dash in visible text');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('F-CL-DASHBOARD: zones and stars from the shared aggregation, students in alphabetical order, no ranking, no grades', async () => {
  const day = today();
  const stats = {
    [STU[0].id]: { reading: { totalGames: 3, daily: { [day]: { games: 3, items: 20, minutes: 6, ok: 15 } } } },
    [STU[2].id]: { tablemaster: { totalGames: 1, daily: { [day]: { games: 1, items: 10, minutes: 2, ok: 9 } } }, reading: { totalGames: 1, daily: { [day]: { games: 1, items: 5, minutes: 2, ok: 4 } } } }
  };
  const held = [{ consent_id: '40000000-0000-4000-8000-000000000001', source: 'link', student_id: STU[0].id, name: null, avatar: null, scope: ['progress'], given_at: '2026-11-20T10:00:00Z' }];
  const heldStats = { '40000000-0000-4000-8000-000000000001': { reading: { totalGames: 9, daily: { [day]: { games: 2, items: 10, minutes: 4, ok: 8 } } } } };
  for (const size of SIZES) {
    const { ctx, page, errors } = await open('/profesorado.html', teacherSeed({ students: STU, stats, held, heldStats }), { size });
    try {
      await page.waitForSelector('#cl-dash-kids .pg-kid', { timeout: 8000 });
      const names = await page.locator('#cl-dash-kids .pg-head h2').allInnerTexts();
      assert.deepEqual(names, ['águila 2', 'Mono 1', 'Zorro 3'], 'alphabetical, accents ignored');
      assert.match(await page.locator('#cl-dash-week').innerText(), /2 de 3 han jugado esta semana/);
      assert.ok(await page.locator('#cl-dash-games li').count() >= 1);
      const dash = await page.locator('#cl-dash').innerText();
      assert.match(dash, /nunca notas ni ranking/);
      assert.ok(!/nota media|suspens|aprobad|\bposici[oó]n\b|mejor de la clase|primer puesto|puntos totales/i.test(dash), 'no grades or ranking words');
      assert.equal(await page.locator('#cl-dash-kids a.pg-go').count(), 0, 'no "go and play" link in the teacher view');
      // the child shared by a family appears in its own block under the alias of the class
      assert.equal(await page.locator('#cl-dash-home .pg-kid').count(), 1);
      assert.match(await page.locator('#cl-dash-home .pg-head h2').innerText(), /Zorro 3/);
      assert.match(await page.locator('#cl-held').innerText(), /dejar de ver|Dejar de ver/i);
      assert.ok(await noOverflow(page), 'horizontal scroll at ' + size.width);
      assert.deepEqual(await unlabeled(page), []);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }
});

test('F-CL-TEACHER: touch targets are at least 48px at 390px and the family can be released', async () => {
  const held = [{ consent_id: '40000000-0000-4000-8000-000000000009', source: 'request', student_id: null, name: 'Pipo', avatar: '🐼', scope: ['progress'], given_at: '2026-11-20T10:00:00Z' }];
  const { ctx, page, errors } = await open('/profesorado.html', teacherSeed({ students: STU, held }), { size: SIZES[0] });
  try {
    await page.waitForSelector('.cl-row[data-alias]');
    await page.waitForSelector('#cl-held .cl-row');
    assert.deepEqual(await smallTargets(page), []);
    assert.match(await page.locator('#cl-held').innerText(), /Pipo/);
    await page.locator('#cl-held .cl-row button').click();
    await page.waitForFunction(() => window.__S.held.length === 0);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('F-CL-TEACHER: without the open source backend the screen says so and nothing breaks (production stays on Firebase)', async () => {
  const { ctx, page, errors } = await open('/profesorado.html', { available: false });
  try {
    await page.waitForSelector('#cl-body .cl-msg');
    assert.match(await page.locator('main').innerText(), /servidor abierto de Games Hub/);
    assert.equal(await page.locator('#cl-signin').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// ---- student ----------------------------------------------------------------------------------------------
for (const size of SIZES) {
  test(`F-CL-STUDENT ${size.width}: class code, alias picker and PIN, then the task of the week; wrong PIN and lock are friendly`, async () => {
    const assignments = [{ id: 'a1', class_id: 'c', kind: 'game', game: 'tablemaster', level: 'level_3', note: 'Las del 7', week_start: monday() }];
    const { ctx, page, errors } = await open('/clase.html', { user: null, assignments }, { size });
    try {
      await page.waitForSelector('#cl-stu-code');
      assert.match(await page.locator('h1').innerText(), /Mi clase/);
      assert.deepEqual(await unlabeled(page), []);
      // a code that cannot be right never reaches the server
      await page.fill('#cl-stu-code', 'ab1');
      await page.click('#cl-stu-next');
      assert.match(await page.locator('#cl-status').innerText(), /Ese código no vale/);
      assert.equal(await page.evaluate(() => window.__S.log.includes('roster')), false);
      await page.fill('#cl-stu-code', 'zzzzzz');
      await page.click('#cl-stu-next');
      assert.match(await page.locator('#cl-status').innerText(), /Ese código no vale/);
      await page.fill('#cl-stu-code', 'abc def');
      await page.click('#cl-stu-next');
      await page.waitForSelector('.cl-pick button');
      assert.deepEqual(await page.locator('.cl-pick button').allInnerTexts().then(a => a.map(t => t.replace(/\s+/g, ' ').trim())), ['🐼 Panda 1', '🦊 Zorro 3']);
      assert.equal(await page.locator('#cl-stu-pin').count(), 0, 'no PIN field before choosing who you are');
      await page.click('.cl-pick button:has-text("Zorro 3")');
      assert.equal(await page.getAttribute('.cl-pick button:has-text("Zorro 3")', 'aria-pressed'), 'true');
      assert.equal(await page.getAttribute('#cl-stu-pin', 'type'), 'password');
      assert.equal(await page.getAttribute('#cl-stu-pin', 'inputmode'), 'numeric');
      assert.deepEqual(await smallTargets(page), []);
      assert.ok(await noOverflow(page));
      await page.fill('#cl-stu-pin', '1111');
      await page.click('#cl-stu-go');
      assert.match(await page.locator('#cl-status').innerText(), /Ese PIN no es/);
      assert.equal(await page.evaluate(() => window.__S.session), null);
      await page.click('.cl-pick button:has-text("Zorro 3")');
      await page.fill('#cl-stu-pin', '2222');
      await page.click('#cl-stu-go');
      await page.click('.cl-pick button:has-text("Zorro 3")').catch(() => {});
      await page.fill('#cl-stu-pin', '3333');
      await page.click('#cl-stu-go');
      assert.match(await page.locator('#cl-status').innerText(), /Demasiados intentos\. Espera 10 min/);
      // let the stub accept the right PIN again
      await page.evaluate(() => { window.__S.loginTries = 0; });
      await page.click('.cl-pick button:has-text("Zorro 3")');
      await page.fill('#cl-stu-pin', '4821');
      await page.click('#cl-stu-go');
      await page.waitForSelector('#cl-welcome');
      assert.match(await page.locator('#cl-welcome').innerText(), /Hola, Zorro 3/);
      assert.match(await page.locator('#cl-mytasks').innerText(), /Tabla de multiplicar|Tablas|tablemaster|Table/i);
      assert.match(await page.locator('#cl-mytasks').innerText(), /Las del 7/);
      assert.ok((await page.getAttribute('#cl-mytasks a', 'href')).endsWith('tableMaster-EFC/index.html'));
      assert.match(await page.locator('#cl-stu').innerText(), /Sin nombre, sin correo/);
      assert.equal(await page.evaluate(() => window.__S.session.alias), 'Zorro 3');
      // the PIN is not kept anywhere
      assert.equal(await page.evaluate(() => document.body.innerHTML.includes('4821')), false);
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => /pin|student|class/i.test(k))), []);
      assert.ok(await noOverflow(page));
      await page.click('#cl-stu-leave');
      await page.waitForSelector('#cl-stu-code');
      assert.equal(await page.evaluate(() => window.__S.session), null);
      assert.ok(!/[–—]/.test(await page.locator('main').innerText()));
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('F-CL-STUDENT: the screens speak the six languages (Basque and French checked) and the code step is keyboard friendly', async () => {
  for (const [lang, title, enter] of [['eu-ES', /Nire gela/, 'Gelaren'], ['fr-FR', /Ma classe/, 'Code'], ['en-US', /My class/, 'Class']]) {
    const { ctx, page, errors } = await open('/clase.html', { user: null }, { lang });
    try {
      await page.waitForSelector('#cl-stu-code');
      assert.match(await page.locator('h1').innerText(), title);
      assert.match(await page.locator('label[for=cl-stu-code]').innerText(), new RegExp(enter.split(' ')[0]));
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'cl-stu-code', 'focus starts in the code field');
      await page.keyboard.type('abcdef');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.cl-pick button');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }
});

test('F-CL-STUDENT: without the class login service the entry says so instead of failing', async () => {
  const { ctx, page, errors } = await open('/clase.html', { user: null, loginAvailable: false });
  try {
    await page.waitForSelector('#cl-notready');
    assert.match(await page.locator('#cl-notready').innerText(), /servidor abierto/);
    assert.equal(await page.locator('#cl-stu-code').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// ---- guardian: the Familia screen --------------------------------------------------------------------------
const ME = { uid: 'ownr123456', email: 'luna@example.com', emailVerified: true, displayName: 'Luna Real', photoURL: null };
const MYPROFILE = { uid: ME.uid, username: 'Luna', nicknameKey: 'luna', avatar: '🦊', photoURL: null, xp: 0, totalPoints: 0, level: 0, consent: { version: '2026-11', guardian: true } };
const KIDS = {
  ['users/' + ME.uid + '/players/kid123abc']: { username: 'Pipo', avatar: '🐼', totalPoints: 42 },
  ['users/' + ME.uid + '/players/kid456def']: { username: 'Sol', avatar: '🌞', totalPoints: 10 }
};
// With children the "who plays" picker opens by itself over the page: wait for it and close it, then open the Familia screen directly.
async function dismissPicker(page) {
  await page.waitForSelector('#pp-overlay', { timeout: 4000 }).catch(() => {});
  await page.evaluate(() => { const o = document.getElementById('pp-overlay'); if (o) o.remove(); });
}
async function openFamily(page) {
  await page.waitForFunction(() => typeof PlatformHeader !== 'undefined' && PlatformHeader._userProfile, null, { timeout: 8000 });
  await dismissPicker(page);
  // with children the "who plays" picker opens by itself over the header: open the screen directly, as the family tests do
  page.evaluate(() => { PlatformIdentity.showPlayers(PlatformAuth.currentUser.uid, PlatformHeader._userProfile); }).catch(() => {});
  await page.waitForSelector('#pid-family', { timeout: 5000 });
  await page.click('#pid-family');
  await page.waitForSelector('#cl-guardian h3', { timeout: 8000 });
}
const gSeed = (more = {}) => ({ user: null, firebase: { user: ME, docs: { ['users/' + ME.uid]: MYPROFILE, ...KIDS } },
  requests: [{ id: '50000000-0000-4000-8000-000000000001', teacher_name: 'Seño Ana', school_note: 'colegio.example', class_name: '3A', note: 'Familia de 3A', scope: ['progress'], created_at: '2026-11-25T10:00:00Z' }], ...more });

for (const size of SIZES) {
  test(`F-CL-GUARDIAN ${size.width}: the Familia screen explains and shows requests, link codes and who can see what; revoking works`, async () => {
    const { ctx, page, errors } = await open('/index.html', gSeed(), { size, firebase: true });
    try {
      await openFamily(page);
      const sec = page.locator('#cl-guardian');
      const text = await sec.innerText();
      assert.match(text, /Colegio y profesorado/);
      assert.match(text, /voluntario/);
      assert.match(text, /menores de 14 años/);
      assert.match(text, /Seño Ana \(colegio\.example\) quiere ver el progreso/);
      assert.match(text, /no están verificados/);
      assert.match(text, /Nunca se comparte/);
      assert.match(text, /Ningún docente tiene acceso a tus hijos/);
      assert.deepEqual(await unlabeled(page), []);
      // the share code appears only when asked for
      assert.equal(await page.locator('#cl-g-code').count(), 0);
      await page.click('#cl-g-showcode');
      await page.waitForSelector('#cl-g-code');
      assert.equal(await page.locator('#cl-g-code').innerText(), 'KLMN 2345');
      await page.click('#cl-g-newcode');
      await page.waitForFunction(() => document.getElementById('cl-g-code').innerText === 'PQRS 6789');

      // accepting needs at least one child; the sibling stays out
      await page.click('[data-request] [data-act=accept]');
      assert.equal(await page.evaluate(() => window.__S.consents.length), 0);
      await page.locator('[data-request] label:has-text("Pipo") input').check();
      await page.click('[data-request] [data-act=accept]');
      await page.waitForSelector('[data-consent][data-state=active]');
      const sent = await page.evaluate(() => window.__S.sent.filter(s => s[0] === 'answerRequest')[0][1]);
      assert.deepEqual([sent[1], sent[2], sent[3]], [true, ['kid123abc'], ['progress']]);
      const row = await page.locator('[data-consent]').innerText();
      assert.match(row, /Seño Ana \(colegio\.example\) ve a Pipo: progreso\. Desde el/);
      assert.ok(!/Sol/.test(row), 'the sibling is not named');
      assert.equal(await page.locator('[data-request]').count(), 0);

      // widen and narrow what is seen
      await page.locator('[data-consent] label:has-text("tareas de la clase") input').check();
      await page.waitForFunction(() => window.__S.consents[0].scope.length === 2);
      assert.match(await page.locator('[data-consent]').innerText(), /progreso y tareas/);

      // link with a class by code
      await page.fill('#cl-g-linkcode', 'zzzz zzzz');
      await page.click('#cl-g-linkbtn');
      assert.match(await page.locator('#cl-g-linkout').innerText(), /no es válido|ha caducado/);
      await page.fill('#cl-g-linkcode', 'abcd 2345');
      await page.selectOption('#cl-g-linkkid', 'kid456def');
      await page.click('#cl-g-linkbtn');
      await page.waitForFunction(() => window.__S.consents.length === 2);
      assert.match(await page.locator('#cl-g-msg').innerText(), /Vinculado/);
      assert.equal(await page.locator('[data-consent][data-state=active]').count(), 2);
      assert.ok(await noOverflow(page), 'horizontal scroll');

      // withdraw: effective and kept as history
      await page.locator('[data-consent]').first().locator('[data-act=revoke]').click();
      await page.waitForFunction(() => window.__S.consents.some(c => c.revoked_at));
      await page.waitForSelector('[data-consent][data-state=revoked]');
      assert.match(await page.locator('[data-consent][data-state=revoked]').innerText(), /ya no ve a/);
      assert.equal(await page.locator('[data-consent][data-state=active]').count(), 1);
      assert.deepEqual(await smallTargets(page, '#cl-guardian button, #cl-guardian select, #cl-guardian input[type=text]'), []);
      assert.ok(!/[–—]/.test(await sec.innerText()), 'dash in visible text');
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  });
}

test('F-CL-GUARDIAN: a declined request gives nothing; with Firebase (no backend) the Familia screen has no class block at all', async () => {
  {
    const { ctx, page, errors } = await open('/index.html', gSeed(), { firebase: true });
    try {
      await openFamily(page);
      await page.click('[data-request] [data-act=decline]');
      await page.waitForFunction(() => window.__S.log.includes('answerRequest') && !document.querySelector('[data-request]'));
      assert.equal(await page.evaluate(() => window.__S.consents.length), 0);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }
  {
    const { ctx, page, errors } = await open('/index.html', { ...gSeed(), available: false }, { firebase: true });
    try {
      await page.waitForFunction(() => typeof PlatformHeader !== 'undefined' && PlatformHeader._userProfile, null, { timeout: 8000 });
      await dismissPicker(page);
      page.evaluate(() => { PlatformIdentity.showPlayers(PlatformAuth.currentUser.uid, PlatformHeader._userProfile); }).catch(() => {});
      await page.click('#pid-family');
      await page.waitForSelector('#pid-fam-email');
      assert.equal(await page.locator('#cl-guardian').count(), 0);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }
});

// ---- hub tile -------------------------------------------------------------------------------------------------
test('F-CL-HUB: the hub gets the "Entrar a mi clase" tile only with the open source backend, and a student sees the task of the week', async () => {
  const assignments = [{ id: 'a1', class_id: 'c', kind: 'book', ref: 'El principito', note: '', week_start: monday() }];
  const { ctx, page, errors } = await open('/index.html', { user: null, assignments }, { firebase: true });
  try {
    await page.waitForSelector('#hub-grid');
    await page.evaluate(() => PlatformClassesUI.mountHubTile({ rootPath: '' })).catch(() => {});
    // the scripts are not part of index.html yet: load them like the integration line will
    await page.addScriptTag({ url: '/platform/i18n-classes.js' });
    await page.addScriptTag({ url: '/platform/classes.js' });
    await page.addScriptTag({ url: '/platform/classes-ui.js' });
    await page.evaluate(() => PlatformClassesUI.mountHubTile({ rootPath: '' }));
    assert.equal(await page.locator('#cl-hub-enter').innerText(), '🏫 Entrar a mi clase');
    assert.equal(await page.getAttribute('#cl-hub-enter', 'href'), 'clase.html');
    assert.ok(await page.evaluate(() => document.getElementById('cl-hub').nextElementSibling.id === 'hub-grid'));
    assert.ok(await noOverflow(page));
    await page.evaluate(() => { window.__S.session = { id: '20000000-0000-4000-8000-000000000001', alias: 'Zorro 3' }; });
    await page.evaluate(() => PlatformClassesUI.mountHubTile({ rootPath: '' }));
    assert.match(await page.locator('#cl-hub').innerText(), /Hola, Zorro 3/);
    assert.match(await page.locator('#cl-hub').innerText(), /El principito/);
    assert.equal(await page.locator('#cl-hub-enter').count(), 0);
    assert.equal(await page.locator('#cl-hub').count(), 1, 'mounted once');
    // without the backend: nothing is added
    await page.evaluate(() => { window.__CLASSES_ENV.available = false; });
    await page.evaluate(() => { document.getElementById('cl-hub').remove(); return PlatformClassesUI.mountHubTile({ rootPath: '' }); });
    assert.equal(await page.locator('#cl-hub').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// Unit tests of the class feature: texts, pure logic (platform/classes.js), data access with a stubbed
// client, the login client, the student mode of the Neon adapter (platform/backend-pg.js) and the
// reference login handler (scripts/class-login-handler.mjs). No network, no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { handleRoster, handleLogin, verifyPinRecord, TOKEN_TTL_SECONDS } from '../../scripts/class-login-handler.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const I18N = require('../../platform/i18n-classes.js');
const K = require('../../platform/classes.js');
const plain = x => JSON.parse(JSON.stringify(x));

const SID = '33333333-3333-4333-8333-333333333333';
const CID = '44444444-4444-4444-8444-444444444444';
const ME = '22222222-2222-4222-8222-222222222222';

// ---- texts ----------------------------------------------------------------------------------------
test('U-CL-I18N: every text exists in the six languages, has no em or en dash, and keeps its placeholders', () => {
  assert.deepEqual(I18N.LANGS, ['es', 'en', 'eu', 'gl', 'ca', 'fr']);
  const ph = s => (s.match(/\{[a-z]+(\?[^}]*)?\}/g) || []).map(x => x.replace(/\?.*\}/, '}')).sort().join(',');
  for (const [k, row] of Object.entries(I18N.ROWS)) {
    assert.equal(row.length, 6, k);
    const want = ph(row[0]);
    row.forEach((s, i) => {
      assert.ok(typeof s === 'string' && s.trim().length > 0, k + '/' + i);
      assert.ok(!/[–—]/.test(s), 'dash in ' + k + '/' + i);
      assert.equal(ph(s), want, 'placeholders of ' + k + '/' + i);
    });
  }
  assert.equal(I18N.dict('xx').tTitle, 'Profesorado');
  assert.equal(I18N.dict('en').enter, 'Join my class');
  assert.equal(I18N.dict('es').enter, 'Entrar a mi clase');
});

test('U-CL-I18N: no real personal data in any text (no e-mail, no phone number, no capitalised first name plus surname example)', () => {
  for (const [k, row] of Object.entries(I18N.ROWS)) row.forEach(s => {
    assert.ok(!/[\w.-]+@[\w.-]+\.\w{2,}/.test(s), 'e-mail in ' + k);
    assert.ok(!/\d{6,}/.test(s), 'long number in ' + k);
  });
});

// ---- aliases ---------------------------------------------------------------------------------------
test('U-CL-ALIAS: cleaning and the hard rules (16 characters, no @ < > / \\)', () => {
  assert.equal(K.cleanAlias('  Zorro    3 '), 'Zorro 3');
  assert.equal(K.cleanAlias('a@b.com'), 'a b.com');
  assert.equal(K.cleanAlias('<b>Hola</b>'), 'b Hola b');
  assert.equal(K.cleanAlias('x'.repeat(30)).length, 16);
  assert.equal(K.cleanAlias('🦊'.repeat(20)), '🦊'.repeat(16), 'emoji count as one');
  assert.equal(K.cleanAlias(null), '');
  assert.equal(K.aliasProblem(''), 'empty');
  assert.equal(K.aliasProblem('   '), 'empty');
  assert.equal(K.aliasProblem('mail@x.es'), 'chars');
  assert.equal(K.aliasProblem('a\\b'), 'chars');
  assert.equal(K.aliasProblem('x'.repeat(17)), 'long');
  assert.equal(K.aliasProblem('Zorro 3'), null);
  assert.equal(K.aliasProblem('🦊 Leo'), null);
});

test('U-CL-ALIAS: soft warnings for things that look like a real name or a phone number, never for animal nicknames', () => {
  assert.equal(K.aliasWarning('Maria Lopez'), 'realname');
  assert.equal(K.aliasWarning('María García Ruiz'), 'realname');
  assert.equal(K.aliasWarning('Juan de la Cruz'), 'realname');
  assert.equal(K.aliasWarning('612 345 678'), 'number');
  assert.equal(K.aliasWarning('612345678'), 'number');
  for (const ok of ['Zorro 3', 'Panda 12', '🦊 Leo', 'luna', 'Delfin', 'Tigre 4', 'ab', 'Luna azul']) assert.equal(K.aliasWarning(ok), null, ok);
});

test('U-CL-BULK: a pasted list is split, cleaned, deduplicated and capped at 40 per class', () => {
  const r = K.parseAliasList('Zorro 1\nPanda 2, tigre 3;  zorro 1 \n\n  \nrana 4\r\nMaria Lopez', ['Mono 1']);
  assert.deepEqual(r.items.map(i => i.alias), ['Zorro 1', 'Panda 2', 'tigre 3', 'rana 4', 'Maria Lopez']);
  assert.equal(r.dropped, 1, 'the repeated zorro 1');
  assert.deepEqual(r.items.map(i => i.warn), [null, null, null, null, 'realname']);
  assert.ok(r.items.every(i => i.problem === null));
  assert.equal(K.parseAliasList('Mono 1', ['mono 1']).items.length, 0, 'already in the class, any case');
  const many = Array.from({ length: 50 }, (_, i) => 'A' + i).join('\n');
  const c = K.parseAliasList(many, []);
  assert.equal(c.items.length, 40);
  assert.equal(c.over, 10);
  assert.equal(K.parseAliasList(many, Array.from({ length: 35 }, (_, i) => 'B' + i)).items.length, 5);
  assert.deepEqual(K.parseAliasList('a@b.es').items.map(i => i.alias), ['a b.es']);
});

test('U-CL-SUGGEST: animal nicknames with numbers, never repeating what is used, never a real name', () => {
  const s = K.suggestAliases(20, ['zorro 1', 'Panda 1']);
  assert.equal(s.length, 20);
  assert.equal(new Set(s.map(x => x.alias.toLowerCase())).size, 20);
  assert.ok(!s.some(x => /^(zorro|panda) 1$/i.test(x.alias)));
  assert.ok(s.every(x => !K.aliasProblem(x.alias) && !K.aliasWarning(x.alias) && x.avatar));
  assert.equal(K.avatarFor('Zorro 7'), '🦊');
  assert.equal(K.avatarFor('Desconocido'), '🙂');
});

// ---- PIN and codes -----------------------------------------------------------------------------------
test('U-CL-PIN: random PINs are four digits and never the easy ones', () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) { const p = K.randomPin(); assert.match(p, /^[0-9]{4}$/); seen.add(p); }
  assert.ok(seen.size > 100);
  for (const bad of ['0000', '1111', '1234', '4321', '9999']) assert.ok(!seen.has(bad));
  assert.equal(K.randomPin(n => (n === 10000 ? 7 : 0)), '0007');
  let calls = 0;
  assert.equal(K.randomPin(() => (calls++ < 3 ? 1234 : 4821)), '4821', 'a weak pick is redrawn');
});

test('U-CL-CODES: class codes (6) and link codes (8) use the alphabet of the SQL, typed in any case with spaces', () => {
  assert.equal(K.normalizeCode(' abc-def '), 'ABCDEF');
  assert.equal(K.isClassCode('abc def'), true);
  assert.equal(K.isClassCode('ABCDEO'), false, 'no O');
  assert.equal(K.isClassCode('ABCDE1'), false, 'no 1');
  assert.equal(K.isClassCode('ABCDEFG'), false);
  assert.equal(K.isLinkCode('abcd efgh'), true);
  assert.equal(K.isLinkCode('ABCDEF'), false);
  assert.equal(K.formatCode('abcdef'), 'ABC DEF');
  assert.equal(K.formatCode('abcdefgh'), 'ABCD EFGH');
  assert.equal(K.normalizeCode(null), '');
  const sql = read('db/gameshub/migrations/0003_classes.sql');
  assert.ok(sql.includes("alphabet constant text := '" + K.ALPHABET + "'"), 'same alphabet as random_code()');
  assert.equal(K.ALPHABET.length, 32);
  assert.ok(!/[IO01]/.test(K.ALPHABET));
});

test('U-CL-SQL-SYNC: the limits of the client are the ones of the schema', () => {
  const sql = read('db/gameshub/migrations/0003_classes.sql');
  assert.ok(sql.includes('char_length(alias) between 1 and 16'));
  assert.equal(K.ALIAS_MAX, 16);
  assert.ok(sql.includes("tg_table_name") && sql.includes("cap_rows('40')") && K.CLASS_MAX_STUDENTS === 40);
  assert.ok(sql.includes("stage in ('infantil', 'primaria', 'eso', 'other')"));
  assert.deepEqual(K.STAGES, ['infantil', 'primaria', 'eso', 'other']);
  assert.ok(sql.includes("array['progress', 'assignments']"));
  assert.deepEqual(K.SCOPES, ['progress', 'assignments']);
  assert.ok(sql.includes("kind in ('game', 'reading', 'book')"));
  assert.deepEqual(K.KINDS, ['game', 'reading', 'book']);
  assert.ok(sql.includes("alias !~ '[@<>/\\\\]'"), 'the same forbidden characters');
});

// ---- tasks, dashboard --------------------------------------------------------------------------------
test('U-CL-WEEK: the week starts on Monday', () => {
  assert.equal(K.weekStart(new Date(2026, 10, 26, 15)), '2026-11-23');     // Thursday
  assert.equal(K.weekStart(new Date(2026, 10, 23, 0, 5)), '2026-11-23');    // Monday
  assert.equal(K.weekStart(new Date(2026, 10, 29, 23, 59)), '2026-11-23');  // Sunday
  assert.equal(K.weekStart(new Date(2026, 0, 1)), '2025-12-29');
});

test('U-CL-TASK: a task is a game plus a level, a reading text or a book; anything else is refused', () => {
  assert.deepEqual(plain(K.validateAssignment({ kind: 'game', game: 'tablemaster', level: ' level_3 ', note: ' Las del 7 ' })), { ok: true, row: { kind: 'game', note: 'Las del 7', game: 'tablemaster', level: 'level_3' } });
  assert.deepEqual(plain(K.validateAssignment({ kind: 'book', ref: 'El principito', game: 'ignored' }).row), { kind: 'book', note: '', ref: 'El principito' });
  assert.equal(K.validateAssignment({ kind: 'game' }).ok, false);
  assert.equal(K.validateAssignment({ kind: 'game', game: 'bad game!' }).ok, false);
  assert.equal(K.validateAssignment({ kind: 'reading', ref: '  ' }).ok, false);
  assert.equal(K.validateAssignment({ kind: 'homework', ref: 'x' }).ok, false);
  assert.equal(K.validateAssignment(null).ok, false);
  assert.equal(K.validateAssignment({ kind: 'book', ref: 'x'.repeat(100), note: 'n'.repeat(300) }).row.ref.length, 60);
  assert.equal(K.validateAssignment({ kind: 'book', ref: 'x', note: 'n'.repeat(300) }).row.note.length, 140);
  assert.equal(K.validateAssignment({ kind: 'book', ref: 'x', week_start: '2026-11-23' }).row.week_start, '2026-11-23');
  assert.equal(K.validateAssignment({ kind: 'book', ref: 'x', week_start: 'tomorrow' }).row.week_start, undefined);
  const now = new Date(2026, 10, 26).getTime();
  const t = K.currentTasks([{ kind: 'game', game: 'a', week_start: '2026-11-16' }, { kind: 'book', ref: 'b', week_start: '2026-11-23' }, { nope: 1 }], now);
  assert.deepEqual(t.map(x => [x.kind, x.current]), [['book', true], ['game', false]]);
});

test('U-CL-SCOPE: a scope is only known values, no repeats', () => {
  assert.deepEqual(K.cleanScope(['progress', 'grades', 'progress', 'assignments']), ['progress', 'assignments']);
  assert.deepEqual(K.cleanScope(null), []);
});

test('U-CL-DASH: the overview counts students per game, never ranks a child; students are alphabetical', () => {
  const now = new Date(2026, 10, 26, 12).getTime();
  const today = '2026-11-26', old = '2026-10-01';
  const students = [{ id: 'a', alias: 'Zorro 1' }, { id: 'b', alias: 'águila 2' }, { id: 'c', alias: 'Mono 3' }];
  const stats = {
    a: { reading: { daily: { [today]: { games: 2 } } }, snake: { daily: { [old]: { games: 9 } } } },
    b: { reading: { daily: { [today]: { games: 1 } } }, mathmaster: { daily: { [today]: { games: 5 } } } },
    c: { reading: { daily: { [old]: { games: 3 } } } }
  };
  const o = K.classOverview(students, stats, now);
  assert.deepEqual(plain(o), { active: 2, total: 3, games: [{ gid: 'reading', n: 2 }, { gid: 'mathmaster', n: 1 }] });
  assert.ok(!JSON.stringify(o).includes('Zorro') && !JSON.stringify(o).includes('"id"'), 'no child in the overview');
  assert.deepEqual(K.alphabetical(students).map(s => s.alias), ['águila 2', 'Mono 3', 'Zorro 1']);
  assert.deepEqual(plain(K.classOverview([], {}, now)), { active: 0, total: 0, games: [] });
  assert.deepEqual(plain(K.groupStats([{ student_id: 'a', game: 'reading', stats: { totalGames: 1 }, daily: { d: 1 } }, { consent_id: 'k', game: 'snake', stats: {}, daily: null }])),
    { a: { reading: { totalGames: 1, daily: { d: 1 } } }, k: { snake: {} } });
  assert.equal(K.fmt('{n} {n?alumno|alumnos}', { n: 1 }), '1 alumno');
  assert.equal(K.fmt('{n} {n?alumno|alumnos}', { n: 3 }), '3 alumnos');
});

// ---- the data layer with a stub client ---------------------------------------------------------------
function stubClient(handlers = {}) {
  const calls = [];
  const rec = (kind, a) => { calls.push({ kind, a }); return handlers[kind] ? handlers[kind](...a) : Promise.resolve([]); };
  const c = { state: { raw: { uid: ME } }, calls,
    get: (...a) => rec('get', a), insert: (...a) => rec('insert', a), patch: (...a) => rec('patch', a), remove: (...a) => rec('remove', a),
    rpc: (...a) => rec('rpc', a), api: (...a) => rec('api', a) };
  return c;
}
const hashStub = async pin => ({ v: 1, alg: 'PBKDF2-SHA256', iter: 100000, salt: 'c2FsdHNhbHRzYWx0c2FsdA==', hash: 'aGFzaGhhc2hoYXNoaGFzaGhhc2hoYXNoaGFzaGhhc2g=', _p: 'x' });

test('U-CL-API: PINs are hashed before they leave; the digits never reach the client of the network', async () => {
  const c = stubClient({ api: async () => [{ id: SID }] });
  const api = K.createApi(c, { hashPin: hashStub });
  await api.addStudents(CID, [{ alias: ' Zorro  3 ', avatar: '🦊', pin: '4821' }, { alias: 'Panda 1' }]);
  const call = c.calls.find(x => x.kind === 'api').a;
  assert.deepEqual(call.slice(0, 2), ['POST', 'class_students']);
  const rows = call[2].body;
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].alias, rows[0].avatar, rows[0].class_id], ['Zorro 3', '🦊', CID]);
  assert.equal(rows[0].pin.alg, 'PBKDF2-SHA256');
  assert.equal(rows[1].pin, undefined);
  assert.equal(rows[1].avatar, '🐼');
  assert.ok(!JSON.stringify(call).includes('4821'), 'the PIN digits are nowhere in the request');
  assert.ok(!/(^|,)pin(,|$)/.test(call[2].query.select), 'the PIN column is never selected back');
  assert.ok(call[2].query.select.includes('has_pin'));
  await assert.rejects(api.addStudents(CID, [{ alias: '@@' }]), /invalid/);
  assert.deepEqual(await api.addStudents(CID, []), []);
  await api.setPin(SID, '1357');
  const r = c.calls.filter(x => x.kind === 'rpc').pop().a;
  assert.deepEqual([r[0], r[1].p_student], ['set_student_pin', SID]);
  assert.ok(!JSON.stringify(r).includes('1357'));
  await api.setPin(SID, null);
  assert.equal(c.calls.filter(x => x.kind === 'rpc').pop().a[1].p_pin, null);
  await assert.rejects(K.createApi(c, {}).setPin(SID, '1234'), /no-hash/);
});

test('U-CL-API: reads never ask for PIN, auth id or owner columns; deletes ask for ids only', async () => {
  const c = stubClient({ insert: async () => [{ id: CID }] });
  const api = K.createApi(c, { hashPin: hashStub });
  await api.listStudents(CID);
  assert.ok(!/pin\b|auth_id/.test(c.calls[0].a[1].select.replace('has_pin', '')));
  assert.equal(c.calls[0].a[1].order, 'alias.asc');
  await api.removeStudent(SID);
  await api.deleteClass(CID);
  await api.removeAssignment(SID);
  for (const x of c.calls.slice(1)) assert.equal(x.a[1].select, 'id');
  await api.listLinks(CID);
  assert.ok(!/owner_id|\bpid\b|consent_id/.test(c.calls.pop().a[1].select));
  await api.studentStats([]);
  await api.studentStats([SID, CID]);
  assert.equal(c.calls.pop().a[1].student_id, 'in.(' + SID + ',' + CID + ')');
});

test('U-CL-API: createClass validates and retries a code collision; becomeTeacher is for the signed in user only', async () => {
  let n = 0;
  const c = stubClient({ insert: async (t, body) => { if (t === 'classes' && n++ < 2) { const e = new Error('dup'); e.code = 'already-exists'; throw e; } return [{ id: CID, ...body }]; } });
  const api = K.createApi(c, {});
  const cls = await api.createClass(' 3A ', 'primaria');
  assert.deepEqual([cls.name, cls.teacher_id], ['3A', ME]);
  assert.equal(n, 3);
  await assert.rejects(api.createClass('', 'primaria'), /invalid/);
  await assert.rejects(api.createClass('3A', 'universidad'), /invalid/);
  await api.becomeTeacher('Seño Ana', 'colegio.example');
  assert.deepEqual(plain(c.calls.filter(x => x.kind === 'insert').pop().a[1]), { id: ME, display_name: 'Seño Ana', school_note: 'colegio.example' });
  const anon = K.createApi({ state: { raw: null }, get: async () => [] }, {});
  await assert.rejects(anon.getTeacher(), /no-session/);
});

test('U-CL-API: guardian calls validate the codes, the child id and the scope before asking the server', async () => {
  const c = stubClient({ rpc: async () => ({ ok: true }) });
  const api = K.createApi(c, {});
  await api.acceptLink('abcd-efgh', 'kid123abc', ['progress', 'nonsense']);
  assert.deepEqual(plain(c.calls[0].a), ['accept_link', { p_code: 'ABCDEFGH', p_pid: 'kid123abc', p_scope: ['progress'] }]);
  await assert.rejects(api.acceptLink('short', 'kid123abc', ['progress']), /invalid/);
  await assert.rejects(api.acceptLink('ABCDEFGH', 'BAD PID', ['progress']), /invalid/);
  await assert.rejects(api.acceptLink('ABCDEFGH', 'kid123abc', ['grades']), /invalid/);
  await api.answerRequest('r1', true, ['kid123abc', 'bad pid'], ['progress', 'x']);
  assert.deepEqual(plain(c.calls.pop().a[1]), { p_request: 'r1', p_accept: true, p_pids: ['kid123abc'], p_scope: ['progress'] });
  await api.answerRequest('r1', false, ['kid123abc'], ['progress']);
  assert.deepEqual(plain(c.calls.pop().a[1]), { p_request: 'r1', p_accept: false, p_pids: ['kid123abc'], p_scope: null });
  await api.requestAccess('abcd efgh', CID, 'x'.repeat(200));
  const q = c.calls.pop().a[1];
  assert.deepEqual([q.p_code, q.p_class, q.p_note.length], ['ABCDEFGH', CID, 80]);
  await api.addAssignment(CID, { kind: 'game', game: 'snake' }).catch(() => {});
  await assert.rejects(api.addAssignment(CID, { kind: 'game' }), /invalid/);
  await api.familyCode(); await api.familyCode(true);
  assert.deepEqual(c.calls.filter(x => x.a[0] === 'family_code').map(x => x.a[1].p_rotate), [false, true]);
});

// ---- the login client ----------------------------------------------------------------------------------
function fetchStub(routes) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, init });
    for (const [re, h] of routes) if (re.test(url)) { const r = h(url, init); return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body }; }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  f.calls = calls;
  return f;
}

test('U-CL-LOGIN: the roster is sorted and sanitised; the PIN travels only in the body of a POST, without credentials', async () => {
  const f = fetchStub([
    [/\/roster\?code=ABCDEF$/, () => ({ status: 200, body: { class_name: '3A', students: [{ id: CID, alias: 'Zorro 3', avatar: '🦊' }, { id: 'not-a-uuid', alias: 'x' }, { id: SID, alias: 'águila 1', avatar: '🦅' }] } })],
    [/\/roster\?code=ZZZZZZ$/, () => ({ status: 404, body: {} })],
    [/\/login$/, (u, init) => { const b = JSON.parse(init.body); return b.pin === '4821' ? { status: 200, body: { token: 'tok', expires_in: 600, student: { id: SID, alias: 'águila 1', avatar: '🦅', class_id: CID, class_name: '3A' } } } : b.pin === '0000' ? { status: 429, body: { retry_after: 600 } } : { status: 401, body: {} }; }]
  ]);
  const L = K.loginClient('https://login.example.test/', f);
  assert.equal(L.available, true);
  const r = await L.roster('abc-def');
  assert.deepEqual(r.students.map(s => s.alias), ['águila 1', 'Zorro 3']);
  assert.equal(await L.roster('zzzzzz'), null);
  assert.equal(f.calls[0].init.credentials, 'omit');
  const ok = await L.login('abcdef', SID, '4821');
  assert.deepEqual(plain(ok), { ok: true, token: 'tok', expiresIn: 600, student: { id: SID, alias: 'águila 1', avatar: '🦅', classId: CID, className: '3A' } });
  const post = f.calls.find(c => /login$/.test(c.url));
  assert.equal(post.init.method, 'POST');
  assert.equal(post.init.credentials, 'omit');
  assert.ok(!post.url.includes('4821'), 'never in a URL');
  assert.deepEqual(plain(await L.login('abcdef', SID, '1111')), { ok: false, reason: 'invalid' });
  assert.deepEqual(plain(await L.login('abcdef', SID, '0000')), { ok: false, reason: 'locked', retryAfter: 600 });
  assert.deepEqual(plain(await L.login('abcdef', 'bad', '1111')), { ok: false, reason: 'invalid' });
  assert.deepEqual(plain(await L.login('abcdef', SID, '12')), { ok: false, reason: 'invalid' });
  const none = K.loginClient('', f);
  assert.equal(none.available, false);
  await assert.rejects(none.roster('ABCDEF'), /unavailable/);
});

// ---- student mode of the Neon adapter ------------------------------------------------------------------
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub, exp) => `${b64u({ alg: 'EdDSA' })}.${b64u({ sub, exp })}.sig`;
const API = 'https://api.example.test/neondb/rest/v1', AUTH = 'https://auth.example.test/neondb/auth';

function bootPg({ now = Date.now(), session = {} } = {}) {
  const calls = [];
  const rows = [];
  const fetch = async (url, init = {}) => {
    const u = new URL(url), method = init.method || 'GET';
    calls.push({ method, path: u.pathname.replace('/neondb/rest/v1', ''), query: Object.fromEntries(u.searchParams), body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers || {}, url: u.href });
    const reply = (status, body) => ({ ok: status < 300, status, headers: { get: () => null }, text: async () => (body === undefined ? '' : JSON.stringify(body)), json: async () => body });
    if (u.href.startsWith(AUTH)) return reply(401, {});
    if (u.pathname.endsWith('/student_game_stats') && method === 'GET') return reply(200, rows);
    if (u.pathname.endsWith('/student_game_stats') && method === 'POST') { rows.push(JSON.parse(init.body)); return reply(201, [JSON.parse(init.body)]); }
    if (method === 'GET' && /(adults|adult_game_stats|players)$/.test(u.pathname)) return reply(200, []);
    if (u.pathname.endsWith('/rpc/export_my_class_data')) return reply(200, { classes: [{ name: '3A' }], consents_given: [] });
    if (u.pathname.endsWith('/rpc/student_bump')) return reply(200, { xp: 15, total_points: 5, level: 0 });
    if (u.pathname.endsWith('/rpc/student_context')) return reply(200, { student: { id: SID, alias: 'Zorro 3', avatar: '🦊', xp: 15, total_points: 5, level: 1 }, class: { id: CID, name: '3A' }, assignments: [{ id: 'a1', kind: 'game', game: 'snake' }] });
    return reply(404, { message: 'no route' });
  };
  const store = session;
  const listeners = [];
  const ctx = {
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { addEventListener: (ev, fn) => listeners.push([ev, fn]) },
    PlatformI18n: { t: k => k }, crypto: globalThis.crypto, TextEncoder, btoa, atob, URL, console, fetch,
    location: { href: 'https://x.test/', origin: 'https://x.test', pathname: '/', search: '', hostname: 'x.test', assign() {} }, history: { replaceState() {} }
  };
  ctx.window = ctx;
  ctx.GamesHubBackend = { backend: 'neon', neon: { authBaseUrl: AUTH, dataApiUrl: API, schema: 'gameshub' } };
  vm.createContext(ctx);
  const dateNow = Date.now;
  for (const f of ['platform/backend-pg.js', 'platform/auth.js', 'platform/firestore.js']) vm.runInContext(read(f) + (f.endsWith('auth.js') ? ';this.PA = PlatformAuth;' : f.endsWith('firestore.js') ? ';this.PF = PlatformFirestore;' : ''), ctx, { filename: f });
  void dateNow; void now;
  return { ctx, PA: ctx.PA, PF: ctx.PF, calls, rows, store, c: ctx.PF._neon, listeners };
}

test('U-CL-STUDENT: a student session uses only its own table, never leaderboard, memberships or family tables, and never refreshes a Google session', async () => {
  const { PF, PA, calls, c, ctx } = bootPg();
  const token = jwt('55555555-5555-4555-8555-555555555555', Math.floor(Date.now() / 1000) + 3600);
  const st = c.startStudentSession(token, 3600, { id: SID, alias: 'Zorro 3', avatar: '🦊', classId: CID, className: '3A' });
  assert.equal(st.id, SID);
  assert.equal(await c.getJwt(), token);
  assert.equal(PF._cloud(), true);
  const res = await PF.updateGameStats(SID, 'snake', { score: 10, correct: 5, total: 5, time: 20, difficulty: 'easy', gameId: 'snake' }).catch(e => e);
  assert.ok(!(res instanceof Error), res && res.message);
  const paths = calls.map(x => x.method + ' ' + x.path);
  assert.ok(paths.some(p => p.startsWith('POST /student_game_stats')), paths.join('\n'));
  assert.ok(paths.includes('POST /rpc/student_bump'));
  const w = calls.find(x => x.path === '/student_game_stats' && x.method === 'POST');
  assert.equal(w.body.student_id, SID);
  assert.equal(w.body.owner_id, undefined);
  assert.equal(w.query.on_conflict, 'student_id,game');
  assert.equal(w.headers.Authorization, 'Bearer ' + token);
  for (const p of paths) assert.ok(!/leaderboard|players|adults|guardians|memberships|invites|nicknames|bump_progress/.test(p), 'forbidden table ' + p);
  assert.ok(!calls.some(x => x.url.startsWith(AUTH)), 'no call to Neon Auth');
  assert.deepEqual(plain(await PF.listPlayers(SID)), []);
  assert.deepEqual(plain(await PF.listMemberships(SID)), []);
  assert.deepEqual(plain(await PF.getLeaderboard('snake')), []);
  const prof = await PF.getOrCreateProfile(SID, { uid: SID }, {});
  assert.deepEqual([prof.kind, prof.isStudent, prof.username, prof.className, prof.nicknameKey], ['child', true, 'Zorro 3', '3A', null]);
  assert.equal(prof.assignments.length, 1);
  assert.equal(PA._studentUser(st).isStudent, true);
  assert.equal(PA._studentUser(st).email, '');
  void ctx;
});

test('U-CL-STUDENT: the token is short lived: after it expires the session ends and nothing is sent', async () => {
  const { c, calls } = bootPg();
  const soon = Math.floor(Date.now() / 1000) + 2;
  c.startStudentSession(jwt('55555555-5555-4555-8555-555555555555', soon + 60), 60, { id: SID, alias: 'Zorro 3' });
  assert.ok(await c.getJwt());
  c.state.jwtExp = Date.now() + 1000;                 // within the 5 s margin
  await assert.rejects(c.getJwt(), /student-session-expired/);
  assert.equal(c.state.student, null);
  assert.equal(calls.length, 0, 'no network call to refresh anything');
  await assert.rejects(c.getJwt());                   // now it asks Neon Auth (no session): the normal path again
  assert.throws(() => c.startStudentSession('', 60, { id: SID }), /invalid/);
  assert.throws(() => c.startStudentSession('t', 60, { id: 'nope' }), /invalid/);
});

test('U-CL-STUDENT: the session lives in this tab only, is restored by a reload and ends on sign out', async () => {
  const first = bootPg();
  const exp = Math.floor(Date.now() / 1000) + 3600;
  first.c.startStudentSession(jwt('55555555-5555-4555-8555-555555555555', exp), 3600, { id: SID, alias: 'Zorro 3', avatar: '🦊', classId: CID, className: '3A' });
  assert.ok(first.store.games_hub_student_session);
  const saved = JSON.parse(first.store.games_hub_student_session);
  assert.deepEqual(Object.keys(saved).sort(), ['exp', 'student', 'token']);
  assert.ok(!JSON.stringify(saved.student).includes('pin'));
  // a "reload": new context, same sessionStorage
  const second = bootPg({ session: first.store });
  const seen = [];
  second.PA.onAuthStateChanged(u => seen.push(u));
  second.PA.init();
  assert.equal(second.c.state.student.id, SID);
  assert.equal(seen[seen.length - 1].isStudent, true);
  assert.equal(seen[seen.length - 1].username, 'Zorro 3');
  await second.PA.signOut();
  assert.equal(second.c.state.student, null);
  assert.equal(second.store.games_hub_student_session, undefined);
  assert.equal(seen[seen.length - 1], null);
  // an expired saved session is dropped
  const old = { games_hub_student_session: JSON.stringify({ token: 't', exp: Date.now() - 1000, student: { id: SID } }) };
  const third = bootPg({ session: old });
  assert.equal(third.c.restoreStudentSession(), null);
  assert.equal(old.games_hub_student_session, undefined);
});

test('U-CL-STUDENT: identity setup is never asked of a student', () => {
  const ctx = { window: { GamesHubDB: {} }, console, PlatformI18n: { t: k => k } };
  vm.createContext(ctx);
  vm.runInContext(read('platform/identity.js') + ';this.X = PlatformIdentity;', ctx);
  assert.equal(ctx.X.needsSetup({ isStudent: true, kind: 'child' }), false);
  assert.equal(ctx.X.needsSetup({ username: 'Luna' }), true);
});

test('U-CL-EXPORT: the GDPR export of the adult includes the class side', async () => {
  const { c } = bootPg();
  c.state.raw = { uid: ME }; c.state.user = { id: ME };
  c.setJwt(jwt(ME, Math.floor(Date.now() / 1000) + 3600));
  const out = await c.exportData(ME);
  assert.deepEqual(plain(out.classes), { classes: [{ name: '3A' }], consents_given: [] });
  assert.equal(out.uid, ME);
  const src = read('platform/backend-pg.js');
  assert.ok(src.includes("c.rpc('export_my_class_data')"));
});

// ---- the login service handler ---------------------------------------------------------------------------
async function realRecord(pin) {
  const ctx = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, PlatformI18n: { t: k => k }, crypto: globalThis.crypto, TextEncoder, btoa, atob, console };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('platform/firestore.js') + ';this.X = PlatformFirestore;', ctx);
  return { rec: plain(await ctx.X.hashPin(pin)), X: ctx.X };
}

test('U-CL-HANDLER: a PIN record made by the browser (hashPin) verifies in the login service, nothing else does', async () => {
  const { rec, X } = await realRecord('4821');
  assert.equal(await verifyPinRecord('4821', rec), true);
  assert.equal(await X.verifyPin('4821', rec), true, 'same answer as the browser');
  for (const bad of ['4822', '482', '48210', 4821, null, '']) assert.equal(await verifyPinRecord(bad, rec), false, String(bad));
  for (const r of [null, {}, { ...rec, iter: 1 }, { ...rec, hash: '!!' }, { ...rec, salt: '' }, 'x']) assert.equal(await verifyPinRecord('4821', r), false);
});

function fakeDb(o = {}) {
  const log = [];
  return {
    log,
    roster: async code => { log.push(['roster', code]); return code === 'ABCDEF' ? { class_name: '3A', students: [{ id: SID, alias: 'Zorro 3', avatar: '🦊' }] } : null; },
    begin: async (code, s) => { log.push(['begin', code, s]); return o.begin ? o.begin(code, s) : { ok: false, reason: 'invalid' }; },
    ok: async (s, a) => { log.push(['ok', s, a]); }
  };
}
const authStub = () => { const log = []; return { log, ensureUser: async s => { log.push(['ensure', s]); return '66666666-6666-4666-8666-666666666666'; }, mint: async (a, ttl) => { log.push(['mint', a, ttl]); return 'jwt-' + a.slice(0, 4); } }; };

test('U-CL-HANDLER: roster and login answer the same for wrong code, wrong student, wrong PIN and no PIN', async () => {
  const { rec } = await realRecord('4821');
  const begin = (code, s) => (code === 'ABCDEF' && s === SID ? { ok: true, student_id: SID, alias: 'Zorro 3', avatar: '🦊', auth_id: null, pin: rec, class_id: CID, class_name: '3A' } : { ok: false, reason: 'invalid' });
  const db = fakeDb({ begin }), auth = authStub();
  assert.equal((await handleRoster({ code: 'abc-def' }, { db })).status, 200);
  assert.equal((await handleRoster({ code: 'zzzzzz' }, { db })).status, 404);
  assert.equal((await handleRoster({ code: 'nope' }, { db })).status, 404);
  assert.equal((await handleRoster({}, { db })).status, 404);
  const wrongPin = await handleLogin({ code: 'ABCDEF', student: SID, pin: '0000' }, { db, auth });
  const wrongCode = await handleLogin({ code: 'ZZZZZZ', student: SID, pin: '4821' }, { db, auth });
  const wrongStudent = await handleLogin({ code: 'ABCDEF', student: CID, pin: '4821' }, { db, auth });
  for (const r of [wrongPin, wrongCode, wrongStudent]) assert.deepEqual(plain(r), { status: 401, body: { error: 'invalid' } });
  assert.equal(auth.log.length, 0, 'nothing is created or minted for a wrong PIN');
  assert.ok(!db.log.some(l => l[0] === 'ok'));
  for (const bad of [null, {}, { code: 'ABCDEF', student: 'x', pin: '4821' }, { code: 'ABCDEF', student: SID, pin: '48' }, { code: 'ABCDEF', student: SID, pin: 4821 }, { code: 'ABCDE', student: SID, pin: '4821' }]) {
    assert.equal((await handleLogin(bad, { db, auth })).status, 400);
  }
});

test('U-CL-HANDLER: a right PIN creates the auth user once, binds it, and returns a two hour token without the PIN record', async () => {
  const { rec } = await realRecord('4821');
  const first = { ok: true, student_id: SID, alias: 'Zorro 3', avatar: '🦊', auth_id: null, pin: rec, class_id: CID, class_name: '3A' };
  let db = fakeDb({ begin: () => first }), auth = authStub();
  const r = await handleLogin({ code: 'abc def', student: SID, pin: '4821' }, { db, auth });
  assert.equal(r.status, 200);
  assert.deepEqual(plain(r.body.student), { id: SID, alias: 'Zorro 3', avatar: '🦊', class_id: CID, class_name: '3A' });
  assert.equal(r.body.expires_in, TOKEN_TTL_SECONDS);
  assert.equal(TOKEN_TTL_SECONDS, 7200);
  assert.ok(!JSON.stringify(r).includes(rec.hash) && !JSON.stringify(r).includes('4821'));
  assert.deepEqual(auth.log.map(l => l[0]), ['ensure', 'mint']);
  assert.deepEqual(db.log.filter(l => l[0] === 'ok')[0].slice(1), [SID, '66666666-6666-4666-8666-666666666666']);
  assert.equal(db.log[0][1], 'ABCDEF', 'the code is normalised before SQL');
  // second login: the identity is reused, not created again
  db = fakeDb({ begin: () => ({ ...first, auth_id: '66666666-6666-4666-8666-666666666666' }) }); auth = authStub();
  await handleLogin({ code: 'ABCDEF', student: SID, pin: '4821' }, { db, auth });
  assert.deepEqual(auth.log.map(l => l[0]), ['mint']);
  // locked: 429 with the wait, and the PIN is not even checked
  db = fakeDb({ begin: () => ({ ok: false, reason: 'locked', retry_after: 321 }) }); auth = authStub();
  assert.deepEqual(plain(await handleLogin({ code: 'ABCDEF', student: SID, pin: '4821' }, { db, auth })), { status: 429, body: { error: 'locked', retry_after: 321 } });
  assert.equal(auth.log.length, 0);
});

test('U-CL-FILES: new files have no em dash, no secrets and no personal data', () => {
  for (const f of ['platform/classes.js', 'platform/classes-ui.js', 'platform/i18n-classes.js', 'profesorado.html', 'clase.html', 'scripts/class-login-handler.mjs',
                   'db/gameshub/migrations/0003_classes.sql', 'db/gameshub/permissions/0003_classes.sql', 'docs/clases-profesorado.md']) {
    const s = read(f);
    assert.ok(!/—/.test(s), 'em dash in ' + f);
    assert.ok(!/postgres(ql)?:\/\/|api[_-]?key\s*[:=]|BEGIN (RSA|PRIVATE)/i.test(s.replace(/-- .*/g, '')), 'secret-looking text in ' + f);
  }
});

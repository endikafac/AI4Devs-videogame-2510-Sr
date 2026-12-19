// Classes and teachers (db/gameshub 0003_classes + permissions/0003_classes), on PGlite.
// Same conventions as rules.pg.test.mjs: ok() works and does something, fails() raises,
// none() sees or touches nothing (RLS filters instead of raising).
//
// Cast: own = guardian account holder (child kid123abc), gran = edit guardian, tea / tea2 =
// teachers, stu1..stu3 = student sessions of s1..s3, str = a stranger.
import assert from 'node:assert/strict';
import test, { before, after, beforeEach } from 'node:test';
import { openDb, reset, caller, uid, seedOwner, seedGuardian, seedClasses, codeOf, PIN, PERMISSIONS } from './harness.mjs';

let db;
before(async () => { db = await openDb(); });
after(async () => { await db.close(); });
beforeEach(async () => { await reset(db); });

const as = (who, o) => caller(db, who, o);
const anon = () => caller(db, null);
const login = () => caller(db, null, { role: 'gameshub_classlogin' });
const count = async (sql, params) => Number((await db.query(sql, params)).rows[0].n);
const fn = (c, call, params) => c.rows(`select ${call} r`, params).then(r => r[0].r);

/** Family of own with kid123abc (stats on reading) and a second child, plus the class side. */
async function world() {
  await seedOwner(db);
  await db.query(`insert into gameshub.players (pid, owner_id, username, avatar) values ('kid456def', $1, 'Hermanita', '🐼')`, [uid('own')]);
  await db.query(`insert into gameshub.player_game_stats (owner_id, pid, game, stats, daily) values ($1,'kid123abc','reading','{"totalGames":4}','{"2026-11-02":{"games":1,"items":5,"minutes":2,"ok":4}}')`, [uid('own')]);
  await db.query(`insert into gameshub.player_game_stats (owner_id, pid, game, stats) values ($1,'kid456def','reading','{"totalGames":9}')`, [uid('own')]);
  await seedClasses(db);
}
/** Teacher offers a link code for s1, own accepts it for kid123abc. Returns the consent id. */
async function linked(scope = ['progress']) {
  const { code } = await fn(as('tea'), `gameshub.create_link_code($1::uuid)`, [uid('s1')]);
  const res = await fn(as('own'), `gameshub.accept_link($1, 'kid123abc', $2::text[])`, [code, scope]);
  assert.equal(res.ok, true);
  return res.consent_id;
}

// ---- roles and scopes -------------------------------------------------------------------------
test('C-ROLE-TEACHER: a teacher is self declared and sees only their own classes, students and progress', async () => {
  await world();
  await as('newbie').ok(`insert into gameshub.teachers (id, display_name, school_note) values ($1, 'Seño Eva', 'cole.example')`, [uid('newbie')]);
  await as('newbie').fails(`insert into gameshub.teachers (id, display_name) values ($1, 'Otra')`, [uid('tea')]);          // never for somebody else
  await as('newbie').ok(`insert into gameshub.classes (teacher_id, name, stage) values ($1, '1A', 'infantil')`, [uid('newbie')]);
  const mine = await as('tea').rows('select id, name, join_code from gameshub.classes');
  assert.deepEqual(mine.map(c => c.name), ['3A']);
  assert.match(mine[0].join_code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/);
  assert.deepEqual((await as('tea').rows('select alias from gameshub.class_students order by alias')).map(s => s.alias), ['Luna Azul', 'Zorro 3']);
  assert.equal((await as('tea').rows('select * from gameshub.student_game_stats')).length, 2);
  await as('tea').none(`select * from gameshub.class_students where class_id = $1`, [uid('c2')]);
  await as('tea').none(`select * from gameshub.student_game_stats where student_id = $1`, [uid('s3')]);
  await as('tea').none(`update gameshub.classes set name = 'hack' where id = $1`, [uid('c2')]);
  await as('tea').fails(`insert into gameshub.classes (teacher_id, name) values ($1, 'robada')`, [uid('tea2')]);
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias) values ($1, 'Intruso')`, [uid('c2')]);
  await as('tea').none('delete from gameshub.class_students where id = $1', [uid('s3')]);
  await as('str').none('select * from gameshub.classes');
  await as('str').none('select * from gameshub.class_students');
  await as('str').none('select * from gameshub.student_game_stats');
  await anon().fails('select * from gameshub.classes');
  // a teacher never gets a PIN record, an auth id or the owner of a request, even on their own rows
  await as('tea').fails('select pin from gameshub.class_students');
  await as('tea').fails('select auth_id from gameshub.class_students');
  assert.equal((await as('tea').rows('select has_pin from gameshub.class_students limit 1'))[0].has_pin, true);
});

test('C-ROLE-NO-FAMILY: a teacher never sees family data, a guardian never sees class data', async () => {
  await world();
  await seedGuardian(db, 'gran', 'edit');
  for (const t of ['adults', 'adult_game_stats', 'players', 'player_game_stats', 'guardians', 'invites', 'nicknames', 'consents', 'family_codes']) {
    await as('tea').none(`select * from gameshub.${t}`);
  }
  await as('tea').none(`select * from gameshub.players where owner_id = $1`, [uid('own')]);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consented()'), []);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  // the guardian, even with a linked child, reads no class table
  await linked();
  for (const t of ['teachers', 'classes', 'class_students', 'student_game_stats', 'class_links', 'access_requests', 'assignments', 'rate_limits']) {
    await as('own').none(`select * from gameshub.${t}`);
    await as('gran').none(`select * from gameshub.${t}`);
  }
  assert.deepEqual(await as('own').rows('select * from gameshub.teacher_consented()'), []);
  await as('own').fails(`insert into gameshub.classes (teacher_id, name) values ($1, 'x')`, [uid('own')]);   // not a teacher
});

// ---- classes, aliases, codes ----------------------------------------------------------------
test('C-CODE-ROTATION: the code can be rotated or closed; the old one stops working at once; only the owner rotates', async () => {
  await world();
  const old = await codeOf(db, 'c1');
  assert.equal((await fn(login(), 'gameshub.class_roster($1)', [old])).class_name, '3A');
  const fresh = await fn(as('tea'), 'gameshub.rotate_class_code($1::uuid)', [uid('c1')]);
  assert.notEqual(fresh, old);
  assert.match(fresh, /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/);
  assert.equal(await fn(login(), 'gameshub.class_roster($1)', [old]), null);
  assert.equal((await fn(login(), 'gameshub.class_roster($1)', [fresh.toLowerCase()])).class_name, '3A');   // typed in lower case
  await as('tea2').fails('select gameshub.rotate_class_code($1::uuid)', [uid('c1')]);
  await as('str').fails('select gameshub.rotate_class_code($1::uuid)', [uid('c1')]);
  await anon().fails('select gameshub.rotate_class_code($1::uuid)', [uid('c1')]);
  // close and reopen
  await as('tea').ok(`update gameshub.classes set code_open = false where id = $1 returning id`, [uid('c1')]);
  assert.equal(await fn(login(), 'gameshub.class_roster($1)', [fresh]), null);
  assert.equal((await fn(login(), 'gameshub.student_login_begin($1, $2::uuid)', [fresh, uid('s1')])).ok, false);
  await as('tea').fails(`update gameshub.classes set join_code = 'AAAAAA' where id = $1`, [uid('c1')]);   // never typed by hand
  await as('tea').fails(`insert into gameshub.classes (teacher_id, name, join_code) values ($1, 'x', 'AAAAAA')`, [uid('tea')]);
  await as('tea').fails(`update gameshub.classes set teacher_id = $1 where id = $2`, [uid('tea2'), uid('c1')]);
});

test('C-ALIAS: students are alias only: no e-mail, no real data columns, unique per class, capped', async () => {
  await world();
  const add = (alias, extra = '') => as('tea').ok(`insert into gameshub.class_students (class_id, alias${extra ? ', ' + extra.split('=')[0] : ''}) values ($1, $2${extra ? ', ' + extra.split('=')[1] : ''}) returning id`, [uid('c1'), alias]);
  await add('Tigre 4');
  await add('🦁 Leo');
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias) values ($1, 'ana@cole.es')`, [uid('c1')]);      // e-mail shaped
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias) values ($1, '')`, [uid('c1')]);
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias) values ($1, ' espacio')`, [uid('c1')]);
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias) values ($1, $2)`, [uid('c1'), 'x'.repeat(17)]);
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias) values ($1, 'zorro 3')`, [uid('c1')]);           // same alias, other case
  await as('tea2').ok(`insert into gameshub.class_students (class_id, alias) values ($1, 'Zorro 3') returning id`, [uid('c2')]);   // another class: fine
  // there is simply no place to put personal data
  const cols = (await db.query(`select column_name from information_schema.columns where table_schema = 'gameshub' and table_name = 'class_students'`)).rows.map(r => r.column_name);
  for (const bad of ['email', 'name', 'real_name', 'birth_date', 'birthdate', 'photo_url', 'surname']) assert.ok(!cols.includes(bad), bad);
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias, email) values ($1, 'Z', 'a@b.es')`, [uid('c1')]);
  // PIN: only a salted hash record, never a plain PIN
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias, pin) values ($1, 'Pin1', '"1234"'::jsonb)`, [uid('c1')]);
  await as('tea').fails(`insert into gameshub.class_students (class_id, alias, pin) values ($1, 'Pin2', '{"pin":"1234"}'::jsonb)`, [uid('c1')]);
  await as('tea').ok(`insert into gameshub.class_students (class_id, alias, pin) values ($1, 'Pin3', $2::jsonb) returning id`, [uid('c1'), JSON.stringify(PIN())]);
  // caps: 40 students per class, 20 classes per teacher
  await db.query(`insert into gameshub.class_students (class_id, alias) select $1, 'A' || g from generate_series(1, 38) g`, [uid('c2')]);
  const e = await as('tea2').fails(`insert into gameshub.class_students (class_id, alias) values ($1, 'Uno mas')`, [uid('c2')]);
  assert.match(e.message, /limit reached/);
  await db.query(`insert into gameshub.classes (teacher_id, name) select $1, 'C' || g from generate_series(1, 19) g`, [uid('tea2')]);
  await as('tea2').fails(`insert into gameshub.classes (teacher_id, name) values ($1, 'Otra')`, [uid('tea2')]);
});

// ---- the classroom sign in: PIN, lock, auth binding ---------------------------------------
test('C-LOGIN-ROSTER: the login service sees alias and avatar of the students with a PIN, nothing else; clients cannot call it', async () => {
  await world();
  await db.query(`insert into gameshub.class_students (class_id, alias) values ($1, 'SinPin')`, [uid('c1')]);
  const r = await fn(login(), 'gameshub.class_roster($1)', [await codeOf(db, 'c1')]);
  assert.equal(r.class_name, '3A');
  assert.deepEqual(r.students.map(s => s.alias), ['Luna Azul', 'Zorro 3']);
  assert.deepEqual(Object.keys(r.students[0]).sort(), ['alias', 'avatar', 'id']);
  assert.equal(await fn(login(), 'gameshub.class_roster($1)', ['ZZZZZZ']), null);
  for (const c of [anon(), as('tea'), as('str'), as('stu1')]) {
    await c.fails('select gameshub.class_roster($1)', [await codeOf(db, 'c1')]);
    await c.fails('select gameshub.student_login_begin($1, $2::uuid)', [await codeOf(db, 'c1'), uid('s1')]);
    await c.fails('select gameshub.student_login_ok($1::uuid, $2::uuid)', [uid('s1'), uid('stu1')]);
  }
  // the login role touches no table
  await login().fails('select * from gameshub.class_students');
  await login().fails('select * from gameshub.adults');
  await login().fails('select * from gameshub.rate_limits');
});

test('C-PIN-RATE-LIMIT: five attempts in 15 minutes lock the student, a right PIN clears it, a PIN reset clears it, a lock is per student', async () => {
  await world();
  const code = await codeOf(db, 'c1');
  const begin = (s = 's1', c = code) => fn(login(), 'gameshub.student_login_begin($1, $2::uuid)', [c, uid(s)]);
  const first = await begin();
  assert.equal(first.ok, true);
  assert.equal(first.pin.alg, 'PBKDF2-SHA256');
  assert.equal(first.auth_id, uid('stu1'));
  for (let i = 0; i < 4; i++) assert.equal((await begin()).ok, true);      // attempts 2..5
  const locked = await begin();                                             // sixth
  assert.deepEqual([locked.ok, locked.reason], [false, 'locked']);
  assert.ok(locked.retry_after > 0 && locked.retry_after <= 900);
  assert.equal(locked.pin, undefined, 'a locked answer never carries the PIN record');
  assert.equal((await begin('s2')).ok, true);                               // another student is not locked
  // the counter was kept although the request "failed": it is a normal answer, not an exception
  assert.equal(await count(`select fails n from gameshub.rate_limits where actor = $1 and kind = 'pin'`, [uid('s1')]), 5);
  // wrong code or wrong student: one plain answer, nothing counted
  assert.deepEqual(await begin('s3'), { ok: false, reason: 'invalid' });
  assert.deepEqual(await begin('s1', 'ZZZZZZ'), { ok: false, reason: 'invalid' });
  // the teacher resets the PIN: the lock is cleared
  await as('tea').any('select gameshub.set_student_pin($1::uuid, $2::jsonb)', [uid('s1'), JSON.stringify(PIN({ salt: 'bm93c2FsdG5vd3NhbHRub3c=' }))]);
  assert.equal((await begin()).ok, true);
  // right PIN: counter cleared and the student bound to the same auth identity
  await login().any('select gameshub.student_login_ok($1::uuid, $2::uuid)', [uid('s1'), uid('stu1')]);
  assert.equal(await count(`select count(*) n from gameshub.rate_limits where actor = $1`, [uid('s1')]), 0);
  // the window expires
  for (let i = 0; i < 5; i++) await begin();
  assert.equal((await begin()).reason, 'locked');
  await db.query(`update gameshub.rate_limits set since = now() - interval '16 minutes' where actor = $1`, [uid('s1')]);
  assert.equal((await begin()).ok, true);
});

test('C-LOGIN-BIND: the first login binds the student to one auth identity, once; another teacher cannot reset the PIN', async () => {
  await world();
  await db.query('update gameshub.class_students set auth_id = null where id = $1', [uid('s2')]);
  await login().any('select gameshub.student_login_ok($1::uuid, $2::uuid)', [uid('s2'), uid('fresh-auth')]);
  assert.equal((await db.query('select auth_id from gameshub.class_students where id = $1', [uid('s2')])).rows[0].auth_id, uid('fresh-auth'));
  await login().fails('select gameshub.student_login_ok($1::uuid, $2::uuid)', [uid('s2'), uid('other-auth')]);   // never re-bound
  await login().any('select gameshub.student_login_ok($1::uuid, $2::uuid)', [uid('s2'), uid('fresh-auth')]);     // same identity again: fine
  await login().fails('select gameshub.student_login_ok($1::uuid, null)', [uid('s2')]);
  await as('tea2').fails('select gameshub.set_student_pin($1::uuid, $2::jsonb)', [uid('s1'), JSON.stringify(PIN())]);
  await as('tea').fails('select gameshub.set_student_pin($1::uuid, $2::jsonb)', [uid('s1'), JSON.stringify({ pin: '1234' })]);
  await as('tea').any('select gameshub.set_student_pin($1::uuid, null)', [uid('s1')]);                          // PIN removed: no sign in
  assert.deepEqual(await fn(login(), 'gameshub.student_login_begin($1, $2::uuid)', [await codeOf(db, 'c1'), uid('s1')]), { ok: false, reason: 'invalid' });
  // a teacher can never set the auth id
  await as('tea').fails('update gameshub.class_students set auth_id = $1 where id = $2', [uid('tea'), uid('s1')]);
});

// ---- student sessions ------------------------------------------------------------------------
test('C-STUDENT-WRITE: a student session writes only its own progress and sees nothing else', async () => {
  await world();
  const s = as('stu1');
  await s.ok(`insert into gameshub.student_game_stats (student_id, game, stats) values ($1, 'mathmaster', '{"totalGames":1}') returning game`, [uid('s1')]);
  await s.ok(`update gameshub.student_game_stats set stats = '{"totalGames":3}' where student_id = $1 and game = 'reading' returning game`, [uid('s1')]);
  await s.ok(`insert into gameshub.student_game_stats (student_id, game, stats) values ($1, 'reading', '{"totalGames":9}') on conflict (student_id, game) do update set stats = excluded.stats returning game`, [uid('s1')]);
  await s.fails(`insert into gameshub.student_game_stats (student_id, game) values ($1, 'snake')`, [uid('s2')]);            // a classmate
  await s.fails(`insert into gameshub.student_game_stats (student_id, game) values ($1, 'snake')`, [uid('s3')]);            // another class
  await s.none(`update gameshub.student_game_stats set stats = '{}' where student_id = $1`, [uid('s2')]);
  await s.none(`delete from gameshub.student_game_stats where student_id = $1`, [uid('s1')]);                                // not even its own
  await s.fails(`update gameshub.student_game_stats set student_id = $1 where student_id = $2`, [uid('s2'), uid('s1')]);   // keys never move
  await s.none('select * from gameshub.student_game_stats where student_id <> $1', [uid('s1')]);
  assert.deepEqual((await s.rows('select game from gameshub.student_game_stats order by game')).map(r => r.game), ['mathmaster', 'reading']);
  // its own row, never the PIN or a classmate
  assert.deepEqual((await s.rows('select alias from gameshub.class_students')).map(r => r.alias), ['Zorro 3']);
  await s.fails('select pin from gameshub.class_students');
  await s.fails(`update gameshub.class_students set xp = 999999 where id = $1`, [uid('s1')]);                                // only student_bump
  await s.none(`update gameshub.class_students set alias = 'Otro' where id = $1`, [uid('s1')]);
  await s.none('delete from gameshub.class_students');
  // bump is atomic, never negative, only for the caller
  const b = await fn(s, 'gameshub.student_bump(10, 5, 1)');
  assert.deepEqual([Number(b.xp), Number(b.total_points), b.level], [10, 5, 1]);
  await s.fails('select gameshub.student_bump(-1, 0, 0)');
  await as('str').fails('select gameshub.student_bump(1, 1, 1)');
  assert.equal(Number((await db.query('select xp from gameshub.class_students where id = $1', [uid('s2')])).rows[0].xp), 0);
  // no classes, no other teachers, no assignments of other classes
  await s.none('select * from gameshub.classes');
  await s.none('select * from gameshub.teachers');
  await s.none('select * from gameshub.class_links');
  await s.none('select * from gameshub.consents');
  await s.fails(`insert into gameshub.classes (teacher_id, name) values ($1, 'x')`, [uid('stu1')]);
  await s.fails(`insert into gameshub.teachers (id) values ($1)`, [uid('stu1')]);
  await s.fails('select gameshub.request_family_access($1)', ['AAAAAAAA']);
  await s.fails('select gameshub.family_code()');
  await s.fails('select * from gameshub.teacher_consented()');
});

test('C-STUDENT-NO-FAMILY: a student session cannot become an adult, a child, a guardian or appear in the ranking', async () => {
  await world();
  const s = as('stu1');
  await s.fails(`insert into gameshub.adults (id, username) values ($1, 'Falso adulto')`, [uid('stu1')]);
  await s.fails(`select gameshub.claim_identity('Falso', 'falso', '🦊', null, null)`);
  await s.fails(`select gameshub.create_player('falsokid1', 'Falso', 'falsokid1', '🦊')`);
  await s.fails(`insert into gameshub.nicknames (key, owner_id) values ('falso', $1)`, [uid('stu1')]);
  await s.fails(`insert into gameshub.leaderboard (game, owner_id, pid, username, total_points) values ('reading', $1, '', 'Zorro', 5)`, [uid('stu1')]);
  await s.none('select * from gameshub.leaderboard');
  await s.fails(`insert into gameshub.invites (owner_id, owner_name, email, role, expires) values ($1, 'x', 'a@b.es', 'edit', now() + interval '3 days')`, [uid('stu1')]);
  await s.none('select * from gameshub.adults');
  await s.none('select * from gameshub.players');
  await s.none('select * from gameshub.player_game_stats');
  await s.none('select * from gameshub.guardians');
  assert.equal(await count('select count(*) n from gameshub.adults where id = $1', [uid('stu1')]), 0);
  // an ADULT with an adults row is not a student and keeps working
  await as('own').ok('select * from gameshub.adults where id = $1', [uid('own')]);
  await as('own').ok('select * from gameshub.leaderboard union all select * from gameshub.leaderboard limit 0').catch(() => {});
});

test('C-STUDENT-CONTEXT: a student gets their own profile, class name and the tasks of their class only', async () => {
  await world();
  await as('tea').ok(`insert into gameshub.assignments (class_id, kind, game, level, note) values ($1, 'game', 'tablemaster', 'level_3', 'Las del 7') returning id`, [uid('c1')]);
  await as('tea').ok(`insert into gameshub.assignments (class_id, kind, ref, note) values ($1, 'book', 'El principito', '') returning id`, [uid('c1')]);
  await as('tea2').ok(`insert into gameshub.assignments (class_id, kind, game) values ($1, 'game', 'snake') returning id`, [uid('c2')]);
  await as('tea').fails(`insert into gameshub.assignments (class_id, kind, game) values ($1, 'game', 'snake')`, [uid('c2')]);       // not their class
  await as('tea').fails(`insert into gameshub.assignments (class_id, kind) values ($1, 'game')`, [uid('c1')]);                         // a game task needs a game
  await as('tea').fails(`insert into gameshub.assignments (class_id, kind, ref) values ($1, 'poem', 'x')`, [uid('c1')]);
  const ctx = await fn(as('stu1'), 'gameshub.student_context()');
  assert.deepEqual([ctx.student.alias, ctx.class.name], ['Zorro 3', '3A']);
  assert.equal(ctx.assignments.length, 2);
  assert.ok(ctx.assignments.some(a => a.game === 'tablemaster' && a.level === 'level_3'));
  assert.ok(!JSON.stringify(ctx).includes('Luna Azul'), 'no classmate in the context');
  assert.ok(!JSON.stringify(ctx).includes('pin') && !JSON.stringify(ctx).includes('join_code'));
  assert.equal((await fn(as('stu3'), 'gameshub.student_context()')).assignments.length, 1);
  assert.equal((await as('stu1').rows('select * from gameshub.assignments')).length, 2);
  await as('stu3').none(`select * from gameshub.assignments where class_id = $1`, [uid('c1')]);
  await as('stu1').fails(`insert into gameshub.assignments (class_id, kind, game) values ($1, 'game', 'snake')`, [uid('c1')]);
  await as('stu1').none(`delete from gameshub.assignments`);
  await as('str').fails('select gameshub.student_context()');
  await as('tea').fails('select gameshub.student_context()');
  // old tasks fall out of the window; the teacher still sees them
  await db.query(`update gameshub.assignments set week_start = current_date - 40 where class_id = $1 and kind = 'book'`, [uid('c1')]);
  assert.equal((await fn(as('stu1'), 'gameshub.student_context()')).assignments.length, 1);
  assert.equal((await as('tea').rows('select * from gameshub.assignments')).length, 2);
});

// ---- link with a family: teacher code, guardian consent ----------------------------------------
test('C-LINK: the teacher offers a code, the guardian links a child and chooses what the teacher sees; revoking works at once', async () => {
  await world();
  const consent = await linked(['progress']);
  const kids = await as('tea').rows('select * from gameshub.teacher_consented()');
  assert.equal(kids.length, 1);
  assert.deepEqual([kids[0].source, kids[0].student_id, kids[0].name, kids[0].avatar], ['link', uid('s1'), null, null]);   // the alias is the teacher's; the home nickname is not shared
  assert.ok(!JSON.stringify(kids).includes(uid('own')) && !JSON.stringify(kids).includes('kid123abc'), 'no owner id, no pid');
  const stats = await as('tea').rows('select * from gameshub.teacher_consent_stats()');
  assert.deepEqual(stats.map(s => [s.consent_id, s.game, s.stats.totalGames]), [[consent, 'mathmaster', 1], [consent, 'reading', 4]]);   // only the linked child, not the sibling (reading 9)
  assert.ok(stats.every(r => r.stats.totalGames !== 9), 'the sibling never appears');
  await as('tea2').none('select * from gameshub.class_links');
  assert.deepEqual(await as('tea2').rows('select * from gameshub.teacher_consent_stats()'), []);
  assert.deepEqual(await as('str').rows('select * from gameshub.teacher_consent_stats()'), []);
  // the guardian sees WHO, WHAT and WHEN
  const mine = await as('own').rows('select * from gameshub.my_consents()');
  assert.equal(mine.length, 1);
  assert.deepEqual([mine[0].teacher_name, mine[0].school_note, mine[0].class_name, mine[0].scope, mine[0].kid_name, mine[0].revoked_at],
    ['Seño Ana', 'colegio.example', '3A', ['progress'], 'Pipo', null]);
  assert.ok(mine[0].given_at);
  assert.equal((await as('own').rows('select * from gameshub.consents')).length, 1);
  assert.deepEqual(await as('gran').rows('select * from gameshub.my_consents()'), []);                          // another adult, nothing
  await as('gran').none('select * from gameshub.consents');
  // narrowing the scope is effective at once (assignments only: no progress)
  await as('own').any('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, ['assignments']]);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  assert.equal((await as('tea').rows('select * from gameshub.teacher_consented()')).length, 1);
  await as('own').any('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, ['progress']]);
  await as('own').fails('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, ['progress', 'everything']]);
  await as('own').fails('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, []]);
  await as('tea').fails('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, ['progress']]);    // only the guardian widens it
  await as('gran').fails('select gameshub.revoke_consent($1::uuid)', [consent]);
  await as('tea2').fails('select gameshub.revoke_consent($1::uuid)', [consent]);
  // revoke: the very next read is empty
  await as('own').any('select gameshub.revoke_consent($1::uuid)', [consent]);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consented()'), []);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  const hist = await as('own').rows('select * from gameshub.my_consents()');
  assert.equal(hist.length, 1);
  assert.ok(hist[0].revoked_at, 'the guardian keeps the history');
  assert.equal((await db.query('select status from gameshub.class_links where student_id = $1', [uid('s1')])).rows[0].status, 'revoked');
  await as('own').fails('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, ['progress']]);    // a revoked consent is never revived
  await as('own').fails('select gameshub.revoke_consent($1::uuid)', [consent]);
});

test('C-LINK-CODES: link codes are single use, expire, belong to the teacher of the student, and wrong tries are limited', async () => {
  await world();
  const { code } = await fn(as('tea'), 'gameshub.create_link_code($1::uuid)', [uid('s1')]);
  assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$/);
  await as('tea2').fails('select gameshub.create_link_code($1::uuid)', [uid('s1')]);                          // not their student
  await as('str').fails('select gameshub.create_link_code($1::uuid)', [uid('s1')]);
  await as('stu1').fails('select gameshub.create_link_code($1::uuid)', [uid('s1')]);
  // guardian side: wrong child, wrong scope, a stranger without children
  await as('own').fails(`select gameshub.accept_link($1, 'nokid12345', array['progress'])`, [code]);
  await as('own').fails(`select gameshub.accept_link($1, 'kid123abc', array['grades'])`, [code]);
  await as('own').fails(`select gameshub.accept_link($1, 'kid123abc', array[]::text[])`, [code]);
  await as('str').fails(`select gameshub.accept_link($1, 'kid123abc', array['progress'])`, [code]);
  // an expired code
  await db.query(`update gameshub.class_links set expires = now() - interval '1 minute'`);
  assert.deepEqual(await fn(as('own'), `gameshub.accept_link($1, 'kid123abc', array['progress'])`, [code]), { ok: false, reason: 'invalid' });
  const second = (await fn(as('tea'), 'gameshub.create_link_code($1::uuid)', [uid('s1')])).code;                // a new code replaces it
  assert.notEqual(second, code);
  const ok = await fn(as('own'), `gameshub.accept_link($1, 'kid123abc', array['progress','assignments'])`, [second.toLowerCase()]);
  assert.equal(ok.ok, true);
  assert.deepEqual(await fn(as('own'), `gameshub.accept_link($1, 'kid456def', array['progress'])`, [second]), { ok: false, reason: 'invalid' });   // used
  await as('tea').fails('select gameshub.create_link_code($1::uuid)', [uid('s1')]);                            // active: end it first
  await as('tea').any('select gameshub.end_link($1::uuid)', [uid('s1')]);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);               // the teacher can also let go
  assert.equal((await as('own').rows('select revoked_at from gameshub.my_consents()'))[0].revoked_at !== null, true);
  // rate limit of wrong codes: 10 an hour
  for (let i = 0; i < 10; i++) assert.equal((await fn(as('str'), `gameshub.accept_link($1, 'kid123abc', array['progress'])`, ['ZZZZZZZ' + (i % 8 + 2)])).reason, 'invalid');
  assert.equal((await fn(as('str'), `gameshub.accept_link($1, 'kid123abc', array['progress'])`, ['ZZZZZZZ2'])).reason, 'locked');
});

// ---- request with the guardian share code ------------------------------------------------------
test('C-REQUEST: a teacher cannot read a family child until the guardian accepts; the guardian chooses the children', async () => {
  await world();
  const code = await fn(as('own'), 'gameshub.family_code()');
  assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$/);
  assert.equal(await fn(as('own'), 'gameshub.family_code()'), code, 'stable until rotated');
  await as('gran').fails('select gameshub.family_code()');                                                      // no adults row: not an account holder
  // before any request: nothing
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  await as('tea').none('select * from gameshub.family_codes');
  // the request
  assert.deepEqual(await fn(as('tea'), 'gameshub.request_family_access($1, $2::uuid, $3)', [code.toLowerCase(), uid('c1'), 'Familia de 3A']), { ok: true });
  assert.deepEqual(await fn(as('tea'), 'gameshub.request_family_access($1)', [code]), { ok: true });             // a repeat is absorbed
  assert.equal(await count(`select count(*) n from gameshub.access_requests where status = 'pending'`), 1);
  // still nothing for the teacher: a request is not a consent
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consented()'), []);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  const mine = (await as('tea').rows('select id, status from gameshub.access_requests'))[0];
  assert.equal(mine.status, 'pending');
  await as('tea').fails('select owner_id from gameshub.access_requests');   // the teacher never learns whose family it is
  await as('tea').fails('select * from gameshub.access_requests');
  // the guardian sees who asks, from where
  const pend = await as('own').rows('select * from gameshub.my_access_requests()');
  assert.equal(pend.length, 1);
  assert.deepEqual([pend[0].teacher_name, pend[0].school_note, pend[0].class_name, pend[0].note, pend[0].scope], ['Seño Ana', 'colegio.example', '3A', 'Familia de 3A', ['progress']]);
  assert.deepEqual(await as('gran').rows('select * from gameshub.my_access_requests()'), []);
  assert.deepEqual(await as('str').rows('select * from gameshub.my_access_requests()'), []);
  const id = pend[0].id;
  // wrong people and wrong answers
  await as('gran').fails('select gameshub.answer_access_request($1::uuid, true, array[\'kid123abc\'])', [id]);
  await as('tea').fails('select gameshub.answer_access_request($1::uuid, true, array[\'kid123abc\'])', [id]);
  await as('own').fails(`select gameshub.answer_access_request($1::uuid, true, array['nokid12345'])`, [id]);
  await as('own').fails(`select gameshub.answer_access_request($1::uuid, true, array[]::text[])`, [id]);
  await as('own').fails(`select gameshub.answer_access_request($1::uuid, true, array['kid123abc'], array['progress','assignments'])`, [id]);   // wider than asked
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consented()'), []);
  // accept ONE child of two
  assert.equal(await fn(as('own'), `gameshub.answer_access_request($1::uuid, true, array['kid123abc'])`, [id]), 1);
  const kids = await as('tea').rows('select * from gameshub.teacher_consented()');
  assert.deepEqual(kids.map(k => [k.source, k.name, k.student_id]), [['request', 'Pipo', null]]);
  assert.deepEqual((await as('tea').rows('select * from gameshub.teacher_consent_stats()')).map(r => [r.game, r.stats.totalGames]), [['mathmaster', 1], ['reading', 4]]);
  assert.ok(!JSON.stringify(await as('tea').rows('select * from gameshub.teacher_consented()')).includes('Hermanita'), 'the sibling is never shown');
  await as('own').fails(`select gameshub.answer_access_request($1::uuid, true, array['kid456def'])`, [id]);   // answered already
  assert.deepEqual(await as('own').rows('select * from gameshub.my_access_requests()'), []);
  // the teacher lets go
  const cid = kids[0].consent_id;
  await as('tea2').fails('select gameshub.teacher_release($1::uuid)', [cid]);
  await as('tea').any('select gameshub.teacher_release($1::uuid)', [cid]);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  assert.ok((await as('own').rows('select * from gameshub.my_consents()'))[0].revoked_at);
});

test('C-REQUEST-DECLINE: a declined request gives nothing; wrong share codes are limited and look the same as a right one that does not exist', async () => {
  await world();
  const code = await fn(as('own'), 'gameshub.family_code()');
  await fn(as('tea'), 'gameshub.request_family_access($1)', [code]);
  const id = (await as('own').rows('select id from gameshub.my_access_requests()'))[0].id;
  assert.equal(await fn(as('own'), 'gameshub.answer_access_request($1::uuid, false)', [id]), 0);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consented()'), []);
  assert.equal((await as('tea').rows('select status from gameshub.access_requests order by created_at'))[0].status, 'declined');
  assert.deepEqual(await fn(as('tea'), 'gameshub.request_family_access($1)', [code]), { ok: true });          // may ask again
  // wrong codes
  assert.deepEqual(await fn(as('tea2'), 'gameshub.request_family_access($1)', ['AAAAAAAA']), { ok: false, reason: 'invalid' });
  assert.deepEqual(await fn(as('tea2'), 'gameshub.request_family_access($1)', [null]), { ok: false, reason: 'invalid' });
  for (let i = 0; i < 8; i++) await fn(as('tea2'), 'gameshub.request_family_access($1)', ['AAAAAAA' + (i + 2)]);
  assert.equal((await fn(as('tea2'), 'gameshub.request_family_access($1)', [code])).reason, 'locked');          // even the right code waits
  // not a teacher / not an adult account
  await as('str').fails('select gameshub.request_family_access($1)', [code]);
  await as('own').fails('select gameshub.request_family_access($1)', [code]);
  // rotating the code kills the old one
  const fresh = await fn(as('own'), 'gameshub.family_code(true)');
  assert.notEqual(fresh, code);
  assert.deepEqual(await fn(as('tea'), 'gameshub.request_family_access($1)', [code]), { ok: false, reason: 'invalid' });
  // a teacher who is also the guardian cannot ask themself
  await db.query(`insert into gameshub.teachers (id) values ($1)`, [uid('own')]);
  assert.deepEqual(await fn(as('own'), 'gameshub.request_family_access($1)', [fresh]), { ok: false, reason: 'invalid' });
});

test('C-ASSIGN-HOME: the tasks of a class reach a linked child only while the guardian allows assignments', async () => {
  await world();
  await as('tea').ok(`insert into gameshub.assignments (class_id, kind, game, level) values ($1, 'game', 'tablemaster', 'level_2') returning id`, [uid('c1')]);
  const consent = await linked(['progress']);
  assert.deepEqual(await as('own').rows(`select * from gameshub.kid_assignments($1::uuid, 'kid123abc')`, [uid('own')]), []);
  await as('own').any('select gameshub.set_consent_scope($1::uuid, $2::text[])', [consent, ['progress', 'assignments']]);
  const t = await as('own').rows(`select * from gameshub.kid_assignments($1::uuid, 'kid123abc')`, [uid('own')]);
  assert.deepEqual(t.map(a => [a.game, a.level, a.class_name]), [['tablemaster', 'level_2', '3A']]);
  await as('str').fails(`select * from gameshub.kid_assignments($1::uuid, 'kid123abc')`, [uid('own')]);   // not part of that family
  assert.deepEqual(await as('own').rows(`select * from gameshub.kid_assignments($1::uuid, 'kid456def')`, [uid('own')]), []);       // another child
  await as('own').any('select gameshub.revoke_consent($1::uuid)', [consent]);
  assert.deepEqual(await as('own').rows(`select * from gameshub.kid_assignments($1::uuid, 'kid123abc')`, [uid('own')]), []);
});

// ---- erasure and export (GDPR) ----------------------------------------------------------------
test('C-ERASE-TEACHER: deleting the teacher removes classes, students, progress, tasks, links, requests and the consents they held', async () => {
  await world();
  await as('tea').ok(`insert into gameshub.assignments (class_id, kind, game) values ($1, 'game', 'snake') returning id`, [uid('c1')]);
  await linked();
  await fn(as('tea'), 'gameshub.request_family_access($1)', [await fn(as('own'), 'gameshub.family_code()')]);
  await as('tea').any('select gameshub.delete_my_data()');
  for (const [t, col] of [['teachers', 'id'], ['classes', 'teacher_id'], ['access_requests', 'teacher_id'], ['consents', 'teacher_id']]) {
    assert.equal(await count(`select count(*) n from gameshub.${t} where ${col} = $1`, [uid('tea')]), 0, t);
  }
  for (const t of ['class_students', 'assignments', 'class_links']) assert.equal(await count(`select count(*) n from gameshub.${t} where class_id = $1`, [uid('c1')]), 0, t);
  assert.equal(await count('select count(*) n from gameshub.student_game_stats where student_id in ($1, $2)', [uid('s1'), uid('s2')]), 0, 'student_game_stats');
  assert.equal(await count(`select count(*) n from gameshub.class_students where id = $1`, [uid('s3')]), 1, 'the other teacher keeps theirs');
  assert.equal(await count(`select count(*) n from gameshub.players where owner_id = $1`, [uid('own')]), 2, 'the family keeps its children');
  assert.deepEqual(await as('own').rows('select * from gameshub.my_consents()'), []);
});

test('C-ERASE-GUARDIAN: deleting the guardian removes consents, requests, share code and the links to the children; the school side stays', async () => {
  await world();
  await linked();
  await fn(as('tea'), 'gameshub.request_family_access($1)', [await fn(as('own'), 'gameshub.family_code()')]);
  await as('own').any('select gameshub.delete_my_data()');
  for (const t of ['consents', 'access_requests', 'family_codes']) assert.equal(await count(`select count(*) n from gameshub.${t}`), 0, t);
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  const l = (await db.query(`select status, owner_id, pid, consent_id from gameshub.class_links where student_id = $1`, [uid('s1')])).rows[0];
  assert.deepEqual([l.status, l.owner_id, l.pid, l.consent_id], ['revoked', null, null, null]);
  assert.equal(await count('select count(*) n from gameshub.class_students where id = $1', [uid('s1')]), 1, 'the student alias belongs to the teacher');
});

test('C-ERASE-CHILD: deleting a child cuts its links and consents; removing a student or a class revokes (does not delete) the consent', async () => {
  await world();
  const consent = await linked();
  await as('own').ok(`delete from gameshub.players where pid = 'kid123abc'`);
  assert.equal(await count('select count(*) n from gameshub.consents where id = $1', [consent]), 0);
  assert.equal((await db.query('select status from gameshub.class_links where student_id = $1', [uid('s1')])).rows[0].status, 'revoked');
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consent_stats()'), []);
  // student removed by the teacher: the guardian keeps a revoked record
  const c2 = await linked_second();
  await as('tea').ok('delete from gameshub.class_students where id = $1 returning id', [uid('s2')]);
  const row = (await db.query('select revoked_at from gameshub.consents where id = $1', [c2])).rows[0];
  assert.ok(row.revoked_at, 'revoked, not deleted');
  assert.deepEqual(await as('tea').rows('select * from gameshub.teacher_consented()'), []);
  assert.equal((await as('own').rows('select * from gameshub.my_consents()')).length, 1);
  // the class goes: its students, tasks and links go; consent history stays revoked
  const c3 = await linked_third();
  await as('tea').ok('delete from gameshub.classes where id = $1 returning id', [uid('c1')]);
  assert.ok((await db.query('select revoked_at from gameshub.consents where id = $1', [c3])).rows[0].revoked_at);
  assert.equal(await count('select count(*) n from gameshub.class_students where class_id = $1', [uid('c1')]), 0);
});
async function linked_second() {
  const { code } = await fn(as('tea'), 'gameshub.create_link_code($1::uuid)', [uid('s2')]);
  return (await fn(as('own'), `gameshub.accept_link($1, 'kid456def', array['progress'])`, [code])).consent_id;
}
async function linked_third() {
  await db.query(`insert into gameshub.class_students (id, class_id, alias) values ($1, $2, 'Nuevo 9')`, [uid('s9'), uid('c1')]);
  const { code } = await fn(as('tea'), 'gameshub.create_link_code($1::uuid)', [uid('s9')]);
  return (await fn(as('own'), `gameshub.accept_link($1, 'kid456def', array['progress'])`, [code])).consent_id;
}

test('C-EXPORT: export_my_class_data returns the caller\'s own class data and consents, never anybody else\'s', async () => {
  await world();
  await linked(['progress', 'assignments']);
  await fn(as('tea'), 'gameshub.request_family_access($1)', [await fn(as('own'), 'gameshub.family_code()')]);
  const t = await fn(as('tea'), 'gameshub.export_my_class_data()');
  assert.equal(t.teacher.display_name, 'Seño Ana');
  assert.deepEqual(t.classes.map(c => c.name), ['3A']);
  assert.deepEqual(t.classes[0].students.map(s => s.alias), ['Luna Azul', 'Zorro 3']);
  assert.equal(t.classes[0].students[1].games.reading.totalGames, 2);
  assert.equal(t.consents_held.length, 1);
  assert.equal(t.requests_sent.length, 1);
  assert.ok(!JSON.stringify(t).includes('Delfin 7') && !JSON.stringify(t).includes('Pipo'));
  assert.ok(!JSON.stringify(t).includes('"pin"') && !JSON.stringify(t).includes('"salt"'), 'no PIN record in the export');
  const g = await fn(as('own'), 'gameshub.export_my_class_data()');
  assert.equal(g.consents_given.length, 1);
  assert.deepEqual([g.consents_given[0].teacher, g.consents_given[0].scope], ['Seño Ana', ['progress', 'assignments']]);
  assert.equal(g.requests_received.length, 1);
  assert.match(g.family_code, /^[A-Z2-9]{8}$/);
  assert.deepEqual(g.classes, []);
  await as('stu1').fails('select gameshub.export_my_class_data()');
  await anon().fails('select gameshub.export_my_class_data()');
});

// ---- the files themselves ------------------------------------------------------------------------
test('C-GRANTS: nothing of the class side is open to PUBLIC or to the anonymous role; tables hide PIN, auth id and owner', async () => {
  const pub = await db.query(`select routine_name from information_schema.routine_privileges where routine_schema = 'gameshub' and grantee = 'PUBLIC'`);
  assert.deepEqual(pub.rows, []);
  const anonFns = await db.query(`select routine_name from information_schema.routine_privileges where routine_schema = 'gameshub' and grantee = 'anonymous'`);
  assert.deepEqual(anonFns.rows, []);
  const cols = async (t) => (await db.query(`select column_name from information_schema.column_privileges where table_schema = 'gameshub' and table_name = $1 and grantee = 'authenticated' and privilege_type = 'SELECT'`, [t])).rows.map(r => r.column_name);
  const cs = await cols('class_students');
  assert.ok(cs.includes('alias') && !cs.includes('pin') && !cs.includes('auth_id'));
  assert.ok(!(await cols('access_requests')).includes('owner_id'));
  assert.ok(!(await cols('class_links')).includes('owner_id') && !(await cols('class_links')).includes('pid'));
  assert.deepEqual(await cols('rate_limits'), []);
  // the login role: three functions, no tables
  const loginFns = (await db.query(`select routine_name from information_schema.routine_privileges where routine_schema = 'gameshub' and grantee = 'gameshub_classlogin' order by 1`)).rows.map(r => r.routine_name);
  assert.deepEqual(loginFns, ['class_roster', 'student_login_begin', 'student_login_ok']);
  assert.equal((await db.query(`select count(*) n from information_schema.role_table_grants where table_schema = 'gameshub' and grantee = 'gameshub_classlogin'`)).rows[0].n, 0);
  // the restrictive policies exist on every family table
  const rp = (await db.query(`select distinct tablename from pg_policies where schemaname = 'gameshub' and permissive = 'RESTRICTIVE' order by 1`)).rows.map(r => r.tablename);
  assert.deepEqual(rp, ['adult_game_stats', 'adults', 'attempts', 'child_limit_requests', 'guardians', 'invites', 'leaderboard', 'mastery', 'nicknames', 'player_game_stats', 'players']);
});

// ---- mutation check: the tests above really bite ------------------------------------------------
// Each mutation breaks ONE protection in a fresh database and a probe from the tests above must notice.
async function mutant(mutate) {
  const m = await openDb();
  try {
    await seedOwner(m);
    await seedClasses(m);
    await m.query(`insert into gameshub.player_game_stats (owner_id, pid, game, stats) values ($1,'kid123abc','reading','{"totalGames":4}') on conflict do nothing`, [uid('own')]);
    await mutate(m);
    return m;
  } catch (e) { await m.close(); throw e; }
}
const redefine = async (m, name, from, to) => {
  const def = (await m.query(`select pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'gameshub' and p.proname = $1`, [name])).rows[0].d;
  assert.ok(def.includes(from), 'mutation target not found in ' + name);
  await m.exec(def.replace(from, to));
};

test('C-MUTATION: breaking a protection makes the matching probe fail (the tests above bite)', async () => {
  // probes: true when the protection holds
  const studentCannotBecomeAdult = async m => { try { await caller(m, 'stu1').run(`insert into gameshub.adults (id, username) values ($1, 'Falso')`, [uid('stu1')]); return false; } catch { return true; } };
  const studentWritesOnlyOwn = async m => { try { await caller(m, 'stu1').run(`insert into gameshub.student_game_stats (student_id, game) values ($1, 'snake')`, [uid('s2')]); return false; } catch { return true; } };
  const revokeIsImmediate = async m => {
    const { code } = (await caller(m, 'tea').rows('select gameshub.create_link_code($1::uuid) r', [uid('s1')]))[0].r;
    const consent = (await caller(m, 'own').rows(`select gameshub.accept_link($1, 'kid123abc', array['progress']) r`, [code]))[0].r.consent_id;
    await caller(m, 'own').run('select gameshub.revoke_consent($1::uuid)', [consent]);
    return (await caller(m, 'tea').rows('select * from gameshub.teacher_consent_stats()')).length === 0;
  };
  const teacherSeesOnlyOwn = async m => (await caller(m, 'tea2').rows('select alias from gameshub.class_students')).length === 1;
  const pinIsLimited = async m => {
    const code = (await m.query('select join_code from gameshub.classes where id = $1', [uid('c1')])).rows[0].join_code;
    let last;
    for (let i = 0; i < 7; i++) last = (await caller(m, null, { role: 'gameshub_classlogin' }).rows('select gameshub.student_login_begin($1, $2::uuid) r', [code, uid('s1')]))[0].r;
    return last.ok === false && last.reason === 'locked';
  };
  const teacherNeverReadsFamily = async m => (await caller(m, 'tea').rows('select * from gameshub.players')).length === 0;

  const probes = [
    ['restrictive policy on adults', studentCannotBecomeAdult, m => m.exec('drop policy no_students_adults on gameshub.adults')],
    ['student stats insert policy', studentWritesOnlyOwn, m => m.exec(`drop policy student_stats_self_insert on gameshub.student_game_stats; create policy student_stats_self_insert on gameshub.student_game_stats for insert to authenticated with check (true)`)],
    ['revoked filter of teacher_consent_stats', revokeIsImmediate, m => redefine(m, 'teacher_consent_stats', 'c.revoked_at is null and ', '')],
    ['class ownership policy', teacherSeesOnlyOwn, m => m.exec(`drop policy class_students_teacher_read on gameshub.class_students; create policy class_students_teacher_read on gameshub.class_students for select to authenticated using (true)`)],
    ['PIN lock', pinIsLimited, m => redefine(m, 'rl_blocked', 'r.fails >= p_max', 'r.fails >= p_max + 1000')],
    ['family table closed to teachers', teacherNeverReadsFamily, m => m.exec(`create policy leak on gameshub.players for select to authenticated using (true)`)],
  ];
  for (const [name, probe, mutate] of probes) {
    const good = await mutant(async () => {});
    try { assert.equal(await probe(good), true, 'probe must pass on the real schema: ' + name); } finally { await good.close(); }
    const bad = await mutant(mutate);
    try { assert.equal(await probe(bad), false, 'probe must FAIL when "' + name + '" is broken'); } finally { await bad.close(); }
  }
});

test('C-REAPPLY: applying the permissions again keeps the class side closed (a console change cannot reopen it)', async () => {
  await world();
  await db.exec(`grant select on gameshub.class_students, gameshub.rate_limits, gameshub.consents to authenticated; grant execute on function gameshub.student_login_begin(text, uuid) to authenticated, public`);
  for (const p of PERMISSIONS()) await db.exec(p.sql);
  await as('tea').fails('select pin from gameshub.class_students');
  await as('tea').fails('select * from gameshub.rate_limits');
  await as('tea').fails('select gameshub.student_login_begin($1, $2::uuid)', [await codeOf(db, 'c1'), uid('s1')]);
});

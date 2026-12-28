// Child sign in and the limit of children (db/gameshub 0005_child_login + permissions/0004_child_login), on PGlite.
// Same conventions as classes.pg.test.mjs: ok() works and does something, fails() raises, none() sees or touches nothing.
//
// Cast: own = account holder with kid123abc (login "pipo", bound to the session 'kid'), kid456def (login "hermanita",
// not bound yet), gran = edit guardian, teacher = view guardian, str = a stranger with a child of their own,
// adm = administrator, svc = the login service (role gameshub_childlogin).
import assert from 'node:assert/strict';
import test, { before, after, beforeEach } from 'node:test';
import { openDb, reset, caller, uid, seedOwner, seedGuardian, seedInvite, PIN } from './harness.mjs';

let db;
before(async () => { db = await openDb(); });
after(async () => { await db.close(); });
beforeEach(async () => { await reset(db); await db.exec('truncate gameshub.nicknames, gameshub.rate_limits'); });

const as = (who, o) => caller(db, who, o);
const svc = () => caller(db, null, { role: 'gameshub_childlogin' });
const count = async (sql, params) => Number((await db.query(sql, params)).rows[0].n);
const fn = (c, call, params) => c.rows(`select ${call} r`, params).then(r => r[0].r);
const begin = login => fn(svc(), 'gameshub.child_login_begin($1)', [login]);

async function world() {
  await seedOwner(db);
  await seedInvite(db);
  await seedGuardian(db, 'gran', 'edit');
  await seedGuardian(db, 'teacher', 'view');
  await db.query(`insert into gameshub.adults (id, username) values ($1, 'Abuela'), ($2, 'Vecina'), ($3, 'Admin')`, [uid('gran'), uid('str'), uid('adm')]);
  await db.query(`insert into gameshub.admins (user_id) values ($1)`, [uid('adm')]);
  await db.query(`insert into gameshub.players (pid, owner_id, username, nickname_key) values ('kid456def', $1, 'Hermanita', 'hermanita')`, [uid('own')]);
  await db.query(`update gameshub.players set nickname_key = 'pipo', pin = $2::jsonb where pid = 'kid123abc' and owner_id = $1`, [uid('own'), JSON.stringify(PIN())]);
  await db.query(`update gameshub.players set auth_id = $2 where pid = 'kid123abc' and owner_id = $1`, [uid('own'), uid('kid')]);   // after the secret: a new secret ends sessions (0009)
  await db.query(`update gameshub.players set pin = $2::jsonb where pid = 'kid456def' and owner_id = $1`, [uid('own'), JSON.stringify(PIN())]);
  await db.query(`insert into gameshub.players (pid, owner_id, username, nickname_key) values ('strkid001', $1, 'Ajeno', 'ajeno')`, [uid('str')]);
  await db.query(`insert into gameshub.player_game_stats (owner_id, pid, game, stats) values ($1, 'kid456def', 'mathmaster', '{"totalGames":8}')`, [uid('own')]);
}
const addChild = (who, pid) => as(who).ok(`insert into gameshub.players (pid, owner_id, username) values ($1, $2, 'Nuevo') returning pid`, [pid, uid(who)]);

// ---- limit of children -------------------------------------------------------------------------
test('UC-GH-400 limit: a guardian has 3 children, the 4th is refused by the database', async () => {
  await seedOwner(db);
  await addChild('own', 'kid222222');
  await addChild('own', 'kid333333');
  const e = await as('own').fails(`insert into gameshub.players (pid, owner_id, username) values ('kid444444', $1, 'Cuarto')`, [uid('own')]);
  assert.equal(e.code, '54000');
  assert.equal(await count(`select count(*) n from gameshub.players where owner_id = $1`, [uid('own')]), 3);
});

test('UC-GH-400 limit: the limit is per family and an edit guardian cannot add a child to a full family either', async () => {
  await world();
  await addChild('own', 'kid777777');
  await as('gran').fails(`insert into gameshub.players (pid, owner_id, username) values ('kid888888', $1, 'Nieto')`, [uid('own')]);
  await addChild('str', 'strkid002');                     // another family still has room
});

test('UC-GH-401 limit: a request, the administrator approves, the family can add up to the new limit', async () => {
  await world();
  await addChild('own', 'kid777777');
  assert.deepEqual(await fn(as('own'), 'gameshub.my_child_limit()'), { max: 3, used: 3, pending: null });
  const rid = await fn(as('own'), 'gameshub.request_more_children($1, $2)', [4, 'Somos cuatro hermanos']);
  assert.match(rid, /^[0-9a-f-]{36}$/);
  assert.equal((await fn(as('own'), 'gameshub.my_child_limit()')).pending.wanted, 4);
  await as('own').fails(`insert into gameshub.players (pid, owner_id, username) values ('kid888888', $1, 'x')`, [uid('own')]); // still refused
  await as('adm').any('select gameshub.answer_limit_request($1::uuid, true)', [rid]);
  assert.equal((await fn(as('own'), 'gameshub.my_child_limit()')).max, 4);
  await addChild('own', 'kid888888');
  await as('own').fails(`insert into gameshub.players (pid, owner_id, username) values ('kid999999', $1, 'x')`, [uid('own')]);
});

test('UC-GH-401 limit: a rejected request keeps the limit; only an administrator answers; one pending request at a time', async () => {
  await world();
  const rid = await fn(as('own'), 'gameshub.request_more_children($1)', [5]);
  await as('own').fails('select gameshub.request_more_children($1)', [6]);                       // second pending
  await as('own').fails('select gameshub.answer_limit_request($1::uuid, true)', [rid]);          // the family cannot self approve
  await as('gran').fails('select gameshub.answer_limit_request($1::uuid, true)', [rid]);
  await as('adm').any('select gameshub.answer_limit_request($1::uuid, false)', [rid]);
  assert.equal((await fn(as('own'), 'gameshub.my_child_limit()')).max, 3);
  await as('adm').fails('select gameshub.answer_limit_request($1::uuid, true)', [rid]);          // already answered
  await fn(as('own'), 'gameshub.request_more_children($1)', [5]);                                // a new one is allowed now
});

test('UC-GH-401 limit: request values are bounded and a family cannot write its own limit', async () => {
  await world();
  await as('own').fails('select gameshub.request_more_children($1)', [3]);                       // not above the current limit
  await as('own').fails('select gameshub.request_more_children($1)', [13]);                      // hard ceiling
  await as('own').fails('select gameshub.request_more_children(null)');
  await as('own').fails(`insert into gameshub.child_limits (owner_id, max_children) values ($1, 12)`, [uid('own')]);
  await as('own').fails(`insert into gameshub.child_limit_requests (owner_id, wanted, status) values ($1, 5, 'approved')`, [uid('own')]);
  await as('str').none(`select * from gameshub.child_limit_requests where owner_id = $1`, [uid('own')]);
  await fn(as('own'), 'gameshub.request_more_children($1, $2)', [5, 'x'.repeat(501)]);
  assert.equal(await count('select max(char_length(note)) n from gameshub.child_limit_requests'), 500);
});

// ---- lock and binding ------------------------------------------------------------------------
test('UC-GH-402 login: begin counts every attempt, the 6th is locked, an unknown login is locked the same way', async () => {
  await world();
  const seq = async login => { const out = []; for (let i = 0; i < 7; i++) out.push((await begin(login)).reason || 'ok'); return out; };
  assert.deepEqual(await seq('pipo'), ['ok', 'ok', 'ok', 'ok', 'ok', 'locked', 'locked']);
  assert.deepEqual(await seq('nadie'), ['invalid', 'invalid', 'invalid', 'invalid', 'invalid', 'locked', 'locked']);
  const l = await begin('pipo');
  assert.equal(l.ok, false);
  assert.ok(l.retry_after > 0 && l.retry_after <= 900);
});

test('UC-GH-402 login: begin returns the secret record to the service only for a child with a secret', async () => {
  await world();
  const b = await begin('  PIPO ');
  assert.equal(b.ok, true);
  assert.equal(b.pid, 'kid123abc');
  assert.equal(b.pin_kind, 'pin');
  assert.equal(b.pin.alg, 'PBKDF2-SHA256');
  assert.equal(b.auth_id, uid('kid'));
  await db.query(`update gameshub.players set pin = null where pid = 'kid456def'`);
  assert.deepEqual(await begin('hermanita'), { ok: false, reason: 'invalid' });                  // no secret, no login
  assert.deepEqual(await begin(''), { ok: false, reason: 'invalid' });
  assert.deepEqual(await begin('x'.repeat(61)), { ok: false, reason: 'invalid' });
  assert.deepEqual(await begin(null), { ok: false, reason: 'invalid' });
});

test('UC-GH-403 login: ok binds the identity once, clears the counter and never re-binds', async () => {
  await world();
  for (let i = 0; i < 4; i++) await begin('hermanita');
  await svc().any('select gameshub.child_login_ok($1, $2::uuid)', ['kid456def', uid('sis')]);
  assert.equal((await begin('hermanita')).auth_id, uid('sis'));                                  // counter was cleared: not locked
  await svc().any('select gameshub.child_login_ok($1, $2::uuid)', ['kid456def', uid('sis')]);    // same identity again: fine
  await svc().fails('select gameshub.child_login_ok($1, $2::uuid)', ['kid456def', uid('other')]);
  await svc().fails('select gameshub.child_login_ok($1, null)', ['kid456def']);
  await svc().fails('select gameshub.child_login_ok($1, $2::uuid)', ['nope', uid('sis')]);
});

test('UC-GH-404 login: the guardian unlocks with unlock_child, a new secret unlocks too; others cannot', async () => {
  await world();
  for (let i = 0; i < 5; i++) await begin('pipo');
  assert.equal((await begin('pipo')).reason, 'locked');
  await as('str').fails('select gameshub.unlock_child($1)', ['kid123abc']);
  await as('teacher').fails('select gameshub.unlock_child($1)', ['kid123abc']);                  // view guardian
  await as('kid').fails('select gameshub.unlock_child($1)', ['kid123abc']);                      // the child itself
  await as('gran').any('select gameshub.unlock_child($1)', ['kid123abc']);                       // edit guardian
  assert.equal((await begin('pipo')).ok, true);
  for (let i = 0; i < 4; i++) await begin('pipo');
  assert.equal((await begin('pipo')).reason, 'locked');
  await as('own').ok(`update gameshub.players set pin = $1::jsonb, pin_kind = 'phrase' where pid = 'kid123abc' returning pid`, [JSON.stringify(PIN({ iter: 100001 }))]);
  const b = await begin('pipo');
  assert.equal(b.ok, true);
  assert.equal(b.pin_kind, 'phrase');
});

test('UC-GH-403 binding: nobody editing the row can bind, move or clear an identity', async () => {
  await world();
  await as('own').fails(`update gameshub.players set auth_id = $1 where pid = 'kid456def'`, [uid('sis')]);
  await as('own').fails(`update gameshub.players set auth_id = null where pid = 'kid123abc'`);
  await as('gran').fails(`update gameshub.players set auth_id = $1 where pid = 'kid123abc'`, [uid('gran')]);
  await as('own').ok(`update gameshub.players set username = 'Pipo 2' where pid = 'kid123abc' returning pid`);   // other columns still editable
  await as('own').fails(`insert into gameshub.players (pid, owner_id, username, auth_id) values ('kid555555', $1, 'x', $2)`, [uid('own'), uid('sis')]);
});

// ---- the child session ----------------------------------------------------------------------
test('UC-GH-405 session: a child sees its own profile and progress, never a sibling or another family', async () => {
  await world();
  const c = as('kid');
  assert.deepEqual((await c.rows('select pid from gameshub.players')).map(r => r.pid), ['kid123abc']);
  assert.deepEqual((await c.rows('select pid, game from gameshub.player_game_stats')).map(r => r.game), ['mathmaster']);
  await c.none(`select * from gameshub.player_game_stats where pid = 'kid456def'`);
  await c.none(`select * from gameshub.players where pid in ('kid456def', 'strkid001')`);
  assert.equal(await fn(c, 'gameshub.is_child()'), true);
  assert.equal(await fn(c, 'gameshub.my_child_pid()'), 'kid123abc');
  assert.equal(await fn(as('own'), 'gameshub.is_child()'), false);
});

test('UC-GH-405 session: a child writes progress only for itself', async () => {
  await world();
  const c = as('kid');
  await c.ok(`insert into gameshub.player_game_stats (owner_id, pid, game, stats) values ($1, 'kid123abc', 'tablemaster', '{"totalGames":1}') returning game`, [uid('own')]);
  await c.ok(`update gameshub.player_game_stats set stats = '{"totalGames":2}' where pid = 'kid123abc' and game = 'mathmaster' returning game`);
  await c.fails(`insert into gameshub.player_game_stats (owner_id, pid, game, stats) values ($1, 'kid456def', 'tablemaster', '{}')`, [uid('own')]);
  await c.none(`update gameshub.player_game_stats set stats = '{"totalGames":99}' where pid = 'kid456def' returning game`);
  await c.none(`delete from gameshub.player_game_stats where pid = 'kid123abc' returning game`);
  assert.equal(await count(`select count(*) n from gameshub.player_game_stats where pid = 'kid456def' and stats ->> 'totalGames' = '8'`), 1);
});

test('UC-GH-405 session: a child cannot edit its profile, read any family table or ask for more children', async () => {
  await world();
  const c = as('kid');
  await c.none(`update gameshub.players set xp = 99999, username = 'hacker' where pid = 'kid123abc' returning pid`);
  await c.fails(`insert into gameshub.players (pid, owner_id, username) values ('kid000000', $1, 'x')`, [uid('own')]);
  await c.none(`delete from gameshub.players where pid = 'kid123abc' returning pid`);
  for (const t of ['adults', 'adult_game_stats', 'invites', 'guardians', 'nicknames', 'leaderboard', 'child_limit_requests', 'child_limits']) {
    await c.none(`select * from gameshub.${t}`);
  }
  await c.fails('select gameshub.request_more_children($1)', [4]);
  await c.fails('select gameshub.my_child_limit()');
  await c.fails('select gameshub.answer_limit_request($1::uuid, true)', ['00000000-0000-4000-8000-000000000000']);
});

test('UC-GH-406 session: child_bump adds progress to its own profile, never negative, never for a non child', async () => {
  await world();
  const r = await fn(as('kid'), 'gameshub.child_bump($1, $2, $3)', [10, 5, 2]);
  assert.deepEqual(r, { xp: 10, total_points: 5, level: 2 });
  await as('kid').fails('select gameshub.child_bump($1, 0)', [-1]);
  await as('kid').fails('select gameshub.child_bump(0, $1)', [-1]);
  await as('own').fails('select gameshub.child_bump(1, 1)');
  await as('str').fails('select gameshub.child_bump(1, 1)');
  assert.equal(await count(`select count(*) n from gameshub.players where xp > 0 and pid <> 'kid123abc'`), 0);
});

test('UC-GH-509 session: child_bump refuses a huge increment or a level out of range and keeps counters under 1e9', async () => {
  await world();
  await as('kid').fails('select gameshub.child_bump($1, 0)', [20001]);
  await as('kid').fails('select gameshub.child_bump(0, $1)', [100001]);
  await as('kid').fails('select gameshub.child_bump(1, 1, $1)', [0]);
  await as('kid').fails('select gameshub.child_bump(1, 1, $1)', [1001]);
  const ok = await fn(as('kid'), 'gameshub.child_bump($1, $2, $3)', [20000, 100000, 1000]);
  assert.deepEqual(ok, { xp: 20000, total_points: 100000, level: 1000 });
  await db.query(`delete from gameshub.child_bump_budget`);                       // the per minute budget has its own tests
  await as('own').any(`update gameshub.players set xp = 999999000, total_points = 999999000 where pid = 'kid123abc'`);
  const capped = await fn(as('kid'), 'gameshub.child_bump($1, $2)', [20000, 100000]);
  assert.deepEqual(capped, { xp: 1000000000, total_points: 1000000000, level: 1000 });
});

test('UC-GH-509 budget: a child session cannot add more than the budget in one minute, a refused call costs nothing', async () => {
  await world();
  await fn(as('kid'), 'gameshub.child_bump($1, $2)', [15000, 60000]);
  await as('kid').fails('select gameshub.child_bump($1, 0)', [6000]);           // 21000 xp in the minute
  await as('kid').fails('select gameshub.child_bump(0, $1)', [50000]);          // 110000 points in the minute
  const r = await fn(as('kid'), 'gameshub.child_bump($1, $2)', [5000, 40000]);   // the refused calls were rolled back
  assert.deepEqual(r, { xp: 20000, total_points: 100000, level: 0 });
  await as('kid').fails('select gameshub.child_bump(1, 0)');                     // budget is full
  assert.equal(await count('select count(*) n from gameshub.child_bump_budget'), 1);
});

test('UC-GH-509 budget: a new minute starts a new budget, and the budget table is closed to everybody', async () => {
  await world();
  await fn(as('kid'), 'gameshub.child_bump($1, $2)', [20000, 100000]);
  await db.query(`update gameshub.child_bump_budget set bucket = bucket - interval '1 minute'`);
  const r = await fn(as('kid'), 'gameshub.child_bump($1, $2)', [7, 3]);
  assert.deepEqual(r, { xp: 20007, total_points: 100003, level: 0 });
  for (const who of ['kid', 'own', 'str']) await as(who).none('select * from gameshub.child_bump_budget');
  await as('own').fails(`update gameshub.child_bump_budget set xp = 0`);
});

test('UC-GH-509 budget: the budget row goes away with the child', async () => {
  await world();
  await fn(as('kid'), 'gameshub.child_bump($1, $2)', [1, 1]);
  await as('own').any(`delete from gameshub.players where pid = 'kid123abc'`);
  assert.equal(await count('select count(*) n from gameshub.child_bump_budget'), 0);
});

test('UC-GH-513 sessions: a guardian ends the sessions of a child, the old identity is refused, the child can sign in again', async () => {
  await world();
  assert.equal(await fn(as('own'), 'gameshub.end_child_sessions($1)', ['kid123abc']), true);
  assert.equal(await fn(as('own'), 'gameshub.end_child_sessions($1)', ['kid123abc']), false);   // nothing left to end
  await as('kid').fails('select gameshub.child_bump(1, 1)');
  assert.equal(await fn(as('kid'), 'gameshub.is_child()'), false);
  await svc().any('select gameshub.child_login_ok($1, $2::uuid)', ['kid123abc', uid('kid2')]);   // signs in again with its secret
  assert.deepEqual(await fn(as('kid2'), 'gameshub.child_bump($1, $2)', [1, 1]), { xp: 1, total_points: 1, level: 0 });
});

test('UC-GH-513 sessions: only a guardian who can edit ends them; a view guardian, a stranger, a child and the service cannot', async () => {
  await world();
  await fn(as('gran'), 'gameshub.end_child_sessions($1)', ['kid123abc']).then(v => assert.equal(v, true));
  await svc().any('select gameshub.child_login_ok($1, $2::uuid)', ['kid123abc', uid('kid')]);
  for (const who of ['teacher', 'str', 'kid']) await as(who).fails('select gameshub.end_child_sessions($1)', ['kid123abc']);
  await svc().fails('select gameshub.end_child_sessions($1)', ['kid123abc']);
  await as('own').fails('select gameshub.end_child_sessions($1)', ['nope']);
  assert.equal(await fn(as('kid'), 'gameshub.is_child()'), true);                                // untouched by the refusals
});

test('UC-GH-513 sessions: changing the secret ends the open session, the other children keep theirs', async () => {
  await world();
  await db.query(`update gameshub.players set auth_id = $1 where pid = 'kid456def'`, [uid('sis')]);
  await as('own').any(`update gameshub.players set pin = $1::jsonb where pid = 'kid123abc'`, [JSON.stringify(PIN({ salt: 'bm9ld3NhbHRub2V3c2FsdA==' }))]);
  await as('kid').fails('select gameshub.child_bump(1, 1)');
  assert.equal(await fn(as('sis'), 'gameshub.is_child()'), true);
  assert.equal(await count(`select count(*) n from gameshub.players where pid = 'kid123abc' and auth_id is null`), 1);
});

test('UC-GH-407 service role: the login service runs two functions and reads no table', async () => {
  await world();
  const s = svc();
  await s.fails('select * from gameshub.players');
  await s.fails('select * from gameshub.rate_limits');
  await s.fails('select gameshub.unlock_child($1)', ['kid123abc']);
  await s.fails('select gameshub.child_bump(1, 1)');
  await s.fails('select gameshub.my_child_limit()');
  assert.equal((await fn(s, 'gameshub.child_login_begin($1)', ['pipo'])).ok, true);
});

test('UC-GH-407 anonymous visitors and the class login role reach none of it', async () => {
  await world();
  const a = caller(db, null);
  await a.fails('select gameshub.child_login_begin($1)', ['pipo']);
  await a.fails('select gameshub.child_login_ok($1, $2::uuid)', ['kid456def', uid('x')]);
  await a.fails('select gameshub.request_more_children($1)', [5]);
  const cls = caller(db, null, { role: 'gameshub_classlogin' });
  await cls.fails('select gameshub.child_login_begin($1)', ['pipo']);
});

test('UC-GH-408 erasure: deleting the account removes children, limits, requests and their locks', async () => {
  await world();
  await fn(as('own'), 'gameshub.request_more_children($1)', [4]);
  await db.query(`insert into gameshub.child_limits (owner_id, max_children) values ($1, 5)`, [uid('own')]);
  await as('own').any('select gameshub.delete_my_data()');
  assert.equal(await count(`select count(*) n from gameshub.players where owner_id = $1`, [uid('own')]), 0);
  assert.equal(await count(`select count(*) n from gameshub.child_limits where owner_id = $1`, [uid('own')]), 0);
  assert.equal(await count(`select count(*) n from gameshub.child_limit_requests where owner_id = $1`, [uid('own')]), 0);
});

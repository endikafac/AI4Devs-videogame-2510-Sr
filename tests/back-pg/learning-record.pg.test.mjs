// Learning record (db/gameshub 0006_learning_record + permissions/0005), on PGlite with RLS (spec 06, UC-GH-370 .. 383).
//
// Cast: own = account holder with kid123abc (session 'kid' bound to it) and kid456def; gran = edit guardian;
// teacher = view guardian; str = a stranger family with strkid001; adm = unrelated adult; stu1 = class student session.
import assert from 'node:assert/strict';
import test, { before, after, beforeEach } from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { openDb, reset, caller, uid, seedOwner, seedGuardian, seedInvite, seedClasses } from './harness.mjs';

const Mastery = createRequire(import.meta.url)(path.resolve(import.meta.dirname, '../../platform/kit/mastery.js'));

let db;
before(async () => { db = await openDb(); });
after(async () => { await db.close(); });
beforeEach(async () => { await reset(db); await db.exec('truncate gameshub.rate_limits'); });

const as = (who, o) => caller(db, who, o);
const count = async (sql, params) => Number((await db.query(sql, params)).rows[0].n);
let seq = 0;
const item = (o = {}) => ({ key: 'k-' + (++seq).toString().padStart(8, '0'), product: 'gameshub', activity: 'lectura', item_id: 'text-01', skill: 'comprension', result: 'correct', score: 90, duration_ms: 12000, ...o });
const rec = (c, items, pid = null) => c.rows('select gameshub.record_attempts($1::jsonb, $2) r', [JSON.stringify(Array.isArray(items) ? items : [items]), pid]).then(r => r[0].r);
// created_at as text: PGlite hands timestamptz over as a Date (milliseconds), a keyset cursor needs the microseconds
const history = (c, pid = null, { ts = null, id = null, limit = 50, activity = null } = {}) =>
  c.rows('select id, pid, owner_id, activity, item_id, result, created_at::text ts, played_at from gameshub.attempt_history($1, $2::timestamptz, $3::bigint, $4, $5)', [pid, ts, id, limit, activity]);
async function pages(c, pid, limit, activity) {
  const out = []; let cur = {};
  for (let i = 0; i < 50; i++) {
    const page = await history(c, pid, { ...cur, limit, activity });
    if (!page.length) break;
    out.push(page);
    const last = page[page.length - 1];
    cur = { ts: last.ts, id: last.id };
  }
  return out;
}
async function seedMany(owner, pid, n, activity = 'lectura') {
  await db.query(`insert into gameshub.attempts (owner_id, pid, client_key, product, activity, item_id, skill, result, created_at)
    select $1, $2, 'seed-' || $5 || g, 'gameshub', $4, 'i' || g, 'sk', 'correct', timestamptz '2026-12-01' + (g / 4) * interval '1 hour'
      from generate_series(1, $3::int) g`, [owner, pid, n, activity, activity + (pid || 'x')]);
}

async function world() {
  await seedOwner(db);
  await seedInvite(db);
  await seedGuardian(db, 'gran', 'edit');
  await seedGuardian(db, 'teacher', 'view');
  await db.query(`insert into gameshub.adults (id, username) values ($1, 'Abuela'), ($2, 'Vecina'), ($3, 'Otro')`, [uid('gran'), uid('str'), uid('adm')]);
  await db.query(`insert into gameshub.players (pid, owner_id, username) values ('kid456def', $1, 'Hermanita'), ('strkid001', $2, 'Ajeno')`, [uid('own'), uid('str')]);
  await db.query(`update gameshub.players set auth_id = $2 where pid = 'kid123abc' and owner_id = $1`, [uid('own'), uid('kid')]);
}

// ---------------------------------------------------------------------------------------------- record
test('UC-GH-370 an attempt is recorded for a child; owner and pid come from the server, time too', async () => {
  await world();
  const r = await rec(as('own'), item({ item_id: 'text-07', score: 72.5 }), 'kid123abc');
  assert.deepEqual(r, { ok: true, stored: 1, duplicates: 0 });
  const row = (await db.query('select * from gameshub.attempts')).rows[0];
  assert.equal(row.owner_id, uid('own')); assert.equal(row.pid, 'kid123abc');
  assert.equal(row.item_id, 'text-07'); assert.equal(Number(row.score), 72.5); assert.equal(row.result, 'correct');
  assert.ok(Math.abs(Date.now() - new Date(row.created_at).getTime()) < 60000);
  // the adult records for themself without a pid
  await rec(as('own'), item());
  assert.equal(await count('select count(*) n from gameshub.attempts where pid is null and owner_id = $1', [uid('own')]), 1);
});

test('UC-GH-370 a payload can never name a user, a pid, a time or an id: unknown fields are refused', async () => {
  await world();
  for (const extra of [{ user_id: uid('str') }, { owner_id: uid('str') }, { pid: 'strkid001' }, { created_at: '2020-01-01' }, { id: 1 }]) {
    const e = await as('own').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item(extra)]), 'kid123abc']);
    assert.equal(e.code, '22023'); assert.match(e.message, /unknown field/);
  }
  assert.equal(await count('select count(*) n from gameshub.attempts'), 0);
});

test('UC-GH-370 a child session records into its own row, whatever pid it passes', async () => {
  await world();
  await rec(as('kid'), item(), 'kid456def');                       // names the sibling: ignored
  await rec(as('kid'), item(), 'strkid001');                       // names a stranger: ignored
  assert.equal(await count(`select count(*) n from gameshub.attempts where pid = 'kid123abc'`), 2);
  assert.equal(await count(`select count(*) n from gameshub.attempts where pid <> 'kid123abc'`), 0);
});

test('UC-GH-379 nobody records into a child they may not edit: stranger, view guardian, other family, anonymous, class student', async () => {
  await world(); await seedClasses(db);
  assert.equal((await as('str').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), 'kid123abc'])).code, '42501');
  assert.equal((await as('teacher').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), 'kid123abc'])).code, '42501');
  assert.equal((await as('own').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), 'strkid001'])).code, '42501');
  assert.equal((await as('own').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), 'nosuchkid1'])).code, '42501');
  assert.equal((await as('stu1').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), null])).code, '28000');
  await as(null).fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), null]);
  assert.equal((await as('nobody').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item()]), null])).code, '42501', 'a signed in user without a family account');
  assert.equal(await count('select count(*) n from gameshub.attempts'), 0);
  assert.deepEqual(await rec(as('gran'), item(), 'kid123abc'), { ok: true, stored: 1, duplicates: 0 }, 'an edit guardian may');
  assert.equal((await db.query(`select owner_id from gameshub.attempts`)).rows[0].owner_id, uid('own'), 'stored under the family owner');
});

test('UC-GH-370 invalid attempts are refused as a whole batch', async () => {
  await world();
  const bad = [
    item({ result: 'great' }), item({ key: 'short' }), item({ key: 'has space here' }), item({ product: 'Bad Product' }), item({ activity: '' }),
    item({ item_id: '' }), item({ item_id: 'x'.repeat(81) }), item({ skill: 'a b' }), item({ score: 101 }), item({ score: -1 }), item({ score: 'x' }),
    item({ duration_ms: -5 }), item({ duration_ms: 3600001 }), item({ duration_ms: 'x' }), item({ played_at: 'yesterday-ish' }),
    item({ lvl_min: 5, lvl_max: 2 }), item({ lvl_min: 'x' }), item({ key: 5 }), item({ result: null }),
  ];
  for (const b of bad) {
    const e = await as('own').fails('select gameshub.record_attempts($1::jsonb, $2)', [JSON.stringify([item(), b]), null]);
    assert.ok(['22023', '23514'].includes(e.code), JSON.stringify(b) + ' -> ' + e.code + ' ' + e.message);
  }
  assert.equal((await as('own').fails(`select gameshub.record_attempts('[]'::jsonb)`)).code, '22023');
  assert.equal((await as('own').fails(`select gameshub.record_attempts('{}'::jsonb)`)).code, '22023');
  assert.equal((await as('own').fails(`select gameshub.record_attempts(null)`)).code, '22023');
  assert.equal((await as('own').fails(`select gameshub.record_attempts('[1]'::jsonb)`)).code, '22023');
  assert.equal((await as('own').fails('select gameshub.record_attempts($1::jsonb)', [JSON.stringify(Array.from({ length: 51 }, () => item()))])).code, '22023');
  assert.equal(await count('select count(*) n from gameshub.attempts'), 0, 'nothing of a refused batch is kept');
  assert.equal((await rec(as('own'), Array.from({ length: 50 }, () => item()))).stored, 50);
});

test('UC-GH-370 played_at from an offline device is kept but never in the future nor older than 30 days; optional fields have defaults', async () => {
  await world();
  const old = new Date(Date.now() - 3 * 86400000).toISOString();
  await rec(as('own'), [item({ played_at: old }), item({ played_at: new Date(Date.now() + 5 * 86400000).toISOString() }), item({ played_at: '2001-01-01T00:00:00Z' }), { key: 'min-attempt-1', product: 'p', activity: 'a', item_id: 'i', skill: 's', result: 'wrong' }]);
  const rows = (await db.query('select played_at, created_at, score, duration_ms from gameshub.attempts order by id')).rows;
  assert.ok(Math.abs(new Date(rows[0].played_at) - new Date(old)) < 1000);
  assert.ok(new Date(rows[1].played_at) <= new Date(rows[1].created_at));
  assert.ok(Date.now() - new Date(rows[2].played_at) < 31 * 86400000);
  assert.equal(rows[3].score, null); assert.equal(rows[3].duration_ms, 0);
});

// ----------------------------------------------------------------------------------------- idempotency
test('UC-GH-382 the same key twice is stored once, the retry is answered as a duplicate and mastery counts it once', async () => {
  await world();
  const a = item({ key: 'dup-key-0001' });
  assert.deepEqual(await rec(as('own'), [a, item()], 'kid123abc'), { ok: true, stored: 2, duplicates: 0 });
  assert.deepEqual(await rec(as('own'), [a], 'kid123abc'), { ok: true, stored: 0, duplicates: 1 });
  assert.deepEqual(await rec(as('own'), [a, item()], 'kid123abc'), { ok: true, stored: 1, duplicates: 1 });
  assert.equal(await count(`select count(*) n from gameshub.attempts where pid = 'kid123abc'`), 3);
  assert.equal(await count(`select attempts n from gameshub.mastery where pid = 'kid123abc'`), 3);
  // the key is per subject: another child may use the same key
  assert.equal((await rec(as('own'), [a], 'kid456def')).stored, 1);
  assert.equal((await rec(as('kid'), [a])).duplicates, 1, 'the child session is the same subject as kid123abc');
  assert.equal((await rec(as('str'), [a])).stored, 1);
});

// --------------------------------------------------------------------------------------------- history
test('UC-GH-371 history is newest first, keyset paginated (also with equal timestamps), filterable by activity, with no gaps or repeats', async () => {
  await world();
  await seedMany(uid('own'), 'kid123abc', 23, 'lectura');
  await seedMany(uid('own'), 'kid123abc', 7, 'calculo');
  const all = (await pages(as('own'), 'kid123abc', 5)).flat();
  assert.equal(all.length, 30);
  assert.equal(new Set(all.map(r => r.id)).size, 30, 'no repeats');
  const keys = all.map(r => r.ts + '/' + String(r.id).padStart(8, '0'));
  assert.deepEqual(keys, [...keys].sort().reverse(), 'newest first, id breaks ties');
  assert.ok(new Set(all.map(r => r.ts)).size < 30, 'the test data really has equal timestamps');
  const calc = (await pages(as('own'), 'kid123abc', 4, 'calculo')).flat();
  assert.equal(calc.length, 7); assert.ok(calc.every(r => r.activity === 'calculo'));
  assert.equal((await history(as('own'), 'kid123abc', { limit: 1000 })).length, 30, 'limit is capped at 100, not an error');
  assert.equal((await history(as('own'), 'kid123abc', { limit: 0 })).length, 1, 'and floored at 1');
  assert.equal((await history(as('own'), 'kid123abc', { limit: null })).length, 30, 'null: default 50');
  assert.equal((await as('own').fails('select * from gameshub.attempt_history($1, $2::timestamptz, null)', ['kid123abc', '2026-12-01T00:00:00Z'])).code, '22023', 'half a cursor is refused');
  assert.equal((await history(as('own'), null)).length, 0, 'own adult rows are separate from the children');
});

test('UC-GH-372 a reading shows up with its text id, result and date', async () => {
  await world();
  await rec(as('own'), [item({ item_id: 'lectura-el-zorro', played_at: new Date(Date.now() - 86400000).toISOString() }), item({ activity: 'calculo', item_id: 'gen-5521', skill: 'suma' })], 'kid123abc');
  const reads = await history(as('own'), 'kid123abc', { activity: 'lectura' });
  assert.equal(reads.length, 1);
  assert.equal(reads[0].item_id, 'lectura-el-zorro'); assert.equal(reads[0].result, 'correct');
  assert.ok(Date.now() - new Date(reads[0].played_at) > 80000000);
});

test('UC-GH-371 the history query uses its index on a seeded table (no sequential scan)', async () => {
  await world();
  for (const [o, p] of [['own', 'kid123abc'], ['own', 'kid456def'], ['str', 'strkid001'], ['gran', null]]) await seedMany(uid(o), p, 3000, 'lectura');
  await db.exec('analyze gameshub.attempts');
  const plan = async sql => (await db.query('explain (format json) ' + sql)).rows[0]['QUERY PLAN'];
  const walk = (n, acc = []) => { acc.push(n); (n.Plans || []).forEach(c => walk(c, acc)); return acc; };
  const q = `select * from gameshub.attempts where owner_id = '${uid('own')}' and coalesce(pid, '') = 'kid123abc'
             and (created_at, id) < ('2026-12-10', 100000) order by created_at desc, id desc limit 50`;
  const nodes = walk(await plan(q).then(p => p[0].Plan));
  assert.ok(!nodes.some(n => /Seq Scan/.test(n['Node Type'])), nodes.map(n => n['Node Type']).join(', '));
  assert.ok(nodes.some(n => n['Index Name'] === 'attempts_history_idx'), 'uses attempts_history_idx');
  assert.ok(!nodes.some(n => n['Node Type'] === 'Sort'), 'the index gives the order, no sort');
  const k = `select 1 from gameshub.attempts where owner_id = '${uid('own')}' and coalesce(pid, '') = 'kid123abc' and client_key = 'seed-lecturakid123abc5'`;
  assert.ok(walk((await plan(k))[0].Plan).some(n => n['Index Name'] === 'attempts_key_uq'), 'idempotency check uses the unique index');
  const it = `select 1 from gameshub.attempts where owner_id = '${uid('own')}' and coalesce(pid, '') = 'kid123abc' and activity = 'lectura' and item_id = 'i5'`;
  assert.ok(walk((await plan(it))[0].Plan).some(n => /attempts_item_idx|attempts_key_uq|attempts_history_idx/.test(n['Index Name'] || '')), 'pool lookups use an index');
  const m = `select * from gameshub.mastery where owner_id = '${uid('own')}' and coalesce(pid, '') = 'kid123abc' and skill = 'x'`;
  assert.ok(!walk((await plan(m))[0].Plan).some(n => n['Node Type'] === 'Seq Scan' && n['Relation Name'] === 'attempts'));
});

// -------------------------------------------------------------------------------------------- who sees what
test('UC-GH-378 a guardian reads the history of the linked children (edit and view), not the adult rows of the owner', async () => {
  await world();
  await rec(as('own'), item({ item_id: 'kid-reading' }), 'kid123abc');
  await rec(as('own'), item({ item_id: 'owner-private' }));
  for (const g of ['gran', 'teacher']) {
    const rows = await history(as(g), 'kid123abc');
    assert.deepEqual(rows.map(r => r.item_id), ['kid-reading'], g);
    assert.deepEqual(await as(g).rows('select item_id from gameshub.attempts order by id'), [{ item_id: 'kid-reading' }], g + ' direct table read');
    assert.equal((await as(g).rows('select * from gameshub.mastery')).length, 1);
  }
  assert.equal((await history(as('gran'), null)).length, 0, 'own adult rows of the guardian, none');
  assert.deepEqual((await as('own').rows('select item_id from gameshub.attempts order by id')).map(r => r.item_id), ['kid-reading', 'owner-private'], 'the owner reads the whole family');
});

test('UC-GH-379 a child sees only its own rows, never a sibling nor another family; nobody else sees anything', async () => {
  await world(); await seedClasses(db);
  await rec(as('own'), item({ item_id: 'mine' }), 'kid123abc');
  await rec(as('own'), item({ item_id: 'sibling' }), 'kid456def');
  await rec(as('own'), item({ item_id: 'parent' }));
  await rec(as('str'), item({ item_id: 'stranger' }), 'strkid001');
  assert.deepEqual((await as('kid').rows('select item_id from gameshub.attempts')).map(r => r.item_id), ['mine']);
  assert.deepEqual((await history(as('kid'), null)).map(r => r.item_id), ['mine']);
  assert.deepEqual((await history(as('kid'), 'kid456def')).map(r => r.item_id), ['mine'], 'asking for the sibling returns the own record');
  assert.deepEqual((await as('kid').rows('select skill from gameshub.mastery')).length, 1);
  // other families, direct reads and by pid
  assert.deepEqual((await as('str').rows('select item_id from gameshub.attempts')).map(r => r.item_id), ['stranger']);
  assert.equal((await as('str').fails('select * from gameshub.attempt_history($1)', ['kid123abc'])).code, '42501');
  assert.equal((await as('gran').fails('select * from gameshub.attempt_history($1)', ['strkid001'])).code, '42501');
  assert.equal((await as('adm').rows('select * from gameshub.attempts')).length, 0);
  assert.equal((await as('adm').rows('select * from gameshub.mastery')).length, 0);
  await as(null).fails('select * from gameshub.attempts');
  // a class student session sees nothing, whatever its auth id
  assert.equal((await as('stu1').rows('select * from gameshub.attempts')).length, 0);
  assert.equal((await as('stu1').rows('select * from gameshub.mastery')).length, 0);
  await as('stu1').fails('select * from gameshub.attempt_history(null)');
  // a leaked forged claim cannot widen it: still keyed by auth.uid()
  assert.equal((await as('adm', { claims: { owner_id: uid('own'), role: 'service_role' } }).rows('select * from gameshub.attempts')).length, 0);
});

// ------------------------------------------------------------------------------------- append only, grants
test('UC-GH-370 append-only: clients cannot insert, update or delete, even their own rows; the table refuses updates for everybody', async () => {
  await world();
  await rec(as('own'), item(), 'kid123abc');
  const ins = `insert into gameshub.attempts (owner_id, pid, client_key, product, activity, item_id, skill, result) values ('${uid('own')}', 'kid123abc', 'forged-key-1', 'p', 'a', 'i', 's', 'correct')`;
  for (const who of ['own', 'kid', 'gran']) {
    assert.equal((await as(who).fails(ins)).code, '42501', who + ' insert');
    assert.equal((await as(who).fails(`update gameshub.attempts set result = 'wrong'`)).code, '42501', who + ' update');
    assert.equal((await as(who).fails('delete from gameshub.attempts')).code, '42501', who + ' delete');
    assert.equal((await as(who).fails('truncate gameshub.attempts')).code, '42501', who + ' truncate');
  }
  await as(null).fails(ins);
  assert.equal((await db.query(`update gameshub.attempts set result = 'wrong'`).catch(e => e)).code, '42501', 'the owner connection is stopped by the trigger');
  assert.equal(await count(`select count(*) n from gameshub.attempts where result = 'correct'`), 1);
  const g = (await db.query(`select privilege_type from information_schema.role_table_grants where table_schema = 'gameshub' and table_name in ('attempts', 'mastery') and grantee = 'authenticated'`)).rows.map(r => r.privilege_type);
  assert.deepEqual(g, ['SELECT', 'SELECT']);
});

test('UC-GH-375 mastery cannot be written by a client; only record_attempts moves it', async () => {
  await world();
  await rec(as('own'), item({ skill: 'suma' }), 'kid123abc');
  const m = `insert into gameshub.mastery (owner_id, pid, skill, level, level_min, level_max, last_seen, next_due) values ('${uid('own')}', 'kid123abc', 'resta', 12, 1, 12, now(), now())`;
  for (const who of ['own', 'kid', 'gran']) {
    assert.equal((await as(who).fails(m)).code, '42501', who);
    assert.equal((await as(who).fails(`update gameshub.mastery set level = 12`)).code, '42501', who);
    assert.equal((await as(who).fails('delete from gameshub.mastery')).code, '42501', who);
  }
  assert.equal((await as('own').fails(`select gameshub.mastery_apply(12, 0, 0, 0, 'correct', 1, 12, now())`)).code, '42501', 'the rules function is not callable by clients');
  assert.equal(await count('select count(*) n from gameshub.mastery'), 1);
  assert.equal((await as('own').rows('select level, streak from gameshub.mastery'))[0].level, 1);
});

test('M-GRANTS-LR: the new functions are not open to PUBLIC or anonymous; helpers stay closed', async () => {
  const pub = await db.query(`select routine_name from information_schema.routine_privileges where routine_schema = 'gameshub' and grantee in ('PUBLIC', 'anonymous', 'gameshub_childlogin', 'gameshub_classlogin') and routine_name in ('record_attempts', 'attempt_history', 'erase_attempts', 'attempt_subject', 'mastery_apply', 'attempts_append_only')`);
  assert.deepEqual(pub.rows, []);
  const auth = (await db.query(`select distinct routine_name from information_schema.routine_privileges where routine_schema = 'gameshub' and grantee = 'authenticated' and routine_name in ('record_attempts', 'attempt_history', 'erase_attempts', 'attempt_subject', 'mastery_apply', 'attempts_append_only') order by 1`)).rows.map(r => r.routine_name);
  assert.deepEqual(auth, ['attempt_history', 'attempt_subject', 'erase_attempts', 'record_attempts']);
});

// ----------------------------------------------------------------------------------------------- limit
test('UC-GH-383 the daily limit is 500 new attempts per subject; the answer says when to retry; duplicates still pass; other subjects are not affected', async () => {
  await world();
  const keep = [];
  for (let b = 0; b < 10; b++) {
    const items = Array.from({ length: 50 }, () => item());
    keep.push(items[0]);
    assert.equal((await rec(as('own'), items, 'kid123abc')).stored, 50);
  }
  const over = await rec(as('own'), [item()], 'kid123abc');
  assert.equal(over.ok, false); assert.equal(over.reason, 'limit');
  assert.ok(over.retry_after > 86000 && over.retry_after <= 86400, String(over.retry_after));
  assert.equal(await count(`select count(*) n from gameshub.attempts where pid = 'kid123abc'`), 500, 'nothing stored over the limit');
  assert.deepEqual(await rec(as('own'), [keep[0]], 'kid123abc'), { ok: true, stored: 0, duplicates: 1 }, 'a retry of stored attempts is not blocked');
  assert.equal((await rec(as('kid'), [item()])).reason, 'limit', 'the child session shares the counter of its subject');
  assert.equal((await rec(as('own'), [item()], 'kid456def')).stored, 1, 'a sibling has its own counter');
  assert.equal((await rec(as('own'), [item()])).stored, 1, 'and so does the adult');
  assert.equal((await db.query(`select fails from gameshub.rate_limits where kind = 'attempts' and actor = $1`, [`a:${uid('own')}:kid123abc`])).rows[0].fails, 500);
  // a window later the counter restarts
  await db.query(`update gameshub.rate_limits set since = now() - interval '25 hours' where kind = 'attempts'`);
  assert.equal((await rec(as('own'), [item()], 'kid123abc')).stored, 1);
  assert.equal((await db.query(`select fails from gameshub.rate_limits where kind = 'attempts' and actor = $1`, [`a:${uid('own')}:kid123abc`])).rows[0].fails, 1);
});

test('UC-GH-383 a batch that would cross the limit is refused whole, a smaller one still fits', async () => {
  await world();
  for (let b = 0; b < 9; b++) await rec(as('own'), Array.from({ length: 50 }, () => item()));
  await rec(as('own'), Array.from({ length: 40 }, () => item()));                    // 490
  assert.equal((await rec(as('own'), Array.from({ length: 11 }, () => item()))).reason, 'limit');
  assert.equal(await count('select count(*) n from gameshub.attempts'), 490);
  assert.equal((await rec(as('own'), Array.from({ length: 10 }, () => item()))).stored, 10);
});

// ----------------------------------------------------------------------------------------------- erasure
test('UC-GH-380 erasure removes every attempt and the mastery of the subject, and only that subject', async () => {
  await world();
  await rec(as('own'), [item(), item({ skill: 'otra' })], 'kid123abc');
  await rec(as('own'), item(), 'kid456def');
  await rec(as('own'), item());
  await rec(as('str'), item(), 'strkid001');
  assert.equal((await as('gran').rows('select gameshub.erase_attempts($1) n', ['kid123abc']))[0].n, 2, 'an edit guardian may erase');
  assert.equal(await count(`select count(*) n from gameshub.attempts where pid = 'kid123abc'`), 0);
  assert.equal(await count(`select count(*) n from gameshub.mastery where pid = 'kid123abc'`), 0);
  assert.equal(await count(`select count(*) n from gameshub.rate_limits where actor like '%kid123abc' and kind = 'attempts'`), 0);
  assert.equal(await count('select count(*) n from gameshub.attempts'), 3, 'siblings, the adult and the stranger stay');
  assert.equal((await as('own').rows('select gameshub.erase_attempts(null) n'))[0].n, 1, 'the adult erases their own rows');
  assert.equal(await count('select count(*) n from gameshub.attempts'), 2);
  assert.equal((await as('own').rows('select gameshub.erase_attempts($1) n', ['kid456def']))[0].n, 1);
  assert.equal((await as('own').rows('select gameshub.erase_attempts($1) n', ['kid456def']))[0].n, 0, 'twice is fine');
});

test('UC-GH-380 who may not erase: the child itself, a view guardian, a stranger, a class student', async () => {
  await world(); await seedClasses(db);
  await rec(as('own'), item(), 'kid123abc');
  assert.equal((await as('kid').fails('select gameshub.erase_attempts(null)')).code, '42501');
  assert.equal((await as('kid').fails('select gameshub.erase_attempts($1)', ['kid123abc'])).code, '42501');
  assert.equal((await as('teacher').fails('select gameshub.erase_attempts($1)', ['kid123abc'])).code, '42501');
  assert.equal((await as('str').fails('select gameshub.erase_attempts($1)', ['kid123abc'])).code, '42501');
  assert.equal((await as('stu1').fails('select gameshub.erase_attempts(null)')).code, '28000');
  await as(null).fails('select gameshub.erase_attempts(null)');
  assert.equal(await count('select count(*) n from gameshub.attempts'), 1);
});

test('UC-GH-380 deleting a child or the whole account removes the log too (on delete cascade, no orphans)', async () => {
  await world();
  await rec(as('own'), item(), 'kid456def');
  await rec(as('own'), item(), 'kid123abc');
  await rec(as('own'), item());
  await rec(as('str'), item(), 'strkid001');
  await as('own').ok(`delete from gameshub.players where pid = 'kid456def' returning pid`);
  assert.equal(await count(`select count(*) n from gameshub.attempts where pid = 'kid456def'`), 0);
  assert.equal(await count(`select count(*) n from gameshub.mastery where pid = 'kid456def'`), 0);
  await as('own').any('select gameshub.delete_my_data()');
  assert.equal(await count('select count(*) n from gameshub.attempts where owner_id = $1', [uid('own')]), 0);
  assert.equal(await count('select count(*) n from gameshub.mastery where owner_id = $1', [uid('own')]), 0);
  assert.equal(await count('select count(*) n from gameshub.attempts'), 1, 'the other family keeps its record');
});

// ----------------------------------------------------------------------------------------------- mastery
const mrow = async (pid, skill) => (await db.query(`select level, streak, wrongs, box, attempts, extract(epoch from last_seen) * 1000 ls, extract(epoch from next_due) * 1000 nd, level_min, level_max
  from gameshub.mastery where coalesce(pid, '') = $1 and skill = $2`, [pid || '', skill])).rows[0];

test('UC-GH-376 SQL mastery: level goes up after 3 correct in a row, inside the range', async () => {
  await world();
  const r = { lvl_min: 2, lvl_max: 3 };
  await rec(as('own'), [item({ ...r }), item({ ...r, result: 'completed' })], 'kid123abc');
  assert.equal((await mrow('kid123abc', 'comprension')).level, 2);
  await rec(as('own'), [item({ ...r })], 'kid123abc');
  let m = await mrow('kid123abc', 'comprension');
  assert.equal(m.level, 3); assert.equal(m.streak, 0);
  await rec(as('own'), Array.from({ length: 9 }, () => item({ ...r })), 'kid123abc');
  assert.equal((await mrow('kid123abc', 'comprension')).level, 3, 'capped at the top of the range');
  assert.equal((await as('own').rows(`select level from gameshub.mastery where skill = 'comprension' and pid = 'kid123abc'`))[0].level, 3);
});

test('UC-GH-377 SQL mastery: level goes down after 3 wrong in a row, never below the range; partial breaks both runs', async () => {
  await world();
  const r = { lvl_min: 2, lvl_max: 4 };
  await rec(as('own'), Array.from({ length: 6 }, () => item({ ...r })), 'kid123abc');         // level 4
  await rec(as('own'), [item({ ...r, result: 'wrong' }), item({ ...r, result: 'wrong' })], 'kid123abc');
  assert.equal((await mrow('kid123abc', 'comprension')).level, 4);
  await rec(as('own'), [item({ ...r, result: 'partial' }), item({ ...r, result: 'wrong' })], 'kid123abc');
  assert.equal((await mrow('kid123abc', 'comprension')).level, 3, 'a partial does not reset the errors: the third wrong goes down');
  await rec(as('own'), Array.from({ length: 12 }, () => item({ ...r, result: 'wrong' })), 'kid123abc');
  assert.equal((await mrow('kid123abc', 'comprension')).level, 2, 'floored at the bottom of the range');
});

test('UC-GH-376 the SQL rules and platform/kit/mastery.js agree on random sequences (same level, streak, errors, box, due date)', async () => {
  await world();
  const results = ['correct', 'completed', 'partial', 'wrong'];
  let x = 12345; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (const [lo, hi, pid, skill] of [[1, 5, 'kid123abc', 'a'], [2, 3, 'kid123abc', 'b'], [4, 4, 'kid456def', 'c'], [3, 9, null, 'd']]) {
    const t0 = Date.now() - 20 * 86400000;
    const items = [], js = [];
    for (let i = 0; i < 80; i++) {
      const result = results[Math.floor(rnd() * (i % 17 < 6 ? 2 : 4))];
      const played = new Date(t0 + i * 3600000);
      items.push(item({ skill, result, lvl_min: lo, lvl_max: hi, played_at: played.toISOString() }));
      js.push({ skill, result, at: played.getTime() });
    }
    for (let i = 0; i < items.length; i += 40) await rec(as('own'), items.slice(i, i + 40), pid);
    const want = Mastery.fromAttempts(js, { min: lo, max: hi })[skill];
    const got = await mrow(pid, skill);
    assert.deepEqual({ level: got.level, streak: got.streak, wrongs: got.wrongs, box: got.box, attempts: got.attempts, ls: Math.round(got.ls), nd: Math.round(got.nd) },
      { level: want.level, streak: want.streak, wrongs: want.wrongs, box: want.box, attempts: want.attempts, ls: want.lastSeen, nd: want.nextDue }, `${skill} ${lo}..${hi}`);
  }
});

test('UC-GH-375 mastery is per subject and skill, and the range of the latest attempt pulls the level back', async () => {
  await world();
  await rec(as('own'), Array.from({ length: 6 }, () => item({ lvl_min: 1, lvl_max: 6 })), 'kid123abc');
  assert.equal((await mrow('kid123abc', 'comprension')).level, 3);
  assert.equal(await mrow('kid456def', 'comprension'), undefined);
  assert.equal(await mrow(null, 'comprension'), undefined);
  await rec(as('own'), [item({ lvl_min: 1, lvl_max: 2, result: 'partial' })], 'kid123abc');
  const m = await mrow('kid123abc', 'comprension');
  assert.equal(m.level, 2); assert.equal(m.level_max, 2);
  await rec(as('own'), [item({ skill: 'otra' })], 'kid123abc');
  assert.equal(await count(`select count(*) n from gameshub.mastery where pid = 'kid123abc'`), 2);
});

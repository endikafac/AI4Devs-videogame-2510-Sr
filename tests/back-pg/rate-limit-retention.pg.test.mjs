// UC-GH-514 retention of rate limit rows (db/gameshub 0008), on PGlite.
import assert from 'node:assert/strict';
import test, { before, after, beforeEach } from 'node:test';
import { openDb, reset, caller } from './harness.mjs';

let db;
before(async () => { db = await openDb(); });
after(async () => { await db.close(); });
beforeEach(async () => { await reset(db); await db.exec('truncate gameshub.rate_limits'); });

const count = async () => Number((await db.query('select count(*) n from gameshub.rate_limits')).rows[0].n);
async function seed() {
  await db.query(`insert into gameshub.rate_limits (actor, kind, fails, since) values
    ('old-unknown', 'childpin', 1, now() - interval '45 days'),
    ('old-class',   'classpin', 3, now() - interval '31 days'),
    ('recent',      'childpin', 4, now() - interval '2 days'),
    ('locked-now',  'childpin', 5, now())`);
}

test('UC-GH-514 should_delete_only_rows_older_than_the_retention_when_purging', async () => {
  await seed();
  const r = await db.query('select gameshub.rl_purge() n');
  assert.equal(Number(r.rows[0].n), 2);
  const left = (await db.query('select actor from gameshub.rate_limits order by actor')).rows.map(x => x.actor);
  assert.deepEqual(left, ['locked-now', 'recent']);
});

test('UC-GH-514 should_accept_a_custom_window_and_refuse_a_dangerous_one_when_purging', async () => {
  await seed();
  assert.equal(Number((await db.query(`select gameshub.rl_purge(interval '1 day') n`)).rows[0].n), 3);
  assert.equal(await count(), 1);
  await assert.rejects(db.query(`select gameshub.rl_purge(interval '5 minutes')`), /at least one hour/);
  await assert.rejects(db.query(`select gameshub.rl_purge(null)`), /at least one hour/);
  assert.equal(await count(), 1);
});

test('UC-GH-514 should_not_let_a_signed_in_user_or_the_login_service_purge_when_calling_it', async () => {
  await seed();
  await caller(db, 'own').fails('select gameshub.rl_purge()');
  await caller(db, null, { role: 'gameshub_childlogin' }).fails('select gameshub.rl_purge()');
  assert.equal(await count(), 4);
});

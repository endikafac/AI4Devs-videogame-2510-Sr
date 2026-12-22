// Rate limiter and login handlers with limits (scripts/rate-limiter.mjs, audit O-09). Fake clocks, no sleeps.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { createRateLimiter, checkLoginRate, LOGIN_LIMITS } from '../../scripts/rate-limiter.mjs';
import * as child from '../../scripts/child-login-handler.mjs';
import * as klass from '../../scripts/class-login-handler.mjs';

function clock(start = 1000000) { const c = { t: start, now: () => c.t, adv: ms => { c.t += ms; } }; return c; }

test('should_block_after_max_and_allow_again_when_window_slides', () => {
  const c = clock(); const l = createRateLimiter({ max: 3, windowMs: 10000, now: c.now });
  assert.deepEqual(l.hit('a'), { allowed: true, remaining: 2, retryAfterSec: 0 });
  c.adv(1000); l.hit('a'); c.adv(1000); assert.equal(l.hit('a').remaining, 0);
  c.adv(1000);
  assert.deepEqual(l.hit('a'), { allowed: false, remaining: 0, retryAfterSec: 7 });   // first hit leaves at +10000, now +3000
  c.adv(7000);
  assert.equal(l.hit('a').allowed, true);   // the oldest hit slid out
  assert.equal(l.hit('a').allowed, false);
});

test('should_not_extend_block_when_denied_attempts_keep_coming', () => {
  const c = clock(); const l = createRateLimiter({ max: 1, windowMs: 5000, now: c.now });
  l.hit('a'); c.adv(4000); assert.equal(l.hit('a').retryAfterSec, 1);
  c.adv(1000); assert.equal(l.hit('a').allowed, true);
});

test('should_round_retry_after_up_and_never_below_one', () => {
  const c = clock(); const l = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
  l.hit('a'); c.adv(999); assert.equal(l.hit('a').retryAfterSec, 1);
  c.adv(0); const l2 = createRateLimiter({ max: 1, windowMs: 2500, now: c.now }); l2.hit('b'); assert.equal(l2.hit('b').retryAfterSec, 3);
});

test('should_keep_keys_independent_and_namespaces_separate', () => {
  const l = createRateLimiter({ max: 1, windowMs: 1000, now: clock().now });
  assert.equal(l.hit('ip:1.1.1.1').allowed, true);
  assert.equal(l.hit('ip:1.1.1.1').allowed, false);
  assert.equal(l.hit('ip:2.2.2.2').allowed, true);
  assert.equal(l.hit('all').allowed, true);
  assert.equal(l.hit('user:1.1.1.1').allowed, true);
});

test('should_reset_one_key_when_reset_is_called', () => {
  const l = createRateLimiter({ max: 1, windowMs: 1000, now: clock().now });
  l.hit('a'); l.hit('b'); l.reset('a'); l.reset('missing');
  assert.equal(l.hit('a').allowed, true);
  assert.equal(l.hit('b').allowed, false);
});

test('should_evict_expired_keys_when_store_is_full', () => {
  const c = clock(); const l = createRateLimiter({ max: 1, windowMs: 1000, now: c.now, maxKeys: 3 });
  l.hit('a'); l.hit('b'); l.hit('c'); assert.equal(l.size(), 3);
  c.adv(2000); l.hit('d');
  assert.equal(l.size(), 1);
});

test('should_cap_keys_and_drop_the_oldest_when_all_are_live', () => {
  const l = createRateLimiter({ max: 1, windowMs: 100000, now: clock().now, maxKeys: 3 });
  l.hit('a'); l.hit('b'); l.hit('c'); l.hit('d');
  assert.equal(l.size(), 3);
  assert.equal(l.hit('a').allowed, true);   // evicted, so counted from zero again
  assert.equal(l.hit('d').allowed, false);
});

test('should_evict_the_least_recently_used_key_when_cap_is_reached', () => {
  const c = clock(); const l = createRateLimiter({ max: 2, windowMs: 100000, now: c.now, maxKeys: 2 });
  l.hit('a'); l.hit('b'); c.adv(1); l.hit('a');   // a is fresher than b
  l.hit('c');                                     // evicts b
  assert.equal(l.hit('a').remaining, 0);          // a kept its two hits
});

test('should_not_throw_when_keys_are_odd', () => {
  const l = createRateLimiter({ max: 2, windowMs: 1000, now: clock().now });
  for (const k of [undefined, 0, {}, Symbol.iterator.description]) assert.equal(l.hit(k).allowed, true);
  assert.equal(l.hit(null).allowed, true);    // undefined and null share the empty key (second hit)
  assert.equal(l.hit('').allowed, false);     // third hit on the empty key
  l.hit('x'.repeat(100000));
  assert.equal(l.hit('x'.repeat(200) + 'different tail').remaining, 0);   // truncated to 200 chars: same key
  assert.equal(l.hit('x'.repeat(5000)).allowed, false);
});

test('should_use_date_now_by_default_and_expose_documented_defaults', () => {
  const l = createRateLimiter({ max: 1, windowMs: 60000 });
  assert.equal(l.hit('k').allowed, true);
  assert.equal(l.hit('k').allowed, false);
  assert.deepEqual(LOGIN_LIMITS.perIp, { max: 20, windowMs: 900000 });
  assert.deepEqual(LOGIN_LIMITS.global, { max: 600, windowMs: 60000 });
});

test('should_return_null_without_limiter_and_spend_global_only_after_ip_passes', () => {
  assert.equal(checkLoginRate({ ip: '1.1.1.1' }), null);
  const c = clock();
  const ipL = createRateLimiter({ max: 1, windowMs: 1000, now: c.now });
  const gL = createRateLimiter({ max: 5, windowMs: 1000, now: c.now });
  assert.equal(checkLoginRate({ limiter: ipL, globalLimiter: gL, ip: 'a' }), null);
  assert.equal(checkLoginRate({ limiter: ipL, globalLimiter: gL, ip: 'a' }), 1);
  assert.equal(gL.hit('all').remaining, 3);   // the blocked request did not spend global budget
});

// ---- handlers ----
const SALT = Buffer.from('0123456789abcdef').toString('base64');
async function record(secret, iter = 2000) {
  const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(SALT, 'base64'), iterations: iter }, key, 256);
  return { v: 1, alg: 'PBKDF2-SHA256', iter, salt: SALT, hash: Buffer.from(bits).toString('base64') };
}
const AUTH = '11111111-1111-4111-8111-111111111111';
const SID = '22222222-2222-4222-8222-222222222222';

function mk(begin, extra = {}) {
  const calls = { begin: 0, dummy: [] };
  return {
    calls,
    d: {
      db: { begin: async () => { calls.begin++; return begin(); }, ok: async () => {} },
      auth: { ensureUser: async () => AUTH, mint: async () => 'jwt' },
      dummyVerify: async s => { calls.dummy.push(s); },
      ...extra,
    },
  };
}
const goodChild = async () => ({ ok: true, pid: 'kid123abc', username: 'Pipo', avatar: 'x', auth_id: null, pin: await record('123456'), pin_kind: 'pin' });
const goodClass = async () => ({ ok: true, student_id: SID, alias: 'a', avatar: 'x', class_id: 'c', class_name: '3A', auth_id: null, pin: await record('4821') });
const childBody = { login: 'pipo', secret: '123456' };
const classBody = { code: 'ABCDEF', student: SID, pin: '4821' };

for (const [name, H, good, body] of [['child', child, goodChild, childBody], ['class', klass, goodClass, classBody]]) {
  test(`UC-GH-503 UC-GH-504 should_answer_429_before_touching_db_when_ip_limit_is_hit (${name})`, async () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 1000, now: clock().now });
    const { calls, d } = mk(good, { limiter, globalLimiter: createRateLimiter({ max: 99, windowMs: 1000, now: clock().now }), ip: '9.9.9.9' });
    assert.equal((await H.handleLogin(body, d)).status, 200);
    assert.equal((await H.handleLogin(body, d)).status, 200);
    assert.equal(calls.begin, 2);
    const r = await H.handleLogin(body, d);
    assert.deepEqual(r, { status: 429, body: { error: 'rate_limited', retry_after: 1 } });
    assert.equal(calls.begin, 2);   // the db was not called
    assert.equal((await H.handleLogin(body, { ...d, ip: '8.8.8.8' })).status, 200);   // another IP is fine
  });

  test(`UC-GH-504 should_answer_429_when_global_limit_is_hit (${name})`, async () => {
    const c = clock();
    const limiter = createRateLimiter({ max: 100, windowMs: 1000, now: c.now });
    const globalLimiter = createRateLimiter({ max: 2, windowMs: 60000, now: c.now });
    const { calls, d } = mk(good, { limiter, globalLimiter });
    await H.handleLogin(body, { ...d, ip: '1' }); await H.handleLogin(body, { ...d, ip: '2' });
    const r = await H.handleLogin(body, { ...d, ip: '3' });
    assert.equal(r.status, 429); assert.equal(r.body.error, 'rate_limited'); assert.equal(r.body.retry_after, 60);
    assert.equal(calls.begin, 2);
  });

  test(`should_validate_shape_first_and_not_count_when_input_is_malformed (${name})`, async () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: clock().now });
    const { calls, d } = mk(good, { limiter, ip: 'x' });
    assert.equal((await H.handleLogin({}, d)).status, 400);
    assert.equal((await H.handleLogin(null, d)).status, 400);
    assert.equal(calls.begin, 0);
    assert.equal((await H.handleLogin(body, d)).status, 200);   // the bad requests spent no budget
  });

  test(`should_return_identical_401_when_login_is_unknown_or_secret_is_wrong (${name})`, async () => {
    const unknown = mk(async () => null); const wrong = mk(async () => ({ ...(await good()), pin: await record('000000') }), {});
    const noPin = mk(async () => ({ ...(await good()), pin: null }));
    const a = await H.handleLogin(body, unknown.d); const b = await H.handleLogin(body, wrong.d); const n = await H.handleLogin(body, noPin.d);
    assert.deepEqual(a, { status: 401, body: { error: 'invalid' } });
    assert.deepEqual(b, a); assert.deepEqual(n, a);
  });

  test(`UC-GH-502 should_run_the_dummy_verification_when_login_is_unknown_or_has_no_secret (${name})`, async () => {
    const unknown = mk(async () => ({ ok: false, reason: 'unknown' }));
    await H.handleLogin(body, unknown.d);
    assert.equal(unknown.calls.dummy.length, 1);
    const noPin = mk(async () => ({ ...(await good()), pin: null }));
    await H.handleLogin(body, noPin.d);
    assert.equal(noPin.calls.dummy.length, 1);
    const ok = mk(good); await H.handleLogin(body, ok.d);
    assert.equal(ok.calls.dummy.length, 0);   // a real record is verified for real, no dummy
  });

  test(`should_still_return_429_locked_when_the_sql_lock_is_active (${name})`, async () => {
    const limiter = createRateLimiter({ max: 5, windowMs: 1000, now: clock().now });
    const { calls, d } = mk(async () => ({ ok: false, reason: 'locked', retry_after: 321 }), { limiter, ip: 'x' });
    assert.deepEqual(await H.handleLogin(body, d), { status: 429, body: { error: 'locked', retry_after: 321 } });
    assert.equal(calls.dummy.length, 0);
  });

  test(`should_behave_as_before_when_no_limiter_is_given (${name})`, async () => {
    const { d } = mk(good);
    delete d.dummyVerify;
    const r = await H.handleLogin(body, d);
    assert.equal(r.status, 200); assert.equal(r.body.token, 'jwt');
    const u = mk(async () => null); delete u.d.dummyVerify;
    assert.equal((await H.handleLogin(body, u.d)).status, 401);   // real default dummy verification runs
  });

  test(`should_have_a_dummy_record_with_production_iterations_that_never_verifies (${name})`, async () => {
    assert.equal(H.DUMMY_RECORD.iter, 100000);
    assert.equal(Object.isFrozen(H.DUMMY_RECORD), true);
    assert.equal(await H.verifyDummy('123456'), undefined);
    assert.equal(await (name === 'child' ? child.verifySecretRecord('123456', H.DUMMY_RECORD, 'pin') : klass.verifyPinRecord('4821', H.DUMMY_RECORD)), false);
  });
}

test('should_use_phrase_kind_for_the_dummy_when_secret_is_not_a_pin (child)', async () => {
  assert.equal(await child.verifyDummy('a secret phrase'), undefined);
  assert.equal(await child.verifyDummy('12'), undefined);
});

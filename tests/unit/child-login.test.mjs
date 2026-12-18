// Reference child login service (scripts/child-login-handler.mjs): input checks, secret check, answers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { handleLogin, loginKey, secretShape, verifySecretRecord, TOKEN_TTL_SECONDS } from '../../scripts/child-login-handler.mjs';

const SALT = Buffer.from('0123456789abcdef').toString('base64');
async function record(secret, iter = 2000) {
  const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(SALT, 'base64'), iterations: iter }, key, 256);
  return { v: 1, alg: 'PBKDF2-SHA256', iter, salt: SALT, hash: Buffer.from(bits).toString('base64') };
}
const AUTH = '11111111-1111-4111-8111-111111111111';

function deps(over = {}) {
  const calls = { begin: [], ok: [], ensure: [], mint: [] };
  return {
    calls,
    db: {
      begin: async l => { calls.begin.push(l); return over.begin ? over.begin(l) : { ok: true, pid: 'kid123abc', username: 'Pipo', avatar: 'x', auth_id: null, pin: await record('123456'), pin_kind: 'pin' }; },
      ok: async (p, a) => { calls.ok.push([p, a]); },
    },
    auth: {
      ensureUser: async p => { calls.ensure.push(p); return AUTH; },
      mint: async (a, t) => { calls.mint.push([a, t]); return 'jwt.token'; },
    },
  };
}

test('UC-GH-402 loginKey matches the nickname key of the browser (case and accents)', () => {
  assert.equal(loginKey('  ÁLEX '), 'alex');
  assert.equal(loginKey(null), '');
  assert.equal(loginKey('Pipo'), 'pipo');
});

test('UC-GH-402 secret shapes: PIN of 6 digits (4 legacy), phrase of 6 to 64 characters', () => {
  assert.equal(secretShape('123456', 'pin'), true);
  assert.equal(secretShape('1234', 'pin'), true);
  assert.equal(secretShape('12345', 'pin'), false);
  assert.equal(secretShape('12a456', 'pin'), false);
  assert.equal(secretShape('1234567', 'pin'), false);
  assert.equal(secretShape('gatito', 'phrase'), true);
  assert.equal(secretShape('gato', 'phrase'), false);
  assert.equal(secretShape('x'.repeat(64), 'phrase'), true);
  assert.equal(secretShape('x'.repeat(65), 'phrase'), false);
  assert.equal(secretShape(123456, 'pin'), false);
});

test('UC-GH-402 verifySecretRecord: right secret passes, wrong or malformed never', async () => {
  const r = await record('123456');
  assert.equal(await verifySecretRecord('123456', r, 'pin'), true);
  assert.equal(await verifySecretRecord('123457', r, 'pin'), false);
  assert.equal(await verifySecretRecord('123456', null, 'pin'), false);
  assert.equal(await verifySecretRecord('123456', { ...r, iter: 10 }, 'pin'), false);
  assert.equal(await verifySecretRecord('123456', { ...r, iter: 2000000 }, 'pin'), false);
  assert.equal(await verifySecretRecord('123456', { ...r, salt: '' }, 'pin'), false);
  assert.equal(await verifySecretRecord('123456', { ...r, hash: 'AAAA' }, 'pin'), false);
  assert.equal(await verifySecretRecord('123456', { ...r, hash: '%%%' }, 'pin'), false);
  const p = await record('gatito');
  assert.equal(await verifySecretRecord('gatito', p, 'phrase'), true);
  assert.equal(await verifySecretRecord('gatito', p, 'pin'), false);              // shape of the kind is enforced first
});

test('UC-GH-403 login ok: a first login creates the identity, binds it and returns a token', async () => {
  const d = deps();
  const r = await handleLogin({ login: ' PIPO ', secret: '123456' }, d);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { token: 'jwt.token', expires_in: TOKEN_TTL_SECONDS, child: { pid: 'kid123abc', username: 'Pipo', avatar: 'x' } });
  assert.deepEqual(d.calls.begin, ['pipo']);
  assert.deepEqual(d.calls.ensure, ['kid123abc']);
  assert.deepEqual(d.calls.ok, [['kid123abc', AUTH]]);
  assert.deepEqual(d.calls.mint, [[AUTH, TOKEN_TTL_SECONDS]]);
});

test('UC-GH-403 login ok: a bound child reuses its identity and honours a custom ttl', async () => {
  const bound = '22222222-2222-4222-8222-222222222222';
  const d = deps({ begin: async () => ({ ok: true, pid: 'p', username: 'u', avatar: null, auth_id: bound, pin: await record('gatito'), pin_kind: 'phrase' }) });
  const r = await handleLogin({ login: 'pipo', secret: 'gatito' }, { ...d, ttl: 60 });
  assert.equal(r.status, 200);
  assert.deepEqual(d.calls.ensure, []);
  assert.deepEqual(d.calls.ok, [['p', bound]]);
  assert.deepEqual(d.calls.mint, [[bound, 60]]);
});

test('UC-GH-402 login refused: unknown login, no secret and wrong secret give the same 401 and bind nothing', async () => {
  for (const mk of [
    { begin: async () => ({ ok: false, reason: 'invalid' }) },
    { begin: async () => null },
    {},
  ]) {
    const d = deps(mk);
    const r = await handleLogin({ login: 'pipo', secret: mk.begin ? '123456' : '000000' }, d);
    assert.deepEqual(r, { status: 401, body: { error: 'invalid' } });
    assert.deepEqual(d.calls.ok, []);
    assert.deepEqual(d.calls.mint, []);
  }
});

test('UC-GH-402 login locked: 429 with retry_after, no secret check, default when missing', async () => {
  let d = deps({ begin: async () => ({ ok: false, reason: 'locked', retry_after: 321 }) });
  assert.deepEqual(await handleLogin({ login: 'pipo', secret: '123456' }, d), { status: 429, body: { error: 'locked', retry_after: 321 } });
  d = deps({ begin: async () => ({ ok: false, reason: 'locked' }) });
  assert.deepEqual((await handleLogin({ login: 'pipo', secret: '123456' }, d)).body, { error: 'locked', retry_after: 900 });
});

test('UC-GH-402 malformed input never reaches the database', async () => {
  for (const body of [null, {}, { login: '', secret: '123456' }, { login: 'x'.repeat(61), secret: '123456' }, { login: 'pipo' }, { login: 'pipo', secret: 123456 }, { login: 'pipo', secret: '12' }, { login: 'pipo', secret: 'x'.repeat(65) }]) {
    const d = deps();
    assert.deepEqual(await handleLogin(body, d), { status: 400, body: { error: 'bad_request' } });
    assert.deepEqual(d.calls.begin, []);
  }
});

test('UC-GH-403 a bad identity from the auth service stops the login before binding', async () => {
  const d = deps();
  d.auth.ensureUser = async () => 'not-a-uuid';
  await assert.rejects(handleLogin({ login: 'pipo', secret: '123456' }, d), /bad id/);
  assert.deepEqual(d.calls.ok, []);
});

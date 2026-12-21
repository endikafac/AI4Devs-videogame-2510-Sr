// Child login service: the request logic as pure functions with injected dependencies.
//
// REFERENCE of the server component for the sign in of a child of a family (docs/core-platform.md, phase 1),
// same shape as scripts/class-login-handler.mjs. Nothing here is deployed by this repository. A serverless
// function wraps handleLogin with real dependencies:
//   db    the two SQL functions of migration 0005 through the role `gameshub_childlogin`
//         (child_login_begin, child_login_ok), connection string only in the environment;
//   auth  creates (once per child) a Neon Auth user WITHOUT e-mail and mints its short session token.
//
// What stays in SQL on purpose: the lock after failed attempts (5 in 15 minutes, counted before the secret is
// checked, also for logins that do not exist) and the one time binding of the child to its auth identity.
// What lives here: input validation, the PBKDF2 check and the token.
//
// The secret is a PIN (6 digits; a legacy 4 digit PIN keeps working) or a short phrase of 6 to 64 characters,
// as recorded in `pin_kind`. The same PBKDF2 record the browser writes (PlatformFirestore.hashPin) is verified.
import { webcrypto } from 'node:crypto';
import { checkLoginRate } from './rate-limiter.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TOKEN_TTL_SECONDS = 4 * 60 * 60;          // a family session: four hours, then the secret again

const b64 = s => Uint8Array.from(Buffer.from(String(s), 'base64'));

/** Same key as platform/identity.js nicknameKey: case and accent insensitive. */
export const loginKey = n => String(n == null ? '' : n).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Is this input shaped like a secret of this kind? (checked before any database or hashing work) */
export function secretShape(secret, kind) {
  if (typeof secret !== 'string') return false;
  if (kind === 'phrase') return secret.length >= 6 && secret.length <= 64;
  return /^[0-9]{4}$|^[0-9]{6}$/.test(secret);
}

/** PBKDF2-SHA256, constant time compare, malformed records never match. */
export async function verifySecretRecord(secret, rec, kind) {
  if (!secretShape(secret, kind)) return false;
  if (!rec || typeof rec !== 'object' || typeof rec.salt !== 'string' || typeof rec.hash !== 'string' || !rec.salt || !rec.hash) return false;
  const iter = Number(rec.iter);
  if (!Number.isInteger(iter) || iter < 1000 || iter > 1000000) return false;
  try {
    const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
    const got = new Uint8Array(await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(rec.salt), iterations: iter }, key, 256));
    const want = b64(rec.hash);
    if (got.length !== want.length) return false;
    let diff = 0;
    for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
    return diff === 0;
  } catch { return false; }
}

/**
 * Fixed record with the same iteration count as real records (PlatformFirestore.PIN_ITER). It is verified when the
 * login is unknown or has no secret, so the response time does not tell an existing login from an unknown one.
 * The hash is not derived from any real secret.
 */
export const DUMMY_RECORD = Object.freeze({ v: 1, alg: 'PBKDF2-SHA256', iter: 100000, salt: 'ZHVtbXktc2FsdC1mb3ItdGltaW5n', hash: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' });

/** One PBKDF2 run against DUMMY_RECORD; the result is always discarded. */
export async function verifyDummy(secret) {
  await verifySecretRecord(secret, DUMMY_RECORD, /^[0-9]{4,6}$/.test(secret) ? 'pin' : 'phrase');
}

/**
 * POST /login { login, secret }
 *   200 { token, expires_in, child: { pid, username, avatar } }
 *   401 { error: 'invalid' }   unknown login, no secret set, wrong secret: the same answer for all
 *   429 { error: 'locked', retry_after }
 *   429 { error: 'rate_limited', retry_after }   per IP or global limit, answered before the database is touched
 *   400 malformed input (nothing reaches the database)
 * The secret is never logged and never echoed.
 */
export async function handleLogin(body, { db, auth, ttl = TOKEN_TTL_SECONDS, limiter, globalLimiter, ip, dummyVerify = verifyDummy }) {
  const login = loginKey(body && body.login);
  const secret = body && body.secret;
  if (!login || login.length > 60 || typeof secret !== 'string' || secret.length < 4 || secret.length > 64) return { status: 400, body: { error: 'bad_request' } };
  const wait = checkLoginRate({ limiter, globalLimiter, ip });   // before the database: a blocked request counts nothing
  if (wait !== null) return { status: 429, body: { error: 'rate_limited', retry_after: wait } };
  const b = await db.begin(login);                              // counts the attempt before anything else
  if (!b || b.ok !== true) {
    if (b && b.reason === 'locked') return { status: 429, body: { error: 'locked', retry_after: Number(b.retry_after) || 900 } };
    await dummyVerify(secret);                                  // same work as a real check: equal timing
    return { status: 401, body: { error: 'invalid' } };
  }
  if (!b.pin) await dummyVerify(secret);                          // no secret set: still one verification
  if (!(await verifySecretRecord(secret, b.pin, b.pin_kind))) return { status: 401, body: { error: 'invalid' } };
  const authId = b.auth_id || await auth.ensureUser(b.pid);     // a Neon Auth user with no e-mail, created once
  if (!UUID.test(String(authId))) throw new Error('auth service returned a bad id');
  await db.ok(b.pid, authId);                                    // clears the counter, binds the identity (once)
  const token = await auth.mint(authId, ttl);
  return { status: 200, body: { token, expires_in: ttl, child: { pid: b.pid, username: b.username, avatar: b.avatar } } };
}

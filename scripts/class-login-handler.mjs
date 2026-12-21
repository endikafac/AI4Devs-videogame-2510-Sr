// Class login service: the request logic, as pure functions with injected dependencies.
//
// This is the REFERENCE of the phase 2 server component (docs/clases-profesorado.md, section 5): a
// student without a Google account signs in with class code + alias + PIN, and the Neon Data API only
// accepts JWTs of Neon Auth, so something outside the database has to turn a right PIN into a session.
// Nothing here is deployed by this repository. A serverless function (Vercel, Cloudflare...) wraps these two
// functions with real dependencies:
//   db    the three SQL functions of migration 0003 through the role `gameshub_classlogin`
//         (class_roster, student_login_begin, student_login_ok), connection string only in the environment;
//   auth  creates (once per student) a Neon Auth user WITHOUT e-mail and mints its short session token.
//
// What stays in SQL on purpose: the roster, the lock after failed PINs (5 attempts in 15 minutes, counted
// before the PIN is checked) and the one time binding of the student to its auth identity.
// What lives here: the PBKDF2 check (the same parameters as PlatformFirestore.hashPin) and the token.
import { webcrypto } from 'node:crypto';
import { checkLoginRate } from './rate-limiter.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE6 = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/;
export const TOKEN_TTL_SECONDS = 2 * 60 * 60;       // a school session: two hours, then PIN again

const b64 = s => Uint8Array.from(Buffer.from(String(s), 'base64'));
const normCode = c => String(c == null ? '' : c).toUpperCase().replace(/[\s-]+/g, '');

/** Same check as PlatformFirestore.verifyPin: PBKDF2-SHA256, constant time compare, malformed records never match. */
export async function verifyPinRecord(pin, rec) {
  if (typeof pin !== 'string' || !/^[0-9]{4}$/.test(pin)) return false;
  if (!rec || typeof rec !== 'object' || typeof rec.salt !== 'string' || typeof rec.hash !== 'string' || !rec.salt || !rec.hash) return false;
  const iter = Number(rec.iter);
  if (!Number.isInteger(iter) || iter < 1000 || iter > 1000000) return false;
  try {
    const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const got = new Uint8Array(await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(rec.salt), iterations: iter }, key, 256));
    const want = b64(rec.hash);
    if (got.length !== want.length) return false;
    let diff = 0;
    for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
    return diff === 0;
  } catch { return false; }
}

/** Fixed record (same iteration count as real ones) verified when the student is unknown or has no PIN: equal timing. */
export const DUMMY_RECORD = Object.freeze({ v: 1, alg: 'PBKDF2-SHA256', iter: 100000, salt: 'ZHVtbXktc2FsdC1mb3ItdGltaW5n', hash: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' });

/** One PBKDF2 run against DUMMY_RECORD; the result is always discarded. */
export async function verifyDummy(pin) { await verifyPinRecord(pin, DUMMY_RECORD); }

/** GET /roster?code=ABCDEF -> 200 { class_name, students: [{ id, alias, avatar }] } | 404 (unknown or closed code: one answer) | 400. */
export async function handleRoster(query, { db }) {
  const code = normCode(query && query.code);
  if (!CODE6.test(code)) return { status: 404, body: { error: 'not_found' } };
  const r = await db.roster(code);
  if (!r) return { status: 404, body: { error: 'not_found' } };
  return { status: 200, body: r };
}

/**
 * POST /login { code, student, pin }
 *   200 { token, expires_in, student: { id, alias, avatar, class_id, class_name } }
 *   401 { error: 'invalid' }   wrong code, wrong student, wrong PIN, no PIN: the same answer for all
 *   429 { error: 'locked', retry_after }
 *   429 { error: 'rate_limited', retry_after }   per IP or global limit, answered before the database is touched
 *   400 malformed input
 * The PIN is never logged and never echoed.
 */
export async function handleLogin(body, { db, auth, ttl = TOKEN_TTL_SECONDS, limiter, globalLimiter, ip, dummyVerify = verifyDummy }) {
  const code = normCode(body && body.code);
  const student = String((body && body.student) || '');
  const pin = body && body.pin;
  if (!CODE6.test(code) || !UUID.test(student) || typeof pin !== 'string' || !/^[0-9]{4}$/.test(pin)) return { status: 400, body: { error: 'bad_request' } };
  const wait = checkLoginRate({ limiter, globalLimiter, ip });   // before the database: a blocked request counts nothing
  if (wait !== null) return { status: 429, body: { error: 'rate_limited', retry_after: wait } };
  const b = await db.begin(code, student);                      // counts the attempt before anything else
  if (!b || b.ok !== true) {
    if (b && b.reason === 'locked') return { status: 429, body: { error: 'locked', retry_after: Number(b.retry_after) || 900 } };
    await dummyVerify(pin);                                     // same work as a real check: equal timing
    return { status: 401, body: { error: 'invalid' } };
  }
  if (!b.pin) await dummyVerify(pin);                            // no PIN set: still one verification
  if (!(await verifyPinRecord(pin, b.pin))) return { status: 401, body: { error: 'invalid' } };
  const authId = b.auth_id || await auth.ensureUser(student);   // a Neon Auth user with no e-mail, created once
  await db.ok(student, authId);                                  // clears the counter, binds the identity (once)
  const token = await auth.mint(authId, ttl);
  return { status: 200, body: { token, expires_in: ttl, student: { id: b.student_id, alias: b.alias, avatar: b.avatar, class_id: b.class_id, class_name: b.class_name } } };
}

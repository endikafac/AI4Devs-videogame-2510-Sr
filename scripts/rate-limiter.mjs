// Sliding window rate limiter: pure logic with an injectable clock and an in-memory Map store.
//
// REFERENCE of the per-IP and global limits of the login services (audit O-09, SEC-AUTH-04, SEC-API-01).
// DEPLOYMENT NOTE: in a serverless deployment every instance has its own memory, so a Map store only limits
// per instance. In production the store must be shared (Redis/Upstash with the same sliding window, or a SQL
// table such as gameshub.rate_limits keyed by (key, window)). This module is the logic to port and to test against.
//
// Namespaces: callers pass the prefix inside the key ('ip:' + ip, 'all'). The key is used verbatim, so two
// namespaces never collide as long as their prefixes differ.

const MAX_KEY_LENGTH = 200;

export const LOGIN_LIMITS = Object.freeze({
  perIp: Object.freeze({ max: 20, windowMs: 15 * 60 * 1000 }),   // 20 attempts per IP per 15 minutes (tunable)
  global: Object.freeze({ max: 600, windowMs: 60 * 1000 }),      // 600 attempts per minute for the whole service (tunable)
});

const normKey = key => String(key == null ? '' : key).slice(0, MAX_KEY_LENGTH);

/**
 * @param {{ max: number, windowMs: number, now?: () => number, maxKeys?: number }} opts
 * @returns {{ hit(key: unknown): { allowed: boolean, remaining: number, retryAfterSec: number }, reset(key: unknown): void, size(): number }}
 */
export function createRateLimiter({ max, windowMs, now = Date.now, maxKeys = 10000 }) {
  const store = new Map();   // key -> ascending array of hit timestamps (ms) inside the window

  function prune(t) {
    for (const [k, hits] of store) {
      if (hits.length === 0 || t - hits[hits.length - 1] >= windowMs) store.delete(k);
    }
  }

  return {
    /** Counts one attempt. Denied attempts are not recorded (a blocked client does not extend its own block). */
    hit(key) {
      const k = normKey(key);
      const t = now();
      let hits = store.get(k);
      if (hits) {
        let i = 0;
        while (i < hits.length && t - hits[i] >= windowMs) i++;
        if (i > 0) hits.splice(0, i);
      } else {
        if (store.size >= maxKeys) {
          prune(t);
          while (store.size >= maxKeys) store.delete(store.keys().next().value);   // oldest inserted first
        }
        hits = [];
        store.set(k, hits);
      }
      if (hits.length >= max) {
        const retryAfterSec = Math.max(1, Math.ceil((hits[0] + windowMs - t) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
      }
      hits.push(t);
      store.delete(k); store.set(k, hits);   // refresh insertion order so eviction drops the least recently used key
      return { allowed: true, remaining: max - hits.length, retryAfterSec: 0 };
    },
    reset(key) { store.delete(normKey(key)); },
    size() { return store.size; },
  };
}

/**
 * Per IP then global check shared by the login handlers. Returns null when allowed, else the retry delay.
 * The global counter is only spent by requests that passed the per IP limit, so one noisy IP cannot exhaust it alone.
 */
export function checkLoginRate({ limiter, globalLimiter, ip }) {
  if (!limiter) return null;
  const a = limiter.hit('ip:' + ip);
  if (!a.allowed) return a.retryAfterSec;
  const g = (globalLimiter || limiter).hit('all');
  return g.allowed ? null : g.retryAfterSec;
}

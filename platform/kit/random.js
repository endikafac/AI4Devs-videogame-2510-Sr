/**
 * Games Hub kit - unbiased shuffling, picking and seeded randomness shared by the games.
 *
 *   Random.shuffle(arr, rng)   Fisher-Yates IN PLACE, returns arr. rng() -> [0,1), default Math.random
 *   Random.shuffled(arr, rng)  same on a copy, the argument is left untouched
 *   Random.pick(arr, rng)      one random element (undefined for an empty list)
 *   Random.randInt(min, max, rng)  integer in [min, max] (both included)
 *   Random.seeded(seed)        deterministic generator (mulberry32): same seed, same sequence
 *
 * Never use arr.sort(() => Math.random() - 0.5): it is biased and engine dependent.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Random = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function rnd(rng) { return typeof rng === 'function' ? rng : Math.random; }

    function shuffle(arr, rng) {
        var r = rnd(rng);
        for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(r() * (i + 1));
            var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
    }
    function shuffled(arr, rng) { return shuffle(Array.prototype.slice.call(arr), rng); }
    function pick(arr, rng) {
        if (!arr || !arr.length) return undefined;
        return arr[Math.floor(rnd(rng)() * arr.length)];
    }
    function randInt(min, max, rng) {
        var lo = Math.ceil(Math.min(min, max)), hi = Math.floor(Math.max(min, max));
        return lo + Math.floor(rnd(rng)() * (hi - lo + 1));
    }
    // mulberry32: tiny, fast, good enough for games and reproducible tests.
    function seeded(seed) {
        var a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    return { shuffle: shuffle, shuffled: shuffled, pick: pick, randInt: randInt, seeded: seeded };
});

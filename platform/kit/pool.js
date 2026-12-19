/**
 * Games Hub kit - what to offer next (docs/specs/06-learning-record.md, "Selection rules"). Pure, no DOM,
 * no storage, no clock: `now` and the random generator come in, so tests are deterministic
 * (Random.seeded(seed) from platform/kit/random.js).
 *
 * Fixed content (readings, dictations, fixed sets): attempts are { itemId, result, at } of ONE activity.
 *   Pool.fixed(ids, attempts, opts)       ids available now, in offer order, each { id, why }
 *   Pool.pickFixed(ids, attempts, opts, rng)  one { id, why } or null when the pool is empty
 *   opts: { now, repeatDays: 60, wrongDays: 1, partialDays: 2, repeat: [ids] }
 *   The LAST result of an item decides:
 *     correct / completed  leaves the pool until repeatDays (the long spaced "repaso")
 *     wrong                returns after wrongDays; partial after partialDays (both before anything new)
 *     repeat: ids asked for on purpose (history screen) are always offered first and do not change the rules
 *   Order: repeat, retry (wrong or partial, oldest first), new (never done), review (spaced, oldest first).
 *
 * Generated content (calculation, spatial, programming endless): never exhausted.
 *   Pool.pickGenerated(skills, states, opts, rng) -> { skill, level, why }
 *   states: { skill: Mastery state }; opts: { now, ranges } (a range or { skill: range }).
 *   The level is the mastery level of the skill (range.min when never seen), always inside its range.
 *   Skills the child misses (Mastery.missed) get extra weight, so they come back more often; every skill
 *   keeps weight 1 so nothing disappears.
 *   Pool.hashSeed(text) -> 32 bit integer for Random.seeded (same text, same seed).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./mastery.js'));
    else root.Pool = factory(root.Mastery);
})(typeof self !== 'undefined' ? self : this, function (Mastery) {
    'use strict';

    var DAY = 86400000;
    var DEFAULTS = { repeatDays: 60, wrongDays: 1, partialDays: 2 };
    var GOOD = { correct: 1, completed: 1 };

    function num(v, d) { var n = Number(v); return isFinite(n) && n >= 0 ? n : d; }

    // Last attempt of each item: { itemId: { result, at } }.
    function lastOf(attempts) {
        var m = {};
        (attempts || []).forEach(function (a) {
            if (!a || a.itemId == null) return;
            var cur = m[a.itemId];
            if (!cur || a.at >= cur.at) m[a.itemId] = { result: a.result, at: a.at };
        });
        return m;
    }

    function fixed(ids, attempts, opts) {
        opts = opts || {};
        var now = num(opts.now, 0);
        var repeatMs = num(opts.repeatDays, DEFAULTS.repeatDays) * DAY;
        var wrongMs = num(opts.wrongDays, DEFAULTS.wrongDays) * DAY;
        var partialMs = num(opts.partialDays, DEFAULTS.partialDays) * DAY;
        var asked = {};
        (opts.repeat || []).forEach(function (id) { asked[id] = true; });
        var last = lastOf(attempts);
        var groups = { repeat: [], retry: [], fresh: [], review: [] };
        (ids || []).forEach(function (id) {
            var l = last[id];
            if (asked[id]) groups.repeat.push({ id: id, why: 'repeat', at: 0 });
            else if (!l) groups.fresh.push({ id: id, why: 'new', at: 0 });
            else if (GOOD[l.result]) { if (now - l.at >= repeatMs) groups.review.push({ id: id, why: 'review', at: l.at }); }
            else if (now - l.at >= (l.result === 'partial' ? partialMs : wrongMs)) groups.retry.push({ id: id, why: 'retry', at: l.at });
        });
        var byAge = function (a, b) { return a.at - b.at; };
        groups.retry.sort(byAge);
        groups.review.sort(byAge);
        return groups.repeat.concat(groups.retry, groups.fresh, groups.review).map(function (e) { return { id: e.id, why: e.why }; });
    }

    // Takes the first group in order (repeat, retry, new, review) and, inside "new", a random one so two
    // children do not always read the same text first. Retry and review keep their oldest first order.
    function pickFixed(ids, attempts, opts, rng) {
        var list = fixed(ids, attempts, opts);
        if (!list.length) return null;
        var head = list[0];
        if (head.why !== 'new') return head;
        var fresh = list.filter(function (e) { return e.why === 'new'; });
        var r = typeof rng === 'function' ? rng : Math.random;
        return fresh[Math.floor(r() * fresh.length)];
    }

    function pickGenerated(skills, states, opts, rng) {
        opts = opts || {};
        var list = (skills || []).slice();
        if (!list.length) return null;
        var st = states || {};
        var now = num(opts.now, 0);
        var weights = {};
        Mastery.missed(st, now).forEach(function (m) { weights[m.skill] = m.weight; });
        var total = 0;
        var w = list.map(function (s) { var x = 1 + (weights[s] || 0); total += x; return x; });
        var r = (typeof rng === 'function' ? rng : Math.random)() * total;
        var i = 0;
        while (i < list.length - 1 && r >= w[i]) { r -= w[i]; i++; }
        var skill = list[i];
        var ranges = opts.ranges;
        var rg = Mastery.range(
            ranges && ranges.min === undefined && ranges[skill] ? ranges[skill].min : ranges && ranges.min,
            ranges && ranges.min === undefined && ranges[skill] ? ranges[skill].max : ranges && ranges.max);
        var s = st[skill];
        var level = s ? Math.max(rg.min, Math.min(rg.max, s.level)) : rg.min;
        return { skill: skill, level: level, why: weights[skill] ? 'missed' : 'regular' };
    }

    // FNV-1a, 32 bit.
    function hashSeed(text) {
        var h = 0x811c9dc5;
        var s = String(text);
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        return h >>> 0;
    }

    return { DEFAULTS: DEFAULTS, fixed: fixed, pickFixed: pickFixed, pickGenerated: pickGenerated, hashSeed: hashSeed };
});

/**
 * Games Hub kit - mastery per skill, derived from a list of attempts (docs/specs/06-learning-record.md).
 * Pure functions, no DOM, no storage, no clock (time always comes in the attempt). The Postgres twin is
 * gameshub.mastery_apply (db/gameshub/migrations/0006_learning_record.sql): change both together, the PGlite
 * tests run both on the same sequences.
 *
 *   Mastery.RULES                       constants of the rules
 *   Mastery.range(min, max)             a valid level range {min, max} (1..12, default 1..5)
 *   Mastery.rangeForBand(bandId)        level range of an age band (platform/agelevel.js ids)
 *   Mastery.initial(range, at)          state of a skill never seen
 *   Mastery.step(state, attempt, range) next state after one attempt {result, at}
 *   Mastery.fromAttempts(list, ranges)  { skill: state }; ranges is a range or { skill: range }
 *   Mastery.missed(states, now)         skills to over-represent, most urgent first
 *
 * State: { level, streak, wrongs, box, attempts, lastSeen, nextDue } (times in ms).
 *   correct / completed: streak + 1, wrongs 0, box + 1; after UP_STREAK in a row the level goes up
 *   partial:             streak 0, box - 1
 *   wrong:               streak 0, wrongs + 1, box 0; after DOWN_WRONGS in a row the level goes down
 * The level never leaves the range. Next due = at + INTERVAL_DAYS[box] days.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Mastery = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var DAY = 86400000;
    var RULES = { UP_STREAK: 3, DOWN_WRONGS: 3, MAX_BOX: 5, INTERVAL_DAYS: [1, 2, 4, 8, 16, 32], LEVEL_MIN: 1, LEVEL_MAX: 12, DEFAULT_RANGE: [1, 5] };
    // Level range inside which each age band works (proposal, spec 05: a band can raise or lower inside min..max).
    var BAND_RANGES = { b56: [1, 3], b78: [2, 4], b910: [3, 6], b1112: [5, 8], b13: [7, 10], adult: [8, 12] };
    var GOOD = { correct: 1, completed: 1 };

    function clampInt(v, lo, hi, dflt) {
        var n = Math.round(Number(v));
        if (!isFinite(n)) n = dflt;
        return Math.max(lo, Math.min(hi, n));
    }

    function range(min, max) {
        var lo = clampInt(min, RULES.LEVEL_MIN, RULES.LEVEL_MAX, RULES.DEFAULT_RANGE[0]);
        var hi = clampInt(max, RULES.LEVEL_MIN, RULES.LEVEL_MAX, RULES.DEFAULT_RANGE[1]);
        return lo <= hi ? { min: lo, max: hi } : { min: hi, max: lo };
    }

    function rangeForBand(band) {
        var r = BAND_RANGES[band];
        return r ? range(r[0], r[1]) : range();
    }

    function asRange(r) { return range(r && r.min, r && r.max); }

    function initial(r, at) {
        var rg = asRange(r);
        return { level: rg.min, streak: 0, wrongs: 0, box: 0, attempts: 0, lastSeen: at || 0, nextDue: at || 0 };
    }

    function step(state, attempt, r) {
        var rg = asRange(r);
        var s = state || initial(rg, attempt && attempt.at);
        var at = Number(attempt && attempt.at) || 0;
        var level = Math.max(rg.min, Math.min(rg.max, s.level));
        var streak = s.streak, wrongs = s.wrongs, box = s.box;
        var result = attempt && attempt.result;
        if (GOOD[result]) {
            streak += 1; wrongs = 0; box = Math.min(RULES.MAX_BOX, box + 1);
            if (streak >= RULES.UP_STREAK) { level = Math.min(rg.max, level + 1); streak = 0; }
        } else if (result === 'partial') {
            streak = 0; box = Math.max(0, box - 1);
        } else {
            streak = 0; wrongs += 1; box = 0;
            if (wrongs >= RULES.DOWN_WRONGS) { level = Math.max(rg.min, level - 1); wrongs = 0; }
        }
        return {
            level: level, streak: streak, wrongs: wrongs, box: box, attempts: s.attempts + 1,
            lastSeen: Math.max(s.lastSeen, at), nextDue: at + RULES.INTERVAL_DAYS[box] * DAY
        };
    }

    function fromAttempts(list, ranges) {
        var out = {};
        (list || []).map(function (a, i) { return { a: a, i: i }; })
            .sort(function (x, y) { return (x.a.at - y.a.at) || (x.i - y.i); })
            .forEach(function (e) {
                var r = ranges && ranges.min === undefined && ranges[e.a.skill] ? ranges[e.a.skill] : ranges;
                out[e.a.skill] = step(out[e.a.skill], e.a, r);
            });
        return out;
    }

    // Skills the child misses: errors first, then the ones whose review is due. Never-seen skills are not "missed".
    function missed(states, now) {
        return Object.keys(states || {}).map(function (skill) {
            var s = states[skill];
            return { skill: skill, wrongs: s.wrongs, box: s.box, due: s.nextDue <= now, weight: 1 + s.wrongs * 2 + (s.box === 0 ? 1 : 0) + (s.nextDue <= now ? 1 : 0) };
        }).filter(function (m) { return m.wrongs > 0 || m.box === 0 || m.due; })
          .sort(function (a, b) { return (b.weight - a.weight) || (a.skill < b.skill ? -1 : 1); });
    }

    return { RULES: RULES, BAND_RANGES: BAND_RANGES, range: range, rangeForBand: rangeForBand, initial: initial, step: step, fromAttempts: fromAttempts, missed: missed };
});

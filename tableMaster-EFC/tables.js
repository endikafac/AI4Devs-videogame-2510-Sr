/**
 * TableMaster - pure logic for "Ver las tablas" and the table ladder (no DOM).
 *  - decompose(a, b): how to build a x b from easier facts (always arithmetically exact)
 *  - zone(card): mastery zone of a fact (new, learning, growing, strong), never a grade
 *  - chooseFacts(): spaced repetition (platform/srs.js boxes) picks weak facts first
 *  - tableStars / unlocked / recommend / buildSession: the ladder and the "tablas dominadas" board
 */
(function (root, factory) {
    var srs = null;
    if (typeof module === 'object' && module.exports) { try { srs = require('../platform/srs.js'); } catch (e) { srs = null; } }
    else srs = root.PlatformSRS || null;
    var api = factory(srs);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.TMTablesLogic = api;
})(typeof self !== 'undefined' ? self : this, function (SRS) {
    'use strict';

    var MAX = 12;
    var TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    var EASY = { 1: 1, 2: 1, 5: 1, 10: 1 };
    // which factor to split first: 9 = 10-1, 11 = 10+1, 12 = 10+2, 8 = 10-2, 6 = 5+1, 4 = 2+2, 3 = 2+1, 7 = 5+2
    var SPLIT_ORDER = [9, 11, 12, 8, 6, 4, 3, 7];
    var SPLITS = {
        9: { sign: '-', parts: [10, 1] }, 11: { sign: '+', parts: [10, 1] }, 12: { sign: '+', parts: [10, 2] },
        8: { sign: '-', parts: [10, 2] }, 6: { sign: '+', parts: [5, 1] }, 4: { sign: '+', parts: [2, 2], kind: 'double2' },
        3: { sign: '+', parts: [2, 1] }, 7: { sign: '+', parts: [5, 2] }
    };

    function key(a, b) { return Math.min(a, b) + 'x' + Math.max(a, b); }
    function parseKey(k) { var m = /^(\d+)x(\d+)$/.exec(k); return m ? [Number(m[1]), Number(m[2])] : null; }
    function allKeys() { var out = []; for (var a = 1; a <= MAX; a++) for (var b = a; b <= MAX; b++) out.push(a + 'x' + b); return out; }
    function tableKeys(n) { var out = []; for (var k = 1; k <= MAX; k++) out.push(key(n, k)); return out; }

    /** Easier facts that build a x b. Returned numbers always satisfy total = a * b. */
    function decompose(a, b) {
        var total = a * b, k, s;
        // easy factor first: 1, 10, 5, 2 (in that order of simplicity)
        var easyOrder = [1, 10, 5, 2];
        for (var i = 0; i < easyOrder.length; i++) {
            var e = easyOrder[i];
            if (a === e || b === e) {
                k = a === e ? b : a;
                var kind = e === 1 ? 'one' : e === 10 ? 'ten' : e === 5 ? 'five' : 'two';
                var mid = e === 5 ? k * 10 : null;
                return {
                    kind: kind, kept: k, split: e, parts: null, sign: null, vals: mid ? [mid] : [], total: total,
                    eq: e === 1 ? k + ' × 1 = ' + total : e === 10 ? k + ' × 10 = ' + total :
                        e === 5 ? k + ' × 5 = ' + k + ' × 10 ÷ 2 = ' + mid + ' ÷ 2 = ' + total : k + ' × 2 = ' + k + ' + ' + k + ' = ' + total
                };
            }
        }
        for (var j = 0; j < SPLIT_ORDER.length; j++) {
            s = SPLIT_ORDER[j];
            if (a === s || b === s) {
                k = a === s ? b : a;
                var sp = SPLITS[s];
                var v1 = k * sp.parts[0], v2 = k * sp.parts[1];
                if (sp.kind === 'double2') {
                    return {
                        kind: 'double2', kept: k, split: s, parts: sp.parts, sign: '+', vals: [v1, v1 * 2], total: total,
                        eq: k + ' × 4 = ' + k + ' × 2 × 2 = ' + v1 + ' × 2 = ' + total
                    };
                }
                return {
                    kind: sp.sign === '+' ? 'splitPlus' : 'splitMinus', kept: k, split: s, parts: sp.parts, sign: sp.sign, vals: [v1, v2], total: total,
                    eq: k + ' × ' + s + ' = ' + k + ' × ' + sp.parts[0] + ' ' + sp.sign + ' ' + k + ' × ' + sp.parts[1] + ' = ' + v1 + ' ' + sp.sign + ' ' + v2 + ' = ' + total
                };
            }
        }
        // 7 x 7 is the only fact left over by the loops above (7 is in SPLIT_ORDER), so this is a safety net
        return { kind: 'direct', kept: a, split: b, parts: null, sign: null, vals: [], total: total, eq: a + ' × ' + b + ' = ' + total };
    }

    /** Value the decomposition evaluates to (used by tests and as a runtime self check). */
    function evalDecomposition(d) {
        if (d.kind === 'one') return d.kept;
        if (d.kind === 'ten') return d.kept * 10;
        if (d.kind === 'five') return d.vals[0] / 2;
        if (d.kind === 'two') return d.kept + d.kept;
        if (d.kind === 'double2') return d.kept * 2 * 2;
        if (d.kind === 'splitPlus') return d.vals[0] + d.vals[1];
        if (d.kind === 'splitMinus') return d.vals[0] - d.vals[1];
        return d.total;
    }

    function digitSum(n) { var s = 0; String(Math.abs(n)).split('').forEach(function (c) { s += Number(c); }); return s; }

    /** Mastery zone of a fact from its spaced-repetition card (undefined = never practised). */
    function zone(card) {
        if (!card || !card.seen) return 'new';
        var box = typeof card.box === 'number' ? card.box : 0;
        if (box >= 4) return 'strong';
        if (box >= 2) return 'growing';
        return 'learning';
    }
    function zoneRank(z) { return { 'new': 0, learning: 1, growing: 2, strong: 3 }[z] || 0; }

    /** 12 x 12 matrix of zones (twins share the same card). */
    function heatmap(cards) {
        var rows = [];
        for (var a = 1; a <= MAX; a++) { var r = []; for (var b = 1; b <= MAX; b++) r.push(zone((cards || {})[key(a, b)])); rows.push(r); }
        return rows;
    }

    /** 0..3 stars for a table, from the child's own results: 1 = half known, 2 = all growing, 3 = all strong (dominada). */
    function tableStars(n, cards) {
        var ks = tableKeys(n), grow = 0, strong = 0;
        ks.forEach(function (k) { var z = zone((cards || {})[k]); if (z === 'strong') { strong++; grow++; } else if (z === 'growing') grow++; });
        if (strong === ks.length) return 3;
        if (grow === ks.length) return 2;
        if (grow >= Math.ceil(ks.length / 2)) return 1;
        return 0;
    }
    function isMastered(n, cards) { return tableStars(n, cards) === 3; }
    function masteredCount(cards) { return TABLES.filter(function (n) { return isMastered(n, cards); }).length; }

    // tables in the order the child meets them; younger bands start with 2, 5 and 10
    var ORDER_YOUNG = [2, 5, 10, 3, 4, 6, 9, 7, 8, 11, 12];
    var START = { b56: 3, b78: 5, b910: 9, b1112: 11, b13: 11, adult: 11 };
    function order(band) { return (band === 'b56' || band === 'b78') ? ORDER_YOUNG.slice() : TABLES.slice(); }
    function startCount(band) { return band && START[band] ? START[band] : 11; }
    /** Tables open for "let the game choose" and mixed review: the first ones of the band plus one more per table with stars. */
    function unlocked(band, cards) {
        var ord = order(band), n = startCount(band);
        var withStars = ord.filter(function (t) { return tableStars(t, cards) >= 1; }).length;
        var open = ord.slice(0, Math.min(ord.length, n + withStars));
        ord.forEach(function (t) { if (open.indexOf(t) < 0 && tableStars(t, cards) >= 1) open.push(t); });
        return open;
    }
    function strength(n, cards) { var ks = tableKeys(n), s = 0; ks.forEach(function (k) { var c = (cards || {})[k]; s += c ? c.box : 0; }); return s / ks.length; }
    function seenCount(n, cards) { return tableKeys(n).filter(function (k) { return (cards || {})[k]; }).length; }
    /** The table the game would pick: weakest started table first, else the next new one in order. */
    function recommend(band, cards) {
        var open = unlocked(band, cards).filter(function (t) { return tableStars(t, cards) < 3; });
        if (!open.length) return null;
        var started = open.filter(function (t) { return seenCount(t, cards) >= 3; });
        if (started.length) {
            started.sort(function (x, y) { return strength(x, cards) - strength(y, cards) || open.indexOf(x) - open.indexOf(y); });
            // keep moving: when the weakest started one is solid and a new one is open, move on
            var fresh = open.filter(function (t) { return seenCount(t, cards) < 3; });
            if (fresh.length && strength(started[0], cards) >= 3) return fresh[0];
            return started[0];
        }
        return open[0];
    }

    /** Spaced repetition pick: due facts first (lowest box, oldest), then new ones, then the weakest not yet due. Never empty while ids exist. */
    function chooseFacts(ids, cards, n, now, newLimit) {
        now = now || Date.now(); cards = cards || {};
        var out = SRS ? SRS.pick(ids, cards, n, newLimit == null ? n : newLimit, now) : [];
        if (out.length < n) {
            var rest = ids.filter(function (id) { return out.indexOf(id) < 0; });
            rest.sort(function (x, y) {
                var cx = cards[x], cy = cards[y];
                return (cx ? cx.box : -1) - (cy ? cy.box : -1) || (cx ? cx.due : 0) - (cy ? cy.due : 0);
            });
            out = out.concat(rest.slice(0, n - out.length));
        }
        return out;
    }

    function shuffle(a, rng) { rng = rng || Math.random; for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    /** Answer options: the product plus typical slips (neighbour products, off by one). */
    function options(a, b, n, rng) {
        var p = a * b, set = [p], cand = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, p + 10, p - 10, p + 1, p - 1, p + 2, p - 2];
        shuffle(cand, rng).forEach(function (v) { if (set.length < n && v > 0 && set.indexOf(v) < 0) set.push(v); });
        var k = 3; while (set.length < n) { if (set.indexOf(p + k) < 0) set.push(p + k); k++; }
        return shuffle(set, rng);
    }

    var STAGES = { warm: 6, practice: 8, challenge: 10, master: 12 };
    /** One question for the fact k. kind: 'mul' (a x b = ?), 'div' (p / a = ?) or 'missing' (a x ? = p). The answer is always q.answer. */
    function makeQ(k, kind, rng) {
        rng = rng || Math.random;
        var ab = parseKey(k), a = ab[0], b = ab[1];
        if (rng() < 0.5) { var t = a; a = b; b = t; }
        var p = a * b;
        kind = kind || 'mul';
        if (kind === 'div') return { key: k, kind: kind, a: a, b: b, p: p, text: p + ' ÷ ' + a + ' = ?', answer: b };
        if (kind === 'missing') return { key: k, kind: kind, a: a, b: b, p: p, text: a + ' × ? = ' + p, answer: b };
        return { key: k, kind: 'mul', a: a, b: b, p: p, text: a + ' × ' + b + ' = ?', answer: p };
    }
    function question(k, rng) { return makeQ(k, 'mul', rng); }
    /** Answer options for any kind of question: the answer plus typical slips. */
    function answerOptions(q, n, rng) {
        if (q.kind === 'mul' || !q.kind) return options(q.a, q.b, n, rng);
        var ans = q.answer, set = [ans];
        shuffle([ans + 1, ans - 1, ans + 2, ans - 2, q.a, ans + 3, ans - 3, ans * 2], rng).forEach(function (v) { if (set.length < n && v > 0 && v <= 144 && set.indexOf(v) < 0) set.push(v); });
        var k = 4; while (set.length < n) { if (set.indexOf(ans + k) < 0) set.push(ans + k); k++; }
        return shuffle(set, rng);
    }
    function otherFactor(k, table) { var ab = parseKey(k); return ab[0] === table ? ab[1] : ab[0]; }
    /**
     * Questions for one rung of the ladder.
     * table = a number (2..12) or null for mixed review of unlocked tables.
     * warm: easier facts of the table first (with a hint); practice: spaced repetition; challenge: the table plus a few weak facts of other open tables.
     */
    function buildSession(stage, table, cards, band, now, rng) {
        var n = STAGES[stage] || 8, picked;
        cards = cards || {};
        if (table == null) {
            var all = [];
            unlocked(band, cards).forEach(function (t) { tableKeys(t).forEach(function (k) { if (all.indexOf(k) < 0) all.push(k); }); });
            picked = chooseFacts(all, cards, n, now);
        } else if (stage === 'warm') {
            picked = tableKeys(table).slice().sort(function (x, y) {
                var ex = EASY[otherFactor(x, table)] ? 0 : 1, ey = EASY[otherFactor(y, table)] ? 0 : 1;
                var dx = zone(cards[x]) === 'strong' ? 1 : 0, dy = zone(cards[y]) === 'strong' ? 1 : 0;
                return dx - dy || ex - ey || otherFactor(x, table) - otherFactor(y, table);
            }).slice(0, n);
        } else if (stage === 'master') {
            var mk = chooseFacts(tableKeys(table), cards, n, now), kinds = ['mul', 'div', 'missing'];
            return shuffle(mk.slice(0, n), rng).map(function (k, i) { return makeQ(k, kinds[i % 3], rng); });
        } else if (stage === 'challenge') {
            var own = chooseFacts(tableKeys(table), cards, n - 3, now);
            var mine = tableKeys(table), others = [];
            unlocked(band, cards).forEach(function (t) { if (t !== table) tableKeys(t).forEach(function (k) { if (others.indexOf(k) < 0 && mine.indexOf(k) < 0) others.push(k); }); });
            picked = own.concat(chooseFacts(others.filter(function (k) { return cards[k]; }), cards, 3, now, 0));
            if (picked.length < n) picked = picked.concat(chooseFacts(mine.filter(function (k) { return picked.indexOf(k) < 0; }), cards, n - picked.length, now));
        } else {
            picked = chooseFacts(tableKeys(table), cards, n, now);
        }
        picked = shuffle(picked.slice(0, n), rng);
        return picked.map(function (k) { return question(k, rng); });
    }

    var LEVELS = {
        easy: { tables: [2, 3, 4, 5, 10], options: 3, typed: false, div: false, seconds: 20 },
        medium: { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], options: 4, typed: false, div: false, seconds: 16 },
        hard: { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], options: 5, typed: false, div: true, seconds: 12 },
        expert: { tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], options: 0, typed: true, div: true, seconds: 8 }
    };
    var SERIES = 10;
    /** cfg: { level, tables: 'level' | 'open' | n, div: bool, band, cards }. Returns the table numbers the series draws from. */
    function freeTables(cfg) {
        var lv = LEVELS[cfg.level] || LEVELS.easy;
        if (typeof cfg.tables === 'number') return [cfg.tables];
        if (cfg.tables === 'open') return unlocked(cfg.band, cfg.cards || {}).slice().sort(function (x, y) { return x - y; });
        return lv.tables.slice();
    }
    /** Next endless-mode question: weak and due facts are heavier (spaced repetition boxes), facts already used in this series are skipped. */
    function freeQuestion(cfg, cards, used, now, rng) {
        rng = rng || Math.random; now = now || Date.now(); cards = cards || {}; used = used || [];
        var ids = [];
        freeTables(Object.assign({}, cfg, { cards: cards })).forEach(function (t) { tableKeys(t).forEach(function (k) { if (ids.indexOf(k) < 0) ids.push(k); }); });
        var free = ids.filter(function (k) { return used.indexOf(k) < 0; });
        if (!free.length) free = ids;
        var w = free.map(function (k) { var c = cards[k]; return c ? (6 - c.box) + (c.due <= now ? 2 : 0) : 3; });
        var total = w.reduce(function (x, y) { return x + y; }, 0), r = rng() * total, pick = free[free.length - 1];
        for (var i = 0; i < free.length; i++) { r -= w[i]; if (r < 0) { pick = free[i]; break; } }
        var kind = 'mul';
        if (cfg.div) { var x = rng(); kind = x < 0.5 ? 'mul' : x < 0.75 ? 'div' : 'missing'; }
        return makeQ(pick, kind, rng);
    }

    function applyAnswer(state, k, correct, now) {
        state.cards = state.cards || {};
        state.cards[k] = SRS ? SRS.review(state.cards[k], correct, now) : { box: correct ? 1 : 0, due: now || Date.now(), seen: 1, right: correct ? 1 : 0, last: now || Date.now() };
        return state.cards[k];
    }

    /** Patterns shown on the chart. Returns a class for the cell a x b or ''. */
    function pattern(mode, a, b) {
        var p = a * b;
        if (mode === 'nines') return (a === 9 || b === 9) ? 'p-hit' : '';
        if (mode === 'fives') return (a === 5 || b === 5) ? 'p-hit' : '';
        if (mode === 'doubles') return (a === 2 || b === 2) ? 'p-hit' : '';
        if (mode === 'squares') return a === b ? 'p-hit' : '';
        if (mode === 'evenodd') return p % 2 === 0 ? 'p-even' : 'p-odd';
        return '';
    }
    /** Finger trick for 9 x n (n 1..10): fingers left of the folded one are tens, fingers right of it are units. */
    function fingers(n) { return { tens: n - 1, units: 10 - n, product: 9 * n }; }

    return {
        MAX: MAX, TABLES: TABLES, STAGES: STAGES, key: key, parseKey: parseKey, allKeys: allKeys, tableKeys: tableKeys,
        decompose: decompose, evalDecomposition: evalDecomposition, digitSum: digitSum, zone: zone, heatmap: heatmap,
        tableStars: tableStars, isMastered: isMastered, masteredCount: masteredCount, order: order, startCount: startCount,
        unlocked: unlocked, recommend: recommend, chooseFacts: chooseFacts, options: options, buildSession: buildSession,
        applyAnswer: applyAnswer, makeQ: makeQ, answerOptions: answerOptions, LEVELS: LEVELS, SERIES: SERIES, freeQuestion: freeQuestion, freeTables: freeTables, pattern: pattern, fingers: fingers, strength: strength
    };
});

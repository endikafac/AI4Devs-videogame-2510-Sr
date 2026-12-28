/**
 * MonedasEngine - pure logic of the money game (no DOM, no globals except the UMD export).
 * Every amount is an integer number of cents: no floating point arithmetic anywhere (3,50 euros is 350).
 * Four kinds of exercise (topics): count (how much money is shown), exact (pay the exact price with coins and notes),
 * sums (add the prices of a shopping list), change (how much change do I get back).
 * Every random decision goes through a seeded rng (Random.seeded), so a seed reproduces a session.
 * A session never repeats an exercise: asked ones and lesson examples leave the pool until reset().
 *
 * Question: { id, topic, kind: 'amount' | 'pay', level, answer, tipTopic, ... }
 *   count:  items = pieces in cents (biggest first)          sums:   goods = [{ key, ico, price }]
 *   change: price, paid                                       exact:  price, denoms = pieces the child can use
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'));
    else root.MonedasEngine = factory(root.Random);
}(typeof self !== 'undefined' ? self : this, function (Rnd) {
    'use strict';

    const MAX_LEVEL = 6;
    const TOPICS = ['count', 'exact', 'sums', 'change'];
    const MAX_INPUT = 12;
    const MAX_CENTS = 99999999;

    const sum = list => list.reduce((a, b) => a + b, 0);

    // ---- amounts: parse and format ----

    /**
     * Cents from what a child typed: '3,50', '3.5', '3 €', '€3.50', '3'. Comma and dot both work as the decimal mark.
     * Returns null for anything that is not an amount (empty, letters, 3 decimals, two marks, negative).
     */
    function parseAmount(text) {
        const s = String(text == null ? '' : text).replace(/[€\s]/g, '');
        if (!s || s.length > MAX_INPUT) return null;
        const m = /^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(s);
        if (!m) return null;
        const cents = Number(m[1]) * 100 + (m[2] ? Number(m[2].padEnd(2, '0')) : 0);
        return cents > MAX_CENTS ? null : cents;
    }

    /** Text of an amount: 350 -> '3,50 €' (es, eu) or '€3.50' (en); whole euros '3 €'; `two` forces two decimals. */
    function format(cents, lang, two) {
        const neg = cents < 0, a = Math.abs(cents), e = Math.floor(a / 100), c = a % 100;
        const dec = lang === 'en' ? '.' : ',';
        const num = (c || two) ? e + dec + String(c).padStart(2, '0') : String(e);
        return (neg ? '-' : '') + (lang === 'en' ? '€' + num : num + ' €');
    }

    /** What a piece looks like: kind (coin or note), the short label, the metal. */
    function denomInfo(c) {
        const note = c >= 500;
        return { cents: c, kind: note ? 'note' : 'coin', label: c < 100 ? c + ' c' : (c / 100) + ' €',
            metal: note ? 'paper' : c >= 100 ? 'bimetal' : c >= 10 ? 'gold' : 'copper' };
    }

    // ---- generation ----

    const cfg = (data, level) => data.LEVELS[Math.min(MAX_LEVEL, Math.max(1, level | 0 || 1))];
    const price = (rnd, L, [lo, hi]) => Rnd.randInt(Math.ceil(lo / L.step), Math.floor(hi / L.step), rnd) * L.step;

    /** Pieces in a group (biggest first) whose total stays under the cap. */
    function makeCount(data, level, rnd) {
        const L = cfg(data, level);
        for (let tries = 0; tries < 200; tries++) {
            const n = Rnd.randInt(L.count[0], L.count[1], rnd);
            const items = Array.from({ length: n }, () => Rnd.pick(L.denoms, rnd)).sort((a, b) => b - a);
            if (sum(items) <= L.count[2]) return { topic: 'count', kind: 'amount', items, answer: sum(items) };
        }
        const items = L.denoms.slice(0, 2).sort((a, b) => b - a);
        return { topic: 'count', kind: 'amount', items, answer: sum(items) };
    }

    function makeExact(data, level, rnd) {
        const L = cfg(data, level), p = price(rnd, L, L.price);
        return { topic: 'exact', kind: 'pay', price: p, answer: p, denoms: L.denoms.slice() };
    }

    function makeSums(data, level, rnd) {
        const L = cfg(data, level);
        for (let tries = 0; tries < 200; tries++) {
            const n = Rnd.randInt(L.goods[0], L.goods[1], rnd);
            const goods = Rnd.shuffled(data.GOODS, rnd).slice(0, n).map(g => ({ key: g.key, ico: g.ico, price: price(rnd, L, L.good) }));
            const total = sum(goods.map(g => g.price));
            if (total <= L.sumCap) return { topic: 'sums', kind: 'amount', goods, answer: total };
        }
        const g = data.GOODS.slice(0, 2).map(x => ({ key: x.key, ico: x.ico, price: L.step }));
        return { topic: 'sums', kind: 'amount', goods: g, answer: 2 * L.step };
    }

    /** The paid piece is one of the two smallest euro coins or notes that cover the price. */
    function makeChange(data, level, rnd) {
        const L = cfg(data, level);
        const pays = [100, 200, 500, 1000, 2000, 5000, 10000];
        for (let tries = 0; tries < 200; tries++) {
            const p = price(rnd, L, L.price);
            const covers = pays.filter(v => v > p && L.denoms.includes(v));
            if (!covers.length) continue;
            const paid = Rnd.pick(covers.slice(0, 2), rnd);
            return { topic: 'change', kind: 'amount', price: p, paid, answer: paid - p };
        }
        return { topic: 'change', kind: 'amount', price: L.step, paid: 500, answer: 500 - L.step };
    }

    const MAKERS = { count: makeCount, exact: makeExact, sums: makeSums, change: makeChange };

    /** A string that is the same for the same exercise (used so nothing repeats in a session). */
    function signature(q) {
        if (q.topic === 'count') return 'c:' + q.items.join(',');
        if (q.topic === 'sums') return 's:' + q.goods.map(g => g.key + '=' + g.price).sort().join(',');
        if (q.topic === 'change') return 'g:' + q.price + ':' + q.paid;
        return 'e:' + q.price;
    }

    // ---- checking, hints, explanation ----

    /**
     * Right or wrong. 'amount' exercises take the typed text, 'pay' exercises the list of pieces (cents) put on the table.
     * An amount that cannot be read is { invalid: true } and is not a wrong answer.
     */
    function check(q, input) {
        if (q.kind === 'pay') {
            const total = sum(input || []);
            return { ok: total === q.price && total > 0, total, diff: total - q.price, state: total === q.price ? 'exact' : total < q.price ? 'under' : 'over' };
        }
        const value = parseAmount(input);
        if (value === null) return { ok: false, invalid: true, value: null, diff: null };
        return { ok: value === q.answer, invalid: false, value, diff: value - q.answer };
    }

    /** One way to pay `amount` with the fewest pieces among `denoms` (greedy works for the euro series). Biggest first. */
    function solution(amount, denoms) {
        const out = []; let left = amount;
        denoms.slice().sort((a, b) => b - a).forEach(d => { while (left >= d) { out.push(d); left -= d; } });
        return out;
    }

    /** Pieces grouped: [[200, 2], [50, 1]] means 2 x 2 euros and 1 x 50 cents. Biggest first. */
    function groups(items) {
        const m = new Map();
        items.forEach(c => m.set(c, (m.get(c) || 0) + 1));
        return [...m.entries()].sort((a, b) => b[0] - a[0]);
    }

    const ceilTo = (v, unit) => (Math.floor(v / unit) + 1) * unit;

    /**
     * Hints in steps. 1 = the tip of the topic (never the answer).
     * 2 = a first part of the work: the subtotal of the first half (count, sums), the way up to a round amount (change),
     * the biggest piece that still fits (exact).
     */
    function hint(q, step, placed) {
        if (step <= 1) return { kind: 'tip', topic: q.topic };
        if (q.topic === 'count' || q.topic === 'sums') {
            const vals = q.topic === 'count' ? q.items : q.goods.map(g => g.price);
            const k = Math.ceil(vals.length / 2);
            return { kind: 'part', amount: sum(vals.slice(0, k)), k, of: vals.length };
        }
        if (q.topic === 'change') {
            const to = Math.min(q.paid, ceilTo(q.price, q.price % 100 ? 100 : 500));
            return { kind: 'upto', from: q.price, to, amount: to - q.price };
        }
        const left = q.price - sum(placed || []);
        if (left === 0) return { kind: 'done' };
        if (left < 0) return { kind: 'over', by: -left };
        return { kind: 'next', coin: q.denoms.slice().sort((a, b) => b - a).find(d => d <= left), left };
    }

    // ---- the table of pieces (exact payment) ----

    const add = (placed, c) => placed.concat([c]);
    /** Takes away one piece of that value (the last one put). */
    function take(placed, c) {
        const i = placed.lastIndexOf(c);
        return i < 0 ? placed.slice() : placed.slice(0, i).concat(placed.slice(i + 1));
    }

    /** Points of a question: right on the first try 1, right after a hint 0.5, wrong 0. */
    function points(ok, hints) { return ok ? (hints > 0 ? 0.5 : 1) : 0; }

    /** Stars of a round from the earned points over the number of questions. */
    function stars(score, total) {
        if (!total) return 0;
        const r = score / total;
        return r >= 0.9 ? 3 : r >= 0.7 ? 2 : r > 0 ? 1 : 0;
    }

    function createSession(opts) {
        const data = opts.data;
        const level = Math.min(MAX_LEVEL, Math.max(1, opts.level | 0 || 1));
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed);
        const topics = (opts.topics && opts.topics.length ? opts.topics : TOPICS).filter(t => TOPICS.includes(t));
        const seen = new Set();
        let counter = 0;

        /** A fresh exercise of a topic (up to many tries), or null when the topic has nothing new left at this level. */
        function fresh(topic) {
            for (let i = 0; i < 80; i++) {
                const q = MAKERS[topic](data, level, rnd);
                if (!seen.has(signature(q))) { q.sig = signature(q); return q; }
            }
            return null;
        }
        function finish(q) { seen.add(q.sig); q.id = ++counter; q.level = level; q.tipTopic = q.topic; return q; }

        return {
            level, topics,
            /** Next fresh question, or null when every topic is used up. Topics rotate at random. */
            next() {
                for (const t of Rnd.shuffled(topics, rnd)) { const q = fresh(t); if (q) return finish(q); }
                return null;
            },
            /** n lesson examples of a topic (they leave the pool, so they never come back as questions). */
            examples(topic, n) {
                const out = [];
                for (let i = 0; i < n; i++) { const q = fresh(topic); if (!q) break; out.push(finish(q)); }
                return out;
            },
            reset() { seen.clear(); },
            seenCount: () => seen.size,
        };
    }

    return { TOPICS, MAX_LEVEL, parseAmount, format, denomInfo, makeCount, makeExact, makeSums, makeChange, signature, check, solution, groups, hint, add, take, points, stars, createSession, sum };
}));

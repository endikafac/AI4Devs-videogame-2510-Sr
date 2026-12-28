/**
 * OrdenaFraseEngine - pure logic of the word order game (no DOM, no globals except the UMD export).
 * A question is one sentence cut into word tiles in a shuffled order; the child puts them in order.
 * Several orders can be right (data.js lists the other valid sentences); case and commas never matter.
 * Every random decision goes through a seeded rng (Random.seeded), so a seed reproduces a session.
 * A session never repeats a sentence: asked sentences and lesson examples leave the pool until reset().
 *
 * Question: { id, key, itemKey, lang, level, topic, tiles:[{id, text}], valid:[[tileId...]], answer, end, tipTopic }
 * "placed" is the list of tile ids on the answer line, in order; the others are still in the bank.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'));
    else root.OrdenaFraseEngine = factory(root.Random);
}(typeof self !== 'undefined' ? self : this, function (Rnd) {
    'use strict';

    const MAX_LEVEL = 6;
    const LANGS = ['es', 'en', 'eu'];
    const TOPICS = { es: ['svo', 'adj', 'q'], en: ['svo', 'adj', 'q'], eu: ['sov', 'adj', 'q'] };

    /** Comparison form of a word: no case, no punctuation around it. */
    const canon = w => String(w == null ? '' : w).normalize('NFC').toLowerCase().replace(/[.,;:!?¿¡"]/g, '').trim();

    /** Splits a sentence in words and the final mark: 'Hola, ¿qué tal?' -> { words, end }. */
    function tokenize(text) {
        const s = String(text == null ? '' : text).trim();
        const m = /[.?!]+$/.exec(s);
        const end = m ? m[0] : '';
        const body = end ? s.slice(0, s.length - end.length) : s;
        return { words: body.split(/\s+/).filter(Boolean), end };
    }

    /** Flat items from the curated data. The valid orders are kept as canonical word lists. */
    function prepare(data) {
        const items = [];
        LANGS.forEach(lang => (data[lang] || []).forEach(([id, l, topic, text, alts]) => {
            const t = tokenize(text);
            const orders = [t.words.map(canon)];
            (alts || []).forEach(a => {
                const w = tokenize(a).words.map(canon);
                if (!orders.some(o => o.join('|') === w.join('|'))) orders.push(w);
            });
            items.push({ key: id, lang, l, topic, text, words: t.words, end: t.end, orders });
        }));
        return items;
    }

    /**
     * Valid orders as tile-id lists. Tiles with the same word are interchangeable: the ids are matched in reading order.
     * An alternative that uses words the tiles do not have is invalid and dropped.
     */
    function validOrders(tiles, orders) {
        const out = [];
        orders.forEach(order => {
            const free = tiles.map(t => ({ id: t.id, c: canon(t.text) }));
            const ids = [];
            for (const w of order) {
                const k = free.findIndex(f => f.c === w);
                if (k < 0) return;
                ids.push(free.splice(k, 1)[0].id);
            }
            if (!free.length) out.push(ids);
        });
        return out;
    }

    /** One question from an item. The tile order shown is never already a valid answer (unless it cannot be avoided). */
    function build(item, rnd, id) {
        const base = item.words.map((text, i) => ({ id: i, text }));
        const isValid = ts => item.orders.some(o => o.join('|') === ts.map(t => canon(t.text)).join('|'));
        let tiles = Rnd.shuffled(base, rnd);
        for (let n = 0; n < 30 && isValid(tiles); n++) tiles = Rnd.shuffled(base, rnd);
        return {
            id, key: item.key, itemKey: item.key, lang: item.lang, level: item.l, topic: item.topic, tipTopic: item.topic,
            tiles, valid: validOrders(base, item.orders), answer: item.words.join(' '), end: item.end,
        };
    }

    const textOf = (q, id) => canon(q.tiles.find(t => t.id === id).text);

    /** Right or wrong for the tiles placed so far. `placed` = tile ids on the answer line. */
    function check(q, placed) {
        const got = placed.map(id => textOf(q, id));
        const complete = placed.length === q.tiles.length;
        const ok = complete && q.valid.some(v => v.map(id => textOf(q, id)).join('|') === got.join('|'));
        const best = closestOrder(q, placed);
        // marks: which placed tiles already match the closest valid order, position by position
        const marks = placed.map((id, i) => i < best.length && textOf(q, best[i]) === textOf(q, id));
        return { ok, complete, marks, rightCount: marks.filter(Boolean).length, expected: q.answer };
    }

    /** The valid order that agrees the most with the placed tiles, position by position. */
    function closestOrder(q, placed) {
        let best = q.valid[0], bestN = -1;
        q.valid.forEach(v => {
            const n = placed.filter((id, i) => i < v.length && textOf(q, v[i]) === textOf(q, id)).length;
            if (n > bestN) { bestN = n; best = v; }
        });
        return best;
    }

    /**
     * Hints in steps. 1 = the rule of the topic (never the answer).
     * 2 = the next tile for the line: the first position where the line differs from the valid order that matches it best.
     */
    function hint(q, step, placed) {
        if (step <= 1) return { kind: 'tip', topic: q.tipTopic };
        const line = placed || [];
        let best = q.valid[0], bestN = -1;
        q.valid.forEach(v => {
            let n = 0;
            while (n < line.length && n < v.length && textOf(q, v[n]) === textOf(q, line[n])) n++;
            if (n > bestN) { bestN = n; best = v; }
        });
        if (bestN >= best.length) return { kind: 'next', tile: null, text: '', position: bestN, wrongAt: false };
        const tile = q.tiles.find(t => t.id === best[bestN]);
        return { kind: 'next', tile: tile.id, text: tile.text, position: bestN, wrongAt: bestN < line.length };
    }

    // ---- moves on the answer line (pure: they return a new list) ----

    /** Puts a tile on the line at `index` (default: the end). A tile already on the line is moved. */
    function place(placed, tileId, index) {
        const rest = placed.filter(id => id !== tileId);
        const at = index == null ? rest.length : Math.max(0, Math.min(rest.length, index | 0));
        return rest.slice(0, at).concat([tileId], rest.slice(at));
    }
    /** Takes a tile off the line (back to the bank). */
    function remove(placed, tileId) { return placed.filter(id => id !== tileId); }
    /** Swaps the tile at `from` with its left (dir < 0) or right neighbour; at the edges nothing changes. */
    function shift(placed, from, dir) {
        const to = from + (dir < 0 ? -1 : 1);
        if (from < 0 || from >= placed.length || to < 0 || to >= placed.length) return placed.slice();
        const out = placed.slice(); const t = out[from]; out[from] = out[to]; out[to] = t;
        return out;
    }
    /** Tiles still in the bank, in their shuffled order. */
    function bank(q, placed) { return q.tiles.filter(t => !placed.includes(t.id)); }

    /** Points of a question: right on the first try 1, right after a hint 0.5, wrong 0. */
    function points(ok, hints) { return ok ? (hints > 0 ? 0.5 : 1) : 0; }

    /** Stars of a round from the earned points over the number of questions. */
    function stars(score, total) {
        if (!total) return 0;
        const r = score / total;
        return r >= 0.9 ? 3 : r >= 0.7 ? 2 : r > 0 ? 1 : 0;
    }

    /** Topics that have at least one item up to `level`. */
    function topicsAvailable(items, lang, level) {
        const have = new Set(items.filter(i => i.lang === lang && i.l <= level).map(i => i.topic));
        return (TOPICS[lang] || []).filter(t => have.has(t));
    }

    function createSession(opts) {
        const items = opts.items || prepare(opts.data);
        const lang = LANGS.includes(opts.lang) ? opts.lang : 'es';
        const level = Math.min(MAX_LEVEL, Math.max(1, opts.level | 0 || 1));
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed);
        const wanted = (opts.topics && opts.topics.length) ? opts.topics : TOPICS[lang];
        const pool = items.filter(i => i.lang === lang && i.l <= level && wanted.includes(i.topic));
        const seen = new Set();
        let counter = 0;
        const unseen = () => pool.filter(i => !seen.has(i.key));

        function pickItem() {
            const left = unseen();
            if (!left.length) return null;
            const topic = Rnd.pick([...new Set(left.map(i => i.topic))], rnd);
            const cand = left.filter(i => i.topic === topic);
            // the chosen level is the focus: items of that level weigh 3, one below 2, easier 1
            const wts = cand.map(i => i.l === level ? 3 : i.l === level - 1 ? 2 : 1);
            let r = rnd() * wts.reduce((a, b) => a + b, 0), k = 0;
            while (k < cand.length - 1 && (r -= wts[k]) >= 0) k++;
            return cand[k];
        }
        return {
            lang, level, poolSize: pool.length,
            remaining: () => unseen().length,
            /** Next fresh question, or null when every sentence of the pool has been used. */
            next() {
                const item = pickItem();
                if (!item) return null;
                seen.add(item.key);
                return build(item, rnd, ++counter);
            },
            /** n lesson examples of a topic (the sentence in order); marked as used, so they never come back as a question. */
            examples(topic, n) {
                const out = Rnd.shuffled(unseen().filter(i => i.topic === topic), rnd).slice(0, n);
                out.forEach(i => seen.add(i.key));
                return out.map(i => ({ itemKey: i.key, text: i.text, words: i.words.slice(), end: i.end }));
            },
            reset() { seen.clear(); },
            seenKeys: () => [...seen],
        };
    }

    return { LANGS, TOPICS, MAX_LEVEL, canon, tokenize, prepare, validOrders, build, check, closestOrder, hint, place, remove, shift, bank, points, stars, topicsAvailable, createSession };
}));

/**
 * OrtografiaEngine - pure question generator for the spelling game (no DOM, no globals except the UMD export).
 * Content comes from data.js (generated from Jakin-mina, never edited here).
 *
 * Every random decision goes through a seeded rng (mulberry32), so a seed reproduces a session.
 * A session never repeats an item: once an item (a word or a sentence) has been asked, or shown as a
 * lesson example, it is out of the pool until reset().
 *
 * Question types:
 *   choose  pick the right spelling among 3 or 4 whole words
 *   gap     fill the gap: a sentence with ___ (options are the words) or a word with a hole (options are the letters)
 *   fix     a wrong word is shown, type it right (accents count, capital letters do not)
 *
 * Question: { id, key, itemKey, type, topic, lang, level, display, options, answer, rule:{es,eu}, tipTopic }
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.OrtografiaEngine = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const TYPES = ['choose', 'gap', 'fix'];
    const MAX_LEVEL = 6;
    // Letter groups that get mixed up: a gap is only built when the right and the wrong letters share a group.
    const FAMILIES = [['b', 'v'], ['g', 'j'], ['ll', 'y'], ['c', 'z', 's', 'qu', 'k'], ['m', 'n'], ['x', 's']];
    const familyOf = (a, b) => FAMILIES.find(f => f.includes(a) && f.includes(b)) || null;
    const TOPICS = { es: ['tilde', 'dia', 'hom', 'bv', 'gj', 'h', 'lly', 'cz', 'other'], eu: ['eu'] };

    function mulberry32(seed) {
        let a = (seed >>> 0) || 1;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
    function shuffle(rnd, arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }

    const noAccent = w => w.replace(/[áéíóú]/g, m => 'aeiou'['áéíóú'.indexOf(m)]);
    const accentAt = (w, i) => w.slice(0, i) + 'áéíóú'['aeiou'.indexOf(w[i])] + w.slice(i + 1);
    /** Case-insensitive, accent-sensitive comparison key (used to check typed answers). */
    const canon = s => String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
    const fill = (tpl, w) => tpl.split('{w}').join(w);

    /** Rule text {es, eu} for a tilde word, from the generated rule templates. */
    function tildeRule(rules, cat, w) {
        const r = rules[cat];
        if (!r) return { es: '', eu: '' };
        const t = r.tilde ? (/[áéíóú]/.test(w) ? r.tilde : r.plain) : r;
        return { es: fill(t.es, w), eu: fill(t.eu, w) };
    }

    /** Turns the compact generated data into flat items. Pure and deterministic. */
    function prepare(data) {
        const items = [];
        const rules = data.rules || {};
        data.tilde.forEach(([w, cat, l]) => items.push({ key: 't:' + w, lang: 'es', topic: 'tilde', kind: 'tilde', w, l, rule: tildeRule(rules, cat, w) }));
        data.sp.forEach(([w, bad, es, eu, l, topic]) => items.push({ key: 's:' + w, lang: 'es', topic, kind: 'word', w, bad, l, rule: { es, eu } }));
        data.dia.forEach(([t, o, a, es, eu, l], i) => items.push({ key: 'd:' + i, lang: 'es', topic: 'dia', kind: 'sentence', t, o, a, l, rule: { es, eu } }));
        data.hom.forEach(([t, o, a, es, eu, l], i) => items.push({ key: 'h:' + i, lang: 'es', topic: 'hom', kind: 'sentence', t, o, a, l, rule: { es, eu } }));
        data.eu.forEach(([w, bad, es, eu, l]) => items.push({ key: 'e:' + w, lang: 'eu', topic: 'eu', kind: 'word', w, bad, l, rule: { es, eu } }));
        data.eus.forEach(([t, o, a, es, eu, l], i) => items.push({ key: 'u:' + i, lang: 'eu', topic: 'eu', kind: 'sentence', t: t.replace(/\s*\([^)]*\)\s*$/, ''), o, a, l, rule: { es, eu } }));
        return items;
    }

    /** The segment where a wrong form differs from the right one: { i, right, wrong }. */
    function diffSegment(right, wrong) {
        let i = 0;
        while (i < right.length && i < wrong.length && right[i] === wrong[i]) i++;
        let j = 0;
        while (j < right.length - i && j < wrong.length - i && right[right.length - 1 - j] === wrong[wrong.length - 1 - j]) j++;
        return { i, right: right.slice(i, right.length - j), wrong: wrong.slice(i, wrong.length - j), tail: right.slice(right.length - j) };
    }

    /** Wrong accent variants of a word that carries or lacks a tilde. */
    function accentVariants(w) {
        const base = noAccent(w), out = new Set();
        for (let i = 0; i < base.length; i++) if ('aeiou'.includes(base[i])) out.add(accentAt(base, i));
        out.add(base);
        out.delete(w);
        return [...out];
    }

    function typesFor(item, topic) {
        if (item.kind === 'tilde') return ['choose', 'fix'];
        if (item.kind === 'sentence') return ['gap', 'fix'];
        const t = ['choose', 'fix'];
        const seg = diffSegment(item.w, item.bad[0]);
        if (familyOf(seg.right, seg.wrong)) t.push('gap');
        return t;
    }

    function build(item, type, rnd, id) {
        const base = { id, key: type + ':' + item.key, itemKey: item.key, type, topic: item.topic, lang: item.lang, level: item.l, rule: item.rule, tipTopic: item.topic };
        if (item.kind === 'sentence') {
            const right = item.o[item.a];
            if (type === 'gap') return Object.assign(base, { display: item.t, options: shuffle(rnd, item.o), answer: right });
            const wrong = pick(rnd, item.o.filter((_, k) => k !== item.a));
            return Object.assign(base, { display: item.t.replace('___', wrong), options: [], answer: right, wrongForm: wrong });
        }
        if (item.kind === 'tilde') {
            const vars = shuffle(rnd, accentVariants(item.w));
            if (type === 'choose') {
                const noTilde = noAccent(item.w) !== item.w ? vars.filter(v => v === noAccent(item.w)) : [];
                const rest = vars.filter(v => !noTilde.includes(v));
                const wrong = noTilde.concat(rest).slice(0, 3);
                return Object.assign(base, { display: '', options: shuffle(rnd, [item.w].concat(wrong)), answer: item.w });
            }
            return Object.assign(base, { display: vars[0], options: [], answer: item.w });
        }
        // plain word with known wrong forms
        if (type === 'choose') return Object.assign(base, { display: '', options: shuffle(rnd, [item.w].concat(shuffle(rnd, item.bad).slice(0, 2))), answer: item.w });
        if (type === 'gap') {
            const seg = diffSegment(item.w, item.bad[0]);
            const opts = new Set([seg.right, seg.wrong]);
            const fam = familyOf(seg.right, seg.wrong).filter(x => !opts.has(x));
            if (fam.length) opts.add(pick(rnd, fam));
            return Object.assign(base, { display: item.w.slice(0, seg.i) + '_'.repeat(Math.max(1, seg.right.length)) + item.w.slice(seg.i + seg.right.length), options: shuffle(rnd, [...opts]), answer: seg.right });
        }
        return Object.assign(base, { display: pick(rnd, item.bad), options: [], answer: item.w });
    }

    /** Right / wrong for one question. `input` is the chosen option or the typed text. */
    function check(q, input) {
        const ok = q.type === 'fix' ? canon(input) === canon(q.answer) : input === q.answer;
        const almost = !ok && q.type === 'fix' && noAccent(canon(input)) === noAccent(canon(q.answer));
        return { ok, almost, expected: q.answer };
    }

    /** Hints in steps. 1 = the rule of the topic (never the answer). 2 = remove a wrong option, or reveal the start of the word. */
    function hint(q, step) {
        if (step <= 1) return { kind: 'tip', topic: q.tipTopic };
        if (q.type === 'fix') {
            const n = Math.min(2, Math.max(1, Math.floor(q.answer.length / 3)));
            return { kind: 'letters', text: q.answer.slice(0, n), length: q.answer.length };
        }
        const wrong = q.options.filter(o => o !== q.answer);
        return { kind: 'eliminate', option: wrong.length ? wrong[0] : null };
    }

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
        return TOPICS[lang].filter(t => have.has(t));
    }

    function createSession(opts) {
        const items = opts.items || prepare(opts.data);
        const lang = opts.lang === 'eu' ? 'eu' : 'es';
        const level = Math.min(MAX_LEVEL, Math.max(1, opts.level | 0 || 1));
        const rnd = mulberry32(opts.seed == null ? Date.now() : opts.seed);
        const wanted = (opts.topics && opts.topics.length) ? opts.topics : TOPICS[lang];
        const allowed = (opts.types && opts.types.length ? opts.types : TYPES).filter(t => TYPES.includes(t));
        const pool = items.filter(i => i.lang === lang && i.l <= level && wanted.includes(i.topic));
        const seen = new Set();
        const typeCount = { choose: 0, gap: 0, fix: 0 };
        let last = null, counter = 0;

        const unseen = () => pool.filter(i => !seen.has(i.key));
        function pickItem() {
            const left = unseen();
            if (!left.length) return null;
            const topics = [...new Set(left.map(i => i.topic))];
            const topic = pick(rnd, topics);
            const cand = left.filter(i => i.topic === topic);
            // the chosen level is the focus: items of that level weigh 3, one below 2, easier 1
            const wts = cand.map(i => i.l === level ? 3 : i.l === level - 1 ? 2 : 1);
            let r = rnd() * wts.reduce((a, b) => a + b, 0), k = 0;
            while (k < cand.length - 1 && (r -= wts[k]) >= 0) k++;
            return cand[k];
        }
        function pickType(item) {
            let ok = typesFor(item, item.topic).filter(t => allowed.includes(t));
            if (!ok.length) ok = typesFor(item, item.topic);
            const fresh = ok.filter(t => t !== last);
            const cand = fresh.length ? fresh : ok;
            const min = Math.min.apply(null, cand.map(t => typeCount[t]));
            return pick(rnd, cand.filter(t => typeCount[t] === min));
        }
        return {
            lang, level, poolSize: pool.length,
            remaining: () => unseen().length,
            /** Next fresh question, or null when every item of the pool has been used. */
            next() {
                const item = pickItem();
                if (!item) return null;
                seen.add(item.key);
                const type = pickType(item);
                typeCount[type]++;
                last = type;
                return build(item, type, rnd, ++counter);
            },
            /** n lesson examples of a topic: marked as used, so they never come back as a question. */
            examples(topic, n) {
                const cand = shuffle(rnd, unseen().filter(i => i.topic === topic));
                const out = cand.slice(0, n);
                out.forEach(i => seen.add(i.key));
                return out.map(i => ({
                    itemKey: i.key, rule: i.rule,
                    right: i.kind === 'sentence' ? i.t.replace('___', i.o[i.a]) : i.w,
                    wrong: i.kind === 'sentence' ? i.t.replace('___', pick(rnd, i.o.filter((_, k) => k !== i.a))) : (i.kind === 'tilde' ? (accentVariants(i.w)[0] || '') : i.bad[0]),
                }));
            },
            reset() { seen.clear(); last = null; Object.keys(typeCount).forEach(k => { typeCount[k] = 0; }); },
            seenKeys: () => [...seen],
        };
    }

    return { TYPES, TOPICS, MAX_LEVEL, FAMILIES, familyOf, mulberry32, canon, noAccent, prepare, diffSegment, accentVariants, build, check, hint, points, stars, topicsAvailable, createSession, tildeRule };
}));

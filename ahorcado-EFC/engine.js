/**
 * AhorcadoEngine - pure hangman logic (no DOM, no globals except the UMD export).
 * Content comes from data.js (generated from vocabMaster-EFC and euskera-EFC, never edited here).
 *
 * Every random decision goes through a seeded rng (Random.seeded from platform/kit/random.js), so a seed
 * reproduces a session. A session never repeats a word: once a word has been asked, or shown as a lesson
 * example, it is out of the pool until reset().
 *
 * Question types (what changes is how much help the child gets):
 *   classic  the topic and the picture are shown
 *   vowels   the vowels are already revealed, guess the consonants (easier)
 *   blind    only the topic is shown, no picture (harder; from level 2)
 *
 * Question: { id, key, itemKey, type, topic, lang, level, word, letters, emoji, pic, meaning, lives, given }
 * Game (one word): { q, guessed, wrong, lives, hints }, driven by newGame / guess / mask / status / hint.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(root.Random || require('../platform/kit/random.js'));
    else root.AhorcadoEngine = factory(root.Random);
}(typeof self !== 'undefined' ? self : this, function (Rnd) {
    'use strict';

    const TYPES = ['classic', 'vowels', 'blind'];
    const LANGS = ['es', 'en', 'eu'];
    const MAX_LEVEL = 3;
    const LIVES = { 1: 8, 2: 7, 3: 6 };
    const MAX_HINTS = 2;
    const ALPHABET = { es: 'abcdefghijklmnñopqrstuvwxyz', en: 'abcdefghijklmnopqrstuvwxyz', eu: 'abcdefghijklmnñopqrstuvwxyz' };
    const VOWELS = 'aeiou';

    /** Lower case, accents and diaeresis removed, the n with tilde kept as its own letter. */
    function norm(s) {
        return String(s == null ? '' : s).toLowerCase().split('ñ').map(p => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('ñ');
    }
    /** Length bands: 1 up to 5 letters, 2 from 6 to 7, 3 from 8. */
    function levelOf(word) { const n = [...word].length; return n <= 5 ? 1 : n <= 7 ? 2 : 3; }

    /** Turns the compact generated data into flat items for one language. Pure and deterministic. */
    function prepare(data) {
        const items = [];
        LANGS.forEach(lang => (data[lang] || []).forEach(row => {
            const w = row[0], isEu = lang === 'eu';
            items.push({
                key: lang + ':' + w, lang, topic: row[1], w, letters: norm(w), l: levelOf(w),
                emoji: isEu ? '' : row[2], meaning: isEu ? row[2] : row[3],
            });
        }));
        return items;
    }

    /** Topics that have at least one item of `lang` up to `level`. */
    function topicsAvailable(items, lang, level) {
        const have = new Set();
        items.forEach(i => { if (i.lang === lang && i.l <= level) have.add(i.topic); });
        return [...have].sort();
    }

    function typesFor(item, level) {
        const t = ['classic'];
        if (item.letters.length >= 4) t.push('vowels');
        if (level >= 2) t.push('blind');
        return t;
    }

    function build(item, type, id, level) {
        const lives = LIVES[level];
        return {
            id, key: type + ':' + item.key, itemKey: item.key, type, topic: item.topic, lang: item.lang, level: item.l,
            word: item.w, letters: item.letters, emoji: type === 'blind' ? '' : item.emoji, pic: item.emoji, meaning: item.meaning, lives,
            given: type === 'vowels' ? [...new Set([...item.letters].filter(c => VOWELS.includes(c)))] : [],
        };
    }

    // ---- one word ----

    function newGame(q) {
        return { q, guessed: q.given.slice(), wrong: [], lives: q.lives, hints: 0 };
    }
    /** Key of a typed or tapped letter, or '' when it is not a letter of the alphabet of the question. */
    function letterKey(q, ch) {
        const k = norm(ch);
        return [...k].length === 1 && ALPHABET[q.lang].includes(k) ? k : '';
    }
    /** Plays a letter. Returns { ok, repeated, invalid, hit, left }: a repeated or invalid letter costs nothing. */
    function guess(g, ch) {
        const k = letterKey(g.q, ch);
        if (!k) return { ok: false, invalid: true, repeated: false, hit: false, left: g.lives - g.wrong.length };
        const left = () => g.lives - g.wrong.length;
        if (status(g) !== 'playing') return { ok: false, invalid: false, repeated: false, hit: false, left: left(), over: true };
        if (g.guessed.includes(k) || g.wrong.includes(k)) return { ok: false, invalid: false, repeated: true, hit: false, left: left() };
        const hit = g.q.letters.includes(k);
        if (hit) g.guessed.push(k); else g.wrong.push(k);
        return { ok: true, invalid: false, repeated: false, hit, left: left() };
    }
    /** The word as a list of its original characters, or null for the letters not found yet. */
    function mask(g) {
        return [...g.q.word].map((c, i) => (g.guessed.includes([...g.q.letters][i]) ? c : null));
    }
    function status(g) {
        if (mask(g).every(c => c !== null)) return 'won';
        return g.wrong.length >= g.lives ? 'lost' : 'playing';
    }
    /** Letters still hidden. */
    function missing(g) { return [...new Set([...g.q.letters].filter(c => !g.guessed.includes(c)))]; }
    /**
     * Hints, at most two. 1 = the meaning (and the picture for a blind word), never a letter.
     * 2 = one hidden letter is revealed for free: the one that appears most often, first in the word on a tie.
     */
    function hint(g) {
        if (status(g) !== 'playing' || g.hints >= MAX_HINTS) return null;
        g.hints++;
        if (g.hints === 1) return { kind: 'meaning', text: g.q.meaning, emoji: g.q.pic || '' };
        const count = c => [...g.q.letters].filter(x => x === c).length;
        const left = missing(g).sort((a, b) => count(b) - count(a) || g.q.letters.indexOf(a) - g.q.letters.indexOf(b));
        const letter = left[0];
        g.guessed.push(letter);
        return { kind: 'letter', letter };
    }

    /** Points of a word: won clean 1, won with one or two misses and no hint 0.75, won otherwise 0.5, lost 0. */
    function points(g) {
        if (status(g) !== 'won') return 0;
        if (g.hints > 0) return 0.5;
        return g.wrong.length === 0 ? 1 : g.wrong.length <= 2 ? 0.75 : 0.5;
    }
    /** Stars of a round from the earned points over the number of words. */
    function stars(score, total) {
        if (!total) return 0;
        const r = score / total;
        return r >= 0.85 ? 3 : r >= 0.6 ? 2 : r > 0 ? 1 : 0;
    }

    function createSession(opts) {
        const items = opts.items || prepare(opts.data);
        const lang = LANGS.includes(opts.lang) ? opts.lang : 'es';
        const level = Math.min(MAX_LEVEL, Math.max(1, opts.level | 0 || 1));
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed);
        const wanted = (opts.topics && opts.topics.length) ? opts.topics : null;
        const allowed = (opts.types && opts.types.length ? opts.types : TYPES).filter(t => TYPES.includes(t));
        const pool = items.filter(i => i.lang === lang && i.l <= level && (!wanted || wanted.includes(i.topic)));
        const seen = new Set();
        const typeCount = { classic: 0, vowels: 0, blind: 0 };
        let last = null, counter = 0;

        const unseen = () => pool.filter(i => !seen.has(i.key));
        function pickItem() {
            const cand = unseen();
            if (!cand.length) return null;
            // the chosen level is the focus: words of that band weigh 3, one below 2, easier 1
            const wts = cand.map(i => i.l === level ? 3 : i.l === level - 1 ? 2 : 1);
            let r = rnd() * wts.reduce((a, b) => a + b, 0), k = 0;
            while (k < cand.length - 1 && (r -= wts[k]) >= 0) k++;
            return cand[k];
        }
        function pickType(item) {
            let ok = typesFor(item, level).filter(t => allowed.includes(t));
            if (!ok.length) ok = typesFor(item, level);
            const fresh = ok.filter(t => t !== last);
            const cand = fresh.length ? fresh : ok;
            const min = Math.min.apply(null, cand.map(t => typeCount[t]));
            return Rnd.pick(cand.filter(t => typeCount[t] === min), rnd);
        }
        return {
            lang, level, poolSize: pool.length,
            remaining: () => unseen().length,
            /** Next fresh word, or null when every item of the pool has been used. */
            next() {
                const item = pickItem();
                if (!item) return null;
                seen.add(item.key);
                const type = pickType(item);
                typeCount[type]++;
                last = type;
                return build(item, type, ++counter, level);
            },
            /** n lesson examples, marked as used so they never come back as a word to guess. */
            examples(n) {
                const out = Rnd.shuffled(unseen(), rnd).slice(0, n);
                out.forEach(i => seen.add(i.key));
                return out.map(i => ({ itemKey: i.key, word: i.w, topic: i.topic, emoji: i.emoji, meaning: i.meaning }));
            },
            reset() { seen.clear(); last = null; Object.keys(typeCount).forEach(k => { typeCount[k] = 0; }); },
            seenKeys: () => [...seen],
        };
    }

    return { TYPES, LANGS, MAX_LEVEL, LIVES, MAX_HINTS, ALPHABET, norm, levelOf, prepare, topicsAvailable, typesFor, build, newGame, letterKey, guess, mask, status, missing, hint, points, stars, createSession };
}));

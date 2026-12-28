/**
 * DictadoEngine - pure logic of the dictation game (no DOM): content session, word by word diff,
 * tolerance by level, scoring, voice selection. Content comes from data.js (generated from Jakin-mina).
 *
 * Diff output (one op per word, in reading order):
 *   ok       the word is right
 *   case     right letters, wrong capital letters
 *   accent   right letters, a missing, extra or wrong tilde (also with wrong capitals)
 *   wrong    a different word: `letters` marks the typed letters (same / extra) and the missing ones
 *   missing  the word was dictated but not written
 *   extra    a word was written that was not dictated
 * Tolerance modes (by level): easy 1-2 forgives accents and capitals, normal 3-4 gives half for a missing tilde,
 * strict 5-6 gives nothing for a tilde and half for capitals.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DictadoEngine = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const MODES = {
        easy: { case: 1, accent: 1 },
        normal: { case: 1, accent: 0.5 },
        strict: { case: 0.5, accent: 0 },
    };
    const KINDS = ['words', 'sentences', 'mixed'];
    const EXTRA_PENALTY = 0.5;
    const VOICE_LANG = { es: 'es-ES', eu: 'eu-ES' };

    const modeForLevel = level => (level <= 2 ? 'easy' : level <= 4 ? 'normal' : 'strict');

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

    const stripAccents = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
    /** Words of a text: letters and digits, with an inner apostrophe kept. Punctuation never counts. */
    function tokenize(text) {
        return (String(text == null ? '' : text).normalize('NFC').match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)) || [];
    }

    /** How a typed word relates to the dictated one: ok, case, accent or wrong. */
    function compareWord(expected, typed) {
        if (expected === typed) return 'ok';
        if (expected.toLowerCase() === typed.toLowerCase()) return 'case';
        if (stripAccents(expected).toLowerCase() === stripAccents(typed).toLowerCase()) return 'accent';
        return 'wrong';
    }

    /** Letter level diff of a typed word against the right one: segments of the typed word plus the missing letters. */
    function diffLetters(expected, typed) {
        const a = Array.from(expected), b = Array.from(typed), n = a.length, m = b.length;
        const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
        for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
        const out = [];
        const push = (kind, s) => { const last = out[out.length - 1]; if (last && last.kind === kind) last.s += s; else out.push({ kind, s }); };
        let i = 0, j = 0;
        while (i < n && j < m) {
            if (a[i] === b[j]) { push('same', b[j]); i++; j++; }
            else if (L[i + 1][j] >= L[i][j + 1]) { push('missing', a[i]); i++; }
            else { push('extra', b[j]); j++; }
        }
        while (i < n) push('missing', a[i++]);
        while (j < m) push('extra', b[j++]);
        return out;
    }

    /** Word by word alignment (edit distance on words, a near miss costs less than a different word). */
    function diff(expectedText, typedText) {
        const E = tokenize(expectedText), T = tokenize(typedText), n = E.length, m = T.length;
        const SOFT = 0.2, SUB = 1, GAP = 1.2;
        const sub = (x, y) => { const c = compareWord(x, y); return c === 'ok' ? 0 : c === 'wrong' ? SUB : SOFT; };
        const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
        for (let i = 1; i <= n; i++) D[i][0] = i * GAP;
        for (let j = 1; j <= m; j++) D[0][j] = j * GAP;
        for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
            D[i][j] = Math.min(D[i - 1][j - 1] + sub(E[i - 1], T[j - 1]), D[i - 1][j] + GAP, D[i][j - 1] + GAP);
        }
        const ops = [];
        let i = n, j = m;
        while (i > 0 || j > 0) {
            const eq = (a, b) => Math.abs(a - b) < 1e-9;
            if (i > 0 && j > 0 && eq(D[i][j], D[i - 1][j - 1] + sub(E[i - 1], T[j - 1]))) {
                const kind = compareWord(E[i - 1], T[j - 1]);
                const op = { type: kind, expected: E[i - 1], typed: T[j - 1] };
                if (kind === 'wrong') op.letters = diffLetters(E[i - 1], T[j - 1]);
                ops.push(op); i--; j--;
            } else if (i > 0 && eq(D[i][j], D[i - 1][j] + GAP)) { ops.push({ type: 'missing', expected: E[i - 1] }); i--; }
            else { ops.push({ type: 'extra', typed: T[j - 1] }); j--; }
        }
        return ops.reverse();
    }

    /** Full correction: ops, counts, score 0..1 under the tolerance mode, and whether every word is exact. */
    function evaluate(expectedText, typedText, opts) {
        const o = opts || {};
        const mode = MODES[o.mode] ? o.mode : 'normal', w = MODES[mode];
        const ops = diff(expectedText, typedText);
        const counts = { ok: 0, case: 0, accent: 0, wrong: 0, missing: 0, extra: 0 };
        ops.forEach(op => { counts[op.type]++; });
        const total = tokenize(expectedText).length;
        const raw = counts.ok + counts.case * w.case + counts.accent * w.accent - counts.extra * EXTRA_PENALTY;
        let score = total ? Math.max(0, Math.min(1, raw / total)) : 0;
        score = applyAssist(score, o);
        return { ops, counts, total, score, mode, exact: ops.length > 0 && ops.every(op => op.type === 'ok') };
    }

    /** Help costs points: showing the text halves the score, each hint (two at most) takes 10 %. */
    function applyAssist(score, o) {
        if (o && o.revealed) return score * 0.5;
        const h = Math.min(2, Math.max(0, (o && o.hints) || 0));
        return score * (1 - 0.1 * h);
    }

    /** Stars of one dictation, from its score. */
    function itemStars(score) { return score >= 0.9 ? 3 : score >= 0.6 ? 2 : score > 0 ? 1 : 0; }
    /** Stars of a round from the mean score of its dictations. */
    function roundStars(scores) {
        if (!scores.length) return 0;
        return itemStars(scores.reduce((a, b) => a + b, 0) / scores.length);
    }
    /** A dictation counts as passed from this score (used for streaks and stats). */
    const PASS = 0.8;

    /** Phrases of a sentence for slow dictation: the voice pauses at commas, semicolons and colons. */
    function chunks(text) {
        return (String(text == null ? '' : text).match(/[^,;:]+[,;:]?/g) || []).map(s => s.trim()).filter(Boolean);
    }

    /** Best voice for a content language from speechSynthesis.getVoices(); null when there is none (text fallback). */
    function pickVoice(voices, lang) {
        const code = VOICE_LANG[lang] || VOICE_LANG.es, base = code.slice(0, 2);
        const list = (voices || []).filter(v => v && typeof v.lang === 'string');
        const norm = v => v.lang.replace('_', '-').toLowerCase();
        return list.find(v => norm(v) === code.toLowerCase()) || list.find(v => norm(v).split('-')[0] === base) || null;
    }

    /** Hint steps: 1 = how many words and the first letter, 2 = the first word. Never the whole text. */
    function hint(item, step) {
        const words = tokenize(item.text);
        if (step <= 1) return { kind: 'count', words: words.length, letter: words[0] ? words[0][0] : '' };
        return { kind: 'first', text: words[0] || '' };
    }

    function createSession(opts) {
        const data = opts.data, lang = opts.lang === 'eu' ? 'eu' : 'es';
        const level = Math.min(6, Math.max(1, opts.level | 0 || 1));
        const kind = KINDS.includes(opts.kind) ? opts.kind : 'mixed';
        const rnd = mulberry32(opts.seed == null ? Date.now() : opts.seed);
        const src = data[lang];
        const all = [];
        src.words.forEach(([w, l]) => all.push({ key: 'w:' + w, kind: 'word', text: w, level: l, focus: '' }));
        src.sentences.forEach(([id, s, l, f]) => all.push({ key: 's:' + id, kind: 'sentence', text: s, level: l, focus: f || '' }));
        const pool = all.filter(i => i.level <= level && (kind === 'mixed' || (kind === 'words') === (i.kind === 'word')));
        const seen = new Set();
        const hist = [];
        const left = k => pool.filter(i => !seen.has(i.key) && (!k || i.kind === k));
        const pickFrom = list => {
            const wts = list.map(i => (i.level === level ? 3 : i.level === level - 1 ? 2 : 1));
            let r = rnd() * wts.reduce((a, b) => a + b, 0), k = 0;
            while (k < list.length - 1 && (r -= wts[k]) >= 0) k++;
            return list[k];
        };
        return {
            lang, level, kind, mode: modeForLevel(level), poolSize: pool.length,
            remaining: () => left().length,
            /** Next fresh dictation or null when the pool is used up. In mixed mode words and sentences alternate in a random order. */
            next() {
                let list = left();
                if (!list.length) return null;
                if (kind === 'mixed') {
                    const last2 = hist.slice(-2);
                    const want = last2.length === 2 && last2[0] === last2[1] ? (last2[1] === 'word' ? 'sentence' : 'word') : (rnd() < 0.5 ? 'word' : 'sentence');
                    const pref = left(want);
                    if (pref.length) list = pref;
                }
                const item = pickFrom(list);
                seen.add(item.key); hist.push(item.kind);
                return Object.assign({ id: seen.size }, item);
            },
            reset() { seen.clear(); hist.length = 0; },
            seenKeys: () => [...seen],
        };
    }

    return { MODES, KINDS, VOICE_LANG, PASS, EXTRA_PENALTY, modeForLevel, mulberry32, tokenize, stripAccents, compareWord, diffLetters, diff, evaluate, applyAssist, itemStars, roundStars, chunks, pickVoice, hint, createSession };
}));

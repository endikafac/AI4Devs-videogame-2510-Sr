/**
 * Games Hub kit - rule-based syllabification for Spanish (es) and Basque (eu).
 *
 *   Syllables.syllabify(word, lang)        -> ['pa','ta','ta']   (one word, letters only; unsupported language -> [word])
 *   Syllables.hyphenate(word, lang, sep)   -> 'pa-ta-ta'         (sep defaults to '-')
 *   Syllables.markText(text, lang, sep)    -> every word of a sentence hyphenated, other characters kept
 *   Syllables.supports(lang)               -> true for 'es', 'eu' and their regional tags ('es-ES', 'eu-ES')
 *
 * Rules (the spelling of both languages is regular, so no dictionary is needed):
 *  1. Nuclei. Spanish: a, e, o are strong; i, u, ü are weak; an accented i or u (í, ú) is strong. Two adjacent vowels
 *     form ONE nucleus (diphthong, or triphthong weak+strong+weak) unless both are strong or one is an accented weak
 *     vowel (hiatus: ca-er, le-ón, ba-úl, rí-o). A final "y" after a vowel counts as a weak vowel (ley, hoy).
 *     Basque: a, e, i, o, u; only the falling diphthongs ai, ei, oi, au, eu are one nucleus, any other vowel pair is
 *     a hiatus (e-gu-ne, bi-a).
 *  2. Consonant units that are never split: Spanish ch, ll, rr and the silent u of qu/gu before e, i (que, gui);
 *     Basque tx, ts, tz, rr, ll, tt, dd.
 *  3. Between two nuclei: no consonant -> split; one consonant unit -> goes with the next nucleus (ca-sa);
 *     two or more -> the last unit goes with the next nucleus, except when the last two units are a stop or f plus l or r
 *     (pr, pl, br, bl, fr, fl, gr, gl, cr, cl, tr, dr; Basque also kr, kl), which stay together (a-pren-der, ins-tru-ir, co-pla).
 *  4. Consonants before the first nucleus and after the last one stay in the first and last syllable. A word with no
 *     nucleus is returned whole.
 * Known limits: foreign words and proper names follow the same rules; "y" between vowels is a consonant; no stress marks
 * are produced (this is a reading aid, not a hyphenation dictionary).
 */
// Stryker disable UpdateOperator: the only ++ and -- are loop counters and skips; a mutant never terminates
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Syllables = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var STRONG = 'aeoáéóàèòâêô';
    var ACCENTED_WEAK = 'íúìù';
    var WEAK = 'iuü';
    var LETTER = /[A-Za-zÀ-ÖØ-öø-ÿĀ-ſ]+/g;
    var ES_DIGRAPHS = ['ch', 'll', 'rr'];
    var EU_DIGRAPHS = ['tx', 'ts', 'tz', 'rr', 'll', 'tt', 'dd'];
    var EU_DIPHTHONGS = ['ai', 'ei', 'oi', 'au', 'eu'];
    var ES_ONSETS = ['pr', 'pl', 'br', 'bl', 'fr', 'fl', 'gr', 'gl', 'cr', 'cl', 'tr', 'dr'];
    var EU_ONSETS = ES_ONSETS.concat(['kr', 'kl']);

    function lang2(lang) {
        var l = String(lang || '').toLowerCase().slice(0, 2);
        return l === 'es' || l === 'eu' ? l : '';
    }
    function supports(lang) { return lang2(lang) !== ''; }
    function has(set, ch) { return set.indexOf(ch) >= 0; }
    function isVowelCh(ch, es) {
        return has(STRONG, ch) || has(ACCENTED_WEAK, ch) || has(WEAK, ch) && (es || ch !== 'ü');
    }

    /** Splits a word into units: { t: text, v: true for a vowel unit }. */
    function units(word, es) {
        var low = word.toLowerCase();
        var out = [];
        var n = low.length;
        // Stryker disable next-line ConditionalExpression: loop counter and bound, a mutant would never end
        for (var i = 0; i < n; i++) {
            var ch = low.charAt(i);
            var two = low.substr(i, 2);
            var isLast = i === n - 1;
            if (es && ch === 'y' && isLast && i > 0 && isVowelCh(low.charAt(i - 1), es)) { out.push({ t: word.charAt(i), v: true, c: 'y' }); continue; }
            if (es && (two === 'qu' || two === 'gu') && has('eiéí', low.charAt(i + 2))) {
                out.push({ t: word.substr(i, 2), v: false }); i++; continue;
            }
            if (has(es ? ES_DIGRAPHS : EU_DIGRAPHS, two)) { out.push({ t: word.substr(i, 2), v: false }); i++; continue; }
            out.push({ t: word.charAt(i), v: isVowelCh(ch, es), c: ch });
        }
        return out;
    }

    function joins(a, b, es) {
        if (es) {
            if (has(ACCENTED_WEAK, a) || has(ACCENTED_WEAK, b)) return false;
            return !(has(STRONG, a) && has(STRONG, b));
        }
        return has(EU_DIPHTHONGS, a + b);
    }

    function syllabify(word, lang) {
        var l = lang2(lang);
        word = String(word == null ? '' : word);
        if (!l || word.length < 2) return word ? [word] : [];
        var es = l === 'es';
        var onsets = es ? ES_ONSETS : EU_ONSETS;
        var us = units(word, es);
        // group vowel units into nuclei
        var items = [];
        // Stryker disable next-line ConditionalExpression: loop counter and bound, a mutant would never end
        for (var i = 0; i < us.length; i++) {
            var u = us[i];
            var last = items[items.length - 1];
            if (u.v && last && last.nucleus && joins(last.lastC, u.c, es)) { last.t += u.t; last.lastC = u.c; continue; }
            items.push(u.v ? { t: u.t, nucleus: true, lastC: u.c } : { t: u.t, nucleus: false, c: u.t.toLowerCase() });
        }
        var nuclei = [];
        items.forEach(function (it, idx) { if (it.nucleus) nuclei.push(idx); });
        if (!nuclei.length) return [word];
        var cuts = []; // item index where a new syllable starts
        // Stryker disable next-line ConditionalExpression: loop counter and bound, a mutant would never end
        for (var k = 0; k + 1 < nuclei.length; k++) {
            var from = nuclei[k] + 1, to = nuclei[k + 1]; // consonant items are from..to-1
            var cons = to - from;
            if (cons === 0) cuts.push(to);
            else if (cons === 1) cuts.push(from);
            else {
                var pair = items[to - 2].c + items[to - 1].c;
                cuts.push(has(onsets, pair) ? to - 2 : to - 1);
            }
        }
        var res = [], cur = '', c = 0;
        items.forEach(function (it, idx) {
            if (cuts[c] === idx) { res.push(cur); cur = ''; c++; }
            cur += it.t;
        });
        res.push(cur);
        return res;
    }

    function hyphenate(word, lang, sep) { return syllabify(word, lang).join(sep == null ? '-' : sep); }

    function markText(text, lang, sep) {
        if (!supports(lang)) return String(text == null ? '' : text);
        return String(text == null ? '' : text).replace(LETTER, function (w) { return hyphenate(w, lang, sep); });
    }

    return { syllabify: syllabify, hyphenate: hyphenate, markText: markText, supports: supports };
});
